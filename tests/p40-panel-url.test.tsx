/**
 * P40 E-4 내 조건 패널 주소: 열면 cp=1을 push(지도 키 d= 등은 그대로), 닫으면 뒤로 가기와 같다, 뒤로 가기로 닫힌다,
 * 새로 고침(처음 들어옴)에 cp=1이 있으면 닫힌 채 시작하고 주소에서 지운다. 지도 주소 합치기(mergeAppSearch)는 cp를 지우지 않는다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { closeConditionPanel, openConditionPanel, resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { mergeAppSearch } from '../src/features/map/state/url';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  window.history.replaceState(null, '', '/?d=1168010600');
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
});

const mount = () =>
  render(
    <MemoryRouter>
      <ConditionOverlays />
    </MemoryRouter>,
  );

describe('P40 E-4 cp=1', () => {
  it('열면 push(기록 하나 늘고 d=는 그대로), 닫으면 뒤로 가기', async () => {
    mount();
    const len = window.history.length;
    act(() => openConditionPanel());
    expect(new URLSearchParams(window.location.search).get('cp')).toBe('1');
    expect(new URLSearchParams(window.location.search).get('d')).toBe('1168010600');
    expect(window.history.length).toBe(len + 1);
    await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
    act(() => closeConditionPanel());
    await waitFor(() => expect(new URLSearchParams(window.location.search).get('cp')).toBeNull());
    expect(screen.queryByTestId('condition-panel')).toBeNull();
  });
  it('뒤로 가기로 닫힌다(popstate)', async () => {
    mount();
    act(() => openConditionPanel());
    await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
    act(() => window.history.back());
    await waitFor(() => expect(useConditionUi.getState().panel).toBeNull());
    await waitFor(() => expect(screen.queryByTestId('condition-panel')).toBeNull());
  });
  it('새로 고침에 cp=1이 있으면 닫힌 채 시작하고 주소에서 지운다', async () => {
    window.history.replaceState(null, '', '/?d=1168010600&cp=1');
    mount();
    await act(async () => {});
    expect(new URLSearchParams(window.location.search).get('cp')).toBeNull();
    expect(new URLSearchParams(window.location.search).get('d')).toBe('1168010600');
    expect(screen.queryByTestId('condition-panel')).toBeNull();
  });
  it('지도 주소 합치기는 cp를 남긴다(패널이 열린 채 지도를 움직여도 닫히지 않음)', () => {
    expect(mergeAppSearch('?d=1168010600&cp=1', 'z=15')).toBe('?d=1168010600&cp=1&z=15');
    expect(mergeAppSearch('?d=1168010600', 'z=15')).toBe('?d=1168010600&z=15');
  });
});
