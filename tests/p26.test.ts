/**
 * P26 미리보기 배포 준비.
 * - B-1 루트 vercel.json: noindex·nosniff·Referrer-Policy·/data 캐시, CSP 없음, rewrite가 /api/를 index.html로 보내지 않음
 * - B-3 H-06 참고 레이어 스위치(FEATURES.refLayers): 꺼 두면 manifest에서 '준비 중', check:dist가 dist의 두 파일을 막음
 * - A 관문 결정: H-08 confirmed, 보류 9건은 waived_preview(필수 필드)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FEATURES, REF_LAYER_DIST_FILES } from '../src/config/features';
import { applyRefLayerSwitch, REF_LAYERS_OFF_NOTE, type Manifest } from '../src/features/map/api/map';
import { checkDist } from '../scripts/check-dist';
import { readGates } from '../scripts/check-release';

const ROOT = process.cwd();

describe('P26 B-1 루트 vercel.json', () => {
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
    rewrites: { source: string; destination: string }[];
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const all = v.headers.find((h) => h.source === '/(.*)')!;
  const get = (k: string) => all.headers.find((x) => x.key === k)?.value;
  it('모든 경로에 noindex·nosniff·Referrer-Policy', () => {
    expect(get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(get('X-Content-Type-Options')).toBe('nosniff');
    expect(get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });
  it('/data 캐시는 초안 값 그대로, CSP는 옮기지 않음', () => {
    const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'vercel.json.draft'), 'utf8')) as typeof v;
    const want = draft.headers.find((h) => h.source === '/data/(.*)')!.headers;
    expect(v.headers.find((h) => h.source === '/data/(.*)')!.headers).toEqual(want);
    // P63-1 결정 J: 막는 CSP는 옮기지 않고, 같은 정책을 보고만(Report-Only)
    expect(JSON.stringify(v)).not.toMatch(/"Content-Security-Policy"/);
    const ro = v.headers.flatMap((h) => h.headers).find((x) => x.key === 'Content-Security-Policy-Report-Only');
    const draftCsp = draft.headers.flatMap((h) => h.headers).find((x) => x.key === 'Content-Security-Policy')!.value;
    // 초안과 다른 곳은 font-src에 data:(지도 묶음 글꼴) 하나 + A13p-2(D362) connect-src에 Supabase(https·wss) — 기존 항목은 그대로
    // A13-3(D373): 토스 결제위젯 — script-src·connect-src·frame-src에 https://*.tosspayments.com
    expect(ro?.value).toBe(
      draftCsp
        .replace("font-src 'self'", "font-src 'self' data:")
        .replace("connect-src 'self' https://api.vworld.kr", "connect-src 'self' https://api.vworld.kr https://*.supabase.co wss://*.supabase.co https://*.tosspayments.com")
        .replace("script-src 'self';", "script-src 'self' https://*.tosspayments.com;")
        .replace('child-src blob:;', 'child-src blob:; frame-src https://*.tosspayments.com;'),
    );
  });
  it('rewrite가 /api/·/data/·/assets/를 index.html로 보내지 않는다', () => {
    const re = new RegExp(`^${v.rewrites[0]!.source}$`);
    for (const p of ['/api/parcel-at', '/api/map-config', '/data/rules.json', '/assets/x.js']) expect(re.test(p)).toBe(false);
    expect(re.test('/analyze/map')).toBe(true);
  });
});

describe('P26 B-3 H-06 참고 레이어 스위치', () => {
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'map', 'manifest.json'), 'utf8')) as Manifest;
  it('지금 배포는 꺼 둠', () => {
    expect(FEATURES.refLayers).toBe(false);
  });
  it('꺼 두면 두 레이어는 준비 중(켤 수 없음), 다른 레이어는 그대로', () => {
    const off = applyRefLayerSwitch(man, false);
    for (const id of ['ref-seoulplan', 'ref-uije']) {
      const l = off.layers.find((x) => x.id === id)!;
      expect(l.status).toBe('pending');
      expect(l.file).toBeNull();
      expect(l.note).toBe(REF_LAYERS_OFF_NOTE);
    }
    const others = (m: Manifest) => m.layers.filter((l) => !l.id.startsWith('ref-seoulplan') && l.id !== 'ref-uije');
    expect(others(off)).toEqual(others(man));
    expect(applyRefLayerSwitch(man, true)).toBe(man);
  });
  const tmp: string[] = [];
  afterEach(() => {
    for (const d of tmp.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });
  it('check:dist: 꺼 두었는데 dist에 파일이 있으면 막고, 켜면 막지 않는다', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p26-dist-'));
    tmp.push(dir);
    fs.writeFileSync(path.join(dir, 'index.html'), '<html></html>');
    expect(checkDist(dir, { refLayers: false })).toEqual([]);
    for (const f of REF_LAYER_DIST_FILES) {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.writeFileSync(path.join(dir, f), '{}');
    }
    expect(checkDist(dir, { refLayers: false }).map((h) => h.file).sort()).toEqual([...REF_LAYER_DIST_FILES].sort());
    expect(checkDist(dir, { refLayers: true })).toEqual([]);
  });
  it('public 원본(지도 스냅샷)은 지우지 않는다', () => {
    for (const f of REF_LAYER_DIST_FILES) expect(fs.existsSync(path.join(ROOT, 'public', f))).toBe(true);
  });
});

describe('P26 A 관문 결정 기록', () => {
  const gates = readGates();
  const by = (id: string) => gates.find((g) => g.id === id)!;
  it('H-08 confirmed(영현, 대화로 결정)', () => {
    expect(by('H-08')).toMatchObject({ status: 'confirmed', confirmed_on: '2026-11-16', confirmed_by: '영현(대화로 결정)' });
  });
  it('보류 8건: waived_preview·같은 날짜·같은 사람(P63-2d: H-06은 결정 "끈 채로"로 confirmed, 옛 사유는 note에 남김)', () => {
    for (const id of ['H-01', 'H-02', 'H-04', 'H-05', 'H-09', 'H-10', 'H-14', 'H-51'])
      expect(by(id)).toMatchObject({ status: 'waived_preview', waived_on: '2026-11-16', waived_by: '영현(대화로 결정)' });
    expect(by('H-06')).toMatchObject({ status: 'confirmed', confirmed_on: '2026-11-30', confirmed_by: '영현' });
    expect(by('H-06').note).toContain('결정됨: 끈 채로');
    expect(by('H-06').note).toContain('레이어 꺼서 배포하지 않음');
  });
  it('H-07·H-12는 P63-2d 영현 일괄 승인으로 닫힘', () => {
    for (const id of ['H-07', 'H-12']) {
      expect(by(id).status).toBe('confirmed');
      expect(by(id).note).toContain('영현 일괄 승인(프로토타입)');
    }
  });
});
