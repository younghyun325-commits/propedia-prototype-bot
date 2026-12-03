/**
 * P38 C-2 첫 방문 안내(V4·D50): 조건이 없을 때만 카드, 자동 팝업 없음, [질문으로 채우기] = 지도 위 모달(P31 질문 3개 그대로, "나중에 할게요"),
 * 다 답하면 모달이 닫히고 조건이 같은 규칙으로 합쳐진다, [나중에]는 uiPrefs에 기억.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FirstVisitCard, QuestionModal } from '../src/pages/dashboard/DashboardPage';
import { FIRST_VISIT_DESC, FIRST_VISIT_TITLE, filledConditionCount } from '../src/lib/dashCopy';
import { useUiPrefs } from '../src/store/uiPrefs';
import { useAnalysisStore } from '../src/store/analysis';
import { emptySections } from '../src/store/analysis';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { buildChips } from '../src/lib/conditionChips';

beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
afterEach(cleanup);

describe('P38 C-2 첫 방문 카드', () => {
  it('제목·한 줄·두 버튼, [나중에]·[질문으로 채우기] 콜백', () => {
    const fill = vi.fn();
    const later = vi.fn();
    render(<FirstVisitCard onFill={fill} onLater={later} />);
    const card = screen.getByTestId('first-visit-card');
    expect(card.textContent).toContain(FIRST_VISIT_TITLE);
    expect(card.textContent).toContain(FIRST_VISIT_DESC);
    fireEvent.click(screen.getByTestId('first-visit-fill'));
    fireEvent.click(screen.getByTestId('first-visit-later'));
    expect(fill).toHaveBeenCalledTimes(1);
    expect(later).toHaveBeenCalledTimes(1);
  });
  it('빈 조건 판정: 처음 상태는 채운 조건 0개', () => {
    const p = ensureProfile();
    const chips = buildChips(p, { dongName: (b) => b, limitTarget: 'max_purchase' });
    expect(filledConditionCount(chips), JSON.stringify(chips.map((c) => [c.key, c.source]))).toBe(0);
  });
  it('P40(D59)로 바뀜: 첫 방문은 옛 모달 대신 빈 칸 팝업을 저절로 연다(질문 화면 주소로 보내지 않음, 카드·옛 모달은 대시보드에서 안 씀)', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'pages', 'dashboard', 'DashboardPage.tsx'), 'utf8');
    expect(src).toMatch(/openQuestionPopup\('first', null\)/);
    expect(src).not.toMatch(/quick=/);
    expect(src).not.toMatch(/<QuestionModal /);
    expect(src).not.toMatch(/<FirstVisitCard /);
  });
});

describe('P38 C-2 질문 모달', () => {
  it('"나중에 할게요"(처음 화면으로 대신) → 닫기, 다 답하면 닫히고 질문 3개 출처로 합쳐진다', () => {
    const close = vi.fn();
    render(
      <MemoryRouter>
        <QuestionModal onClose={close} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    expect(screen.getByTestId('quick3-exit').textContent).toBe('나중에 할게요');
    expect(screen.queryByText('처음 화면으로')).toBeNull();
    fireEvent.click(screen.getByTestId('quick3-use-jeonse'));
    expect(screen.getByTestId('quick3').dataset.step).toBe('2');
    fireEvent.click(screen.getByTestId('quick3-next'));
    // P46 D111: ③ 예산은 건너뛸 수 없다 — 구간을 골라야 끝난다
    expect(screen.queryByTestId('quick3-skip')).toBeNull();
    fireEvent.click(screen.getByTestId('quick3-range-r1'));
    expect(close).toHaveBeenCalledTimes(1);
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    // P31 합치기 규칙 그대로(활용 방식을 고르면 P40 '내가 고름')
    expect(useAnalysisStore.getState().conditionProfile?.fields['listing.use']?.source).toBe('user');
    cleanup();
    const close2 = vi.fn();
    render(
      <MemoryRouter>
        <QuestionModal onClose={close2} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId('quick3-exit'));
    expect(close2).toHaveBeenCalledTimes(1);
  });
  it('[나중에] 기억 → 설정 화면의 "다시 보기"로 되돌림', () => {
    useUiPrefs.getState().setFirstVisitDismissed(true);
    expect(JSON.parse(localStorage.getItem('propedia-ui')!).firstVisitDismissed).toBe(true);
    useUiPrefs.getState().setFirstVisitDismissed(false);
    expect(useUiPrefs.getState().firstVisitDismissed).toBe(false);
  });
});
