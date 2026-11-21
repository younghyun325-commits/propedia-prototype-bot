/**
 * P40 D 빈 칸 팝업: 첫 방문 저절로 열림·[나중에] 뒤 다시 안 열림, 진행 표시 "1/3"(P41 A-1: 활용 방식 먼저)·분모는 줄기만 함, [이전], 끝 화면(내가 답함·답에서 정함·이유 목록),
 * 빈 칸이 남으면 [나중에 채우기]만, 4번째 문항 없음, role="dialog"·aria-modal·제목 연결·포커스 가두기·Esc·연 단추로 포커스.
 * 지도(S13) 그리기는 무거워 대시보드 화면 자리에 빈 화면을 둔다(DashboardPage의 첫 방문 규칙만 본다).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import { setCondition } from '../src/lib/conditionProfileStore';
import { conditionDef, UNKNOWN_OPTION_LABEL } from '../src/domain/conditionForm';
import { DERIVE_RULES, NO_LOAN_KEYS } from '../src/domain/deriveConditions';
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

// P41 A-1(D62): 첫 방문은 활용 방식 → 보유 자산 → 대출 3문항. 아래 P40 검사는 활용 방식을 먼저 답한 뒤 이어서 본다.
const answerUse = async () => {
  fireEvent.click(screen.getByTestId('question-option-live'));
  await waitFor(() => expect(screen.getByTestId('question-title').textContent).toBe(conditionDef('funding.totalAssetsMan')!.ask!.question));
};

describe('P40 D-3 저절로 열리는 때', () => {
  it('첫 방문(조건 없음): 저절로 열림, 1/3(활용 방식 → 보유 자산 → 대출), 질문·선택지 = conditionForm', async () => {
    renderDash();
    const p = await popup();
    expect(p.dataset.reason).toBe('first');
    expect(p.getAttribute('role')).toBe('dialog');
    expect(p.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByTestId('question-progress').textContent).toBe('1/3');
    const ask = conditionDef('listing.use')!.ask!;
    const title = screen.getByTestId('question-title');
    expect(title.textContent).toBe(ask.question);
    expect(p.getAttribute('aria-labelledby')).toBe(title.id);
    for (const o of ask.options) expect(screen.getByTestId(`question-option-${o.value}`).textContent).toBe(o.label);
    expect(screen.getByTestId('question-unknown').textContent).toBe(UNKNOWN_OPTION_LABEL);
    expect(screen.queryByTestId('question-prev')).toBeNull();
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'question-popup'))).toEqual([]);
  });
  it('[나중에]로 닫으면 기억해 다시 저절로 열지 않는다', async () => {
    const { unmount } = renderDash();
    await popup();
    fireEvent.click(screen.getByTestId('question-later'));
    await waitFor(() => expect(screen.queryByTestId('question-popup')).toBeNull());
    expect(useUiPrefs.getState().firstVisitDismissed).toBe(true);
    unmount();
    act(() => resetConditionUi());
    renderDash();
    await act(async () => {});
    expect(screen.queryByTestId('question-popup')).toBeNull();
  });
  it('조건이 이미 있으면 첫 방문 팝업 없음', async () => {
    setCondition('listing.use', 'jeonse', 'user');
    renderDash();
    await act(async () => {});
    expect(screen.queryByTestId('question-popup')).toBeNull();
  });
});

describe('P40 D-1·D-2 문항과 끝 화면', () => {
  it('답 → 다음 문항 → 끝 화면: 내가 답함 3 · 답에서 정함 6(대출 없이 → 대출 칸), 이유 목록, [지도 보기]·[내 조건 전부 보기]', async () => {
    renderDash();
    await popup();
    await answerUse();
    fireEvent.click(screen.getByTestId('question-option-r3'));
    await waitFor(() => expect(screen.getByTestId('question-progress').textContent).toBe('3/3'));
    expect(screen.getByTestId('question-title').textContent).toBe(conditionDef('funding.loanChoice')!.ask!.question);
    // [이전]으로 돌아갔다가 다시
    fireEvent.click(screen.getByTestId('question-prev'));
    expect(screen.getByTestId('question-progress').textContent).toBe('2/3');
    fireEvent.click(screen.getByTestId('question-option-r3'));
    fireEvent.click(screen.getByTestId('question-option-none'));
    const done = await screen.findByTestId('question-done');
    expect(screen.getByTestId('question-popup').dataset.step).toBe('done');
    expect(screen.getByTestId('question-done-title').textContent).toBe(POPUP_COPY.doneTitle(3 + NO_LOAN_KEYS.length));
    expect(screen.getByTestId('question-done-answered-value').textContent).toBe('3');
    expect(screen.getByTestId('question-done-derived-value').textContent).toBe(String(NO_LOAN_KEYS.length));
    const reasons = within(done).getByTestId('question-done-reasons');
    expect(reasons.dataset.open).toBe('0');
    fireEvent.click(reasons.querySelector('button')!);
    expect(reasons.textContent).toContain(DERIVE_RULES.find((r) => r.id === 'no-loan')!.reason);
    expect(screen.getByTestId('question-to-map').textContent).toBe(POPUP_COPY.toMap);
    expect(screen.getByTestId('question-to-panel').textContent).toBe(POPUP_COPY.toPanel);
    expect(useAnalysisStore.getState().funding.totalAssetsMan).toBe(100000);
    expect(useAnalysisStore.getState().conditionProfile!.fields['funding.totalAssetsMan']!.source).toBe('user');
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'question-popup'))).toEqual([]);
    fireEvent.click(screen.getByTestId('question-to-panel'));
    await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
  });
  it('분모는 줄기만 한다: 문항이 열린 사이 다른 곳에서 대출을 정하면 3 → 2로 끝', async () => {
    renderDash();
    await popup();
    expect(screen.getByTestId('question-popup').dataset.total).toBe('3');
    act(() => {
      setCondition('funding.loanChoice', 'none', 'user');
    });
    await answerUse();
    fireEvent.click(screen.getByTestId('question-option-r1'));
    await screen.findByTestId('question-done');
    expect(screen.getByTestId('question-popup').dataset.total).toBe('2');
  });
  it("'잘 모르겠어요'는 넘기고(다음 문항), 판정에 필요한 빈 칸이 남으면 끝 화면은 [나중에 채우기]만", async () => {
    renderDash();
    await popup();
    await answerUse();
    fireEvent.click(screen.getByTestId('question-unknown'));
    await waitFor(() => expect(screen.getByTestId('question-progress').textContent).toBe('3/3'));
    fireEvent.click(screen.getByTestId('question-option-none'));
    await screen.findByTestId('question-done');
    // 보유 자산을 넘겨 판정에 필요한 빈 칸 1개(대출 없이 → 연소득은 해당 없음)
    expect(screen.getByTestId('question-done-remaining').textContent).toContain(POPUP_COPY.remaining(1));
    expect(screen.getByTestId('question-fill-later')).toBeTruthy();
    expect(screen.queryByTestId('question-to-map')).toBeNull();
    expect(useConditionUi.getState().skipped.has('funding.totalAssetsMan')).toBe(true);
  });
  it('4번째 문항은 없다(분모 ≤ 3), 수동으로 열면 넘긴 항목도 다시 묻는다', async () => {
    useConditionUi.setState({ skipped: new Set(['funding.totalAssetsMan']), firstAutoOpened: true });
    useUiPrefs.getState().setFirstVisitDismissed(true);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openQuestionPopup('manual', null));
    const p = await popup();
    expect(Number(p.dataset.total)).toBeLessThanOrEqual(3);
    expect(screen.getByTestId('question-title').textContent).toBe(conditionDef('funding.totalAssetsMan')!.ask!.question);
  });
});

describe('P40 D-3 접근성', () => {
  it('포커스 가두기(Tab·Shift+Tab), Esc로 닫기, 닫으면 연 단추로 포커스', async () => {
    useUiPrefs.getState().setFirstVisitDismissed(true);
    render(
      <MemoryRouter>
        <button type="button" data-testid="opener" onClick={(e) => openQuestionPopup('manual', e.currentTarget)}>
          열기
        </button>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    const opener = screen.getByTestId('opener');
    opener.focus();
    fireEvent.click(opener);
    const p = await popup();
    await waitFor(() => expect(p.contains(document.activeElement)).toBe(true));
    const els = [...p.querySelectorAll<HTMLElement>('button:not([disabled])')];
    els[els.length - 1]!.focus();
    fireEvent.keyDown(p, { key: 'Tab' });
    expect(document.activeElement).toBe(els[0]);
    fireEvent.keyDown(p, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(els[els.length - 1]);
    fireEvent.keyDown(p, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('question-popup')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
