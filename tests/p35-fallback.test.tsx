/**
 * P35 F-2 대체 규칙: WebGL2가 없으면 3D 버튼 숨김, 첫 3D 그림 3초 초과 → 2D + 이 기기 기억(다음엔 자동으로 켜지 않음,
 * URL v=3d면 묻고 켬), '그래도 3D로 보기'.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Slow3dNotice, ViewToggle } from '../src/features/map/map/MapControls';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';
import { can3d, detectWebGL2, isSlow3d, resolveInitialView } from '../src/features/map/three/viewState';
import { SLOW_3D_MS, SLOW_ASK_TEXT, SLOW_FALLBACK_TEXT, SLOW_FORCE_TEXT } from '../src/features/map/three/ids';

const BJD = '1168010100';
const READY = { status: 'ready' as const, dongs: [BJD] };
beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  useAppLayer.setState({ bjd: BJD });
  useMapStore.setState({ view: null, buildings: READY, webgl2: true, slow3d: null, force3d: false });
});
afterEach(() => cleanup());

describe('P35 F-2 WebGL2', () => {
  // P63-1 결정 F: WebGL2가 없으면 숨기지 않고 비활성 + 까닭
  it('WebGL2가 없으면 3D를 쓸 수 없다(버튼 비활성)', () => {
    expect(can3d(READY, BJD, false)).toBe(false);
    expect(can3d(READY, BJD, true)).toBe(true);
    useMapStore.setState({ webgl2: false });
    render(<ViewToggle />);
    expect(screen.getByTestId('view-3d')).toHaveAttribute('aria-disabled', 'true');
  });
  it('detectWebGL2: 캔버스가 webgl2 문맥을 못 주면 false, 문서가 없으면 false', () => {
    expect(detectWebGL2(null)).toBe(false);
    const g = globalThis as { WebGL2RenderingContext?: unknown };
    const had = 'WebGL2RenderingContext' in g;
    const old = g.WebGL2RenderingContext;
    g.WebGL2RenderingContext = function WebGL2RenderingContext() {};
    expect(detectWebGL2({ createElement: () => ({ getContext: () => null }) } as never)).toBe(false);
    expect(detectWebGL2({ createElement: () => ({ getContext: (k: string) => (k === 'webgl2' ? {} : null) }) } as never)).toBe(true);
    if (had) g.WebGL2RenderingContext = old;
    else delete g.WebGL2RenderingContext;
  });
});

describe('P35 F-2 느린 기기', () => {
  it('3초 넘으면 느림(사용자가 그래도 3D를 고르면 다시 재지 않음)', () => {
    expect(SLOW_3D_MS).toBe(3000);
    expect(isSlow3d(3001, SLOW_3D_MS, false)).toBe(true);
    expect(isSlow3d(3000, SLOW_3D_MS, false)).toBe(false);
    expect(isSlow3d(9000, SLOW_3D_MS, true)).toBe(false);
  });
  it('느리면 2D로 돌아가고 이 기기를 기억, 안내 + [그래도 3D로 보기]', () => {
    useMapStore.getState().setView('3d');
    useMapStore.getState().fallbackSlow3d();
    expect(useMapStore.getState().view).toBeNull();
    expect(useUiPrefs.getState().map3dSlow).toBe(true);
    render(<Slow3dNotice />);
    expect(screen.getByTestId('slow-3d')).toHaveTextContent(SLOW_FALLBACK_TEXT);
    fireEvent.click(screen.getByTestId('slow-3d-force'));
    expect(screen.queryByTestId('slow-3d')).toBeNull();
    expect(useMapStore.getState().view).toBe('3d');
    expect(useMapStore.getState().force3d).toBe(true);
    expect(SLOW_FORCE_TEXT).toBe('그래도 3D로 보기');
  });
  it('기억된 기기: 화면 설정이 3D여도 자동으로 켜지 않고, URL v=3d면 묻는다', () => {
    expect(resolveInitialView(null, { mapView: '3d', map3dSlow: true })).toEqual({ view: '2d', askSlow: false });
    expect(resolveInitialView('3d', { mapView: '2d', map3dSlow: true })).toEqual({ view: '2d', askSlow: true });
    useUiPrefs.getState().setMap3dSlow(true);
    useMapStore.getState().resetFromUrl(`?bjd=${BJD}&v=3d`);
    expect(useMapStore.getState().view).toBeNull();
    expect(useMapStore.getState().slow3d).toBe('ask');
    render(<Slow3dNotice />);
    expect(screen.getByTestId('slow-3d')).toHaveTextContent(SLOW_ASK_TEXT);
    fireEvent.click(screen.getByTestId('slow-3d-force'));
    expect(useMapStore.getState().view).toBe('3d');
  });
});
