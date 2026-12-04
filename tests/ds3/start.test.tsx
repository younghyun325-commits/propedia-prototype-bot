/**
 * DS3-3 새 질문 `/start`: 순서·선택지·저장 키 = 옛 질문(저장 v19 그대로), 한 개 고르기 칩, 7칸 진행·n/7, 뒤로 가기·건너뛰기,
 * 마지막 "단지 보기" → /list, 데스크톱 "내 조건" 패널 상태(답함·지금·아직), N = 리스트업 엔진 결과(200ms 뒤), 모바일은 한 줄,
 * 가져오기에서 고치러 오기(`?step&from=import`), 자주 가는 곳 찾기, 조건 값이 요청 주소에 실리지 않음(같은 출처 /data/ 정적 파일만).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { ANALYSIS_STORE_VERSION, useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { setUiForce } from '../../src/ui/uiV2';
import { plain } from '../../src/copy/plain';
import { BANDS, bandLabel, hubById } from '../../src/domain/intakeProfile';
import { currentIntakeView } from '../../src/lib/intakeStore';
import { ConditionPanel, QuestionsV2View } from '../../src/app/v2/QuestionsV2';
import { STEPS, TOTAL } from '../../src/app/v2/steps';

const S = plain.start;

function openAt(entry: string) {
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [entry] });
  render(<RouterProvider router={r} />);
  return r;
}
const chip = (group: string, label: string) => within(screen.getByTestId(group)).getByRole('button', { name: label });
const next = () => fireEvent.click(screen.getByTestId('v2q-next'));

beforeEach(() => {
  setUiForce(null);
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [] });
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setUiForce('v1');
});

describe('DS3-3 질문 일곱 개(옛 질문과 같은 칸·값)', () => {
  it('새 셸(흐름 — 아래 탭 없이 ‹ 뒤로) · 1/7 · 진행 7칸 · 이모지는 집·돈·지하철 세 질문만', () => {
    openAt('/start');
    expect(screen.getByTestId('v2-shell').getAttribute('data-chrome')).toBe('flow');
    expect(screen.getByTestId('v2-shell').querySelector('[data-pb="mobile-tab-bar"]')).toBeNull();
    // DS10 S11(D540) 눈에는 진행 막대만, 숫자는 읽기 프로그램에
    expect(screen.getByTestId('v2q-progress').textContent).toBe(`질문 1 / ${TOTAL}`);
    expect(screen.getByTestId('v2q-progress').className).toContain('pb-sr');
    expect(screen.getByTestId('questions-v2').querySelectorAll('.v2-q__seg').length).toBe(7);
    expect(screen.getByTestId('questions-v2').querySelector('img[data-emoji="house"]')).not.toBeNull();
    expect(STEPS).toEqual(['use', 'cash', 'loan', 'homes', 'commute', 'household', 'moveIn']);
  });
  it('N1 답으로 끝까지 → 저장 칸·값이 옛 질문과 같음(내가 고름·확인됨), 마지막 "단지 보기" → /list', () => {
    const r = openAt('/start');
    fireEvent.click(chip('v2q-use', S.use.live));
    expect(chip('v2q-use', S.use.live)).toHaveAttribute('aria-pressed', 'true');
    next();
    fireEvent.click(chip('v2q-cash', bandLabel(BANDS.cash.find((b) => b.id === 'c4')!)));
    expect(screen.getAllByTestId('money-note')[0]!.textContent).toBe(S.moneyNote);
    next();
    fireEvent.click(chip('v2q-loan', S.yes));
    fireEvent.click(chip('v2q-income', bandLabel(BANDS.income.find((b) => b.id === 'i4')!)));
    next();
    fireEvent.click(chip('v2q-homes', S.homes.none));
    next();
    fireEvent.click(chip('v2q-hub', hubById('gangnam')!.name));
    fireEvent.click(chip('v2q-minutes', '40분'));
    next();
    fireEvent.click(chip('v2q-household', S.household.couple_kids));
    fireEvent.click(chip('v2q-kids', S.kids[0]!));
    fireEvent.click(chip('v2q-kids-age', S.kidsAge.elementary));
    next();
    fireEvent.click(chip('v2q-move-in', S.moveIn['1y']));
    expect(screen.getByTestId('v2q-next').textContent).toBe(S.toList);
    next();
    expect(r.state.location.pathname).toBe('/list');
    const f = currentIntakeView();
    expect(f.use).toMatchObject({ value: 'live', source: 'user', confirmed: true });
    expect(f.cash_band?.value).toBe('c4');
    expect(f.loan?.value).toBe(true);
    expect(f.income_band?.value).toBe('i4');
    expect(f.homes?.value).toBe('none');
    expect(f.commute?.value).toEqual({ hubId: 'gangnam', minutes: 40 });
    expect(f.household?.value).toEqual({ kind: 'couple_kids', kids: 1, kidsAge: 'elementary' });
    expect(String(f.move_in_by?.value)).toMatch(/^\d{4}-\d{2}$/);
    expect(useAnalysisStore.persist.getOptions().version).toBe(ANALYSIS_STORE_VERSION);
    expect(ANALYSIS_STORE_VERSION).toBe(19);
  });
  it('한 개 고르기: 다른 칩을 누르면 앞 칩 풀림 · 대출 "아니오"면 소득 칸 지움', () => {
    openAt('/start');
    fireEvent.click(chip('v2q-use', S.use.live));
    fireEvent.click(chip('v2q-use', S.use.rent));
    expect(chip('v2q-use', S.use.live)).toHaveAttribute('aria-pressed', 'false');
    expect(currentIntakeView().use?.value).toBe('rent');
    next();
    next();
    fireEvent.click(chip('v2q-loan', S.yes));
    fireEvent.click(chip('v2q-income', bandLabel(BANDS.income[0]!)));
    fireEvent.click(chip('v2q-loan', S.no));
    expect(currentIntakeView().income_band).toBeUndefined();
    expect(screen.queryByTestId('v2q-income')).toBeNull();
  });
  it('건너뛰기는 비워 두고 다음 · 뒤로 가기는 앞 질문 · 새로고침하면 이어서', () => {
    openAt('/start');
    fireEvent.click(screen.getByTestId('v2q-skip'));
    expect(screen.getByTestId('v2q-progress').textContent).toBe('질문 2 / 7');
    expect(currentIntakeView().use).toBeUndefined();
    fireEvent.click(screen.getByTestId('v2q-prev'));
    expect(screen.getByTestId('v2q-progress').textContent).toBe('질문 1 / 7');
    // DS10 S11(D540) 첫 질문에서는 앞 질문 단추 없음(셸 ‹ 가 뒤로)
    expect(screen.queryByTestId('v2q-prev')).toBeNull();
    fireEvent.click(screen.getByTestId('v2q-skip'));
    fireEvent.click(screen.getByTestId('v2q-skip'));
    cleanup();
    openAt('/start');
    expect(screen.getByTestId('v2q-progress').textContent).toBe('질문 3 / 7');
  });
  it('자주 가는 곳: 찾기 칸으로 거르고, 없으면 안내 · 건너뛰기 글 "없어요 · 건너뛰기" · 도움말 더보기에 "자료를 준비 중"', () => {
    openAt('/start?step=5');
    expect(screen.getByTestId('v2q-skip').textContent).toBe(S.skipCommute);
    fireEvent.change(screen.getByTestId('v2q-hub-search'), { target: { value: '판교' } });
    expect(within(screen.getByTestId('v2q-hub')).getAllByRole('button').map((b) => b.textContent)).toEqual(['판교', S.any]);
    fireEvent.change(screen.getByTestId('v2q-hub-search'), { target: { value: '없는곳' } });
    expect(screen.getByTestId('v2q-hub-none').textContent).toBe(S.q.commute.none);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(S.help.commute.title) }));
    expect(screen.getByText(S.help.commute.bullets[0]!)).toBeInTheDocument();
  });
  it('가져오기에서 고치러 오면 그 질문부터, 다음 → 가져오기 결과', () => {
    const r = openAt('/start?step=7&from=import');
    expect(screen.getByTestId('v2q-progress').textContent).toBe('질문 7 / 7');
    expect(screen.getByTestId('v2q-next').textContent).toBe(plain.common.next);
    next();
    expect(`${r.state.location.pathname}${r.state.location.search}${r.state.location.hash}`).toBe('/import?view=understood#paste');
  });
  it('개발 모드 ?ui=v1 → 옛 질문 화면', () => {
    openAt('/start?ui=v1');
    expect(screen.getByTestId('questions-page')).toBeInTheDocument();
  });
});

describe('DS3-3 내 조건 패널(데스크톱)·지금 맞는 단지 N곳', () => {
  // DS10 S11(D540) 패널은 답한 칸(결과)만 — 지금 질문·아직인 칸은 그리지 않음
  it('패널: 답한 칸만 ✓ + 값(쉬운 글) · 지금 질문·아직 칸 없음', () => {
    render(
      <MemoryRouter>
        <ConditionPanel fields={{ use: { value: 'live', source: 'user', confirmed: true, at: '2026-12-02T00:00:00.000Z' } }} step={2} n={86} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('cond-row-use').getAttribute('data-state')).toBe('done');
    expect(screen.getByTestId('cond-row-use').textContent).toContain(S.use.live);
    expect(screen.queryByTestId('cond-row-cash')).toBeNull();
    expect(screen.queryByTestId('cond-row-moveIn')).toBeNull();
    expect(screen.getByTestId('live-count').textContent).toBe(`${S.count} 86${S.countUnit}`);
    expect(screen.getByTestId('cond-preview').getAttribute('href')).toBe('/list');
  });
  it('데스크톱은 패널, 모바일은 진행 막대 아래 한 줄', () => {
    const { unmount } = render(
      <MemoryRouter>
        <QuestionsV2View viewport="desktop" initialStep={1} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('cond-panel')).toBeInTheDocument();
    unmount();
    render(
      <MemoryRouter>
        <QuestionsV2View viewport="mobile" initialStep={1} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('cond-panel')).toBeNull();
    expect(screen.getByTestId('live-count')).toBeInTheDocument();
  });
});
// N = 엔진 결과 시험은 tests/ds3/start-count.test.tsx(자료 로더 캐시가 이 파일의 응답 없는 가짜 요청과 섞이지 않게 따로)
