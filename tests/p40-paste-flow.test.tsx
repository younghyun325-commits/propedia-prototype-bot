/**
 * P40 F AI 붙여넣기 흐름: 받은 값 → said(내가 말함)·llm(AI가 채움)만, 돈·대출(AI로 받지 않는 칸)은 받지 않음 → 규칙표 → 빈 칸 고르기 →
 * 판정에 필요한 빈 칸이 남으면 팝업(0-C 저절로 열리는 때 2) + 안내 한 줄 "AI가 n개를 채웠어요 · 답에서 m개를 정했어요 · 남은 질문 k개"(k = 0이면 뺌).
 * 앱이 외부 AI를 부르지 않는다(fetch 호출 없음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useUiPrefs } from '../src/store/uiPrefs';
import { resetConditionUi, useConditionUi } from '../src/lib/conditionUiStore';
import { setCondition } from '../src/lib/conditionProfileStore';
import { runPasteFlow } from '../src/lib/pasteFlow';
import { pasteNoticeText } from '../src/lib/conditionCopy';

beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  useUiPrefs.getState().setFirstVisitDismissed(true);
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
afterEach(() => {
  act(() => resetConditionUi());
  cleanup();
  vi.unstubAllGlobals();
});

const field = (k: string) => useAnalysisStore.getState().conditionProfile!.fields[k]!;

describe('P40 F 붙여넣기 → 출처 → 규칙표 → 팝업', () => {
  it('said·llm으로 넣고, 돈 칸은 받지 않고, 규칙표 1칸, 남은 질문 1개(예산) → 팝업과 안내 한 줄', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    let r!: ReturnType<typeof runPasteFlow>;
    act(() => {
      r = runPasteFlow([
        { key: 'listing.use', value: 'jeonse', said: true },
        { key: 'listing.assetTypes', value: ['apartment'], said: false },
        { key: 'funding.totalAssetsMan', value: 50000, said: true },
      ]);
    });
    expect(field('listing.use')).toMatchObject({ value: 'jeonse', source: 'said', locked: false });
    expect(field('listing.assetTypes')).toMatchObject({ value: ['apartment'], source: 'llm' });
    expect(field('funding.totalAssetsMan').value).toBeNull();
    expect(r.rejected).toEqual(['funding.totalAssetsMan']);
    // 집 종류(아파트만)로 오피스텔 면적은 해당 없음
    expect(field('regions.officetelBand')).toMatchObject({ na: true, source: 'derived' });
    // P46 D111·D112: 남은 질문은 예산 하나(대출 문항 없음) — 예산이 비어 있어 팝업이 열린다
    expect(r).toMatchObject({ filled: 2, derived: 1, remaining: 1, popupOpened: true });
    // P42d: 추론(said가 아닌 값)이 있으면 "(추론 m개)"
    expect(r.notice).toBe('AI가 2개를 채웠어요(추론 1개) · 답에서 1개를 정했어요 · 남은 질문 1개');
    expect(useConditionUi.getState().popup?.reason).toBe('paste');
    expect((await screen.findByTestId('paste-notice')).textContent).toBe(r.notice);
    const p = await screen.findByTestId('question-popup', {}, { timeout: 10_000 });
    expect(p.dataset.reason).toBe('paste');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('남은 질문이 0이면 안내 끝부분을 빼고 팝업을 열지 않는다', () => {
    setCondition('funding.totalAssetsMan', 70000, 'user');
    setCondition('funding.loanChoice', 'none', 'user');
    let r!: ReturnType<typeof runPasteFlow>;
    act(() => {
      r = runPasteFlow([{ key: 'listing.use', value: 'wolse', said: false }]);
    });
    expect(r.notice).toBe('AI가 1개를 채웠어요(추론 1개) · 답에서 0개를 정했어요');
    expect(r.notice).toBe(pasteNoticeText(1, 0, 0, 1));
    // 추론이 0개면 괄호를 뺀다
    expect(pasteNoticeText(1, 0, 0, 0)).toBe('AI가 1개를 채웠어요 · 답에서 0개를 정했어요');
    expect(useConditionUi.getState().popup).toBeNull();
  });
  it('사람 값(user)은 AI 값으로 덮지 않는다', () => {
    setCondition('listing.use', 'live', 'user');
    let r!: ReturnType<typeof runPasteFlow>;
    act(() => {
      r = runPasteFlow([{ key: 'listing.use', value: 'jeonse', said: true }]);
    });
    expect(field('listing.use')).toMatchObject({ value: 'live', source: 'user' });
    expect(r.rejected).toEqual(['listing.use']);
    expect(r.filled).toBe(0);
  });
});
