/**
 * P43 A-2 흔들리던 "닫으면 글 상자를 비운다"(tests/p41-ai-fill-sheet)의 원인 재현.
 * 닫기 = closeAiSheet → history.back()(주소의 ai=1 지우기). 브라우저·jsdom 모두 back()의 popstate는 **나중에** 온다.
 * 그 사이에 다시 열면 주소에 아직 ai=1이 남아 있어 새 기록을 쌓지 않았고, 늦게 온 popstate가 새로 연 시트를 닫았다
 * (부하가 있으면 popstate가 다시 열기 뒤로 밀려 findByTestId가 10초를 기다리다 실패).
 * 고친 뒤: 늦게 온 popstate는 그 뒤에 연 시트를 닫지 않고, 주소에 ai=1을 다시 쌓는다(뒤로 가기 한 번 = 닫힘 규칙 유지).
 * back()을 붙잡아 popstate가 오는 때를 테스트가 정한다(시간에 기대지 않음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { openAiSheet, resetConditionUi, urlHasAiSheet, useConditionUi } from '../src/lib/conditionUiStore';
import { installFetch } from './helpers/smokeHarness';

/** back()을 붙잡아 두었다가 deliver()에서 주소를 한 칸 되돌리고 popstate를 보낸다 */
function holdBack() {
  const stack: string[] = [];
  const realPush = window.history.pushState.bind(window.history);
  const push = vi.spyOn(window.history, 'pushState').mockImplementation((s, t, u) => {
    stack.push(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    realPush(s, t, u);
  });
  let pending = 0;
  const back = vi.spyOn(window.history, 'back').mockImplementation(() => {
    pending += 1;
  });
  return {
    pending: () => pending,
    deliver: () => {
      while (pending > 0) {
        pending -= 1;
        const prev = stack.pop() ?? '/';
        window.history.replaceState(null, '', prev);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    },
    restore: () => {
      push.mockRestore();
      back.mockRestore();
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  window.history.replaceState(null, '', '/');
});

const renderOverlays = () =>
  render(
    <MemoryRouter>
      <ConditionOverlays />
    </MemoryRouter>,
  );
const sheet = () => screen.findByTestId('ai-fill-sheet', {}, { timeout: 10_000 });

describe('P43 A-2 닫은 뒤 바로 다시 열기(늦게 오는 popstate)', () => {
  it('다시 연 시트가 늦은 popstate에 닫히지 않고 글 상자는 빈 칸, 주소에 ai=1', async () => {
    const h = holdBack();
    try {
      renderOverlays();
      act(() => openAiSheet(null));
      await sheet();
      expect(urlHasAiSheet()).toBe(true);
      fireEvent.change(screen.getByTestId('ai-fill-text'), { target: { value: '비밀 대화 내용' } });
      fireEvent.click(screen.getByTestId('ai-fill-close'));
      await waitFor(() => expect(screen.queryByTestId('ai-fill-sheet')).toBeNull());
      expect(h.pending()).toBe(1);
      // popstate가 오기 전에 다시 연다(부하가 있을 때 생기던 순서)
      act(() => openAiSheet(null));
      await sheet();
      // 이제야 첫 닫기의 popstate가 온다
      act(() => h.deliver());
      expect(useConditionUi.getState().aiSheet).not.toBeNull();
      expect(screen.getByTestId('ai-fill-sheet')).toBeTruthy();
      expect((screen.getByTestId('ai-fill-text') as HTMLTextAreaElement).value).toBe('');
      expect(urlHasAiSheet()).toBe(true);
      expect(useConditionUi.getState().aiSheet!.pushed).toBe(true);
      // 다시 닫으면 뒤로 가기 한 번으로 주소에서 ai=1이 사라진다
      fireEvent.click(screen.getByTestId('ai-fill-close'));
      act(() => h.deliver());
      expect(urlHasAiSheet()).toBe(false);
      expect(useConditionUi.getState().aiSheet).toBeNull();
    } finally {
      h.restore();
    }
  });
  it('다시 열지 않으면 늦은 popstate는 그대로 닫힌 상태를 지킨다(주소 ai 없음)', async () => {
    const h = holdBack();
    try {
      renderOverlays();
      act(() => openAiSheet(null));
      await sheet();
      fireEvent.click(screen.getByTestId('ai-fill-close'));
      act(() => h.deliver());
      expect(urlHasAiSheet()).toBe(false);
      expect(useConditionUi.getState().aiSheet).toBeNull();
    } finally {
      h.restore();
    }
  });
  it('뒤로 가기(사용자)로 ai=1이 사라지면 그대로 닫힌다(P41 규칙 유지)', async () => {
    renderOverlays();
    act(() => openAiSheet(null));
    await sheet();
    act(() => {
      window.history.replaceState(null, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await waitFor(() => expect(screen.queryByTestId('ai-fill-sheet')).toBeNull());
  });
});
