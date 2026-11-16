/**
 * P21 A H-03 안전 기본값: build:brokers는 배포 관문 H-03이 open이면 대표자 성명을 빼고(= --no-rep), --with-rep일 때만 넣는다.
 * confirmed면 기본으로 넣는다(임시 yaml로만 검사, 실제 release-gates.yaml은 건드리지 않음).
 * 공개 파일 brokers-detail.json에는 rep_name이 없고, S15는 모든 사무소에 대표자 줄 대신 "등록 정보 확인" 링크를 보인다.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { GATES_FILE, repModeFor } from '../scripts/brokers/build';
import { readGates } from '../scripts/check-release';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { S15_VERIFY_LABEL } from '../src/pages/analyze/S15BrokersPage';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const ROOT = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p21-gates-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** 실제 관문 파일을 복사해 H-03만 바꾼 임시 파일 */
function gatesWithH03(status: 'open' | 'confirmed'): string {
  const text = fs.readFileSync(GATES_FILE, 'utf8');
  const i = text.indexOf('- id: H-03');
  const j = text.indexOf('- id: H-04');
  const block = text
    .slice(i, j)
    .replace(/status: \w+/, `status: ${status}`)
    .replace('confirmed_on: null', status === 'confirmed' ? 'confirmed_on: 2026-12-01' : 'confirmed_on: null')
    .replace('confirmed_by: null', status === 'confirmed' ? 'confirmed_by: 가상 확인자' : 'confirmed_by: null');
  const f = path.join(tmp, `gates-${status}.yaml`);
  fs.writeFileSync(f, text.slice(0, i) + block + text.slice(j));
  return f;
}

describe('P21 A repModeFor', () => {
  it('실제 관문 파일: H-03 open → 기본은 빼기, --with-rep일 때만 넣기', () => {
    expect(readGates().find((g) => g.id === 'H-03')!.status).toBe('open');
    expect(repModeFor([]).includeRep).toBe(false);
    expect(repModeFor([]).h03).toBe('open');
    expect(repModeFor(['--with-rep']).includeRep).toBe(true);
    expect(repModeFor(['--no-rep']).includeRep).toBe(false);
  });
  it('임시 파일 H-03 confirmed → --with-rep 없이도 넣기(기본처럼), --no-rep이면 빼기', () => {
    const f = gatesWithH03('confirmed');
    expect(readGates(f).find((g) => g.id === 'H-03')!.status).toBe('confirmed');
    expect(repModeFor([], f).includeRep).toBe(true);
    expect(repModeFor(['--with-rep'], f).includeRep).toBe(true);
    expect(repModeFor(['--no-rep'], f).includeRep).toBe(false);
  });
  it('임시 파일 H-03 open → 빼기, 관문 파일을 못 읽으면 보수적으로 빼기', () => {
    expect(repModeFor([], gatesWithH03('open')).includeRep).toBe(false);
    const missing = repModeFor([], path.join(tmp, 'none.yaml'));
    expect(missing).toMatchObject({ includeRep: false, h03: 'unknown' });
  });
  it('실제 관문 파일은 그대로(H-03 open, 날짜·확인자 없음)', () => {
    const h03 = readGates().find((g) => g.id === 'H-03')!;
    expect(h03).toMatchObject({ status: 'open', confirmed_on: null, confirmed_by: null });
  });
});

describe('P21 A 공개 파일(기본 빌드 결과)', () => {
  const text = fs.readFileSync(path.join(ROOT, 'public/data/gangnam/brokers-detail.json'), 'utf8');
  const det = JSON.parse(text) as { fields: string[]; details: Record<string, string[]> };
  const brokers = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/brokers.json'), 'utf8')) as {
    counts: { with_rep_name: number; kept: number };
  };
  it('rep_name 문자열이 없고 [주소, 상태]만, 대표자 수 0', () => {
    expect(text).not.toContain('rep_name');
    expect(det.fields).toEqual(['address', 'status']);
    expect(Object.values(det.details).every((d) => d.length === 2)).toBe(true);
    expect(Object.keys(det.details)).toHaveLength(brokers.counts.kept);
    expect(brokers.counts.with_rep_name).toBe(0);
  });

  beforeEach(() => {
    installFetch();
    useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it('S15: 모든 사무소 행에 대표자 줄 없이 "등록 정보 확인" 링크', async () => {
    await renderReady('baseline', 'S15');
    await waitFor(() => expect(screen.getAllByTestId('broker-row').length).toBeGreaterThan(0), { timeout: 15000 });
    expect(screen.queryAllByTestId('broker-rep')).toHaveLength(0);
    const rows = screen.getAllByTestId('broker-row');
    for (const row of rows) expect(within(row).getByTestId('broker-verify').textContent).toBe(S15_VERIFY_LABEL);
    expect(document.body.textContent).not.toMatch(/대표 [가-힣]/);
  }, 30000);
});

describe('P21 B 실거래 목록 key', () => {
  it('같은 계약일·층·가격·면적이 다시 나오면 #2를 붙이고, 처음 것은 그대로', async () => {
    const { occurrenceKeys, tradeKeyBase } = await import('../src/lib/rowKeys');
    const t = { contract_date: '2026-10-31', floor: 14, price_man: 350000, area_m2: 84.43 };
    const keys = occurrenceKeys([t, { ...t }, { ...t, floor: 3 }, { ...t }], tradeKeyBase);
    expect(keys).toEqual(['2026-10-31-14-350000-84.43', '2026-10-31-14-350000-84.43#2', '2026-10-31-3-350000-84.43', '2026-10-31-14-350000-84.43#3']);
    expect(new Set(keys).size).toBe(keys.length);
    expect(tradeKeyBase({ ...t, complex_id: 'kapt:A1' })).toBe('2026-10-31-14-350000-84.43-kapt:A1');
  });
  it('공개 trades.json: 같은 묶음 안에 같은 조합이 있어도 key는 모두 다름(원자료 중복은 고치지 않음)', async () => {
    const { occurrenceKeys, tradeKeyBase } = await import('../src/lib/rowKeys');
    const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/trades.json'), 'utf8')) as {
      groups: { trades: { contract_date: string; floor: number; price_man: number; area_m2: number }[] }[];
    };
    for (const g of t.groups) {
      const keys = occurrenceKeys(g.trades.slice(0, 5), tradeKeyBase);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
