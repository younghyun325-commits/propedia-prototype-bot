/**
 * P50 D-5 범례: 대시보드 5색 줄 = 무늬 견본 네모(옛 흐름은 동그라미 그대로), 접힌 칩도 견본, 영역 출처 줄, D145 규제 구역 테두리만(측정값과 함께).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FitLegend } from '../src/features/map/panel/FitLegend';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { resetConditionUi } from '../src/lib/conditionUiStore';
import { installFetch } from './helpers/smokeHarness';
import { DashModeContext } from '../src/lib/dashMode';
import { LayerSwatch } from '../src/features/map/panel/LayerSwatch';
import { REGULATION_FILL_OFF } from '../src/config/mapStyles';
import { deltaE2000 } from '../src/lib/colorCheck';
import { fitStyle } from '../src/lib/fitView';
import { DEFAULT_COLORS } from '../src/features/map/map/layers';

const pt = (i: number, status: AppPoint['status']): AppPoint =>
  ({ complexId: `kapt:T${i}`, assetType: 'apartment', name: `단지${i}`, bjd: '1168010100', lon: 127.03 + i * 0.001, lat: 37.5, coord: 'gis_building', originId: null, status }) as AppPoint;
const POINTS = [pt(1, 'green'), pt(2, 'blue'), pt(3, 'yellow'), pt(4, 'red'), pt(5, 'gray')];
const INSETS = { top: 0, left: 0, right: 0, bottom: 0 };

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  useAppLayer.setState({ points: POINTS, bjd: '1168010100', fitFilter: [], noBudget: false, conditionLine: '' });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P50 범례 견본', () => {
  it('대시보드: 5색 줄마다 무늬 견본(신호등 색 테두리), 출처 줄', () => {
    render(
      <DashModeContext.Provider value>
        <FitLegend insets={INSETS} areaSourceLines={['단지 영역: 필지 3곳 · 건물 윤곽 2곳', '필지 경계: 국토교통부 브이월드 연속지적도(받은 날 2026-11-25)']} />
      </DashModeContext.Provider>,
    );
    for (const s of ['green', 'blue', 'yellow', 'red', 'gray']) {
      const sw = screen.getByTestId(`fit-legend-${s}`).querySelector(`[data-testid="pattern-swatch-${s}"]`) as HTMLElement;
      expect(sw, s).toBeTruthy();
      // P52 D173: 회색은 무늬 없이 옅은 채움 + 점선 테두리
      if (s === 'gray') expect(sw.style.border).toContain('dashed');
      else expect(sw.style.backgroundImage).toContain('data:image/bmp');
      expect(sw.style.border).toContain('2px');
    }
    expect(screen.getByTestId('fit-legend-area-source').textContent).toContain('필지 3곳 · 건물 윤곽 2곳');
  });
  it('접힌 칩도 같은 견본', () => {
    render(
      <DashModeContext.Provider value>
        <FitLegend insets={INSETS} />
      </DashModeContext.Provider>,
    );
    fireEvent.click(screen.getByTestId('fit-legend-toggle'));
    const chip = screen.getByTestId('fit-legend-chip-swatches');
    expect(chip.querySelectorAll('[data-testid^="pattern-swatch-"]')).toHaveLength(5);
  });
  it('옛 흐름(S13)은 동그라미 그대로', () => {
    render(<FitLegend insets={INSETS} />);
    expect(screen.queryByTestId('pattern-swatch-green')).toBeNull();
  });
});

describe('P50 D145 규제 구역', () => {
  it('노랑 ↔ 규제 빗금 ΔE2000 < 15라 채우기 끔, 테두리는 15 이상', () => {
    expect(deltaE2000(fitStyle('yellow').fill, DEFAULT_COLORS.regulation)).toBeLessThan(15);
    expect(deltaE2000(fitStyle('yellow').fill, DEFAULT_COLORS.regulationLine)).toBeGreaterThanOrEqual(15);
    expect(REGULATION_FILL_OFF).toBe(true);
  });
  it('범례 견본도 테두리만', () => {
    const { container } = render(<LayerSwatch kind="regulation" />);
    expect(container.querySelector('svg')?.getAttribute('data-fill')).toBe('off');
    expect(container.querySelector('pattern')).toBeNull();
  });
});
