/**
 * P39 C-2 대시보드 주소: d= 복원, 동 들어가기 push·지도 이동 replace, 뒤로·앞으로 가기로 범위가 바뀜,
 * v=3d인데 d= 없음 → 2D로 열고 3D 안내 한 번, 숨긴 옛 주소(S12·S13)의 bjd= → d=. 범위는 화면 설정(uiPrefs)에 저장하지 않는다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { enterDong, exitToGu } from '../src/features/map/state/mapScope';
import { mergeAppSearch } from '../src/features/map/state/url';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const YEOKSAM = '1168010100';
const DAECHI = '1168010600';

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], hint3d: false });
  useMapStore.setState({ view: null, selected: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// A01 D268: 지도 대시보드는 `/pro`
function open(search: string) {
  window.history.replaceState(null, '', `/pro${search}`);
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/pro${search}`] });
  render(<RouterProvider router={r} />);
}

describe('P39 C-2 d= 주소', () => {
  it('d= 있으면 그 동으로 열림, 없으면 구 전체', async () => {
    open(`?d=${YEOKSAM}`);
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(YEOKSAM));
    expect(window.location.search).toBe(`?d=${YEOKSAM}`);
    cleanup();
    useAppLayer.setState({ bjd: null });
    open('');
    await waitFor(() => expect(document.querySelector('[data-testid="dashboard"]')).not.toBeNull());
    expect(useAppLayer.getState().bjd).toBeNull();
  });

  it('동 들어가기 = push, 뒤로 가기 = 구 전체, 앞으로 가기 = 다시 그 동', async () => {
    open('');
    await waitFor(() => expect(document.querySelector('[data-testid="dashboard"]')).not.toBeNull());
    const n0 = window.history.length;
    act(() => enterDong(DAECHI));
    expect(window.location.search).toBe(`?d=${DAECHI}`);
    expect(window.history.length).toBe(n0 + 1);
    await act(async () => {
      window.history.back();
      await new Promise((r) => setTimeout(r, 30));
    });
    await waitFor(() => expect(useAppLayer.getState().bjd).toBeNull());
    await act(async () => {
      window.history.forward();
      await new Promise((r) => setTimeout(r, 30));
    });
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(DAECHI));
    act(() => exitToGu());
    expect(window.location.search).toBe('');
  });

  it('지도 이동(카메라·선택)은 replace — 범위 d=는 남는다', () => {
    expect(mergeAppSearch(`?d=${YEOKSAM}&z=13`, 'c=127.05000,37.50000&z=15.00')).toBe(`?d=${YEOKSAM}&c=127.05000,37.50000&z=15.00`);
  });

  // P63-1 결정 F: 구 전체 + v=3d도 그대로 3D(옛 "2D로 열고 안내 + v 지움"을 없앰)
  it('v=3d인데 d= 없음 → 주소 그대로(3D 요청 유지, 안내 없음)', async () => {
    open('?v=3d');
    await waitFor(() => expect(useAppLayer.getState().bjd).toBeNull());
    expect(useAppLayer.getState().hint3d).toBe(false);
    expect(new URLSearchParams(window.location.search).get('v')).toBe('3d');
  });

  it('v=3d + d= 는 그대로(3D 요청 유지)', async () => {
    open(`?d=${YEOKSAM}&v=3d`);
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(YEOKSAM));
    expect(useAppLayer.getState().hint3d).toBe(false);
    expect(new URLSearchParams(window.location.search).get('v')).toBe('3d');
  });

  it('숨긴 옛 주소(S13 /analyze/map?bjd=…)로 들어오면 대시보드 d=로 바꿔 유지', async () => {
    window.history.replaceState(null, '', `/analyze/map?bjd=${DAECHI}&sel=cx:abc`);
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/analyze/map?bjd=${DAECHI}&sel=cx:abc`] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(DAECHI));
    const q = new URLSearchParams(window.location.search);
    expect(q.get('d')).toBe(DAECHI);
    expect(q.get('bjd')).toBeNull();
    expect(q.get('sel')).toBe('cx:abc');
  });

  it('범위는 화면 설정에 저장하지 않는다', async () => {
    open(`?d=${YEOKSAM}`);
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(YEOKSAM));
    expect(localStorage.getItem('propedia-ui') ?? '').not.toContain(YEOKSAM);
  });
});
