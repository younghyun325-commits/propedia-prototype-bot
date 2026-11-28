/**
 * P38 F-3 대시보드 지도 버튼 묶음: 세로 한 줄짜리 작은 패널 하나(지금/계획 · 2D/3D · 배경 지도), aria-pressed,
 * 미래 사업 0건이면 지금/계획 숨김(D42), 3D 자료가 없으면 3D 숨김(P35), 위치 = 인스펙터 왼쪽 끝(insets.right + 비킴)이라 여닫아도 같은 기준.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MapControls } from '../src/features/map/map/MapControls';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import type { FutureProjectsFile } from '../src/data/future';

const insets = (right: number) => ({ top: 60, bottom: 8, left: 340, right });

function renderControls(right = 416) {
  return render(
    <DashModeContext.Provider value={true}>
      <MapControls insets={insets(right)} basemapNotice={null} onDismissBasemapNotice={() => undefined} />
    </DashModeContext.Provider>,
  );
}

beforeEach(() => {
  useMapStore.setState({ future: { status: 'none', file: null }, buildings: { status: 'none' } as never, webgl2: false, basemap: 'base' as never });
});
afterEach(cleanup);

describe('P38 F-3 버튼 묶음', () => {
  it('작은 패널 하나 안에 세로로, 배경 지도 버튼은 aria-pressed', () => {
    renderControls();
    const panel = screen.getByTestId('map-controls-panel');
    expect(panel.dataset.textBudget).toBe('map-controls');
    const sw = screen.getByTestId('basemap-switch');
    expect(panel.contains(sw)).toBe(true);
    expect(sw.className).toMatch(/flex-col/);
    const btns = sw.querySelectorAll('button');
    expect(btns.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(btns[1]!);
    expect(btns[1]!.getAttribute('aria-pressed')).toBe('true');
  });
  // P63-1 결정 F: WebGL2가 없으면 2D/3D는 숨기지 않고 비활성(까닭 표시), 확인 전(null)이면 숨김
  it('미래 사업 0건이면 지금/계획 없음, WebGL2 없음이면 2D/3D 비활성', () => {
    renderControls();
    expect(screen.queryByTestId('future-view-toggle')).toBeNull();
    expect(screen.getByTestId('view-3d')).toHaveAttribute('aria-disabled', 'true');
  });
  it('그릴 미래 사업이 있으면 지금/계획이 묶음 맨 위', () => {
    useMapStore.setState({ future: { status: 'ready', file: { projects: [] } as unknown as FutureProjectsFile } });
    renderControls();
    const row = screen.getByTestId('view-row');
    expect(row.firstElementChild!.getAttribute('data-testid')).toBe('future-view-toggle');
    expect(screen.getByTestId('future-view-now').getAttribute('aria-pressed')).toBe('true');
  });
  it('위치는 인스펙터 왼쪽 끝 기준(insets.right + 비킴 변수)', () => {
    const { unmount } = renderControls(416);
    expect(screen.getByTestId('map-controls').style.right).toBe('calc(416px + var(--map-ctrl-shift, 0px))');
    unmount();
    renderControls(8);
    expect(screen.getByTestId('map-controls').style.right).toBe('calc(8px + var(--map-ctrl-shift, 0px))');
  });
});
