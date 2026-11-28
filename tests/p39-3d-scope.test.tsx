/**
 * P39 F-3·C-3 3D 범위 규칙 → P63-1 결정 F로 바뀜: **3D는 언제나**(동을 고르지 않아도). 강남구 전체에서도 3D 버튼이 켜지고,
 * 구 전체로 나가도 3D를 끄지 않는다. 3D에서 다른 동 단지를 고르면 그 동으로 범위가 바뀌는 것(followSelectionIn3d)은 그대로.
 * 옛 "동을 고르면 3D로 볼 수 있어요"(D52) 비활성 버튼은 없앴다.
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

describe('P63-1 결정 F 3D 버튼', () => {
  it('규칙: WebGL2만 있으면 동이 없어도 3D, 자료가 없으면 준비 중 줄', () => {
    expect(can3d(READY, null, true)).toBe(true);
    expect(can3d(READY, YEOKSAM, true)).toBe(true);
    expect(can3d(READY, YEOKSAM, false)).toBe(false);
    expect(can3dSomewhere(READY, true)).toBe(true);
    expect(showPreparing(READY, null, true)).toBe(false);
    expect(showPreparing({ status: 'none' }, null, true)).toBe(true);
    expect(showPreparing(READY, '1168010300', true)).toBe(true); // 고른 동 자료 없음
  });

  it('강남구 전체: 켜짐, 누르면 바로 3D(접근성 위반 없음)', async () => {
    const { container } = dashToggle();
    const b3 = screen.getByTestId('view-3d');
    expect(b3.getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(b3);
    expect(useMapStore.getState().view).toBe('3d');
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });

  it('동 범위: 켜짐, 누르면 3D', () => {
    act(() => enterDong(YEOKSAM, 'none'));
    dashToggle();
    fireEvent.click(screen.getByTestId('view-3d'));
    expect(useMapStore.getState().view).toBe('3d');
  });

  it('3D에서 구 전체로 나가도 3D 그대로', () => {
    act(() => enterDong(YEOKSAM, 'none'));
    useMapStore.setState({ view: '3d' });
    act(() => exitToGu('none'));
    expect(useMapStore.getState().view).toBe('3d');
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

  it('옛 흐름(대시보드 아님)도 같은 규칙: 동이 없어도 켜짐, 자료가 있으면 레이어 패널 준비 중 줄 없음', () => {
    render(<ViewToggle />);
    expect(screen.getByTestId('view-3d').getAttribute('aria-disabled')).toBeNull();
    cleanup();
    render(<Buildings3dRow />);
    expect(document.body.textContent).not.toContain('준비 중');
  });
});
