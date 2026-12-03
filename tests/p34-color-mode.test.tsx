/**
 * P34 E-2 색 기준 전환: [조건 비교 | 건물 나이](aria-pressed, 키보드) → 핀 색(cat)·묶음 글자·범례 줄·개수·필터가 함께 바뀜,
 * uiPrefs 저장·복원, 조건 비교로 돌아오면 P32 상태 그대로, 범례 = 지도 같은 상수, 연한 숫자 옆 "확인 전", axe 0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { appCxFeatures, fitColorExpr, pinClusterText } from '../src/features/map/map/fitPins';
import { FitLegend } from '../src/features/map/panel/FitLegend';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { UI_PREFS_KEY, parseUiPrefs, useUiPrefs } from '../src/store/uiPrefs';
import { computeComplexAges, publishAges } from '../src/lib/ageStore';
import { ageStyle } from '../src/lib/ageView';
import { fitStyle } from '../src/lib/fitView';
import { ageStatus } from '../src/config/colors';
import { AGE_CLASSES } from '../src/engine/age';
import type { Rule } from '../src/data/types';
import type { ComplexBuildingsFile } from '../src/data/buildings';

const RULES = (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8')) as { rules: Rule[] }).rules;
const pt = (i: number, status: AppPoint['status'], age: AppPoint['age']): AppPoint => ({
  complexId: `kapt:T${i}`,
  assetType: 'apartment',
  name: `단지${i}`,
  bjd: '1168010100',
  lon: 127.03 + i * 0.001,
  lat: 37.5,
  coord: 'gis_building',
  originId: null,
  status,
  age,
});
const POINTS = [pt(1, 'green', 'rebuild'), pt(2, 'green', 'rebuild'), pt(3, 'yellow', 'young'), pt(4, 'red', 'remodel'), pt(5, 'gray', 'unknown')];
const INSETS = { top: 0, left: 0, right: 0, bottom: 0 };
const FILE: ComplexBuildingsFile = {
  generated_at: 'x',
  sources: [{ title: 't', url: 'https://example.org', fetched_at: '2026-11-09' }],
  as_of: '2026-11-09',
  register: { status: 'unavailable', reason: null, targetPnus: 0, fetchedPnus: 0 },
  counts: {},
  complexes: [],
};

beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  useAppLayer.setState({ points: POINTS, bjd: '1168010100', fitFilter: [], ageFilter: [], noBudget: false, conditionLine: '실거주 · 아파트' });
  publishAges(computeComplexAges(FILE, RULES));
});
afterEach(() => {
  cleanup();
  publishAges(null);
});

describe('P34 E-2 색 기준 전환', () => {
  it('기본은 조건 비교, 버튼 두 개 aria-pressed', () => {
    render(<FitLegend insets={INSETS} />);
    expect(screen.getByTestId('color-mode-fit').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('color-mode-age').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByTestId('fit-legend-green').getAttribute('data-count')).toBe('2');
    expect(screen.queryByTestId('age-legend-rebuild')).toBeNull();
  });
  it('건물 나이를 고르면 범례 줄·개수가 나이 기준, uiPrefs에 저장(새로 읽어도 유지)', async () => {
    render(<FitLegend insets={INSETS} />);
    await userEvent.click(screen.getByTestId('color-mode-age'));
    expect(screen.getByTestId('color-mode-age').getAttribute('aria-pressed')).toBe('true');
    expect(AGE_CLASSES.map((c) => screen.getByTestId(`age-legend-${c}`).getAttribute('data-count'))).toEqual(['1', '1', '2', '1']);
    expect(screen.queryByTestId('fit-legend-green')).toBeNull();
    expect(JSON.parse(localStorage.getItem(UI_PREFS_KEY)!).mapColorMode).toBe('age');
    expect(parseUiPrefs({ mapColorMode: 'nope' }).mapColorMode).toBe('fit');
    useUiPrefs.getState().reload();
    expect(useUiPrefs.getState().mapColorMode).toBe('age');
  });
  it('키보드(Enter)로도 바꾼다', async () => {
    render(<FitLegend insets={INSETS} />);
    screen.getByTestId('color-mode-age').focus();
    await userEvent.keyboard('{Enter}');
    expect(useUiPrefs.getState().mapColorMode).toBe('age');
  });
  it('나이 필터는 신호등 필터와 따로, 조건 비교로 돌아오면 P32 상태(필터·개수) 그대로', async () => {
    useAppLayer.setState({ fitFilter: ['green'] });
    render(<FitLegend insets={INSETS} />);
    await userEvent.click(screen.getByTestId('color-mode-age'));
    fireEvent.click(screen.getByTestId('age-legend-rebuild'));
    expect(useAppLayer.getState().ageFilter).toEqual(['rebuild']);
    expect(useAppLayer.getState().fitFilter).toEqual(['green']);
    await userEvent.click(screen.getByTestId('color-mode-fit'));
    expect(screen.getByTestId('fit-legend-green').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('fit-legend-green').getAttribute('data-count')).toBe('2');
  });
  it('핀 데이터: 색 기준의 값이 cat, 필터도 그 기준(신호등 상태는 그대로 실림)', () => {
    const fit = appCxFeatures(POINTS, null, [], 'fit').features.map((f) => f.properties!.cat);
    const age = appCxFeatures(POINTS, null, [], 'age').features.map((f) => f.properties!.cat);
    expect(fit).toEqual(['green', 'green', 'yellow', 'red', 'gray']);
    expect(age).toEqual(['rebuild', 'rebuild', 'young', 'remodel', 'unknown']);
    expect(appCxFeatures(POINTS, null, ['green'], 'age', ['young']).features.map((f) => f.properties!.name)).toEqual(['단지3']);
    expect(appCxFeatures(POINTS, null, ['green'], 'fit', ['young']).features.map((f) => f.properties!.name)).toEqual(['단지1', '단지2']);
    expect(appCxFeatures(POINTS, null, [], 'age').features.every((f) => f.properties!.status !== undefined)).toBe(true);
  });
  it('묶음 글자도 색 기준을 따른다', () => {
    const props = { green: 2, yellow: 1, red: 0, gray: 0, young: 1, remodel: 0, rebuild: 2, unknown: 0 };
    const th = computeComplexAges(FILE, RULES).thresholds!;
    expect(pinClusterText(props, 'fit', th)).toBe('초록 2 · 노랑 1');
    expect(pinClusterText(props, 'age', th)).toBe(`${th.remodel}년 미만 1 · ${th.rebuild}년+ 2`);
  });
  it('범례 = 지도 같은 상수(ageStyle·fitStyle이 지도 색 식에 그대로)', () => {
    const expr = JSON.stringify(fitColorExpr());
    for (const c of AGE_CLASSES) {
      expect(expr).toContain(`"${c}","${ageStyle(c).fill}"`);
      expect(ageStyle(c).fill).toBe(ageStatus[c].fill);
    }
    expect(expr).toContain(`"green","${fitStyle('green').fill}"`);
    render(<FitLegend insets={INSETS} />);
    fireEvent.click(screen.getByTestId('color-mode-age'));
    for (const c of AGE_CLASSES) {
      const dot = screen.getByTestId(`age-legend-${c}`).querySelector('[data-testid="age-dot"]') as HTMLElement;
      expect(dot.style.background).not.toBe('');
      expect(dot.textContent).toBe(ageStatus[c].icon);
    }
  });
  it('연한 숫자 옆 "확인 전"(두 모드 모두)', async () => {
    render(<FitLegend insets={INSETS} />);
    const fitLine = screen.getByTestId('age-badge-legend');
    expect(fitLine.textContent).toContain('확인 전');
    expect(fitLine.querySelector('[data-calc-rules]')!.getAttribute('data-calc-rules')).toBe('building.remodel_age_years building.rebuild_age_years');
    await userEvent.click(screen.getByTestId('color-mode-age'));
    expect(screen.getByTestId('age-legend-rules').textContent).toContain('확인 전');
  });
  it('axe 위반 0(두 모드)', async () => {
    const { container } = render(<FitLegend insets={INSETS} />);
    const opts = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
    expect((await axe(container, opts)).violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(screen.getByTestId('color-mode-age'));
    expect((await axe(container, opts)).violations.map((v) => v.id)).toEqual([]);
  });
});
