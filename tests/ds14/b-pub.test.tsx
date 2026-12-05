/**
 * DS14-B 공시가격 탭(D630~D633) — 순수 규칙 · 자료 파일 모양(호 단위·㎡당 공시가격 값 없음) · 화면(평형 칩 공유 · 오피스텔 · 자료 없음 · 금지어)
 * · 처음 탭(거래 없으면 공시가격, a-sidebar) · MCP에 공시가격 추이가 들어가지 않음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ListV2View, preloadListExtras, type ListV2ViewProps } from '../../src/app/v2/list/ListV2';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { closePlan } from '../../src/app/v2/list/planOpen';
import { clearAllState } from '../../src/dev/presets';
import { masterLoader } from '../../src/app/listup/loadListupData';
import { changePct, landPoints, latestOf, pubBands, pubPoints, type PubTrendFile } from '../../src/app/v2/list/pubModel';
import { bandMedians } from '../../scripts/complexes/build-pubprice-trend';
import { TRADE_BANDS } from '../../src/app/v2/list/tradeModel';
import PubTab from '../../src/app/v2/list/PubTab';
import type { DetailTarget } from '../../src/app/v2/list/detailModel';

const LAND = {
  complexes: { 'fx-1': { rep_pnu: '1168010600109060000', pnus: ['1168010600109060000'] }, 'of-1': { rep_pnu: '1168010100108320003', pnus: ['1168010100108320003'] } },
  parcels: {
    '1168010600109060000': [
      { year: 2025, price_per_m2: 31600000 },
      { year: 2026, price_per_m2: 32500000 },
    ],
    '1168010100108320003': [{ year: 2026, price_per_m2: 50000000 }],
  },
};
vi.mock('../../src/data/loadLandPrice', () => ({ landPriceLoader: { load: () => Promise.resolve(LAND), reset: () => {} } }));

const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
const TREND: PubTrendFile = {
  version: 1,
  unit: '원',
  source: '국토교통부 공동주택가격(브이월드) getApartHousingPriceAttr',
  basis: 'median_by_band_min5',
  years: YEARS,
  fetched_years: YEARS,
  complexes: {
    'fx-1': {
      '60~85': [null, null, 1500000000, 1600000000, 1700000000, 1800000000, 1900000000, 2000000000, 2335000000, 2410000000],
      '102~135': [null, null, null, null, null, null, null, null, 3000000000, 3100000000],
    },
  },
};

describe('pubModel 순수 규칙', () => {
  it('변동률 = 전년 대비 소수 첫째 자리 · 값이 없으면 null', () => {
    expect(changePct(2410000000, 2335000000)).toBe(3.2);
    expect(changePct(100, null)).toBeNull();
    expect(changePct(null, 100)).toBeNull();
  });
  it('가장 최근 값 · 전년이 비면 변동률 없음 · 빈 해는 비워 둠', () => {
    const pts = pubPoints(TREND, 'fx-1', '60~85');
    expect(pts).toHaveLength(10);
    expect(pts[0]).toEqual({ year: 2017, value: null });
    expect(latestOf(pts)).toEqual({ year: 2026, value: 2410000000, change: 3.2 });
    expect(latestOf([{ year: 2024, value: 10 }, { year: 2025, value: null }, { year: 2026, value: 12 }])).toEqual({ year: 2026, value: 12, change: null });
    expect(pubBands(TREND, 'fx-1')).toEqual(['60~85', '102~135']);
    expect(pubBands(TREND, 'nope')).toEqual([]);
  });
  it('땅 공시지가 = 대표 필지 하나의 최근 10년(없는 해 null)', () => {
    const l = landPoints(LAND, 'fx-1', 2026);
    expect(l.pnu).toBe('1168010600109060000');
    expect(l.points.map((p) => p.value).slice(-2)).toEqual([31600000, 32500000]);
    expect(latestOf(l.points)!.change).toBe(2.8);
  });
});

describe('build:pubprice-trend 규칙(H-67 기본값 D630)', () => {
  it('칩별 중위값 · 5호 미만 null · 만 원 반올림 · 경계는 실거래가 칩과 같음', () => {
    const u = (m2: number, price: number) => ({ areaM2: m2, price });
    const m = bandMedians([u(84.9, 1000000000), u(84, 1000123456), u(70, 1100000000), u(60, 1200000000), u(61, 900000000), u(85, 2000000000), u(90, 2100000000)]);
    expect(m['60~85']).toBe(1000120000);
    expect(m['85~102']).toBeNull();
    expect(Object.keys(m).every((k) => TRADE_BANDS.some((b) => b.key === k))).toBe(true);
  });
  const file = path.resolve(__dirname, '../../public/data/gangnam/complex-pubprice-trend.json');
  it.skipIf(!fs.existsSync(file))('공개 파일 = 칩별 연도 중위값만(호·동·전용면적·㎡당 값 칸 없음, 값은 만 원 단위 정수)', () => {
    const text = fs.readFileSync(file, 'utf8');
    for (const w of ['dongNm', 'hoNm', 'prvuseAr', 'pblntfPc', 'per_m2', '㎡당', 'min', 'max', 'units']) expect(text, w).not.toContain(`"${w}`);
    const j = JSON.parse(text) as PubTrendFile;
    expect(j.years).toHaveLength(10);
    for (const bands of Object.values(j.complexes))
      for (const [k, arr] of Object.entries(bands)) {
        expect(TRADE_BANDS.some((b) => b.key === k)).toBe(true);
        expect(arr).toHaveLength(10);
        for (const v of arr!) expect(v === null || (Number.isInteger(v) && v % 10000 === 0)).toBe(true);
      }
  });
});

describe('MCP에 공시가격 추이 없음(DS14-B — 넣을지는 DS14-C 뒤 영현 님이 정함)', () => {
  it('MCP 묶음이 공시가격 추이 파일·탭 규칙을 읽지 않음', () => {
    const b = fs.readFileSync(path.resolve(__dirname, '../../api/_lib/mcpBundle.js'), 'utf8');
    expect(b).not.toContain('complex-pubprice-trend');
    expect(b).not.toContain('median_by_band_min5');
  });
});

// ── 화면 ──
const AS_OF = { trades: '2026-11', officetel_trades: '2026-11' };
const DATA = { master: { data_as_of: AS_OF } } as unknown as ListV2ViewProps['data'];
const show = (entry: string, o: Partial<ListV2ViewProps> = {}) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <div data-ui="v2">
        <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={FIXTURE_TODAY} fields={FIXTURE_DETAIL_FIELDS} money={null} data={DATA} noMap viewport="desktop" {...o} />
      </div>
    </MemoryRouter>,
  );
const ORIGIN = {
  by_band: {
    '60~85': { as_of: '2026-11-16', points: [{ contract_date: '2026-10-20', amount_10k_won: 205000, exclusive_area_m2: 84.5, floor: 3, is_cancelled: 0 }], recent: [] },
    '102~135': { points: [{ contract_date: '2026-08-01', amount_10k_won: 300000, exclusive_area_m2: 110, floor: 9, is_cancelled: 0 }] },
  },
};
const BANNED = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정'];

beforeAll(async () => {
  await preloadListExtras();
  await import('../../src/app/v2/list/TradeTab');
  await import('../../src/app/v2/list/PubTab');
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ complexes: [], data_as_of: AS_OF }) } as Response)));
  await masterLoader.load();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  clearAllState();
  localStorage.clear();
  closePlan();
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const body = url.includes('complex-pubprice-trend') ? TREND : url.includes('complex-origin-ids') ? { ids: { 'fx-1': 'apt__fx-1' } } : url.includes('/map/apartments/') ? ORIGIN : null;
      return Promise.resolve({ ok: body !== null, status: body ? 200 : 404, json: () => Promise.resolve(body) } as Response);
    }),
  );
});
afterEach(() => {
  cleanup();
  closePlan();
  vi.unstubAllGlobals();
});

describe('B1 공시가격 탭 화면', () => {
  it('칩 · 중위값 크게 · 전년보다 · 연도 막대(role=img) · 땅 공시지가(㎡당) · 지번 · 금지어 없음', async () => {
    show('/list?type=apt&c=fx-1&d=1&t=pub');
    const t = await screen.findByTestId('v2s-pub-house', {}, { timeout: 3000 });
    expect(within(t).getByTestId('v2s-pub-head').textContent).toBe('60~85㎡ 공시가격(중위)');
    expect(within(t).getByTestId('v2s-pub-value').textContent).toBe('2026년 24억 1,000만 원');
    expect(within(t).getByTestId('v2s-pub-summary').textContent).toContain('전년보다 +3.2%');
    expect(within(t).getByTestId('v2s-pub-chart').getAttribute('role')).toBe('img');
    expect(t.querySelectorAll('.v2s-ybar').length).toBe(8);
    expect((within(t).getByTestId('v2s-pub-band-85~102') as HTMLButtonElement).disabled).toBe(true);
    const land = screen.getByTestId('v2s-pub-land');
    expect(land.textContent).toContain('땅 공시지가 (대치동 906)');
    expect(within(land).getByTestId('v2s-land-value').textContent).toBe('2026년 ㎡당 3,250만 원 · 전년보다 +2.8%');
    const all = screen.getByTestId('v2s-pub').textContent ?? '';
    for (const w of BANNED) expect(all).not.toContain(w);
  });
  it('평형 칩 선택을 실거래가 탭과 같이 씀(공시가격에서 고르면 실거래가도, 실거래가에서 고르면 공시가격도)', async () => {
    show('/list?type=apt&c=fx-1&d=1&t=pub');
    const t = await screen.findByTestId('v2s-pub-house', {}, { timeout: 3000 });
    fireEvent.click(within(t).getByTestId('v2s-pub-band-102~135'));
    await waitFor(() => expect(screen.getByTestId('v2s-pub').getAttribute('data-band')).toBe('102~135'));
    expect(screen.getByTestId('v2s-pub-value').textContent).toBe('2026년 31억 원');
    fireEvent.click(screen.getByTestId('v2s-tab-trade'));
    const tr = await screen.findByTestId('v2s-trade', {}, { timeout: 3000 });
    await within(tr).findByTestId('v2s-bands');
    expect(tr.getAttribute('data-band')).toBe('102~135');
    fireEvent.click(within(tr).getByTestId('v2s-band-60~85'));
    fireEvent.click(screen.getByTestId('v2s-tab-pub'));
    await waitFor(() => expect(screen.getByTestId('v2s-pub').getAttribute('data-band')).toBe('60~85'));
  });
  it('실거래가 탭을 본 뒤면 "같은 평형 최근 거래 중위값" 한 줄(그래프에 겹치지 않음)', async () => {
    show('/list?type=apt&c=fx-1&d=1&t=trade');
    const tr = await screen.findByTestId('v2s-trade', {}, { timeout: 3000 });
    await within(tr).findByTestId('v2s-median');
    fireEvent.click(screen.getByTestId('v2s-tab-pub'));
    expect((await screen.findByTestId('v2s-pub-trade', {}, { timeout: 3000 })).textContent).toBe('같은 평형 최근 거래 중위값 20억 5,000만 원');
    expect(screen.getByTestId('v2s-pub-chart').querySelectorAll('circle').length).toBe(0);
  });
});

const target = (cx: string, type: 'apt' | 'officetel'): DetailTarget =>
  ({ kind: 'master', row: { cx_id: cx, url_id: cx, name: '[가상] 단지', type, dong_name: '역삼동', approved_year: 2010, retired: false } }) as unknown as DetailTarget;

describe('B1 오피스텔 · 자료 없음', () => {
  it('오피스텔 = 땅 공시지가 + 국세청 기준시가 한 줄(.go.kr 원문) · 칩 없음', async () => {
    render(
      <div data-ui="v2">
        <PubTab target={target('of-1', 'officetel')} />
      </div>,
    );
    const o = await screen.findByTestId('v2s-pub-officetel', {}, { timeout: 3000 });
    expect(o.textContent).toContain('오피스텔은 국세청 기준시가가 적용돼요.');
    expect(o.querySelector('a')!.getAttribute('href')).toMatch(/^https:\/\/www\.hometax\.go\.kr/);
    expect(screen.queryByTestId('v2s-pub-house')).toBeNull();
    expect(screen.getByTestId('v2s-land-value').textContent).toContain('㎡당 5,000만 원');
  });
  it('자료가 하나도 없으면 "공시가격 자료를 찾지 못했어요" + 열람 사이트 원문 ↗', async () => {
    render(
      <div data-ui="v2">
        <PubTab target={target('none', 'apt')} />
      </div>,
    );
    const n = await screen.findByTestId('v2s-pub-none', {}, { timeout: 3000 });
    expect(n.textContent).toContain('공시가격 자료를 찾지 못했어요.');
    const a = n.querySelector('a')!;
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('href')).toBe('https://www.realtyprice.kr');
  });
});
