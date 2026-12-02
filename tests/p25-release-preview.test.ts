/**
 * P25 D 미리보기 배포 기준(`check:release -- --preview`).
 * - 정식: confirmed가 아니면(waived_preview 포함) 열린 관문
 * - 미리보기: confirmed 또는 (waived_preview + preview_waivable true)면 통과, preview_waivable false인 관문은 confirmed 필요
 * - waived_preview는 waived_on·waived_by·reason 필수, preview_waivable false면 스키마 오류
 * - 미리보기 필수 설정: 루트 vercel.json에 X-Robots-Tag noindex(P26부터 초안은 인정하지 않음)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import YAML from 'yaml';
import {
  GatesSchema,
  gatePasses,
  hasNoindexHeader,
  readGates,
  releaseReport,
  type Gate,
} from '../scripts/check-release';

const ROOT = path.resolve(__dirname, '..');

const base = (over: Partial<Gate> = {}): Gate => ({
  id: 'H-01',
  title: '가상 관문',
  preview_waivable: true,
  status: 'open',
  confirmed_on: null,
  confirmed_by: null,
  note: '',
  affects: [],
  ...over,
});
const waived = (over: Partial<Gate> = {}): Gate =>
  base({ status: 'waived_preview', waived_on: '2026-11-20', waived_by: '영현', reason: '미리보기 한정', ...over });
const confirmed = (over: Partial<Gate> = {}): Gate =>
  base({ status: 'confirmed', confirmed_on: '2026-11-20', confirmed_by: '영현', ...over });

describe('P25 D release-gates.yaml preview_waivable', () => {
  const gates = readGates();
  it('모든 관문에 preview_waivable, H-07·H-08·H-12·H-13만 false(GATES.md), waived_preview는 보류 가능 관문만(P26부터 결정 반영)', () => {
    expect(gates.every((g) => typeof g.preview_waivable === 'boolean')).toBe(true);
    // A01: H-62(원칙 1 개정 승인)는 미리보기에서도 보류 불가
    expect(gates.filter((g) => !g.preview_waivable).map((g) => g.id)).toEqual(['H-07', 'H-08', 'H-12', 'H-13', 'H-62']);
    expect(gates.filter((g) => g.status === 'waived_preview' && !g.preview_waivable)).toEqual([]);
  });
  it('GATES.md에 열린 관문마다 칸이 있다', () => {
    const md = fs.readFileSync(path.join(ROOT, 'docs/review/GATES.md'), 'utf8');
    for (const g of gates.filter((x) => x.status !== 'confirmed')) expect(md).toContain(`## ${g.id} `);
  });
});

describe('P25 D 스키마', () => {
  it('waived_preview는 waived_on·waived_by·reason 필수', () => {
    expect(GatesSchema.safeParse([waived()]).success).toBe(true);
    expect(GatesSchema.safeParse([waived({ waived_on: null })]).success).toBe(false);
    expect(GatesSchema.safeParse([waived({ waived_by: null })]).success).toBe(false);
    expect(GatesSchema.safeParse([waived({ reason: undefined })]).success).toBe(false);
  });
  it('preview_waivable false인 관문은 waived_preview가 될 수 없다', () => {
    expect(GatesSchema.safeParse([waived({ preview_waivable: false })]).success).toBe(false);
  });
  it('preview_waivable이 없으면 오류, 모르는 상태 값도 오류', () => {
    const noFlag: Record<string, unknown> = { ...base() };
    delete noFlag.preview_waivable;
    expect(GatesSchema.safeParse([noFlag]).success).toBe(false);
    expect(GatesSchema.safeParse([{ ...base(), status: 'waived' }]).success).toBe(false);
  });
});

describe('P25 D 판정 조합', () => {
  it('gatePasses: 정식은 confirmed만, 미리보기는 confirmed 또는 보류(보류 가능 관문)', () => {
    expect(gatePasses(confirmed(), 'release')).toBe(true);
    expect(gatePasses(confirmed(), 'preview')).toBe(true);
    expect(gatePasses(waived(), 'release')).toBe(false);
    expect(gatePasses(waived(), 'preview')).toBe(true);
    expect(gatePasses(base(), 'preview')).toBe(false);
    expect(gatePasses(base({ preview_waivable: false }), 'preview')).toBe(false);
    expect(gatePasses(confirmed({ preview_waivable: false }), 'preview')).toBe(true);
  });

  const tmp: string[] = [];
  afterEach(() => {
    for (const d of tmp.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });
  function fakeRoot(gates: Gate[], vercel: { root?: unknown; draft?: unknown }): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p25-release-'));
    tmp.push(dir);
    fs.mkdirSync(path.join(dir, 'data-src'));
    fs.mkdirSync(path.join(dir, 'docs'));
    fs.mkdirSync(path.join(dir, 'dist'));
    fs.mkdirSync(path.join(dir, 'public', 'data'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'data-src', 'release-gates.yaml'), YAML.stringify(gates));
    fs.writeFileSync(path.join(dir, 'dist', 'index.html'), '<!doctype html><title>t</title>');
    if (vercel.root) fs.writeFileSync(path.join(dir, 'vercel.json'), JSON.stringify(vercel.root));
    if (vercel.draft) fs.writeFileSync(path.join(dir, 'docs', 'vercel.json.draft'), JSON.stringify(vercel.draft));
    return dir;
  }
  const NOINDEX = { headers: [{ source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }] };
  const NONE = { rewrites: [] };

  it('보류 가능 관문을 보류: 정식은 실패, 미리보기는 통과', () => {
    const root = fakeRoot([confirmed({ id: 'H-01' }), waived({ id: 'H-02' }), confirmed({ id: 'H-07', preview_waivable: false })], { root: NOINDEX, draft: NONE });
    const rel = releaseReport(root, 'release');
    expect(rel.ok).toBe(false);
    expect(rel.open.map((g) => g.id)).toEqual(['H-02']);
    const pre = releaseReport(root, 'preview');
    expect(pre.open).toEqual([]);
    expect(pre.problems).toEqual([]);
    expect(pre.ok).toBe(true);
  });
  it('preview_waivable false인 관문이 열려 있으면 미리보기도 실패', () => {
    const root = fakeRoot([confirmed({ id: 'H-01' }), base({ id: 'H-07', preview_waivable: false })], { root: NOINDEX });
    const pre = releaseReport(root, 'preview');
    expect(pre.ok).toBe(false);
    expect(pre.open.map((g) => g.id)).toEqual(['H-07']);
  });
  it('보류 가능 관문도 보류·확인 전(open)이면 미리보기에서 막는다', () => {
    const root = fakeRoot([base({ id: 'H-01' })], { root: NOINDEX });
    expect(releaseReport(root, 'preview').open.map((g) => g.id)).toEqual(['H-01']);
  });
  it('noindex 헤더가 루트에 없으면 미리보기 실패(정식은 이 검사를 하지 않음), 루트에 있으면 통과, 초안에만 있으면 실패(P26)', () => {
    const none = fakeRoot([confirmed({ id: 'H-01' })], { root: NONE, draft: NONE });
    const pre = releaseReport(none, 'preview');
    expect(pre.ok).toBe(false);
    expect(pre.problems.join('\n')).toMatch(/X-Robots-Tag noindex/);
    expect(releaseReport(none, 'release').ok).toBe(true);
    const rootOnly = fakeRoot([confirmed({ id: 'H-01' })], { root: NOINDEX });
    expect(releaseReport(rootOnly, 'preview').ok).toBe(true);
    const draftOnly = fakeRoot([confirmed({ id: 'H-01' })], { root: NONE, draft: NOINDEX });
    const d = releaseReport(draftOnly, 'preview');
    expect(d.ok).toBe(false);
    expect(d.problems.join('\n')).toMatch(/루트 vercel\.json/);
  });
  it('실제 파일(P26): 루트 vercel.json에 noindex·nosniff·Referrer-Policy·/data 캐시가 있고 CSP는 없다', () => {
    expect(hasNoindexHeader(path.join(ROOT, 'vercel.json'))).toBe(true);
    const raw = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
    expect(raw).toContain('nosniff');
    expect(raw).toContain('strict-origin-when-cross-origin');
    expect(raw).toContain('stale-while-revalidate=86400');
    // P63-1 결정 J: 막는 CSP는 아직 없고 보고만 하는 Content-Security-Policy-Report-Only만 있다
    expect(raw).not.toMatch(/"Content-Security-Policy"/);
    expect(raw).toContain('Content-Security-Policy-Report-Only');
  });
  // 실제 저장소에 releaseReport를 돌리면 dist 전체(1,600여 파일)·키 값 검사까지 해서 병렬 테스트에서 30초를 넘는다 → 관문 판정만 본다
  it('실제 관문(P26 결정 반영): 미리보기에서 막는 관문은 보류 불가 기술 관문(H-07·H-12, H-13은 백업 정리 전)뿐, 정식은 confirmed 아닌 것 모두', () => {
    const gates = readGates();
    // P36 B-5: H-55·H-56은 기계로 확인한 조건(이미지 0개·검토 상태 있음)이면 열려 있어도 미리보기를 막지 않는다
    // P53 4-4: H-57도 같은 방식(문장이 있는데 확인 전인 규칙 0개면 막지 않음)
    const blocked = gates.filter((g) => !gatePasses(g, 'preview', new Set(['no_rendering_images', 'future_review_marked', 'persona_rules_no_unverified_text']))).map((g) => g.id);
    // P29 H: H-52(쉬운 설명 원고 검토)는 보류 가능이지만 아직 open이라 미리보기도 막는다(영현님이 보류 여부를 정할 때까지)
    // P58 3-7: H-60은 SOURCE.json verified 전까지 막는다(조건 land_price_source_verified를 여기서 주지 않음)
    // P60-2: H-61은 계획 모형이 모두 확인(confirmed)되기 전까지 막는다(조건 massing_confirmed를 여기서 주지 않음)
    // P63-2d D264: 막던 관문 7개(H-07·H-12·H-52·H-53·H-57·H-60·H-61)는 영현 일괄 승인으로 confirmed → 미리보기에서 막는 관문 0
    // A01(D267): 새 제품 관문 H-62(원칙 1 개정, 보류 불가)·H-63(새 배포 환경, 보류 가능·아직 open)이 열려 있어 이 둘만 막는다(배포하지 않는 것이 맞는 상태)
    // A02: H-64(통근 목적지 확정, 보류 가능·아직 open)도 막는다 · A03: H-65(관리비 활용 신청)도
    // A03b: H-64·H-65 확인(2026-12-01)
    // A09a: H-70(확인 요청 동의 문구 법률 검토, 보류 가능·open) · A11a-1: H-71(공휴일 수동 목록 확인, 보류 가능·open)
    // A08 P1: H-68·H-71 위임 확인(confirmed)
    // A10 P1(D363): H-72(가격 임시값) confirmed · H-73(토스 연동, 보류 가능·open)
    // A13d P1-1(D379): H-74(베타 전 메일 발송, 보류 가능·open)
    expect(blocked).toEqual(['H-62', 'H-63', 'H-66', 'H-67', 'H-69', 'H-70', 'H-73', 'H-74']);
    for (const id of ['H-07', 'H-12', 'H-52', 'H-53', 'H-57', 'H-60', 'H-61'])
      expect(gates.find((g) => g.id === id)).toMatchObject({ status: 'confirmed', confirmed_on: '2026-11-30', confirmed_by: '영현' });
    // P34 F-1 → P42h-2: 건축물대장·GIS 건물 자료는 영현 결정으로 confirmed(2026-11-23) — 미리보기도 막지 않는다
    expect(gates.find((g) => g.id === 'H-54')).toMatchObject({ status: 'confirmed', confirmed_on: '2026-11-23' });
    expect(blocked).not.toContain('H-54');
    expect(blocked).not.toContain('H-55');
    expect(blocked).not.toContain('H-56');
    // 조건을 확인하지 못하면(이미지가 있거나 검토 상태가 없으면) 막는다
    const none = gates.filter((g) => !gatePasses(g, 'preview')).map((g) => g.id);
    expect(none).toEqual(expect.arrayContaining(['H-55', 'H-56']));
    expect(gates.filter((g) => !gatePasses(g, 'release')).map((g) => g.id)).toEqual(gates.filter((g) => g.status !== 'confirmed').map((g) => g.id));
    // P63-2d D266: H-06은 영현 결정 "끈 채로"로 confirmed — 남은 보류 8건
    expect(gates.filter((g) => g.status === 'waived_preview').map((g) => g.id)).toEqual(['H-01', 'H-02', 'H-04', 'H-05', 'H-09', 'H-10', 'H-14', 'H-51']);
  });
});
