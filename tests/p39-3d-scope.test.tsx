/**
 * P39 F-3·C-3 3D 범위 규칙: 3D는 동 범위에서만. 대시보드 강남구 전체에서는 3D 버튼을 숨기지 않고 비활성(aria-disabled) + 안내
 * "동을 고르면 3D로 볼 수 있어요"(누르거나 포커스하면, D52 = D42 예외). 동에서는 켜짐, 3D에서 구 전체로 나가면 2D, 3D에서 다른 동 단지를 고르면 그 동으로.
 * 옛 흐름(대시보드 아님)은 P35 그대로.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { ViewToggle } from '../src/features/map/map/MapControls';
import { Buildings3dRow } from '../src/features/map/panel/LayersTab';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { DashModeContext } from '../src/lib/dashMode';
import { enterDong, exitToGu, followSelectionIn3d } from '../src/features/map/state/mapScope';
import { VIEW_3D_SCOPE_HINT } from '../src/features/map/three/ids';
import { can3d, can3dSomewhere, showPreparing } from '../src/features/map/three/viewState';
import { useUiPrefs } from '../src/store/uiPrefs';

const YEOKSAM = '1168010100';
const SAMSUNG = '1168010500';
const READY = { status: 'ready' as const, dongs: [YEOKSAM, SAMSUNG] };

beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  useAppLayer.setState({ bjd: null, hint3d: false });
  useMapStore.setState({ view: null, buildings: READY, webgl2: true, slow3d: null, force3d: false });
});
afterEach(() => cleanup());

const dashToggle = () =>
  render(
    <DashModeContext.Provider value={true}>
      <ViewToggle />
    </DashModeContext.Provider>,
  );

describe('P39 F-3 3D 버튼', () => {
  it('규칙: 동이 없으면 3D 안 됨, 어느 동에든 자료가 있으면 비활성 버튼', () => {
    expect(can3d(READY, null, true)).toBe(false);
    expect(can3d(READY, YEOKSAM, true)).toBe(true);
    expect(can3dSomewhere(READY, true)).toBe(true);
    expect(can3dSomewhere(READY, false)).toBe(false);
    expect(showPreparing(READY, null, true)).toBe(false);
    expect(showPreparing({ status: 'none' }, null, true)).toBe(true);
  });

  it('강남구 전체: 비활성(aria-disabled) + 누르거나 포커스하면 안내, 3D로 바뀌지 않음', async () => {
    const { container } = dashToggle();
    const b3 = screen.getByTestId('view-3d');
    expect(b3).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('view-2d')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('view-3d-hint')).toBeNull();
    fireEvent.click(b3);
    expect(useMapStore.getState().view).toBeNull();
    expect(screen.getByTestId('view-3d-hint').textContent).toBe(VIEW_3D_SCOPE_HINT);
    expect(screen.getByTestId('view-3d-hint').getAttribute('role')).toBe('status');
    act(() => useAppLayer.setState({ hint3d: false }));
    fireEvent.focus(b3);
    expect(screen.getByTestId('view-3d-hint')).toBeTruthy();
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });

  it('동 범위: 켜짐(P35 버튼), 누르면 3D', () => {
    act(() => enterDong(YEOKSAM, 'none'));
    dashToggle();
    const b3 = screen.getByTestId('view-3d');
    expect(b3.getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(b3);
    expect(useMapStore.getState().view).toBe('3d');
  });

  it('3D에서 구 전체로 나가면 2D', () => {
    act(() => enterDong(YEOKSAM, 'none'));
    useMapStore.setState({ view: '3d' });
    act(() => exitToGu('none'));
    expect(useMapStore.getState().view).toBeNull();
    expect(useAppLayer.getState().bjd).toBeNull();
  });

  it('3D에서 다른 동 단지를 고르면 그 동으로 범위가 바뀐다(2D면 그대로)', () => {
    act(() => enterDong(YEOKSAM, 'none'));
    expect(followSelectionIn3d(SAMSUNG)).toBe(false);
    expect(useAppLayer.getState().bjd).toBe(YEOKSAM);
    useMapStore.setState({ view: '3d' });
    act(() => {
      followSelectionIn3d(SAMSUNG);
    });
    expect(useAppLayer.getState().bjd).toBe(SAMSUNG);
  });

  it('옛 흐름(대시보드 아님): 동이 없으면 대시보드와 같은 비활성 버튼(P42h getTilt3dState 하나), 레이어 패널 준비 중 줄 없음', () => {
    render(<ViewToggle />);
    expect(screen.getByTestId('view-3d')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('view-toggle-wrap').getAttribute('data-tilt3d')).toBe('disabled-no-dong');
    cleanup();
    render(<Buildings3dRow />);
    expect(document.body.textContent).not.toContain('준비 중');
  });
});
