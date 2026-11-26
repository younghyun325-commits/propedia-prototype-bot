/**
 * P54 D183 카드 안 목적 탭: 탭을 바꾸면 그 카드 설명만 바뀌고 전체 목적·활용 방식(경로)·저장값은 그대로, [이 목적으로 정하기]는 전체 목적을 바꿈(P53 칩과 같은 동작),
 * 같은 목적이면 "내 목적이에요", tablist·tab·방향키 접근성, "내 AI에게 물어보기" 복사 글은 지금 보는 탭 목적(5-2).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { PURPOSE_VIEW_COPY as C } from '../src/lib/purposeViewCopy';
import { installFetch } from './helpers/smokeHarness';
import { openPurpose, renderCard, ruleIds, rulesReady } from './helpers/p54Card';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose: 'first_home', pathTouchedByUser: false });
  setCondition('funding.totalAssetsMan', 120000, 'user');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P54 카드 목적 탭', () => {
  it('처음 값 = 전체 목적, "내 목적이에요"', async () => {
    renderCard();
    openPurpose();
    expect(screen.getByTestId('purpose-tab-first_home')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('purpose-is-mine').textContent).toBe(C.isMine);
    expect(screen.queryByTestId('purpose-set')).toBeNull();
    await rulesReady();
  });
  it('탭을 바꾸면 카드 설명(순서)만 바뀌고 전체 목적·활용 방식·저장값은 그대로', async () => {
    renderCard();
    openPurpose();
    await rulesReady();
    const before = ruleIds();
    const saved = localStorage.getItem('propedia-analysis-v1');
    const use = useAnalysisStore.getState().listing.use;
    fireEvent.click(screen.getByTestId('purpose-tab-remote_investor'));
    await waitFor(() => expect(ruleIds()[0]).toBe('reg_land_permit'));
    expect(ruleIds()).not.toEqual(before);
    expect(useAnalysisStore.getState().purpose).toBe('first_home');
    expect(useAnalysisStore.getState().pathTouchedByUser).toBe(false);
    expect(useAnalysisStore.getState().listing.use).toBe(use);
    expect(localStorage.getItem('propedia-analysis-v1')).toBe(saved);
    expect(screen.getByTestId('purpose-set').textContent).toBe(C.setPurpose);
  });
  it('[이 목적으로 정하기]는 전체 목적을 바꾼다(활용 방식 미리 고르기도 P53 그대로)', async () => {
    renderCard();
    openPurpose();
    fireEvent.click(screen.getByTestId('purpose-tab-remote_investor'));
    act(() => fireEvent.click(screen.getByTestId('purpose-set')));
    expect(useAnalysisStore.getState().purpose).toBe('remote_investor');
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    await waitFor(() => expect(screen.getByTestId('purpose-is-mine')).toBeInTheDocument());
  });
  it('접근성: tablist·tab·aria-selected, 고른 탭만 Tab 순서, ←/→·Home·End', () => {
    renderCard();
    openPurpose();
    const list = screen.getByRole('tablist', { name: C.tabsLabel });
    const tabs = [...list.querySelectorAll('[role="tab"]')] as HTMLElement[];
    expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'purpose-tab-first_home');
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    expect(screen.getByTestId('purpose-tab-move_up')).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(screen.getByTestId('purpose-tab-move_up'));
    fireEvent.keyDown(screen.getByTestId('purpose-tab-move_up'), { key: 'End' });
    expect(screen.getByTestId('purpose-tab-remote_investor')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByTestId('purpose-tab-remote_investor'), { key: 'ArrowRight' });
    expect(screen.getByTestId('purpose-tab-first_home')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByTestId('purpose-tab-first_home'), { key: 'ArrowLeft' });
    expect(screen.getByTestId('purpose-tab-remote_investor')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByTestId('purpose-tab-remote_investor'), { key: 'Home' });
    expect(screen.getByTestId('purpose-tab-first_home')).toHaveAttribute('aria-selected', 'true');
  });
  it('복사 글은 지금 보는 탭 목적(목적 줄 + 먼저 볼 규칙 3개), 돈 값 없음', async () => {
    const writes: string[] = [];
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: async (t: string) => void writes.push(t) } });
    renderCard();
    openPurpose();
    fireEvent.click(screen.getByTestId('purpose-tab-move_up'));
    await rulesReady();
    // 좋은 점·아쉬운 점 섹션을 펼치면(한 번에 하나) 탭 상태는 카드에 남는다
    fireEvent.click(screen.getByTestId('dash-sec-proscons-head'));
    await act(async () => fireEvent.click(screen.getByTestId('ask-ai')));
    await waitFor(() => expect(writes.length).toBe(1));
    const t = writes[0]!;
    expect(t).toContain('내 목적: 갈아타기 1주택자');
    expect(t).toContain('이 목적에서 먼저 볼 규칙: 집 수에 따른 취득세, 토지거래허가구역, 대출 한도 규칙');
    expect(t).not.toMatch(/12억|120000|보유 자산/);
  });
});
