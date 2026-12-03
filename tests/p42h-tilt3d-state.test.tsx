// @vitest-environment jsdom
/**
 * P42h B 3D 버튼 상태 하나(getTilt3dState) → P63-1 결정 F로 바뀜: **WebGL2만 있으면 언제나 켤 수 있다**.
 * - 동을 안 골라도(구 전체), 목록 파일이 404여도, 고른 동이 목록에 없어도 enabled(건물은 화면에 보이는 동 중 자료가 있는 동만).
 * - WebGL2 없음 → 비활성 + 까닭("이 기기에서는 3D 지도를 그릴 수 없어요(WebGL2 없음)"). WebGL2 확인 전(null)·기능 꺼짐 → 숨김.
 * 옛 상태(disabled-no-data "입체 건물 자료를 준비 중이에요." · disabled-no-dong "동을 고르면 3D로 볼 수 있어요")는 없앴다.
 * 목록 파일 실패를 세션에 기억하는 것(요청 1번·[3d] 콘솔 한 줄)은 P42h 그대로.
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
import { VIEW_3D_NO_WEBGL_HINT } from '../src/features/map/three/ids';
import { useUiPrefs } from '../src/store/uiPrefs';

const YEOKSAM = '1168010100';
const base: Tilt3dInput = { flag: true, manifest: 'ok', dongInManifest: true, webgl2: true, dongSelected: true };

describe('P63-1 결정 F getTilt3dState 상태표', () => {
  const cases: Array<[string, Partial<Tilt3dInput>, Tilt3dState]> = [
    ['모두 됨', {}, 'enabled'],
    ['기능 꺼짐', { flag: false }, 'hidden'],
    ['WebGL2 확인 전', { webgl2: null }, 'hidden'],
    ['WebGL2 없음 → 비활성 + 까닭', { webgl2: false }, 'disabled-no-webgl'],
    ['목록 확인 중이어도 켬', { manifest: 'loading' }, 'enabled'],
    ['목록 404여도 켬(건물 없이 3D 시점)', { manifest: 'missing', dongInManifest: false }, 'enabled'],
    ['동 안 고름(구 전체)도 켬', { dongSelected: false, dongInManifest: false }, 'enabled'],
    ['고른 동이 목록에 없어도 켬', { dongInManifest: false }, 'enabled'],
    ['기능 꺼짐이 먼저', { flag: false, webgl2: false }, 'hidden'],
  ];
  it.each(cases)('%s', (_name, over, want) => {
    expect(getTilt3dState({ ...base, ...over })).toBe(want);
  });

  it('화면 상태 → 입력(tilt3dInput)', () => {
    expect(tilt3dInput(true, { status: 'checking' }, YEOKSAM, true).manifest).toBe('loading');
    expect(tilt3dInput(true, { status: 'none' }, YEOKSAM, true)).toMatchObject({ manifest: 'missing', dongInManifest: false, dongSelected: true });
    expect(tilt3dInput(true, { status: 'ready', dongs: [YEOKSAM] }, null, null).webgl2).toBeNull();
  });
});

describe('P42h B-1 목록 파일 404를 세션에 기억 + P63-1 버튼은 켬', () => {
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

  it('목록 404 + 구 전체여도 3D 버튼을 누르면 바로 3D', async () => {
    await load404();
    useAppLayer.setState({ bjd: null });
    render(createElement(DashModeContext.Provider, { value: true }, createElement(ViewToggle)));
    const b3 = screen.getByTestId('view-3d');
    expect(b3).not.toHaveAttribute('aria-disabled');
    fireEvent.click(b3);
    expect(useMapStore.getState().view).toBe('3d');
  });

  it('WebGL2 없음 → 비활성 + 까닭, 누르면 안내, 3D로 바뀌지 않음', async () => {
    await load404();
    useMapStore.setState({ webgl2: false });
    render(createElement(ViewToggle));
    const b3 = screen.getByTestId('view-3d');
    expect(b3).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('view-toggle-wrap').getAttribute('data-tilt3d')).toBe('disabled-no-webgl');
    fireEvent.click(b3);
    expect(screen.getByTestId('view-3d-hint').textContent).toBe(VIEW_3D_NO_WEBGL_HINT);
    expect(useMapStore.getState().view).toBeNull();
  });

  it('WebGL2 확인 전 → 숨김(깜빡임 없음)', () => {
    useMapStore.setState({ webgl2: null });
    render(createElement(ViewToggle));
    expect(screen.queryByTestId('view-toggle')).toBeNull();
  });
});
