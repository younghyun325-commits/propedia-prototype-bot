/**
 * P53 2-1 첫 방문 흐름: 1단계 목적("어떤 목적으로 보세요?" 카드 4개·안내 한 줄·[다음]) → 2단계 예산(P46 팝업 그대로).
 * [다음]은 카드를 골라야 켜진다('아직 안 정함'도 고른 것), [건너뛰기] 없음. 링크로 목적이 들어오면 그 카드가 미리 골라져 있다(단계는 건너뛰지 않음).
 * 저장값이 있는 기존 사용자에게는 목적 단계가 저절로 뜨지 않는다.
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
import { resetConditionUi } from '../src/lib/conditionUiStore';
import { setCondition } from '../src/lib/conditionProfileStore';
import { BUDGET_QUESTION } from '../src/domain/conditionForm';
import { PURPOSE_DESC, PURPOSE_LABEL, PURPOSES } from '../src/domain/purpose';
import { PURPOSE_COPY } from '../src/lib/purposeCopy';
import { conditionLinkUrl } from '../src/domain/conditionLink';
import { applyLinkConditions } from '../src/lib/linkApply';
import { readConditionLink } from '../src/domain/conditionLink';
import { budgetProblems, measureTextBudget } from '../scripts/review/text-budget';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  resetConditionUi();
  useAnalysisStore.getState().reset();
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

describe('P53 첫 방문 1단계 목적 → 2단계 예산', () => {
  it('카드 4개·안내 한 줄, [다음]은 고르기 전 꺼짐·고른 뒤 켜짐, 건너뛰기 없음, 글자 예산', async () => {
    renderDash();
    const step = await screen.findByTestId('purpose-step', {}, { timeout: 10_000 });
    expect(screen.getByTestId('question-popup').dataset.step).toBe('purpose');
    expect(screen.getByTestId('purpose-step-title').textContent).toBe(PURPOSE_COPY.question);
    expect(screen.getByTestId('purpose-step-note').textContent).toBe(PURPOSE_COPY.note);
    for (const p of PURPOSES) {
      const c = screen.getByTestId(`purpose-card-${p}`);
      expect(c.textContent).toBe(`${PURPOSE_LABEL[p]}${PURPOSE_DESC[p]}`);
      expect(c.getAttribute('aria-checked')).toBe('false');
    }
    expect(step.textContent).not.toMatch(/건너뛰기/);
    expect(screen.queryByTestId('question-later')).toBeNull();
    const next = screen.getByTestId('purpose-next') as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    fireEvent.click(screen.getByTestId('purpose-card-unset'));
    expect(next.disabled).toBe(false);
    expect(budgetProblems(measureTextBudget(document).filter((r) => r.area === 'purpose-step'))).toEqual([]);
    fireEvent.click(next);
    await waitFor(() => expect(screen.getByTestId('question-title').textContent).toBe(BUDGET_QUESTION));
    expect(screen.getByTestId('question-progress').textContent).toBe('1/2');
    expect(useAnalysisStore.getState().purpose).toBe('unset');
  });
  it('원정 투자자를 고르면 목적 저장 + 활용 방식을 전세 놓기로 미리 골라(답에서 정함) 활용 방식 문항은 묻지 않는다', async () => {
    renderDash();
    await screen.findByTestId('purpose-step', {}, { timeout: 10_000 });
    fireEvent.click(screen.getByTestId('purpose-card-remote_investor'));
    expect(screen.getByTestId('purpose-card-remote_investor').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('purpose-next'));
    await waitFor(() => expect(screen.getByTestId('question-title').textContent).toBe(BUDGET_QUESTION));
    expect(useAnalysisStore.getState().purpose).toBe('remote_investor');
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    expect(screen.getByTestId('question-progress').textContent).toBe('1/1');
  });
  it('링크로 목적이 들어왔고 첫 방문이면 목적 단계에 그 카드가 미리 골라져 있다(단계는 건너뛰지 않음)', async () => {
    useUiPrefs.getState().setFirstVisitDismissed(false);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    const r = readConditionLink(conditionLinkUrl('https://site.test', { 'listing.assetTypes': { value: ['apartment'], s: 'said' } }, { purpose: 'move_up' }));
    if (!r.ok) throw new Error('링크 읽기 실패');
    act(() => {
      applyLinkConditions(r.link, 'fill');
    });
    await screen.findByTestId('purpose-step', {}, { timeout: 10_000 });
    expect(screen.getByTestId('question-popup').dataset.reason).toBe('paste');
    expect(screen.getByTestId('purpose-card-move_up').getAttribute('aria-checked')).toBe('true');
    expect((screen.getByTestId('purpose-next') as HTMLButtonElement).disabled).toBe(false);
  });
  it('기존 사용자(저장값 있음)에게는 목적 단계가 저절로 뜨지 않는다(예산 팝업만, 목적은 unset)', async () => {
    setCondition('listing.use', 'jeonse', 'user');
    renderDash();
    const p = await screen.findByTestId('question-popup', {}, { timeout: 10_000 });
    expect(p.dataset.reason).toBe('budget');
    expect(screen.queryByTestId('purpose-step')).toBeNull();
    expect(useAnalysisStore.getState().purpose).toBe('unset');
  });
});
