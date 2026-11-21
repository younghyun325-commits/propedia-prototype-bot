/**
 * P41 A-1(D62) 첫 방문 3문항: 활용 방식 → 보유 자산 → 대출(기본값인 활용 방식도 첫 방문에만 묻는다, 최대 3문항 그대로).
 * 수동 팝업·붙여넣기 뒤 팝업은 기본값 항목을 묻지 않는다. 끝 화면 "기본값으로 둔 조건: 아파트 · 30평대 [바꾸기]"(패널의 그 묶음),
 * 기본값으로 둔 항목이 없으면 줄이 없다. 글자 예산 question-popup 120자 안.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../src/lazyScreens', async (orig) => {
  const real = await orig<typeof import('../src/lazyScreens')>();
  return { ...real, SCREEN_COMPONENTS: { ...real.SCREEN_COMPONENTS, S13: { ...real.SCREEN_COMPONENTS.S13, Component: () => <div data-testid="map-stub" /> } } };
});

import DashboardPage from '../src/pages/dashboard/DashboardPage';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { openQuestionPopup, resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { runPasteFlow } from '../src/lib/pasteFlow';
import { conditionDef } from '../src/domain/conditionForm';
import { defaultsKept, pickQuestions } from '../src/domain/pickQuestions';
import { POPUP_COPY } from '../src/lib/conditionCopy';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
});

const renderDash = () =>
  render(
    <MemoryRouter>
      <DashboardPage />
      <ConditionOverlays />
    </MemoryRouter>,
  );
const popup = () => screen.findByTestId('question-popup', {}, { timeout: 10_000 });
const title = () => screen.getByTestId('question-title').textContent;

describe('P41 A-1 고르기(순수)', () => {
  it('첫 방문: 활용 방식 → 보유 자산 → 대출, 수동·붙여넣기(firstVisit 없음): 보유 자산 → 대출', () => {
    const p = ensureProfile();
    expect(pickQuestions(p, 3, { auto: true, firstVisit: true }).map((d) => d.key)).toEqual(['listing.use', 'funding.totalAssetsMan', 'funding.loanChoice']);
    expect(pickQuestions(p, 3, { auto: true }).map((d) => d.key)).toEqual(['funding.totalAssetsMan', 'funding.loanChoice']);
    expect(pickQuestions(p, 3).map((d) => d.key)).toEqual(['funding.totalAssetsMan', 'funding.loanChoice']);
    expect(conditionDef('listing.use')!.ask!.askWhenDefault).toBe(true);
    // 활용 방식을 사람이 고르면 첫 방문에도 다시 묻지 않는다
    setCondition('listing.use', 'live', 'user');
    expect(pickQuestions(ensureProfile(), 3, { auto: true, firstVisit: true }).map((d) => d.key)).toEqual(['funding.totalAssetsMan', 'funding.loanChoice']);
  });
  it('askWhenDefault는 활용 방식 하나뿐(최대 3문항 그대로)', () => {
    expect(['listing.use']).toEqual(
      ['listing.use', 'listing.assetTypes', 'regions.band', 'funding.totalAssetsMan', 'funding.loanChoice'].filter((k) => conditionDef(k)?.ask?.askWhenDefault),
    );
  });
});

describe('P41 A-1 첫 방문 팝업', () => {
  it('1/3 활용 방식 → 2/3 보유 자산 → 3/3 대출 → 끝 화면 기본값 줄(아파트 · 30평대)과 [바꾸기]', async () => {
    renderDash();
    const p = await popup();
    expect(p.dataset.reason).toBe('first');
    expect(screen.getByTestId('question-progress').textContent).toBe('1/3');
    expect(title()).toBe(conditionDef('listing.use')!.ask!.question);
    // 기본값(실거주)은 고른 것처럼 보이지 않는다
    expect(screen.getByTestId('question-option-live').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByTestId('question-option-jeonse'));
    await waitFor(() => expect(screen.getByTestId('question-progress').textContent).toBe('2/3'));
    expect(title()).toBe(conditionDef('funding.totalAssetsMan')!.ask!.question);
    fireEvent.click(screen.getByTestId('question-option-r3'));
    await waitFor(() => expect(screen.getByTestId('question-progress').textContent).toBe('3/3'));
    expect(title()).toBe(conditionDef('funding.loanChoice')!.ask!.question);
    fireEvent.click(screen.getByTestId('question-option-none'));
    await screen.findByTestId('question-done');
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    const line = screen.getByTestId('question-done-defaults');
    expect(line.textContent).toContain(POPUP_COPY.defaultsKept);
    expect(line.textContent).toContain('아파트 · 30평대');
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'question-popup'))).toEqual([]);
    fireEvent.click(screen.getByTestId('question-done-defaults-change'));
    const panel = await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
    expect(panel).toBeTruthy();
    expect(useConditionUi.getState().panel?.group).toBe('home');
  });
  it('기본값으로 둔 항목이 없으면 끝 화면에 줄이 없다', async () => {
    setCondition('listing.assetTypes', ['apartment'], 'user');
    setCondition('regions.band', ['30'], 'user');
    expect(defaultsKept(ensureProfile()).map((d) => d.key)).not.toContain('listing.assetTypes');
    useUiPrefs.getState().setFirstVisitDismissed(true);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openQuestionPopup('manual', null));
    await popup();
    // 수동 팝업은 활용 방식(기본값)을 묻지 않는다
    expect(title()).toBe(conditionDef('funding.totalAssetsMan')!.ask!.question);
    fireEvent.click(screen.getByTestId('question-option-r3'));
    await waitFor(() => expect(title()).toBe(conditionDef('funding.loanChoice')!.ask!.question));
    fireEvent.click(screen.getByTestId('question-option-none'));
    await screen.findByTestId('question-done');
    // 활용 방식은 아직 기본값이라 줄에 남는다 → 사람이 고르면 줄이 사라진다
    expect(screen.getByTestId('question-done-defaults').textContent).toContain('실거주');
    act(() => {
      setCondition('listing.use', 'live', 'user');
    });
    await waitFor(() => expect(screen.queryByTestId('question-done-defaults')).toBeNull());
  });
  it('붙여넣기 뒤 팝업도 기본값인 활용 방식을 묻지 않는다', async () => {
    useUiPrefs.getState().setFirstVisitDismissed(true);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => {
      runPasteFlow([{ key: 'regions.band', value: ['20'], said: true }]);
    });
    const p = await popup();
    expect(p.dataset.reason).toBe('paste');
    expect(p.dataset.total).toBe('2');
    expect(title()).toBe(conditionDef('funding.totalAssetsMan')!.ask!.question);
  });
});
