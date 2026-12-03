/**
 * P40 D 빈 칸 팝업(P46: 첫 방문 = 보유 자산 → 활용 방식 2문항, 예산은 건너뛸 수 없음): 첫 방문 저절로 열림·[나중에] 뒤 같은 세션에는 안 열림, 진행 표시·분모는 줄기만 함, [이전], 끝 화면(내가 답함·답에서 정함·이유 목록),
 * 빈 칸이 남으면 [나중에 채우기]만, 4번째 문항 없음, role="dialog"·aria-modal·제목 연결·포커스 가두기·Esc·연 단추로 포커스.
 * 지도(S13) 그리기는 무거워 대시보드 화면 자리에 빈 화면을 둔다(DashboardPage의 첫 방문 규칙만 본다).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../src/proLazyScreens', async (orig) => {
  const real = await orig<typeof import('../src/proLazyScreens')>();
  return { ...real, SCREEN_COMPONENTS: { ...real.SCREEN_COMPONENTS, S13: { ...real.SCREEN_COMPONENTS.S13, Component: () => <div data-testid="map-stub" /> } } };
});

import DashboardPage from '../src/pages/dashboard/DashboardPage';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { openQuestionPopup, resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { setCondition } from '../src/lib/conditionProfileStore';
import { conditionDef, UNKNOWN_OPTION_LABEL } from '../src/domain/conditionForm';
import { DERIVE_RULES } from '../src/domain/deriveConditions';
import { POPUP_COPY } from '../src/lib/conditionCopy';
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
const popup = () => screen.findByTestId('question-popup', {}, { timeout: 10_000 });
// P53: 첫 방문 자동 팝업은 맨 앞에 목적 단계가 있다('아직 안 정함'으로 지나가면 문항·번호는 P46 그대로)
const firstPopup = async () => {
  const p = await popup();
  await passPurposeStep();
  return p;
};

// P46 D111·D112: 첫 방문은 보유 자산(예산, 건너뛸 수 없음) → 활용 방식 2문항, 대출 문항 없음.
const budgetQ = () => conditionDef('funding.totalAssetsMan')!.ask!.question;

describe('P40 D-3 저절로 열리는 때', () => {
  it('첫 방문(조건 없음): 저절로 열림, 1/2(보유 자산 → 활용 방식), 질문·선택지 = conditionForm, 예산은 잘 모르겠어요 없음', async () => {
    renderDash();
    const p = await firstPopup();
    expect(p.dataset.reason).toBe('first');
    expect(p.getAttribute('role')).toBe('dialog');
    expect(p.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByTestId('question-progress').textContent).toBe('1/2');
    const ask = conditionDef('funding.totalAssetsMan')!.ask!;
    const title = screen.getByTestId('question-title');
    expect(title.textContent).toBe(ask.question);
    expect(p.getAttribute('aria-labelledby')).toBe(title.id);
    for (const o of ask.options) expect(screen.getByTestId(`question-option-${o.value}`).textContent).toBe(o.label);
    expect(screen.queryByTestId('question-unknown')).toBeNull();
    expect(screen.getByTestId('question-manual')).toBeTruthy();
    expect(screen.queryByTestId('question-prev')).toBeNull();
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'question-popup'))).toEqual([]);
    // 활용 방식 문항에는 '잘 모르겠어요'가 있다
    fireEvent.click(screen.getByTestId('question-option-r3'));
    await waitFor(() => expect(screen.getByTestId('question-title').textContent).toBe(conditionDef('listing.use')!.ask!.question));
    expect(screen.getByTestId('question-unknown').textContent).toBe(UNKNOWN_OPTION_LABEL);
  });
  it('[나중에]로 닫으면 같은 세션에는 다시 저절로 열지 않고, 예산이 비어 있으면 새 세션에는 다시 연다(D111)', async () => {
    const { unmount } = renderDash();
    await firstPopup();
    fireEvent.click(screen.getByTestId('question-later'));
    await waitFor(() => expect(screen.queryByTestId('question-popup')).toBeNull());
    expect(useUiPrefs.getState().firstVisitDismissed).toBe(true);
    unmount();
    // 같은 세션(다시 그림)
    act(() => useConditionUi.setState({ popup: null, firstAutoOpened: false }));
    renderDash();
    await act(async () => {});
    expect(screen.queryByTestId('question-popup')).toBeNull();
    expect(screen.getByTestId('budget-banner')).toBeTruthy();
    cleanup();
    // 새 세션
    act(() => resetConditionUi());
    renderDash();
    const p = await popup();
    expect(p.dataset.reason).toBe('budget');
    expect(screen.getByTestId('question-title').textContent).toBe(budgetQ());
  });
  it('예산이 이미 있으면 저절로 열지 않는다(다른 조건만 있으면 예산 팝업)', async () => {
    setCondition('listing.use', 'jeonse', 'user');
    renderDash();
    const p = await popup();
    expect(p.dataset.reason).toBe('budget');
    cleanup();
    act(() => resetConditionUi());
    setCondition('funding.totalAssetsMan', 70000, 'user');
    renderDash();
    await act(async () => {});
    expect(screen.queryByTestId('question-popup')).toBeNull();
    expect(screen.queryByTestId('budget-banner')).toBeNull();
  });
});

describe('P40 D-1·D-2 문항과 끝 화면', () => {
  it('답 → 다음 문항 → 끝 화면: 내가 답함 2 · 답에서 정함 0, [이전], [지도 보기]·[내 조건 전부 보기]', async () => {
    renderDash();
    await firstPopup();
    fireEvent.click(screen.getByTestId('question-option-r3'));
    await waitFor(() => expect(screen.getByTestId('question-progress').textContent).toBe('2/2'));
    expect(screen.getByTestId('question-title').textContent).toBe(conditionDef('listing.use')!.ask!.question);
    // [이전]으로 돌아갔다가 다시
    fireEvent.click(screen.getByTestId('question-prev'));
    expect(screen.getByTestId('question-progress').textContent).toBe('1/2');
    fireEvent.click(screen.getByTestId('question-option-r3'));
    fireEvent.click(screen.getByTestId('question-option-live'));
    await screen.findByTestId('question-done');
    expect(screen.getByTestId('question-popup').dataset.step).toBe('done');
    expect(screen.getByTestId('question-done-title').textContent).toBe(POPUP_COPY.doneTitle(2));
    expect(screen.getByTestId('question-done-answered-value').textContent).toBe('2');
    expect(screen.getByTestId('question-done-derived-value').textContent).toBe('0');
    expect(screen.queryByTestId('question-done-reasons')).toBeNull();
    expect(DERIVE_RULES.some((r) => r.id === 'no-loan')).toBe(false);
    expect(screen.getByTestId('question-to-map').textContent).toBe(POPUP_COPY.toMap);
    expect(screen.getByTestId('question-to-panel').textContent).toBe(POPUP_COPY.toPanel);
    expect(useAnalysisStore.getState().funding.totalAssetsMan).toBe(100000);
    expect(useAnalysisStore.getState().conditionProfile!.fields['funding.totalAssetsMan']!.source).toBe('user');
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'question-popup'))).toEqual([]);
    fireEvent.click(screen.getByTestId('question-to-panel'));
    await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
  });
  it('직접 입력으로 예산을 넣을 수 있다(만 원, 0보다 커야 함)', async () => {
    renderDash();
    await firstPopup();
    const next = screen.getByTestId('question-manual-next') as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(POPUP_COPY.manual), { target: { value: '85000' } });
    expect(next.disabled).toBe(false);
    fireEvent.click(next);
    await waitFor(() => expect(screen.getByTestId('question-title').textContent).toBe(conditionDef('listing.use')!.ask!.question));
    expect(useAnalysisStore.getState().funding.totalAssetsMan).toBe(85000);
  });
  it('분모는 줄기만 한다: 문항이 열린 사이 다른 곳에서 활용 방식을 정하면 2 → 1로 끝', async () => {
    renderDash();
    await firstPopup();
    expect(screen.getByTestId('question-popup').dataset.total).toBe('2');
    act(() => {
      setCondition('listing.use', 'jeonse', 'user');
    });
    fireEvent.click(screen.getByTestId('question-option-r1'));
    await screen.findByTestId('question-done');
    expect(screen.getByTestId('question-popup').dataset.total).toBe('1');
  });
  it("'잘 모르겠어요'는 넘기고(다음 문항) — 예산을 넣었으면 끝 화면은 [지도 보기]", async () => {
    renderDash();
    await firstPopup();
    fireEvent.click(screen.getByTestId('question-option-r1'));
    await waitFor(() => expect(screen.getByTestId('question-progress').textContent).toBe('2/2'));
    fireEvent.click(screen.getByTestId('question-unknown'));
    await screen.findByTestId('question-done');
    expect(screen.queryByTestId('question-done-remaining')).toBeNull();
    expect(screen.getByTestId('question-to-map')).toBeTruthy();
    expect(useConditionUi.getState().skipped.has('listing.use')).toBe(true);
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
