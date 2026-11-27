// @vitest-environment jsdom
/**
 * P42h B 3D 버튼 상태 하나(getTilt3dState): 숨김 · 자료 없음 비활성 · 동 미선택 비활성 · 켬.
 * 운영(건물 목록 파일 404, D25·H-54)에서는 버튼을 숨기지 않고 비활성 + "입체 건물 자료를 준비 중이에요."
 * 목록 파일 확인 중(loading)은 P35 그대로 숨김(확인이 끝나면 한 번에 보임 — 켬/비활성 사이를 오가며 깜빡이지 않음).
 */
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { getTilt3dState, tilt3dInput, type Tilt3dInput, type Tilt3dState } from '../src/features/map/three/viewState';
import { loadManifest, requestLog, resetBuildingCache } from '../src/features/map/three/loader';
import { ViewToggle } from '../src/features/map/map/MapControls';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { DashModeContext } from '../src/lib/dashMode';
import { VIEW_3D_NO_DATA_HINT, VIEW_3D_SCOPE_HINT } from '../src/features/map/three/ids';
import { useUiPrefs } from '../src/store/uiPrefs';

const YEOKSAM = '1168010100';
const base: Tilt3dInput = { flag: true, manifest: 'ok', dongInManifest: true, webgl2: true, dongSelected: true };

describe('P42h B-2 getTilt3dState 상태표', () => {
  const cases: Array<[string, Partial<Tilt3dInput>, Tilt3dState]> = [
    ['모두 됨', {}, 'enabled'],
    ['기능 꺼짐', { flag: false }, 'hidden'],
    ['WebGL2 없음(기기 문제)', { webgl2: false }, 'hidden'],
    ['WebGL2 없음 + 목록 없음 → 숨김이 먼저', { webgl2: false, manifest: 'missing' }, 'hidden'],
    ['목록 확인 중(P35 그대로 숨김)', { manifest: 'loading' }, 'hidden'],
    ['목록 404', { manifest: 'missing', dongInManifest: false }, 'disabled-no-data'],
    ['목록 404 + 동 안 고름 → 자료 없음이 먼저', { manifest: 'missing', dongInManifest: false, dongSelected: false }, 'disabled-no-data'],
    ['목록 있음 + 동 안 고름(강남구 전체, D52)', { dongSelected: false, dongInManifest: false }, 'disabled-no-dong'],
    ['목록 있음 + 고른 동이 목록에 없음', { dongInManifest: false }, 'disabled-no-data'],
    ['기능 꺼짐 + 목록 404', { flag: false, manifest: 'missing' }, 'hidden'],
  ];
  it.each(cases)('%s', (_name, over, want) => {
    expect(getTilt3dState({ ...base, ...over })).toBe(want);
  });

  it('화면 상태 → 입력(tilt3dInput)', () => {
    expect(tilt3dInput(true, { status: 'checking' }, YEOKSAM, true).manifest).toBe('loading');
    expect(tilt3dInput(true, { status: 'none' }, YEOKSAM, true)).toMatchObject({ manifest: 'missing', dongInManifest: false, dongSelected: true });
    expect(tilt3dInput(true, { status: 'ready', dongs: [] }, null, true).manifest).toBe('missing');
    expect(tilt3dInput(true, { status: 'ready', dongs: [YEOKSAM] }, YEOKSAM, true)).toMatchObject({ manifest: 'ok', dongInManifest: true });
    expect(tilt3dInput(true, { status: 'ready', dongs: [YEOKSAM] }, null, true)).toMatchObject({ dongInManifest: false, dongSelected: false });
  });
});

describe('P42h B-1 목록 파일 404 → 비활성 + 안내', () => {
  beforeEach(() => {
    localStorage.clear();
    useUiPrefs.getState().reload();
    resetBuildingCache();
    useAppLayer.setState({ bjd: YEOKSAM, hint3d: false });
    useMapStore.setState({ view: null, buildings: { status: 'checking' }, webgl2: true, slow3d: null, force3d: false });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    resetBuildingCache();
  });

  async function load404() {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const fetchFn = vi.fn(async () => ({ ok: false, status: 404, json: async () => ({ detail: 'Not Found' }) }));
    const m = await loadManifest(fetchFn);
    useMapStore.getState().setBuildings(m ? { status: 'ready', dongs: Object.keys(m.dongs) } : { status: 'none' });
    return { info, fetchFn };
  }

  it('실패 결과를 기억한다: 다시 불러도 요청 1번, [3d] 콘솔 한 줄', async () => {
    const { info, fetchFn } = await load404();
    await loadManifest(fetchFn);
    await loadManifest(fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(requestLog.length).toBe(1);
    const lines = info.mock.calls.map((c) => String(c[0])).filter((s) => s.startsWith('[3d]'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('404');
  });

  it('동 범위(대시보드): 버튼이 DOM에 있고 비활성, 누르거나 마우스를 올리면 준비 중 안내, 3D로 바뀌지 않음', async () => {
    await load404();
    render(createElement(DashModeContext.Provider, { value: true }, createElement(ViewToggle)));
    const b3 = screen.getByTestId('view-3d');
    expect(b3).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('view-toggle-wrap').getAttribute('data-tilt3d')).toBe('disabled-no-data');
    expect(screen.queryByTestId('view-3d-hint')).toBeNull();
    fireEvent.mouseEnter(b3);
    expect(screen.getByTestId('view-3d-hint').textContent).toBe(VIEW_3D_NO_DATA_HINT);
    fireEvent.click(b3);
    expect(useMapStore.getState().view).toBeNull();
  });

  it('강남구 전체에서도 "동을 고르면…"이 아니라 준비 중 안내(자료 없음 > 동 미선택)', async () => {
    await load404();
    useAppLayer.setState({ bjd: null });
    render(createElement(DashModeContext.Provider, { value: true }, createElement(ViewToggle)));
    fireEvent.click(screen.getByTestId('view-3d'));
    expect(screen.getByTestId('view-3d-hint').textContent).toBe(VIEW_3D_NO_DATA_HINT);
    expect(screen.getByTestId('view-3d-hint').textContent).not.toBe(VIEW_3D_SCOPE_HINT);
  });

  it('동을 바꿔도 다시 요청하지 않는다', async () => {
    const { fetchFn } = await load404();
    useAppLayer.setState({ bjd: '1168010500' });
    await loadManifest(fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('WebGL2 없음 → 숨김(기존 동작)', async () => {
    await load404();
    useMapStore.setState({ webgl2: false });
    render(createElement(ViewToggle));
    expect(screen.queryByTestId('view-toggle')).toBeNull();
  });

  it('확인 중(loading) → 숨김(기존 동작, 깜빡임 없음)', () => {
    render(createElement(ViewToggle));
    expect(screen.queryByTestId('view-toggle')).toBeNull();
  });
});
