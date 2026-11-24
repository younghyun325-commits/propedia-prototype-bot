/**
 * P46 D-1·D-2 색 기준 패널(지도 범례): 접기(aria-expanded, "색 기준 접기") · 접힌 칩 "색 기준 ▸ 초록 n · 파랑 m · 노랑 k"(0 생략) · 누르면 펼침 ·
 * uiPrefs fitLegendCollapsed에 저장 · 지도 영역 narrow면 처음에 접힘. '조건 비교'일 때 "대출 더해 보기"(기본 접힘) 칸 = 내 조건 패널 칸(같은 store),
 * 바꿔도 네트워크 요청 0, 링크·연결 코드로 나가지 않음(조건 링크에 담기지 않음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { FitLegend } from '../src/features/map/panel/FitLegend';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { closeConditionPanel, openConditionPanel, resetConditionUi } from '../src/lib/conditionUiStore';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { installFetch } from './helpers/smokeHarness';
import LoanWhatIf from '../src/components/conditions/LoanWhatIf';
import { legendChipCounts, LOAN_WHATIF_COPY } from '../src/lib/fitLegendCopy';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { profileToLinkEntries } from '../src/domain/conditionLink';

const linkEntriesFromProfile = (p: Parameters<typeof profileToLinkEntries>[0]) => Object.keys(profileToLinkEntries(p));

const pt = (i: number, status: AppPoint['status']): AppPoint => ({
  complexId: `kapt:T${i}`,
  assetType: 'apartment',
  name: `단지${i}`,
  bjd: '1168010100',
  lon: 127.03 + i * 0.001,
  lat: 37.5,
  coord: 'gis_building',
  originId: null,
  status,
});
const POINTS = [pt(1, 'green'), pt(2, 'blue'), pt(3, 'blue'), pt(4, 'yellow'), pt(5, 'red')];
const INSETS = { top: 0, left: 0, right: 0, bottom: 0 };

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  resetConditionUi();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  useAppLayer.setState({ points: POINTS, bjd: '1168010100', fitFilter: [], noBudget: false, conditionLine: '실거주 · 아파트 · 30평대' });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P46 D-1 접기', () => {
  it('펼침 → 접기(aria-expanded·이름) → 칩 한 줄(0 생략) → 누르면 펼침, uiPrefs에 저장', () => {
    render(<FitLegend insets={INSETS} />);
    const t = screen.getByTestId('fit-legend-toggle');
    expect(t.getAttribute('aria-expanded')).toBe('true');
    expect(t.getAttribute('aria-label')).toBe('색 기준 접기');
    // 5줄 순서: 초록 · 파랑 · 노랑 · 빨강 · 회색
    expect([...screen.getByTestId('fit-legend').querySelectorAll('[data-testid^="fit-legend-"][data-count]')].map((e) => e.getAttribute('data-testid'))).toEqual([
      'fit-legend-green',
      'fit-legend-blue',
      'fit-legend-yellow',
      'fit-legend-red',
      'fit-legend-gray',
    ]);
    fireEvent.click(t);
    expect(useUiPrefs.getState().fitLegendCollapsed).toBe(true);
    const chip = screen.getByTestId('fit-legend-toggle');
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('fit-legend-chip-counts').textContent).toBe('초록 1 · 파랑 2 · 노랑 1');
    expect(screen.queryByTestId('fit-legend-green')).toBeNull();
    fireEvent.click(chip);
    expect(useUiPrefs.getState().fitLegendCollapsed).toBe(false);
    expect(screen.getByTestId('fit-legend-green')).toBeTruthy();
  });
  it('칩 개수 글: 0인 색은 뺀다', () => {
    expect(legendChipCounts({ green: 0, blue: 3, yellow: 0, red: 5, gray: 1 })).toBe('파랑 3');
  });
  it('정하지 않았으면 지도 영역 narrow(< 760)에서 접힌 채 시작, 정했으면 그 값', () => {
    render(
      <div data-viewport="narrow">
        <FitLegend insets={INSETS} />
      </div>,
    );
    expect(screen.getByTestId('fit-legend').dataset.collapsed).toBe('1');
    cleanup();
    act(() => useUiPrefs.getState().setFitLegendCollapsed(false));
    render(
      <div data-viewport="narrow">
        <FitLegend insets={INSETS} />
      </div>,
    );
    expect(screen.getByTestId('fit-legend').dataset.collapsed).toBe('0');
  });
  it("'건물 나이' 기준일 때도 같은 접기", () => {
    act(() => useUiPrefs.getState().setMapColorMode('age'));
    render(<FitLegend insets={INSETS} />);
    fireEvent.click(screen.getByTestId('fit-legend-toggle'));
    expect(screen.getByTestId('fit-legend').dataset.collapsed).toBe('1');
    act(() => useUiPrefs.getState().setMapColorMode('fit'));
  });
});

describe('P46 D-2 대출 더해 보기', () => {
  it('기본 접힘, 펼치면 대출 계산 [자동 | 금액 고정]·금액·연소득·기존 대출 월 상환액', () => {
    render(<FitLegend insets={INSETS} />);
    const sec = screen.getByTestId('fit-legend-loan');
    expect(sec.dataset.open).toBe('0');
    fireEvent.click(screen.getByTestId('fit-legend-loan-head'));
    const box = screen.getByTestId('legend-loan-whatif');
    expect(box.dataset.mode).toBe('auto');
    fireEvent.click(within(box).getByTestId('legend-loan-whatif-mode-fixed'));
    expect(useAnalysisStore.getState().funding.loanEstimate).toEqual({ mode: 'fixed', fixedMan: null });
    fireEvent.change(screen.getByLabelText(LOAN_WHATIF_COPY.fixedLabel), { target: { value: '30000' } });
    expect(useAnalysisStore.getState().funding.loanEstimate).toEqual({ mode: 'fixed', fixedMan: 30000 });
    fireEvent.change(screen.getByLabelText(LOAN_WHATIF_COPY.monthlyLabel), { target: { value: '120' } });
    expect(useAnalysisStore.getState().loanCommon).toMatchObject({ monthlyOverrideOn: true, monthlyPaymentMan: 120 });
  });
  it('연소득: 색 기준 패널에서 바꾸면 내 조건 패널 칸(조건 프로필·섹션)이 같은 값(출처 내가 고름)', () => {
    render(<LoanWhatIf testId="a" />);
    fireEvent.change(screen.getByLabelText(LOAN_WHATIF_COPY.incomeLabel), { target: { value: '8000' } });
    expect(useAnalysisStore.getState().loanCommon.annualIncomeMan).toBe(8000);
    expect(ensureProfile().fields['loanCommon.annualIncomeMan']).toMatchObject({ value: 8000, source: 'user' });
    // 다른 곳(내 조건 패널 저장 = setCondition)에서 바꾸면 이 칸도 같은 값
    act(() => {
      setCondition('loanCommon.annualIncomeMan', 6500, 'user', 'panel');
    });
    expect((screen.getByLabelText(LOAN_WHATIF_COPY.incomeLabel) as HTMLInputElement).value).toContain('6,500');
  });
  it('실거주가 아니면 안내 한 줄만, 가격 기준을 고정했으면 안내 + [기준 풀기]', () => {
    act(() => useAnalysisStore.getState().setSection('listing', { use: 'jeonse' }));
    render(<LoanWhatIf testId="a" />);
    expect(screen.getByTestId('a-off').textContent).toBe(LOAN_WHATIF_COPY.notLive);
    cleanup();
    act(() => useAnalysisStore.getState().setSection('listing', { use: 'live' }));
    act(() => {
      setCondition('price.limit', 150000, 'user');
    });
    render(<LoanWhatIf testId="b" />);
    expect(screen.getByTestId('b-fixed-basis').textContent).toContain(LOAN_WHATIF_COPY.fixedBasis);
  });
  it("내 조건 패널 '대출 정보': '대출' 줄은 묻지 않고 \"대출 더해 보기로 옮겼어요\" + 같은 칸 섹션(D112)", async () => {
    useUiPrefs.getState().setFirstVisitDismissed(true);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openConditionPanel('funding.loanChoice'));
    const p = await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
    const row = within(p).getByTestId('condition-row-funding.loanChoice');
    expect(within(row).getByTestId('panel-loan-moved').textContent).toBe('대출 더해 보기로 옮겼어요');
    expect(within(row).queryByTestId('condition-row-edit')).toBeNull();
    const box = within(p).getByTestId('panel-loan-whatif');
    // 색 기준 패널과 같은 칸: 패널에서 금액 고정을 고르면 store 칸이 바뀐다
    fireEvent.click(within(box).getByTestId('panel-loan-whatif-mode-fixed'));
    expect(useAnalysisStore.getState().funding.loanEstimate?.mode).toBe('fixed');
    act(() => closeConditionPanel());
  });
  it('바꿔도 네트워크 요청 0, 조건 링크에 대출 값이 담기지 않는다', () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    render(<LoanWhatIf testId="a" />);
    fireEvent.click(screen.getByTestId('a-mode-fixed'));
    fireEvent.change(screen.getByLabelText(LOAN_WHATIF_COPY.fixedLabel), { target: { value: '40000' } });
    fireEvent.change(screen.getByLabelText(LOAN_WHATIF_COPY.incomeLabel), { target: { value: '9000' } });
    expect(spy).not.toHaveBeenCalled();
    const keys = linkEntriesFromProfile(ensureProfile());
    expect(keys).not.toContain('loanCommon.annualIncomeMan');
    expect(keys.some((k) => k.startsWith('funding'))).toBe(false);
  });
});
