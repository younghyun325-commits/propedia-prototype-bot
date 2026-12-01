/**
 * P52 D168 범례 스위치 2개("멀리서도 안 맞는 단지 보기"·"멀리서도 판단 못 한 단지 보기"): 기본 끔, 누르면 켜지고 저장(화면 설정 uiPrefs),
 * 옛 저장값(이 칸 없음)은 false로 옮겨진다, 도움말 한 줄, 신호등 색 설명 바로 아래.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FitLegend } from '../src/features/map/panel/FitLegend';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { parseUiPrefs, UI_PREFS_KEY, useUiPrefs } from '../src/store/uiPrefs';
import { ANALYSIS_STORE_VERSION, emptySections, useAnalysisStore } from '../src/store/analysis';
import { resetConditionUi } from '../src/lib/conditionUiStore';
import { installFetch } from './helpers/smokeHarness';
import { DashModeContext } from '../src/lib/dashMode';
import { FAR_SWITCH_HELP, FAR_SWITCH_LABEL } from '../src/lib/fitLegendCopy';

const pt = (i: number, status: AppPoint['status']): AppPoint =>
  ({ complexId: `kapt:T${i}`, assetType: 'apartment', name: `단지${i}`, bjd: '1168010100', lon: 127.03 + i * 0.001, lat: 37.5, coord: 'gis_building', originId: null, status }) as AppPoint;
const POINTS = [pt(1, 'green'), pt(2, 'yellow'), pt(3, 'red'), pt(4, 'gray')];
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

const renderLegend = () =>
  render(
    <DashModeContext.Provider value>
      <FitLegend insets={INSETS} />
    </DashModeContext.Provider>,
  );

describe('P52 범례 스위치', () => {
  it('두 스위치 기본 끔, 이름·도움말 문구', () => {
    renderLegend();
    const red = screen.getByTestId('far-switch-red');
    const gray = screen.getByTestId('far-switch-gray');
    expect(red.getAttribute('role')).toBe('switch');
    expect(red.getAttribute('aria-checked')).toBe('false');
    expect(gray.getAttribute('aria-checked')).toBe('false');
    expect(red.textContent).toContain('멀리서도 안 맞는 단지 보기');
    expect(gray.textContent).toContain('멀리서도 판단 못 한 단지 보기');
    expect(FAR_SWITCH_LABEL).toEqual({ farRed: '멀리서도 안 맞는 단지 보기', farGray: '멀리서도 판단 못 한 단지 보기' });
    expect(screen.getByTestId('far-switches-help').textContent).toBe('멀리 볼 때는 맞거나 거의 맞는 단지만 보여요. 가까이 가면 모두 보여요.');
    expect(FAR_SWITCH_HELP).toBe('멀리 볼 때는 맞거나 거의 맞는 단지만 보여요. 가까이 가면 모두 보여요.');
    expect(red.getAttribute('aria-describedby')).toBe('far-pins-help');
  });
  it('신호등 색 설명(5색 줄) 바로 아래에 있다', () => {
    renderLegend();
    const list = screen.getByRole('list', { name: '색으로 거르기' });
    expect(list.nextElementSibling?.getAttribute('data-testid')).toBe('far-switches');
  });
  it('누르면 켜지고 화면 설정에 저장된다(분석 store·주소에는 없음)', () => {
    renderLegend();
    fireEvent.click(screen.getByTestId('far-switch-red'));
    expect(screen.getByTestId('far-switch-red').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('far-switch-gray').getAttribute('aria-checked')).toBe('false');
    const saved = JSON.parse(localStorage.getItem(UI_PREFS_KEY)!) as Record<string, unknown>;
    expect(saved).toMatchObject({ farRed: true, farGray: false });
    fireEvent.click(screen.getByTestId('far-switch-gray'));
    expect(useUiPrefs.getState()).toMatchObject({ farRed: true, farGray: true });
    expect(JSON.stringify(useAnalysisStore.getState())).not.toContain('farRed');
    expect(window.location.search).not.toContain('far');
    useUiPrefs.getState().reload();
    expect(useUiPrefs.getState()).toMatchObject({ farRed: true, farGray: true });
  });
  it('옮기기: 옛 저장값(칸 없음)·틀린 값은 false, 분석 store 버전은 그대로', () => {
    expect(parseUiPrefs({ fontScale: 1, mapColorMode: 'fit' })).toMatchObject({ farRed: false, farGray: false });
    expect(parseUiPrefs({ farRed: 'yes', farGray: 1 })).toMatchObject({ farRed: false, farGray: false });
    expect(parseUiPrefs({ farRed: true })).toMatchObject({ farRed: true, farGray: false });
    expect(parseUiPrefs(null)).toMatchObject({ farRed: false, farGray: false });
    // P52 때는 14 그대로였다. P53에서 목적(purpose)으로 15, P56에서 목적별 답으로 16이 됐다(스위치는 여전히 분석 store 밖 uiPrefs)
    expect(ANALYSIS_STORE_VERSION).toBe(19); // A09a-2 v19(확인 요청 임시 저장)
  });
});
