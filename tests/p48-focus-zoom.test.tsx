/**
 * P48 D130 단지 고르기: 다섯 길(지도 핀·동 목록 단지 줄·조건 맞춤순 줄·관심 탭 줄·검색 결과)이 모두 focusComplex, 줌 17·보이는 영역 가운데,
 * 이미 17보다 크면 줌 유지, 3D 기울기 유지, 다른 동이면 범위 먼저, 움직임 줄이기면 바로(0ms).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FOCUS_ZOOM, focusComplex, lastFocusFrom } from '../src/features/map/state/focusComplex';
import { openInterest } from '../src/features/interest/interestNav';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer, selectionFor, type AppPoint } from '../src/features/map/state/appLayer';
import { pointOffset } from '../src/features/map/map/insets';
import { motionMs } from '../src/features/map/ui/motion';
import { focusFromSearch, setSearchFocusHandler } from '../src/lib/mapFocusBridge';
import MapLink from '../src/components/MapLink';
import { CoverageView } from '../src/features/map/panel/CoverageView';
import { DashModeContext } from '../src/lib/dashMode';
import { useFitStore } from '../src/lib/fitStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { resetCoverageShown } from '../src/features/map/panel/coverageShown';
import type { FitAll, FitResult } from '../src/engine/fit';
import { act, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { applyPresetState, presetById } from '../src/dev/presets';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { useAutoLayerState } from '../src/lib/autoLayerSession';

const D1 = '1168010100';
const D2 = '1168010300';
const pt = (id: string, bjd: string, originId: string | null = null): AppPoint =>
  ({ complexId: id, assetType: 'apartment', name: id, bjd, lon: 127.03, lat: 37.5, coord: 'gis_building', originId, status: 'green', pnu: null }) as AppPoint;
const POINTS = [pt('kapt:A', D1), pt('kapt:B', D2, 'apt:11680-9')];
const src = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), 'utf8');

beforeEach(() => {
  useMapStore.setState({ selected: null, viewRequest: null });
  useAppLayer.setState({ points: POINTS, bjd: null, dongs: [{ bjd_code: D1, name: '역삼동' }, { bjd_code: D2, name: '개포동' }], fitFilter: [] });
});
afterEach(() => {
  cleanup();
  setSearchFocusHandler(null);
  vi.unstubAllGlobals();
});

describe('P48 focusComplex', () => {
  it('선택 + 지도 이동 요청(점, 줌 17)', () => {
    expect(FOCUS_ZOOM).toBe(17);
    expect(focusComplex('kapt:A', { from: 'pin' })).toBe(true);
    expect(useMapStore.getState().selected).toEqual(selectionFor(POINTS[0]!));
    expect(useMapStore.getState().viewRequest).toMatchObject({ type: 'point', lon: 127.03, lat: 37.5, minZoom: 17 });
    expect(lastFocusFrom()).toBe('pin');
  });
  it('다른 동 범위면 그 단지의 동으로 먼저(P39), 구 전체면 범위 그대로(조건 맞춤순만 P47대로 들어감)', () => {
    useAppLayer.setState({ bjd: D1 });
    focusComplex('kapt:B', { from: 'dong-list' });
    expect(useAppLayer.getState().bjd).toBe(D2);
    useAppLayer.setState({ bjd: null });
    focusComplex('kapt:A', { from: 'interest' });
    expect(useAppLayer.getState().bjd).toBeNull();
    focusComplex('kapt:A', { from: 'coverage' });
    expect(useAppLayer.getState().bjd).toBe(D1);
  });
  it('위치가 없는 단지는 아무것도 하지 않는다', () => {
    expect(focusComplex('kapt:none', { from: 'pin' })).toBe(false);
    expect(useMapStore.getState().selected).toBeNull();
  });
});

describe('P48 다섯 길', () => {
  it('관심 탭 줄 → focusComplex(interest)', () => {
    expect(openInterest('kapt:A')).toBe(true);
    expect(lastFocusFrom()).toBe('interest');
    expect(useMapStore.getState().viewRequest).toMatchObject({ minZoom: 17 });
  });
  it('검색 결과 "지도에서 보기" → 대시보드 지도가 떠 있으면 focusComplex(search), 주소 이동 없음', () => {
    setSearchFocusHandler((id) => focusComplex(id, { from: 'search' }));
    const onNavigate = vi.fn();
    render(
      <MemoryRouter>
        <MapLink bjd={D2} complexId="kapt:B" onNavigate={onNavigate} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId('map-link'));
    expect(lastFocusFrom()).toBe('search');
    expect(useMapStore.getState().selected).toEqual(selectionFor(POINTS[1]!));
    expect(onNavigate).toHaveBeenCalled();
    setSearchFocusHandler(null);
    expect(focusFromSearch('kapt:B')).toBe(false);
  });
  it('조건 맞춤순 줄 → focusComplex(coverage)', () => {
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
    resetCoverageShown();
    const r: FitResult = { status: 'green', band: '30', items: [{ key: 'price', verdict: 'pass', severity: 'none', fact: 'f' }], priceBasis: 'maxPrice', priceLimitMan: 1, perBand: [] };
    const fit: FitAll = { byId: { 'kapt:A': r }, meta: { 'kapt:A': { bjd: D1, assetType: 'apartment', name: 'A' } } };
    useFitStore.setState({ fit: { value: fit, trace: { formula: '', rules: [], assumptions: [], warnings: [] } } });
    render(
      <MemoryRouter>
        <DashModeContext.Provider value={true}>
          <CoverageView />
        </DashModeContext.Provider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId('coverage-row-kapt:A'));
    expect(lastFocusFrom()).toBe('coverage');
  });
  it('지도 핀·동 목록 단지 줄도 같은 함수를 부른다(소스)', () => {
    expect(src('src', 'features', 'map', 'map', 'MapView.tsx')).toContain("focusComplex(ap.complexId, { from: 'pin' })");
    expect(src('src', 'features', 'map', 'panel', 'DongTab.tsx')).toContain("focusComplex(m.id, { from: 'dong-list' })");
    // 지도 이동 요청을 직접 만드는 단지 줄이 남아 있지 않다(minZoom 15)
    for (const f of [['src', 'features', 'map', 'panel', 'DongTab.tsx'], ['src', 'features', 'map', 'panel', 'CoverageView.tsx'], ['src', 'features', 'interest', 'interestNav.ts']])
      expect(src(...f)).not.toMatch(/minZoom:\s*15/);
  });
});

describe('P48 실제 대시보드: 관심 탭에서 은마 → 자동 레이어 → Esc', () => {
  beforeEach(() => {
    resetAllDataCaches();
    localStorage.clear();
    installFetch();
    useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
    useMapStore.setState({ selected: null });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
  });
  it('지하철역·학교를 끈 주소로 열고 은마를 고르면 둘 다 켜지고(단지 선택으로 켬), Esc로 풀면 원래대로', async () => {
    const st = presetById('baseline').build();
    // 역 가까움(선호) + 초품아(교육) '꼭'
    applyPresetState({
      ...st,
      sections: {
        ...st.sections,
        conditions: { ...st.sections.conditions, preferences: [...(st.sections.conditions.preferences ?? []), 'station_near'] },
        preferences: { ...st.sections.preferences, education: [{ key: 'elementary', threshold: 300 }] },
      },
    });
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/?layers=projects,impact250,impact500,parcels'] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(document.querySelector('[data-testid="left-tab-favorites"]')).not.toBeNull(), { timeout: 20_000 });
    expect(useMapStore.getState().layers.stations.visible).toBe(false);
    act(() => {
      fireEvent.click(screen.getByTestId('left-tab-favorites'));
    });
    const row = await screen.findByTestId('interest-open-kapt:A13583507', {}, { timeout: 20_000 });
    act(() => {
      fireEvent.click(row);
    });
    await waitFor(() => expect(useMapStore.getState().layers.stations.visible).toBe(true), { timeout: 5000 });
    expect(useMapStore.getState().layers.schools.visible).toBe(true);
    expect(useAutoLayerState.getState()).toMatchObject({ active: true, officialReady: 0 });
    expect([...useAutoLayerState.getState().autoLayers].sort()).toEqual(['schools', 'stations']);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(useMapStore.getState().selected).toBeNull();
    expect(useMapStore.getState().layers.stations.visible).toBe(false);
    expect(useMapStore.getState().layers.schools.visible).toBe(false);
  }, 40_000);
});

describe('P48 지도 이동(MapView point)', () => {
  const view = src('src', 'features', 'map', 'map', 'MapView.tsx');
  it('줌 = max(지금 줌, 17) — 이미 크면 줌 유지, 3D 기울기·방위 그대로(keep3d), 시간은 motionMs', () => {
    const i = view.indexOf("viewRequest.type === 'point'");
    const block = view.slice(i, i + 900);
    expect(block).toContain('Math.max(map.getZoom(), viewRequest.minZoom)');
    expect(block).toContain('...keep3d()');
    expect(block).toContain('motionMs(600)');
    expect(block).toContain('offset: pointOffset(insets)');
  });
  it('보이는 영역 가운데: 여백 차이의 절반만큼 비킨다', () => {
    expect(pointOffset({ top: 0, right: 400, bottom: 0, left: 320 })).toEqual([-40, 0]);
    expect(pointOffset({ top: 60, right: 0, bottom: 20, left: 0 })).toEqual([0, 20]);
  });
  it('움직임 줄이기(prefers-reduced-motion)면 0ms', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    expect(motionMs(600)).toBe(0);
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    expect(motionMs(600)).toBe(600);
  });
});
