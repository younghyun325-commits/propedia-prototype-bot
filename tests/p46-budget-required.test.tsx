/**
 * P46 A(D111) 예산 필수: 첫 방문 팝업·질문 3개·AI 링크/붙여넣기/연결 코드 어느 길로 채워도 예산(보유 자산 합계)이 빈 채로 끝나지 않는다.
 * - 첫 방문: 1번째 문항 = 예산, '잘 모르겠어요' 없음, 직접 입력 칸
 * - 질문 3개: ③에 "건너뛰고 확인하기"·"대출도 같이 볼까요?" 없음
 * - AI 길(링크·붙여넣기·연결 코드 = applyLinkConditions·runPasteFlow): 예산이 비어 있으면 [나중에]·넘김과 상관없이 팝업, 첫 문항 = 예산 + 안내 줄
 * - 닫으면 지도 위 띠(닫기 없음), 같은 세션에서는 다시 저절로 열지 않고 새 세션에는 다시 연다
 * - 설정 화면에는 띠가 없다(띠는 대시보드 페이지에만)
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../src/proLazyScreens', async (orig) => {
  const real = await orig<typeof import('../src/proLazyScreens')>();
  return { ...real, SCREEN_COMPONENTS: { ...real.SCREEN_COMPONENTS, S13: { ...real.SCREEN_COMPONENTS.S13, Component: () => <div data-testid="map-stub" /> } } };
});

import DashboardPage from '../src/pages/dashboard/DashboardPage';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import Quick3Flow from '../src/pages/analyze/Quick3Flow';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { budgetPopupClosedThisSession, resetBudgetPopupClosed, resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { runPasteFlow } from '../src/lib/pasteFlow';
import { applyLinkConditions } from '../src/lib/linkApply';
import { readConditionLink } from '../src/domain/conditionLink';
import { BUDGET_QUESTION, conditionDef } from '../src/domain/conditionForm';
import { BUDGET_AI_NOTE, BUDGET_BANNER_TEXT } from '../src/lib/conditionCopy';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';
import { passPurposeStep } from './helpers/purposeStep';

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
const overlays = () =>
  render(
    <MemoryRouter>
      <ConditionOverlays />
    </MemoryRouter>,
  );
const popup = () => screen.findByTestId('question-popup', {}, { timeout: 10_000 });
const title = () => screen.getByTestId('question-title').textContent;

describe('P46 A-1 세 길', () => {
  it('첫 방문: 첫 문항 = 예산, 잘 모르겠어요 없음, 구간 5개 + 직접 입력', async () => {
    renderDash();
    await popup();
    // P53: 첫 방문은 목적 단계 다음이 예산(1단계 목적 → 2단계 예산)
    await passPurposeStep();
    expect(title()).toBe(BUDGET_QUESTION);
    expect(BUDGET_QUESTION).toContain('집 사는 데 쓸 수 있는 돈(보유 자산 합계)');
    expect(screen.queryByTestId('question-unknown')).toBeNull();
    expect(conditionDef('funding.totalAssetsMan')!.ask!.options).toHaveLength(5);
    expect(screen.getByTestId('question-manual')).toBeTruthy();
  });
  it('질문 3개: ③은 건너뛸 수 없고 대출 줄 없음', () => {
    render(
      <MemoryRouter>
        <Quick3Flow step="3" go={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('quick3-skip')).toBeNull();
    expect(screen.queryByText('대출도 같이 볼까요?')).toBeNull();
    expect(screen.getByRole('heading', { name: BUDGET_QUESTION })).toBeTruthy();
  });
  it('붙여넣기 뒤: [나중에]로 닫았고 예산을 넘겼어도 팝업, 첫 문항 = 예산 + 안내 줄', async () => {
    useUiPrefs.getState().setFirstVisitDismissed(true);
    useConditionUi.setState({ skipped: new Set(['funding.totalAssetsMan']) });
    overlays();
    act(() => {
      runPasteFlow([{ key: 'listing.use', value: 'live', said: true }]);
    });
    const p = await popup();
    expect(p.dataset.reason).toBe('paste');
    expect(title()).toBe(BUDGET_QUESTION);
    expect(screen.getByTestId('question-budget-ai-note').textContent).toBe(BUDGET_AI_NOTE);
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'question-popup'))).toEqual([]);
  });
  it('조건 링크(#c=)·연결 코드(같은 적용 함수) 뒤: 예산이 비어 있으면 팝업 첫 문항 = 예산', async () => {
    useUiPrefs.getState().setFirstVisitDismissed(true);
    overlays();
    const link = readConditionLink('#c=' + Buffer.from(JSON.stringify({ v: 1, fields: { 'listing.use': 'live' } })).toString('base64url'));
    expect(link.ok).toBe(true);
    if (!link.ok) return;
    act(() => {
      applyLinkConditions(link.link, 'fill');
    });
    await popup();
    expect(title()).toBe(BUDGET_QUESTION);
    expect(screen.getByTestId('question-budget-ai-note')).toBeTruthy();
  });
  it('예산이 들어 있으면 AI 길 뒤 팝업 없음(예산 말고 물을 빈 칸이 없음)', () => {
    useAnalysisStore.getState().setSection('funding', { totalAssetsMan: 70000 });
    useUiPrefs.getState().setFirstVisitDismissed(true);
    overlays();
    let r!: ReturnType<typeof runPasteFlow>;
    act(() => {
      r = runPasteFlow([{ key: 'listing.use', value: 'live', said: true }]);
    });
    expect(r.popupOpened).toBe(false);
  });
});

describe('P46 A-2 닫았을 때', () => {
  it('닫으면 띠(닫기 없음, [넣기] = 예산 문항), 같은 세션 재오픈 없음, 새 세션 재오픈, 예산을 넣으면 띠 사라짐', async () => {
    const { unmount } = renderDash();
    await popup();
    await passPurposeStep();
    fireEvent.click(screen.getByTestId('question-later'));
    await waitFor(() => expect(screen.queryByTestId('question-popup')).toBeNull());
    expect(budgetPopupClosedThisSession()).toBe(true);
    const banner = screen.getByTestId('budget-banner');
    expect(banner.textContent).toContain(BUDGET_BANNER_TEXT);
    expect(within(banner).getAllByRole('button')).toHaveLength(1);
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'budget-banner'))).toEqual([]);
    unmount();
    act(() => useConditionUi.setState({ popup: null, firstAutoOpened: false }));
    renderDash();
    await act(async () => {});
    expect(screen.queryByTestId('question-popup')).toBeNull();
    fireEvent.click(screen.getByTestId('budget-banner-fill'));
    await popup();
    expect(title()).toBe(BUDGET_QUESTION);
    fireEvent.click(screen.getByTestId('question-option-r2'));
    await waitFor(() => expect(screen.queryByTestId('budget-banner')).toBeNull());
    cleanup();
    // 새 세션: 예산이 다시 비면 [나중에](firstVisitDismissed)와 상관없이 저절로 열린다
    act(() => {
      useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
      resetConditionUi();
      resetBudgetPopupClosed();
    });
    expect(useUiPrefs.getState().firstVisitDismissed).toBe(true);
    renderDash();
    expect((await popup()).dataset.reason).toBe('budget');
    expect(title()).toBe(BUDGET_QUESTION);
  });
  it('띠는 대시보드 페이지에만(설정 화면·옛 흐름에는 없음)', () => {
    const settings = fs.readFileSync(path.join(process.cwd(), 'src', 'pages', 'settings', 'SettingsPage.tsx'), 'utf8');
    expect(settings).not.toContain('BudgetBanner');
    const users = ['src/pages/dashboard/DashboardPage.tsx'];
    for (const f of users) expect(fs.readFileSync(path.join(process.cwd(), f), 'utf8')).toContain('<BudgetBanner />');
  });
});
