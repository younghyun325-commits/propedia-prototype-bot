/**
 * P44 D-4 네트워크: 첫 화면(대시보드)·지도 진입·단지 카드를 열어도 complex-areas.json 요청 0,
 * '평형 정보'를 펼치면 1번, 접고 다시 펼쳐도 1번(세션 메모리). 다른 출처 요청 0, 요청 주소에 단지 id 없음.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { installFetch, requested } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { resetComplexAreasCache } from '../src/data/loadComplexAreas';
import { applyPresetState, presetById } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const AREAS = '/data/gangnam/complex-areas.json';
const EUNMA = 'kapt:A13583507';
const areaCalls = () => requested.filter((u) => u.split('?')[0] === AREAS).length;

beforeEach(() => {
  resetAllDataCaches();
  resetComplexAreasCache();
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], interestOnly: false, brokerDots: [] });
  useMapStore.setState({ selected: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P44 평형 자료 요청', () => {
  it('첫 화면·지도 진입 0 → 단지 카드 열기 0 → 펼치면 1 → 다시 펼쳐도 1', async () => {
    const st = presetById('baseline').build();
    applyPresetState({ ...st, favorites: [] });
    // 첫 화면(대시보드 지도, 고른 단지 없음)
    // A01 D268: 지도 대시보드는 `/pro`
    const r0 = createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/pro'] });
    const v0 = render(<RouterProvider router={r0} />);
    await screen.findByTestId('map-mock', {}, { timeout: 20_000 });
    await waitFor(() => expect(requested.some((u) => u.startsWith('/data/gangnam/complexes.json'))).toBe(true), { timeout: 20_000 });
    await new Promise((res) => setTimeout(res, 300));
    expect(areaCalls()).toBe(0);
    v0.unmount();
    // 지도 진입 + 단지 카드 열기(주소 sel)
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${EUNMA}`)}`] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(document.querySelector('[data-testid="dash-sec-area"]')).not.toBeNull(), { timeout: 20_000 });
    expect(areaCalls()).toBe(0);
    fireEvent.click(screen.getByTestId('dash-sec-area-head'));
    await screen.findByTestId('area-info-body', {}, { timeout: 15_000 });
    expect(areaCalls()).toBe(1);
    fireEvent.click(screen.getByTestId('dash-sec-area-head'));
    fireEvent.click(screen.getByTestId('dash-sec-area-head'));
    await screen.findByTestId('area-info-body', {}, { timeout: 15_000 });
    expect(areaCalls()).toBe(1);
    // 같은 출처만(/data·/api·/assets 경로), 요청 주소에 단지 id 없음
    for (const u of requested) {
      expect(u.startsWith('/'), u).toBe(true);
      expect(u.includes('A13583507'), u).toBe(false);
    }
  });
});
