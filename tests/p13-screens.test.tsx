/**
 * P13 S13 동네 지도 화면(실제 public/data, 지도 그리기는 가짜 MapView — jsdom에는 WebGL이 없다).
 * - '이 동' 요약 숫자 = S12 같은 동 행
 * - 진입: ?bjd → 저장된 동 → S12 맨 위 동, 동 칩 14개, URL에는 bjd(+지도 값)만
 * - 원본 TopBar·타임라인·'상태' 탭이 없다, 좌측 탭 이 동·레이어·사업·고시
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetAllDataCaches } from '../src/data/resetData';
import { emptySections, pickSections, useAnalysisStore, type AnalysisSections } from '../src/store/analysis';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { REGION_ONLY_GANGNAM } from '../src/pages/analyze/S01ConditionsPage';
import { RANGE_ALL_TRADES_NOTE } from '../src/lib/rentRangeView';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const DATA = path.resolve(__dirname, '../public/data');
const read = (...p: string[]) => fs.readFileSync(path.join(DATA, ...p), 'utf8');
const files: Record<string, string> = { '/data/rules.json': read('rules.json'), '/data/rates.json': read('rates.json'), '/data/regulations.json': read('regulations.json') };
for (const k of ['mortgage', 'credit', 'deposit', 'savings']) files[`/data/products/${k}.json`] = read('products', `${k}.json`);
for (const k of ['rent-compare', 'complexes', 'index', 'estimates', 'gosi', 'trades', 'officetels', 'officetels-complexes', 'officetel-estimates', 'officetel-rent-compare', 'rent-ranges'])
  files[`/data/gangnam/${k}.json`] = read('gangnam', `${k}.json`);
for (const k of ['layers/apartments.geojson', 'base/bjd.geojson', 'manifest.json', 'notices.json', 'projects.json', 'feed.json', 'SNAPSHOT.json', 'snapshot-summary.json'])
  files[`/data/map/${k}`] = read('map', ...k.split('/'));

let requested: string[] = [];
beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null });
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      requested.push(String(url));
      const body = files[String(url)];
      return body === undefined
        ? new Response('not found', { status: 404 })
        : new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderAt = (at: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  render(<RouterProvider router={router} />);
  return router;
};
const setAll = (s: AnalysisSections) => useAnalysisStore.setState({ ...pickSections(s) });
const CASH = (man: number, p: Partial<AnalysisSections> = {}): AnalysisSections => ({
  ...emptySections(),
  funding: { cashMan: man, disposableAssetsMan: 0, loanChoice: 'none' },
  ...p,
});
const APGUJEONG = '1168011000';
const firstNum = (t: string | null) => Number(/(\d+)/.exec(t ?? '')?.[1]);

describe('P13 S13 동네 지도', () => {
  it("'이 동' 요약 숫자가 S12 같은 동 행과 같다(조건 맞는 수·추정 시세 중앙값)", async () => {
    setAll({ ...CASH(350000), regions: { matchesOnly: false } });
    renderAt('/analyze/regions');
    const t = await screen.findByTestId('regions-table', {}, { timeout: 8000 });
    const row = within(t).getAllByTestId('region-row').find((r) => r.getAttribute('data-bjd') === APGUJEONG)!;
    const s12Matches = firstNum(row.querySelector('td[data-col="matches"]')!.textContent);
    const s12Median = row.querySelector('td[data-col="median_price"]')!.textContent!;
    cleanup();

    renderAt(`/analyze/map?bjd=${APGUJEONG}`);
    const panel = await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    expect(panel).toHaveTextContent('압구정동');
    const sum = within(panel).getByTestId('dong-summary-apartment');
    expect(firstNum(within(sum).getByTestId('dong-matches').textContent)).toBe(s12Matches);
    const median = within(sum).getByTestId('dong-median').textContent!.replace(/ \(\d+곳\)$/, '');
    expect(s12Median).toContain(median);
    expect(within(panel).getByTestId('dong-rent-ranges')).toBeInTheDocument();
  });

  it('사이드바로 들어오면 저장된 동, 없으면 S12 맨 위 동 → URL에는 bjd만', async () => {
    setAll({ ...CASH(350000), map: { bjd: '1168011400' } });
    const r1 = renderAt('/analyze/map');
    await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    expect(useAppLayer.getState().bjd).toBe('1168011400');
    expect(r1.state.location.search).toBe('');
    cleanup();

    setAll(CASH(350000));
    renderAt('/analyze/map');
    await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    const b = useAppLayer.getState().bjd;
    expect(b).toMatch(/^11680\d{5}$/);
    expect(useAnalysisStore.getState().map.bjd).toBe(b);
  });

  it('동 칩 14개, 누르면 store map.bjd가 바뀐다', async () => {
    setAll(CASH(350000));
    renderAt(`/analyze/map?bjd=${APGUJEONG}`);
    const chips = await screen.findByTestId('dong-chips', {}, { timeout: 8000 });
    await waitFor(() => expect(within(chips).getAllByRole('button')).toHaveLength(14));
    expect(within(chips).getByRole('button', { name: '압구정동' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(chips).getByRole('button', { name: '일원동' }));
    await waitFor(() => expect(useAnalysisStore.getState().map.bjd).toBe('1168011400'));
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe('1168011400'));
  });

  it('원본 TopBar·타임라인·상태 탭이 없고, 좌측 탭은 이 동·즐겨찾기(P14)·레이어·사업·고시', async () => {
    setAll(CASH(350000));
    renderAt(`/analyze/map?bjd=${APGUJEONG}`);
    await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    for (const id of ['legacy-lookup', 'settings-open', 'notice-chips', 'timeline', 'left-tab-status', 'left-tab-feed'])
      expect(screen.queryByTestId(id)).toBeNull();
    const tabs = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(tabs).toEqual(['이 동', '즐겨찾기', '레이어', '사업', '고시']);
    fireEvent.click(screen.getByTestId('left-tab-notices'));
    expect(await screen.findByTestId('notice-list')).toBeInTheDocument();
    // 원문 쪽 이미지 링크는 없다
    expect(document.querySelector('a[href^="/pages/"]')).toBeNull();
    // P30: 서울 전역 규제 3건은 regulations.yaml 문구(규제 요약)로 보이고, 자료 파일 제목("21개 구 신규")은 보이지 않는다
    await waitFor(() => expect(screen.getByTestId('notice-list').querySelectorAll('[data-testid="regulation-summary"]').length).toBe(3), { timeout: 8000 });
    expect(screen.getByTestId('notice-list').textContent).not.toMatch(/21개 구 신규/);
    // 같은 출처 /data/만 불러왔다(배경 키 /api/map-config는 지도(가짜)에서만)
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });

  it('?sel=cx:{원본과 이어진 단지}로 들어오면 원본 인스펙터(apt)로 바꾼다, URL 키는 허용 목록만', async () => {
    setAll(CASH(350000));
    renderAt(`/analyze/map?bjd=${APGUJEONG}&sel=cx:aptseq:11680-384&cash=987654`);
    await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    await waitFor(() => expect(useMapStore.getState().selected?.kind).toBe('apt'));
    // 지도 store는 허용 키만 읽는다(cash는 무시)
    expect(Object.keys(useMapStore.getState())).not.toContain('cash');
  });
});

describe('P13 E', () => {
  it('S01: 강남구 밖 자치구 칩 옆 안내, 기준치 상자 기준 문구 끝', async () => {
    setAll({ ...emptySections(), conditions: { regions: ['11680'] }, listing: { assetTypes: ['apartment'], use: 'jeonse' } });
    renderAt('/analyze/conditions');
    expect(await screen.findByTestId('region-only-gangnam', {}, { timeout: 8000 })).toHaveTextContent(REGION_ONLY_GANGNAM);
    expect(await screen.findByTestId('rent-baseline-basis', {}, { timeout: 8000 })).toHaveTextContent(RANGE_ALL_TRADES_NOTE);
  }, 15000);
});
