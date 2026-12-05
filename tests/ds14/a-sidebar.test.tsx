/**
 * DS14-A 단지 오른쪽 사이드바(D616·D617·D620) · 실거래가 탭(D618·D619·D621) · 확인 요청 머리줄(D624).
 * 가상 자료만(실제 사람 값 아님). 받기(fetch)는 가짜 응답.
 */
import { useEffect } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ListV2View, preloadListExtras, type ListV2ViewProps } from '../../src/app/v2/list/ListV2';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { openPlan, closePlan } from '../../src/app/v2/list/planOpen';
import { addMonths, bandLabel, bandOfM2, countsForMedian, factPoints, firstBand, inPeriod, mergeTrades, monthRows, summaryOf, type OriginFile, type TradePt } from '../../src/app/v2/list/tradeModel';
import { complexHeadLine, hasTradeIn3m, initialSideTab, NO_RECENT_TRADE, SIDE_COPY, tradesAsOf } from '../../src/app/v2/list/sideRules';
import { priceView } from '../../src/app/v2/list/priceView';
import { clearAllState } from '../../src/dev/presets';
import type { MasterRow } from '../../src/data/complexMaster';
import { masterLoader } from '../../src/app/listup/loadListupData';

const seen = { loc: '' };
function Loc() {
  const l = useLocation();
  useEffect(() => {
    seen.loc = l.search;
  }, [l.search]);
  return null;
}
const AS_OF = { trades: '2026-11', officetel_trades: '2026-11' };
const DATA = { master: { data_as_of: AS_OF } } as unknown as ListV2ViewProps['data'];
function show(entry: string, o: Partial<ListV2ViewProps> = {}) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <div data-ui="v2">
        <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={FIXTURE_TODAY} fields={FIXTURE_DETAIL_FIELDS} money={null} data={null} noMap {...o} />
      </div>
      <Loc />
    </MemoryRouter>,
  );
}

const pt = (d: string, p: number, m2 = 84.5, o: Partial<TradePt> = {}): TradePt => ({ d, p, m2, floor: 5, cancelled: false, deal: 'broker', ...o });

// 가짜 실거래(원본 지도 단지 파일 모양 + 사실 파일 36개월 점)
const ORIGIN: OriginFile = {
  by_band: {
    '60~85': {
      as_of: '2026-11-16',
      points: [
        { contract_date: '2026-10-20', amount_10k_won: 200000, exclusive_area_m2: 84.5, floor: 3, is_cancelled: 0 },
        { contract_date: '2026-10-10', amount_10k_won: 900000, exclusive_area_m2: 84.5, floor: 4, is_cancelled: 1 },
        { contract_date: '2026-09-05', amount_10k_won: 210000, exclusive_area_m2: 84.5, floor: 7, is_cancelled: 0 },
        { contract_date: '2026-09-01', amount_10k_won: 100000, exclusive_area_m2: 84.5, floor: 1, is_cancelled: 0 },
        { contract_date: '2026-06-01', amount_10k_won: 190000, exclusive_area_m2: 84.5, floor: 2, is_cancelled: 0 },
        { contract_date: '2018-03-01', amount_10k_won: 90000, exclusive_area_m2: 84.5, floor: 2, is_cancelled: 0 },
      ],
      recent: [],
    },
    '102~135': { points: [{ contract_date: '2026-08-01', amount_10k_won: 300000, exclusive_area_m2: 110, floor: 9, is_cancelled: 0 }] },
  },
};
const FACTS = {
  facts: [
    { id: 'trade.30.points_36m', value: [['2026-11-03', 205000, 84.5, 6, 0], ['2026-09-01', 100000, 84.5, 1, 1], ['2026-09-05', 210000, 84.5, 7, 0]] },
  ],
};

describe('tradeModel 순수 규칙', () => {
  it('구간 경계 = 옛 /pro와 같음(아래 포함 · 위 미포함) · 칩 글에 평', () => {
    expect([59.99, 60, 84.99, 85, 101.99, 102, 134.98, 135, 200].map(bandOfM2)).toEqual(['~60', '60~85', '60~85', '85~102', '85~102', '102~135', '102~135', '135~', '135~']);
    expect(bandLabel('85~102')).toBe('85~102㎡ (25~30평)');
    expect(bandLabel('~60')).toBe('~60㎡ (~18평)');
    expect(bandLabel('135~')).toBe('135㎡~ (40평~)');
  });
  it('D627 글 검사 밖 자리(탭 이름·평형 칩)는 지시서 모양 그대로 · 금지어 없음', () => {
    const words = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정'];
    const texts = [...Object.values(SIDE_COPY.tabs), ...(['~60', '60~85', '85~102', '102~135', '135~'] as const).map((b) => bandLabel(b))];
    for (const t of texts) for (const w of words) expect(t, w).not.toContain(w);
    for (const b of ['~60', '60~85', '85~102', '102~135', '135~'] as const) expect(bandLabel(b)).toMatch(/㎡.* \(.*평.*\)$/);
  });
  it('원본 + 사실 파일 합치기: 직거래 표시는 사실 파일, 원본 끝보다 늦은 거래는 더함, 해제 유지', () => {
    const l = mergeTrades(ORIGIN, factPoints(FACTS));
    expect(l[0]).toMatchObject({ d: '2026-11-03', p: 205000, deal: 'broker' });
    expect(l.find((t) => t.d === '2026-09-01')!.deal).toBe('direct');
    expect(l.find((t) => t.p === 900000)!.cancelled).toBe(true);
    expect(l.find((t) => t.d === '2018-03-01')!.deal).toBeNull();
    // 사실 파일만(연결 없는 단지)
    expect(mergeTrades(null, factPoints(FACTS)).every((t) => !t.cancelled)).toBe(true);
  });
  it('해제·직거래는 중위값에 안 들어감 — 월 중위값·3개월 요약', () => {
    const l = mergeTrades(ORIGIN, factPoints(FACTS)).filter((t) => bandOfM2(t.m2) === '60~85');
    expect(l.filter(countsForMedian).some((t) => t.cancelled || t.deal === 'direct')).toBe(false);
    const oct = monthRows(l, '2026-11', '2026-09').find((r) => r.ym === '2026-10')!;
    expect(oct).toEqual({ ym: '2026-10', n: 1, med: 200000 });
    const s = summaryOf(l, '2026-11');
    // 9~11월: 210000 · 200000 · 205000(해제 900000·직거래 100000 뺌) → 205000, 앞 3개월(6~8월) 190000
    expect(s).toEqual({ kind: 'ok', med: 205000, n: 3, change: 7.9 });
  });
  it('3개월 거래가 없으면 마지막 거래', () => {
    const s = summaryOf([pt('2025-01-02', 100000)], '2026-11');
    expect(s.kind).toBe('none');
    expect(s.kind === 'none' && s.last?.d).toBe('2025-01-02');
  });
  it('처음 구간 = 거래가 가장 많은 구간 · 기간 1년·3년·전체', () => {
    expect(firstBand([pt('2026-01-01', 1, 110), pt('2026-01-02', 1, 84), pt('2026-01-03', 1, 84)])).toBe('60~85');
    // 기준 달 포함 12개월 = 2025-12부터, 36개월 = 2023-12부터
    const l = [pt('2026-10-01', 1), pt('2025-12-01', 1), pt('2023-12-01', 1), pt('2016-01-01', 1)];
    expect(inPeriod(l, '1y', '2026-11').length).toBe(2);
    expect(inPeriod(l, '3y', '2026-11').length).toBe(3);
    expect(inPeriod(l, 'all', '2026-11').length).toBe(4);
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});

describe('sideRules — 처음 탭 · 확인 요청 머리줄', () => {
  const row = (d: string) => ({ ...FIXTURE_ROWS.get('fx-1')!, summary: { ...FIXTURE_ROWS.get('fx-1')!.summary, trade_recent: { '30': { d, p: 172000, m2: 84.9, n: 1 } } } }) as MasterRow;
  it('최근 3개월(기준 달 포함) 거래 → 요약, 없으면 실거래가(DS14-B 전), 기준 달을 모르면 요약', () => {
    expect(tradesAsOf(AS_OF, 'apt')).toBe('2026-11');
    expect(hasTradeIn3m(row('2026-09-01'), '2026-11')).toBe(true);
    expect(hasTradeIn3m(row('2026-08-31'), '2026-11')).toBe(false);
    expect(initialSideTab(row('2026-10-12'), '2026-11')).toBe('sum');
    expect(initialSideTab(row('2026-07-01'), '2026-11')).toBe('pub');
    expect(initialSideTab(row('2026-07-01'), null)).toBe('sum');
  });
  it('머리줄 가격 = 요약 탭과 같은 priceView 첫 줄, 3개월 거래 없으면 "최근 거래 없음"', () => {
    const r = row('2026-10-12');
    expect(complexHeadLine(r, ['30'], '2026-11')).toEqual({ dong: r.dong_name, price: priceView(r, ['30']).main });
    expect(complexHeadLine(row('2026-05-01'), ['30'], '2026-11').price).toBe(NO_RECENT_TRADE);
  });
});

beforeAll(async () => {
  await preloadListExtras();
  await import('../../src/app/v2/list/TradeTab');
  // 사이드바는 이미 받은 단지 마스터의 자료 기준 달을 읽음(목록이 받아 둔 캐시) — 시험은 가짜 마스터 머리만 한 번 받음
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
      const body = url.includes('complex-origin-ids') ? { ids: { 'fx-1': 'apt__fx-1' } } : url.includes('/map/apartments/') ? ORIGIN : url.includes('complex-facts') ? FACTS : null;
      return Promise.resolve({ ok: body !== null, status: body ? 200 : 404, json: () => Promise.resolve(body) } as Response);
    }),
  );
});
afterEach(() => {
  cleanup();
  closePlan();
  vi.unstubAllGlobals();
});

describe('A1 사이드바 틀', () => {
  it('누르기 전에는 없음 · 데스크톱에서 목록 카드를 누르면 오른쪽에 열림(목록은 그대로) · ✕로 닫힘', async () => {
    show('/list?type=apt', { viewport: 'desktop' });
    expect(screen.queryByTestId('v2-sidebar')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '[가상] 단지 1' }));
    expect(seen.loc).toBe('?type=apt&c=fx-1&d=1');
    const s = await screen.findByTestId('v2-sidebar');
    expect(s.className).toContain('v2pp--desk');
    expect(screen.getByTestId('v2l-panel')).toBeTruthy();
    // 최근 3개월 거래가 있는 단지 → 요약 탭(옛 상세 내용)
    expect(s.getAttribute('data-tab')).toBe('sum');
    expect(await within(s).findByTestId('v2-detail')).toBeTruthy();
    fireEvent.click(within(s).getByTestId('v2s-close'));
    await waitFor(() => expect(screen.queryByTestId('v2-sidebar')).toBeNull());
  });
  it('다른 단지를 누르면 내용만 바뀜 · Esc로 닫힘', async () => {
    show('/list?type=apt&c=fx-1&d=1', { viewport: 'desktop' });
    expect((await screen.findByTestId('v2-sidebar')).getAttribute('data-cx')).toBe('fx-1');
    fireEvent.click(screen.getByRole('button', { name: '[가상] 단지 3' }));
    await waitFor(() => expect(screen.getByTestId('v2-sidebar').getAttribute('data-cx')).toBe('fx-3'));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await waitFor(() => expect(screen.queryByTestId('v2-sidebar')).toBeNull());
  });
  it('개발 구역을 누르면(openPlan) 같은 자리에 개발 계획 패널, 단지 사이드바는 닫힘', async () => {
    show('/list?type=apt&c=fx-1&d=1', { viewport: 'desktop' });
    await screen.findByTestId('v2-sidebar');
    act(() => openPlan('fx-plan'));
    await waitFor(() => expect(screen.queryByTestId('v2-sidebar')).toBeNull());
    expect(await screen.findByTestId('v2-plan-panel')).toBeTruthy();
  });
  it('좁은 창 = 아래 시트(손잡이) · 탭 tablist와 화살표 이동 · 탭은 주소에(돈 값 없음)', async () => {
    show('/list?type=apt&c=fx-1&d=1', { viewport: 'mobile', data: DATA });
    const s = await screen.findByTestId('v2-sidebar');
    expect(s.className).toContain('v2pp--mob');
    expect(within(s).getByTestId('v2s-handle')).toBeTruthy();
    const list = within(s).getByRole('tablist');
    const tabs = within(list).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['요약', '실거래가', '공시가격']);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    await waitFor(() => expect(within(s).getByTestId('v2s-tab-trade').getAttribute('aria-selected')).toBe('true'));
    expect(seen.loc).toContain('t=trade');
    expect(seen.loc).not.toMatch(/cash|억|만/);
    fireEvent.click(within(s).getByTestId('v2s-tab-pub'));
    expect(await within(s).findByTestId('v2s-pub', {}, { timeout: 3000 })).toBeTruthy();
    // 사람이 고른 탭에는 "먼저 보여 드려요" 줄이 없음
    expect(within(s).queryByTestId('v2s-first-pub')).toBeNull();
  });
  it('처음 탭(DS14-B B2 D631): 최근 3개월 거래가 없으면 공시가격 + 탭 위 한 줄', async () => {
    show('/list?type=apt&c=fx-5&d=1', { viewport: 'desktop', data: DATA });
    const s = await screen.findByTestId('v2-sidebar');
    expect(s.getAttribute('data-tab')).toBe('pub');
    expect(within(s).getByTestId('v2s-first-pub').textContent).toBe('최근 3개월 거래가 없어서 공시가격을 먼저 보여 드려요.');
  });
});

describe('늦게 받기(첫 묶음에 넣지 않음)', () => {
  it('목록은 사이드바를, 사이드바는 실거래가 탭·요약 덩어리를 늦게 받음 · 확인 요청은 사이드바를 가져오지 않음', async () => {
    const fs = await import('node:fs');
    const read = (p: string) => fs.readFileSync(p, 'utf8');
    const list = read('src/app/v2/list/ListV2.tsx');
    expect(list).toContain("lazy(() => import('./ComplexSidebar'))");
    expect(list).not.toMatch(/^import .*from '\.\/(ComplexSidebar|TradeTab|SidePanel|tradeModel)'/m);
    const side = read('src/app/v2/list/ComplexSidebar.tsx');
    expect(side).toContain("lazy(() => import('./TradeTab'))");
    expect(side).not.toMatch(/^import [^t].*from '\.\/(ListDetail|TradeTab|tradeModel)'/m);
    expect(read('src/app/v2/req/CheckNewV2.tsx')).not.toMatch(/ComplexSidebar|TradeTab/);
  });
});

describe('A2 실거래가 탭', () => {
  it('평형 칩(거래 없는 구간은 누를 수 없음) · 요약 · 그래프(role=img) · 해제 줄 · 칩을 바꾸면 값이 바뀜', async () => {
    show('/list?type=apt&c=fx-1&d=1&t=trade', { viewport: 'desktop', data: DATA });
    const t = await screen.findByTestId('v2s-trade', {}, { timeout: 3000 });
    await within(t).findByTestId('v2s-bands');
    expect(t.getAttribute('data-band')).toBe('60~85');
    expect((within(t).getByTestId('v2s-band-85~102') as HTMLButtonElement).disabled).toBe(true);
    expect(within(t).getByTestId('v2s-median').textContent).toBe('20억 5,000만 원');
    expect(within(t).getByTestId('v2s-summary').textContent).toContain('전 3개월보다 +7.9%');
    expect(within(t).getByTestId('v2s-chart-svg').getAttribute('role')).toBe('img');
    expect(t.querySelectorAll('[data-kind="cancel"]').length).toBe(1);
    expect(t.querySelectorAll('[data-kind="direct"]').length).toBe(1);
    const cancelRow = within(t).getAllByTestId('v2s-row').find((r) => r.getAttribute('data-cancelled') === '1')!;
    expect(cancelRow.textContent).toContain('해제');
    fireEvent.click(within(t).getByTestId('v2s-band-102~135'));
    await waitFor(() => expect(t.getAttribute('data-band')).toBe('102~135'));
    expect(within(t).getByTestId('v2s-summary').textContent).toContain('최근 3개월 거래가 없어요');
    expect(within(t).getAllByTestId('v2s-row').length).toBe(1);
    fireEvent.click(within(t).getByTestId('v2s-period-all'));
    expect(t.getAttribute('data-period')).toBe('all');
  });
  it('좁은 창은 표 대신 카드 목록', async () => {
    show('/list?type=apt&c=fx-1&d=1&t=trade', { viewport: 'mobile', data: DATA });
    const t = await screen.findByTestId('v2s-trade', {}, { timeout: 3000 });
    await within(t).findByTestId('v2s-cards');
    expect(within(t).queryByTestId('v2s-table')).toBeNull();
    // B-pre(D629) 카드에는 표 머리가 없어 '최근 거래' 제목 옆에 ⓘ
    fireEvent.click(within(within(t).getByTestId('v2s-area-help')).getByRole('button'));
    expect(within(t).getByTestId('v2s-area-help').textContent).toContain('전용면적이에요.');
  });
  it('B-pre(D629) 표 머리 \'면적\' 옆 ⓘ = "전용면적이에요."', async () => {
    show('/list?type=apt&c=fx-1&d=1&t=trade', { viewport: 'desktop', data: DATA });
    const t = await screen.findByTestId('v2s-trade', {}, { timeout: 3000 });
    const th = (await within(t).findByTestId('v2s-table')).querySelectorAll('th')[1]!;
    expect(th.textContent).toContain('면적');
    fireEvent.click(within(th).getByRole('button'));
    expect(th.textContent).toContain('전용면적이에요.');
    expect(th.textContent).toContain('평수는 전용면적 기준이에요.');
  });
  it('금지어(걸어서·도보·추천·점수·순위 등)가 사이드바에 없음', async () => {
    show('/list?type=apt&c=fx-1&d=1&t=trade', { viewport: 'desktop', data: DATA });
    const t = await screen.findByTestId('v2s-trade', {}, { timeout: 3000 });
    await within(t).findByTestId('v2s-bands');
    const all = screen.getByTestId('v2-sidebar').textContent ?? '';
    for (const w of ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정']) expect(all).not.toContain(w);
  });
});
