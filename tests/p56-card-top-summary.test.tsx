/**
 * P56 D190 카드 맨 위 요약: 전체 목적이 있으면 단지 이름 줄 바로 아래 한 줄(왼쪽 4px 막대), unset이면 없음,
 * 카드 안 탭을 바꿔도 맨 위는 전체 목적 그대로, 확인 전은 점 ●(툴팁) + 읽기 프로그램용 "확인 전" 글자.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { PURPOSE_VIEW_COPY as C } from '../src/lib/purposeViewCopy';
import { installFetch } from './helpers/smokeHarness';
import { openPurpose, renderCard, rulesReady } from './helpers/p54Card';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';

const set = (purpose: 'unset' | 'first_home' | 'move_up' | 'remote_investor') => {
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose, pathTouchedByUser: false });
  setCondition('funding.totalAssetsMan', 120000, 'user');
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

describe('P56 카드 맨 위 요약', () => {
  it('목적이 있으면 이름 줄 바로 아래 한 줄, 막대·점·읽기 프로그램용 확인 전', async () => {
    set('remote_investor');
    renderCard();
    const top = await screen.findByTestId('card-top-summary');
    // 이름 줄(dash-card-head) 바로 다음
    expect(screen.getByTestId('dash-card-head').nextElementSibling).toBe(top);
    expect(top.style.borderLeftWidth).toBe('4px');
    // 은마 가짜 판정은 빨강·가격 → 틀 1 + 2문장째(원정 투자자 1순위 = 토지거래허가구역)
    await waitFor(() => expect(top.getAttribute('data-second')).toBe('1'));
    expect(top.textContent).toContain('가격 조건이 맞지 않아요.');
    expect(top.textContent).toContain('토지거래허가구역도 확인할 점이에요.');
    const dot = within(top).getByTestId('card-top-dot');
    expect(dot.textContent).toBe('●');
    expect(dot.getAttribute('title')).toBe(C.unverifiedDot);
    expect(dot).toHaveAttribute('aria-hidden', 'true');
    expect(within(top).getByText('확인 전').className).toContain('sr-only');
  });
  it('unset이면 없음', () => {
    set('unset');
    renderCard();
    expect(screen.queryByTestId('card-top-summary')).toBeNull();
  });
  it('카드 안 탭을 바꿔도 맨 위는 전체 목적 기준', async () => {
    set('first_home');
    renderCard();
    const top = await screen.findByTestId('card-top-summary');
    await waitFor(() => expect(top.textContent).toContain('대출 한도 규칙도 확인할 점이에요.'));
    // 접힌 기본 상태 글자 예산 200자 안
    expect(netChars(measureTextBudget(document).find((x) => x.area === 'inspector-complex')!)).toBeLessThanOrEqual(200);
    openPurpose();
    await rulesReady();
    fireEvent.click(screen.getByTestId('purpose-tab-move_up'));
    await waitFor(() => expect(screen.getByTestId('purpose-summary').textContent).toContain('집 수에 따른 취득세도 확인할 점이에요.'));
    expect(screen.getByTestId('card-top-summary').textContent).toContain('대출 한도 규칙도 확인할 점이에요.');
  });
});
