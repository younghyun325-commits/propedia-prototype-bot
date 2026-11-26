/**
 * P54 4-2 목적 unset: 요약 상자 없음, 고른 탭 없음(첫 탭이 Tab 순서), 안내 한 줄, 순서는 기존 "알아 둘 규칙"부터(토지거래허가 → 규제·대출·세금 표 순서),
 * "내 조건에서는" 상자 없음, 가격·평형·선호 조건은 여기 나오지 않음(좋은 점·아쉬운 점에 있음), [이 목적으로 정하기]·"내 목적이에요" 없음.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { PURPOSE_VIEW_COPY as C } from '../src/lib/purposeViewCopy';
import { UNSET_ORDER } from '../src/domain/purposeView';
import { installFetch } from './helpers/smokeHarness';
import { openPurpose, renderCard, ruleIds } from './helpers/p54Card';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose: 'unset', pathTouchedByUser: false });
  setCondition('funding.totalAssetsMan', 120000, 'user');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P54 목적 unset 카드', () => {
  it('요약 상자 없음·안내 한 줄·고른 탭 없음·정하기 버튼 없음', async () => {
    renderCard();
    expect(screen.getByTestId('dash-sec-purpose-summary').textContent).toBe(C.head(null));
    openPurpose();
    expect(screen.getByTestId('purpose-unset-hint').textContent).toBe(C.unsetHint);
    expect(screen.queryByTestId('purpose-summary')).toBeNull();
    const tabs = [...screen.getByRole('tablist').querySelectorAll('[role="tab"]')];
    expect(tabs.every((t) => t.getAttribute('aria-selected') === 'false')).toBe(true);
    expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    expect(screen.queryByTestId('purpose-set')).toBeNull();
    expect(screen.queryByTestId('purpose-is-mine')).toBeNull();
    await waitFor(() => expect(screen.getAllByTestId('purpose-rule-source').length).toBeGreaterThan(0));
  });
  it('순서: 기존 알아 둘 규칙(토지거래허가)부터 UNSET_ORDER, 내 조건 상자 없음, 가격·평형 없음', async () => {
    renderCard();
    openPurpose();
    fireEvent.click(await screen.findByTestId('purpose-others-toggle'));
    const ids = ruleIds();
    expect(ids[0]).toBe('reg_land_permit');
    expect(ids).toEqual(UNSET_ORDER.filter((id) => ids.includes(id)));
    expect(ids).not.toContain('price');
    expect(ids).not.toContain('band');
    expect(screen.queryAllByTestId('purpose-rule-mycase')).toHaveLength(0);
  });
  it('unset에서 탭을 고르면 그 목적 순서·요약(전체 목적은 unset 그대로)', async () => {
    renderCard();
    openPurpose();
    fireEvent.click(screen.getByTestId('purpose-tab-first_home'));
    expect(await screen.findByTestId('purpose-summary')).toBeInTheDocument();
    expect(screen.queryByTestId('purpose-unset-hint')).toBeNull();
    expect(useAnalysisStore.getState().purpose).toBe('unset');
  });
});
