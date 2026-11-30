/**
 * P43 C 왼쪽 '관심' 탭: 탭 순서(동별 → 관심 → 사업·고시 → 레이어), 비었을 때 두 줄 안내(단추 없음),
 * StatTile = selectComplexFitMap 그대로, 정렬 [담은 순 | 가나다], 줄 누르기 → 선택·지도 이동·다른 동 범위면 그 동, 빼기 → 10초 되돌리기,
 * 빨강·회색도 목록에 남음, 자료에서 사라진 단지 줄, 글자 예산(비었을 때 80·목록 120).
 * 기준 시나리오(관심 단지 2곳: 강남자곡힐스테이트아파트 · 은마)로 대시보드 화면 전체를 그린다(지도 그림만 가짜).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { applyPresetState, presetById } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useAnalysisStore } from '../src/store/analysis';
import { useFitStore, selectComplexFitMap } from '../src/lib/fitStore';
import { DASH_LEFT_TABS, DASH_TAB_LABEL } from '../src/lib/dashCopy';
import { INTEREST_COPY, sortInterest } from '../src/lib/interestCopy';
import { INTEREST_TAB_EMPTY_MAX, TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { measureTextBudget } from '../scripts/review/text-budget';
import { restoreFavoriteIn, removeFavoriteFrom, type Favorite } from '../src/store/favorites';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], interestOnly: false, brokerDots: [] });
  useMapStore.setState({ selected: null, panelTab: 'dong' });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openDashboard(withFavorites = true) {
  const st = presetById('baseline').build();
  applyPresetState(withFavorites ? st : { ...st, favorites: [] });
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/pro'] });
  render(<RouterProvider router={r} />);
  await waitFor(() => expect(useAppLayer.getState().points.length).toBeGreaterThan(100), { timeout: 20_000 });
  await waitFor(() => expect(useFitStore.getState().fit).not.toBeNull(), { timeout: 20_000 });
  fireEvent.click(await screen.findByTestId('left-tab-favorites'));
  return st;
}

describe('P43 C 관심 탭', () => {
  it('탭 순서 동별 → 관심 → 사업·고시 → 레이어, 이름 "관심"', () => {
    expect(DASH_LEFT_TABS).toEqual(['dong', 'favorites', 'projects', 'layers']);
    expect(DASH_TAB_LABEL.favorites).toBe('관심');
  });

  it('비었을 때: 두 줄 안내만(단추 없음), 글자 예산 80자 이하', async () => {
    await openDashboard(false);
    const tab = await screen.findByTestId('interest-tab', {}, { timeout: 10_000 });
    expect(tab.dataset.state).toBe('empty');
    expect(tab.textContent).toContain(INTEREST_COPY.empty1);
    expect(tab.textContent).toContain(INTEREST_COPY.empty2);
    expect(within(tab).queryAllByRole('button')).toHaveLength(0);
    const m = measureTextBudget(document).find((x) => x.area === 'interest-tab')!;
    expect(m.chars - m.nameChars).toBeLessThanOrEqual(INTEREST_TAB_EMPTY_MAX);
  });

  it('있을 때: StatTile = selectComplexFitMap, 줄 2개(빨강·회색도 남음), 글자 예산 120자 이하', async () => {
    const st = await openDashboard();
    const tab = await screen.findByTestId('interest-tab', {}, { timeout: 10_000 });
    expect(tab.dataset.state).toBe('list');
    const ids = st.favorites.filter((f) => f.kind !== 'parcel').map((f) => f.id);
    const fit = selectComplexFitMap(useFitStore.getState());
    const green = ids.filter((id) => fit[id]?.status === 'green').length;
    const yellow = ids.filter((id) => fit[id]?.status === 'yellow').length;
    expect(screen.getByTestId('interest-tile-total-value').textContent).toBe(String(ids.length));
    expect(screen.getByTestId('interest-tile-green-value').textContent).toBe(String(green));
    expect(screen.getByTestId('interest-tile-yellow-value').textContent).toBe(String(yellow));
    const rows = screen.getAllByTestId('interest-row');
    expect(rows.map((r) => r.dataset.id).sort()).toEqual([...ids].sort());
    // 은마는 기준 시나리오에서 조건 밖(빨강)이지만 목록에 있다
    const reds = rows.filter((r) => r.dataset.status === 'red' || r.dataset.status === 'gray');
    expect(reds.length).toBeGreaterThan(0);
    await new Promise((res) => setTimeout(res, 50));
    const m = measureTextBudget(document).find((x) => x.area === 'interest-tab')!;
    expect(m.chars - m.nameChars).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['interest-tab']!);
  });

  it('정렬: 담은 순(기본) · 가나다, 점수·순위 없음', async () => {
    await openDashboard();
    await screen.findByTestId('interest-list', {}, { timeout: 10_000 });
    expect(screen.getByTestId('interest-sort-added').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('interest-sort-name'));
    const names = screen.getAllByTestId('interest-row').map((r) => r.querySelector('[data-role="name"]')!.textContent!);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ko')));
    expect(document.body.textContent).not.toMatch(/순위|추천|인기|점수/);
    // 순수 함수: 담은 시각 → order
    const f = (id: string, at: string, order: number): Favorite => ({ key: `complex:${id}`, kind: 'complex', id, bjd_code: '1168010100', added_at: at, order });
    const rows = [
      { fav: f('b', '2026-11-02', 0), name: '나' },
      { fav: f('a', '2026-11-01', 1), name: null },
      { fav: f('c', '2026-11-01', 2), name: '가' },
    ];
    expect(sortInterest(rows, 'added').map((r) => r.fav.id)).toEqual(['a', 'c', 'b']);
    expect(sortInterest(rows, 'name').map((r) => r.fav.id)).toEqual(['c', 'b', 'a']);
  });

  it('줄 누르기 → 그 단지 선택 + 지도 이동, 다른 동 범위면 그 동으로', async () => {
    const st = await openDashboard();
    await screen.findByTestId('interest-list', {}, { timeout: 10_000 });
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    const p = useAppLayer.getState().points.find((x) => x.complexId === fav.id)!;
    const other = useAppLayer.getState().dongs.find((d) => d.bjd_code !== p.bjd)!.bjd_code;
    act(() => useAppLayer.setState({ bjd: other }));
    const req = vi.spyOn(useMapStore.getState(), 'requestView');
    fireEvent.click(screen.getByTestId(`interest-open-${fav.id}`));
    expect(useAppLayer.getState().bjd).toBe(p.bjd);
    const sel = useMapStore.getState().selected!;
    expect(sel.id === fav.id || p.originId?.endsWith(sel.id)).toBe(true);
    // P48 D130 관심 탭 줄도 단지 고르는 길 하나(focusComplex) — 줌 15 → 17
    expect(req).toHaveBeenCalledWith(expect.objectContaining({ type: 'point', minZoom: 17 }));
  });

  it('[⋯] 관심에서 빼기 → 10초 되돌리기(자리·담은 시각 그대로)', async () => {
    const st = await openDashboard();
    await screen.findByTestId('interest-list', {}, { timeout: 10_000 });
    const before = useAnalysisStore.getState().favorites;
    const first = screen.getAllByTestId('interest-row')[0]!;
    fireEvent.click(within(first).getByTestId('interest-menu'));
    fireEvent.click(screen.getByTestId('interest-remove'));
    expect(useAnalysisStore.getState().favorites.length).toBe(before.length - 1);
    expect(screen.getByTestId('interest-undo').textContent).toContain(INTEREST_COPY.removed);
    fireEvent.click(screen.getByTestId('interest-undo-btn'));
    expect(useAnalysisStore.getState().favorites).toEqual(before);
    void st;
    // 순수: 되돌리기는 같은 자리
    const removed = before[0]!;
    expect(restoreFavoriteIn(removeFavoriteFrom(before, removed.key), removed)).toEqual(before);
  });

  it('자료에서 사라진 단지: "자료에서 찾을 수 없어요" + [빼기]만', async () => {
    const st = presetById('baseline').build();
    const ghost: Favorite = { key: 'complex:kapt:GHOST0000', kind: 'complex', id: 'kapt:GHOST0000', bjd_code: '1168010100', added_at: '2026-11-01T00:00:00.000Z', order: 9 };
    applyPresetState({ ...st, favorites: [...st.favorites, ghost] });
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/pro'] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(useAppLayer.getState().points.length).toBeGreaterThan(100), { timeout: 20_000 });
    fireEvent.click(await screen.findByTestId('left-tab-favorites'));
    const row = await waitFor(() => {
      const x = document.querySelector('[data-testid="interest-row"][data-missing="1"]');
      expect(x).not.toBeNull();
      return x as HTMLElement;
    }, { timeout: 15_000 });
    expect(row.textContent).toContain(INTEREST_COPY.missing);
    expect(within(row).queryByTestId('interest-menu')).toBeNull();
    fireEvent.click(within(row).getByTestId('interest-missing-remove'));
    expect(useAnalysisStore.getState().favorites.some((f) => f.id === ghost.id)).toBe(false);
  });
});
