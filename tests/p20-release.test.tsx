/**
 * P20 E 배포 관문: release-gates.yaml(H-01~H-14 + P24 H-51, H-03만 confirmed(D7-a), confirmed면 날짜·사람 필수), check:release 판정(열린 관문·H-03 대표자 막힘),
 * build:brokers --no-rep(대표자 필드 없음)으로 만든 자료로 S15·S16이 정상(대표자 없는 사무소처럼 "등록 정보 확인" 링크).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { GatesSchema, distHasRepName, readGates } from '../scripts/check-release';
import { detailFileOf } from '../scripts/brokers/build';
import { BrokerDetailsFileSchema, mergeBrokers } from '../src/data/brokers';
import { installFetch, overrideBody, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { S15_VERIFY_LABEL } from '../src/pages/analyze/S15BrokersPage';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const ROOT = path.resolve(__dirname, '..');

describe('P20 E-1 release-gates.yaml', () => {
  const gates = readGates();
  it('H-01~H-14·H-51, H-03(P24 D7-a)·H-11(P25 검토 완료)·H-08(P26)·H-13(P26 실행 뒤)만 confirmed, 나머지 open 또는 미리보기 보류(P26), HUMAN_TODO 배포 전 필수와 같은 번호', () => {
    // P29 H: H-52(쉬운 설명 원고 검토, open·보류 가능)를 더함. P30 I-3: H-53(규제 정보 원문 대조, open·보류 가능). P34 F-1: H-54(건축물대장·GIS 건물 자료, open·보류 가능)
    // P36 B-5: H-55(조감도·이미지 권리)·H-56(미래 건물 검토), open·미리보기 조건부 통과
    // P53 4-4: H-57(목적별 규칙 확인), open·미리보기 조건부 통과(문장이 없으면)
    // P58 3-7: H-60(공시지가 데이터 확인, open·미리보기 조건 land_price_source_verified)
    // P60-2: H-61(계획 모형 확인, open·미리보기 조건 massing_confirmed)
    expect(gates.map((g) => g.id)).toEqual([...Array.from({ length: 14 }, (_, i) => `H-${String(i + 1).padStart(2, '0')}`), 'H-51', 'H-52', 'H-53', 'H-54', 'H-55', 'H-56', 'H-57', 'H-60', 'H-61', 'H-62', 'H-63', 'H-64', 'H-65', 'H-66', 'H-67', 'H-68', 'H-69', 'H-70', 'H-71', 'H-72', 'H-73', 'H-74']);
    expect(gates.find((g) => g.id === 'H-11')).toMatchObject({
      status: 'confirmed',
      confirmed_on: '2026-11-16',
      confirmed_by: '영현(대화로 알림)',
      note: 'REVIEW_CHECKLIST 검토 완료, 이슈 없음',
    });
    const confirmed = gates.filter((g) => g.status === 'confirmed').map((g) => g.id);
    expect(confirmed).toEqual(expect.arrayContaining(['H-03', 'H-08', 'H-11']));
    // P42h-2: H-54(영현 결정 "전부 허용", 2026-11-23)
    // P63-2d: H-07·H-12·H-52·H-53·H-57·H-60·H-61(영현 일괄 승인, D264) + H-06(결정 "끈 채로", D266)
    // A03b: H-64(통근 목적지 확정)·H-65(관리비 3종·특일 정보 승인) — 2026-12-01 영현
    // A08 P1: H-68(리스트 결과)·H-71(공휴일 수동 목록) 위임 확인 — 2026-12-01(D343·D345)
    expect(confirmed.filter((id) => !['H-03', 'H-08', 'H-11', 'H-13', 'H-54', 'H-06', 'H-07', 'H-12', 'H-52', 'H-53', 'H-57', 'H-60', 'H-61', 'H-64', 'H-65', 'H-68', 'H-71', 'H-72'].includes(id))).toEqual([]);
    expect(gates.find((g) => g.id === 'H-54')).toMatchObject({ status: 'confirmed', confirmed_on: '2026-11-23', confirmed_by: '영현(대화로 결정)' });
    const others = gates.filter((g) => g.status !== 'confirmed');
    expect(others.every((g) => (g.status === 'open' || g.status === 'waived_preview') && g.confirmed_on === null && g.confirmed_by === null)).toBe(true);
    expect(gates.find((g) => g.id === 'H-03')).toMatchObject({ status: 'confirmed', confirmed_on: '2026-11-16', confirmed_by: '영현(D7-a, 대화로 결정)' });
    expect(gates.find((g) => g.id === 'H-51')!.affects).toEqual(['public/data/gangnam/brokers.json', 'public/data/gangnam/brokers-detail.json']);
    const todo = fs.readFileSync(path.join(ROOT, 'HUMAN_TODO.md'), 'utf8');
    const pre = todo.slice(todo.indexOf('## 1. 배포 전 필수'), todo.indexOf('## 2. 배포 후 가능'));
    // P52: H-57은 문서에만 등록했다. P53에서 release-gates.yaml에도 넣어 이제 두 목록이 같다
    expect([...pre.matchAll(/\*\*(H-\d{2}) /g)].map((m) => m[1])).toEqual(gates.map((g) => g.id));
    expect(gates.find((g) => g.id === 'H-03')!.affects).toContain('public/data/gangnam/brokers-detail.json#rep_name');
  });
  it('confirmed면 confirmed_on·confirmed_by 필수', () => {
    const g = { ...gates[0]!, status: 'confirmed' };
    expect(GatesSchema.safeParse([g]).success).toBe(false);
    expect(GatesSchema.safeParse([{ ...g, confirmed_on: '2026-12-01', confirmed_by: '영현' }]).success).toBe(true);
  });
  it('npm test·CI에 check:release를 넣지 않는다', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['check:release']).toBe('tsx scripts/check-release.ts');
    expect(pkg.scripts.test).not.toMatch(/check:release/);
    expect(Object.entries(pkg.scripts).filter(([k, v]) => k !== 'check:release' && /check-release|check:release/.test(v))).toEqual([]);
  });
});

describe('P20 E-2 H-03 대표자 판정', () => {
  it('dist의 brokers-detail에 대표자 값이 있으면 참, --no-rep 판이면 거짓', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p20-dist-'));
    fs.mkdirSync(path.join(dir, 'data', 'gangnam'), { recursive: true });
    const f = path.join(dir, 'data', 'gangnam', 'brokers-detail.json');
    const brokers = [{ id: 'a', rep_name: '홍길동', address: '서울', status: '영업중' }];
    fs.writeFileSync(f, JSON.stringify(detailFileOf('2026-11-16', brokers, false)));
    expect(distHasRepName(dir)).toBe(true);
    fs.writeFileSync(f, JSON.stringify(detailFileOf('2026-11-16', brokers, true)));
    expect(distHasRepName(dir)).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('P20 E-3 build:brokers --no-rep', () => {
  // P21: 공개 파일은 이미 대표자 없는 판([주소, 상태])이라 가상의 대표자 이름을 붙여 대표자 있는 판을 만든 뒤 뺀다
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/brokers-detail.json'), 'utf8')) as { fields: string[]; details: Record<string, [string, string]> };
  const brokers = Object.entries(real.details).map(([id, [address, status]], i) => ({ id, rep_name: i % 2 ? null : `가상대표${i}`, address, status }));
  const noRep = detailFileOf('2026-11-16', brokers, true);
  const text = JSON.stringify(noRep);
  it('파일에 rep_name 문자열도 대표자 이름도 없다, 스키마 통과, 공개 파일도 대표자 없는 판', () => {
    expect(text).not.toContain('rep_name');
    expect(BrokerDetailsFileSchema.safeParse(noRep).success).toBe(true);
    expect(text).not.toContain('가상대표0');
    expect(real.fields).toEqual(['address', 'status']);
    const merged = mergeBrokers([{ id: brokers[0]!.id } as never], noRep);
    expect(merged[0]!.rep_name).toBeNull();
    expect(merged[0]!.address).toBe(brokers[0]!.address);
  });

  beforeEach(() => {
    installFetch();
    overrideBody.set('/data/gangnam/brokers-detail.json', text);
    useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it('S15: 대표 줄 없이 "등록 정보 확인" 링크, 주소는 그대로', async () => {
    await renderReady('baseline', 'S15');
    await waitFor(() => expect(screen.getAllByTestId('broker-row').length).toBeGreaterThan(0), { timeout: 15000 });
    expect(screen.queryAllByTestId('broker-rep')).toHaveLength(0);
    const row = screen.getAllByTestId('broker-row')[0]!;
    expect(within(row).getByTestId('broker-verify').textContent).toBe(S15_VERIFY_LABEL);
    expect(row.textContent).toMatch(/서울특별시 강남구/);
  });
  it('S16: 정상 렌더(대본·참고 정보)', async () => {
    await renderReady('baseline', 'S16');
    expect(await screen.findByTestId('script-lines', {}, { timeout: 15000 })).toBeTruthy();
    expect(screen.queryByTestId('data-error-banner')).toBeNull();
  });
});
