/**
 * P56 2-1·2-2 "더 알려 주기": 버튼 문구 두 가지 · 탭 목적별 질문 2개 · 고르면 바로 저장·반영("내 답 반영") · [지우기] · 미래 연·월 불가 · 안내 한 줄 · radiogroup·방향키 · 탭 unset이면 없음.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { FOLLOW_UP_COPY as F } from '../src/lib/purposeViewCopy';
import { emptyPurposeAnswers } from '../src/domain/purposeAnswers';
import { installFetch } from './helpers/smokeHarness';
import { openPurpose, renderCard, rulesReady } from './helpers/p54Card';

const set = (purpose: 'unset' | 'first_home' | 'move_up' | 'remote_investor') => {
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose, pathTouchedByUser: false, purposeAnswers: emptyPurposeAnswers() });
  setCondition('funding.totalAssetsMan', 120000, 'user');
};
const open = async () => {
  renderCard();
  openPurpose();
  await rulesReady();
  fireEvent.click(screen.getByTestId('followup-toggle'));
  return screen.getByTestId('followup-area');
};
beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P56 더 알려 주기', () => {
  it('원정 투자자: 버튼 문구, 질문 2개(radiogroup), 안내 한 줄', async () => {
    set('remote_investor');
    renderCard();
    openPurpose();
    await rulesReady();
    const btn = screen.getByTestId('followup-toggle');
    expect(btn.textContent).toBe(F.open);
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(btn);
    const area = screen.getByTestId('followup-area');
    const qs = within(area).getAllByTestId('followup-question').map((q) => q.getAttribute('data-key'));
    expect(qs).toEqual(['ri_home_count', 'ri_live_plan']);
    expect(within(area).getAllByRole('radiogroup')).toHaveLength(2);
    expect(within(area).getByTestId('followup-note').textContent).toBe(F.note);
  });
  it('고르면 바로 저장·반영("내 답 반영"), 버튼이 "내 답 바꾸기 (답한 질문 n개)", 지우기', async () => {
    set('remote_investor');
    const area = await open();
    fireEvent.click(within(area).getByTestId('followup-ri_home_count-1'));
    expect(useAnalysisStore.getState().purposeAnswers.remote_investor).toEqual({ ri_home_count: '1' });
    await waitFor(() => expect(screen.getAllByTestId('purpose-rule-variant').length).toBeGreaterThan(0));
    expect(screen.getByTestId('followup-toggle').textContent).toBe(F.change(1));
    fireEvent.click(within(area).getByTestId('followup-ri_live_plan-none'));
    expect(screen.getByTestId('followup-toggle').textContent).toBe(F.change(2));
    fireEvent.click(within(area).getByTestId('followup-ri_home_count-clear'));
    fireEvent.click(within(area).getByTestId('followup-ri_live_plan-clear'));
    expect(useAnalysisStore.getState().purposeAnswers.remote_investor).toEqual({});
    expect(screen.queryByTestId('purpose-rule-variant')).toBeNull();
    expect(screen.getByTestId('followup-toggle').textContent).toBe(F.open);
  });
  it('방향키로 다음 답을 고름(roving)', async () => {
    set('remote_investor');
    const area = await open();
    const first = within(area).getByTestId('followup-ri_live_plan-has');
    fireEvent.click(first);
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(useAnalysisStore.getState().purposeAnswers.remote_investor.ri_live_plan).toBe('none');
    expect(within(area).getByTestId('followup-ri_live_plan-none')).toHaveAttribute('aria-checked', 'true');
  });
  it('갈아타기: 연·월 상자(미래 월은 못 고름)·모름, 무주택 질문 2개', async () => {
    set('move_up');
    const area = await open();
    expect(within(area).getAllByTestId('followup-question').map((q) => q.getAttribute('data-key'))).toEqual(['mu_bought_when', 'mu_sell_plan']);
    const now = new Date();
    const yearSel = within(area).getByTestId('followup-mu_bought_when-year') as HTMLSelectElement;
    const years = [...yearSel.options].map((o) => o.value).filter(Boolean).map(Number);
    expect(Math.max(...years)).toBe(now.getFullYear());
    expect(Math.min(...years)).toBe(now.getFullYear() - 30);
    act(() => {
      fireEvent.change(yearSel, { target: { value: String(now.getFullYear()) } });
    });
    const monthSel = within(area).getByTestId('followup-mu_bought_when-month') as HTMLSelectElement;
    const future = [...monthSel.options].filter((o) => o.value && Number(o.value) > now.getMonth() + 1);
    expect(future.every((o) => o.disabled)).toBe(true);
    act(() => {
      fireEvent.change(monthSel, { target: { value: String(now.getMonth() + 1) } });
    });
    expect(useAnalysisStore.getState().purposeAnswers.move_up.mu_bought_when).toEqual({ year: now.getFullYear(), month: now.getMonth() + 1 });
    fireEvent.click(within(area).getByTestId('followup-mu_bought_when-unknown'));
    expect(useAnalysisStore.getState().purposeAnswers.move_up.mu_bought_when).toBe('unknown');
    fireEvent.click(within(area).getByTestId('followup-mu_bought_when-clear'));
    expect(useAnalysisStore.getState().purposeAnswers.move_up).toEqual({});
    cleanup();
    set('first_home');
    const a2 = await open();
    expect(within(a2).getAllByTestId('followup-question').map((q) => q.getAttribute('data-key'))).toEqual(['fh_first_purchase', 'fh_household_no_home']);
  });
  it('탭 목적을 바꾸면 그 목적의 질문, 탭 unset이면 버튼 없음', async () => {
    set('unset');
    renderCard();
    openPurpose();
    await rulesReady();
    expect(screen.queryByTestId('followup-toggle')).toBeNull();
    fireEvent.click(screen.getByTestId('purpose-tab-first_home'));
    fireEvent.click(screen.getByTestId('followup-toggle'));
    expect(within(screen.getByTestId('followup-area')).getAllByTestId('followup-question')[0]!.getAttribute('data-key')).toBe('fh_first_purchase');
  });
});
