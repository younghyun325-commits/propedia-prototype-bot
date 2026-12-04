/**
 * DS3-5 새 직접 고르기 `/profile`: 줄 순서 = 질문 일곱 개 순서 + 집 종류·평수·꼭 필요한 것, 값 없으면 '상관없음', 한 번에 한 줄만 펼침,
 * 칩을 고르면 저장(내가 고름 — 저장 v19 그대로, 옛 화면과 같은 store 함수), 확인 전 값은 '추측' + "맞아요", 비우기 → 상관없음,
 * `?open=<칸>`(가져오기 결과 ✎)이면 그 줄을 펼친 채로, 꼭 필요한 것 = 기존 조건 칩 전부(쉬운 이름), 아래 "N곳 보기" → /list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { ANALYSIS_STORE_VERSION, useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { setUiForce } from '../../src/ui/uiV2';
import { plain } from '../../src/copy/plain';
import { MUST_CHOICES, currentIntakeView, nowIso, saveIntake } from '../../src/lib/intakeStore';
import { setIntakeField } from '../../src/domain/intakeProfile';
import { PROFILE_ROWS } from '../../src/app/v2/ProfileV2';

const P = plain.profile;
const S = plain.start;

function openAt(entry: string) {
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [entry] });
  render(<RouterProvider router={r} />);
  return r;
}
const head = (k: string) => screen.getByTestId(`v2p-head-${k}`);
const chip = (k: string, label: string) => within(screen.getByTestId(`v2p-edit-${k}`)).getByRole('button', { name: label });

beforeEach(() => {
  setUiForce(null);
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [] });
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setUiForce('v1');
});

describe('DS3-5 직접 고르기', () => {
  it('새 셸(흐름)·제목·줄 순서(대출을 쓰지 않으면 소득 줄 없음)·값 없으면 상관없음', () => {
    openAt('/profile');
    expect(screen.getByTestId('v2-shell').getAttribute('data-chrome')).toBe('flow');
    expect(screen.getByTestId('page-title').textContent).toBe(P.title.join(''));
    const ids = [...screen.getByTestId('v2p-rows').querySelectorAll('[data-testid^="v2p-row-"]')].map((e) => e.getAttribute('data-testid')!.slice(8));
    // DS12-A(D585) 첫 줄은 목적(지도 위 목적 상자에서 옮김)
    expect(ids).toEqual(['purpose', ...PROFILE_ROWS.filter((k) => k !== 'income_band' && k !== 'sell_band')]);
    expect(screen.getByTestId('v2p-val-use').textContent).toBe(P.any);
  });
  it('한 번에 한 줄만 펼침 · 칩을 고르면 저장(내가 고름·확인됨) · 값이 오른쪽에', () => {
    openAt('/profile');
    fireEvent.click(head('use'));
    expect(head('use')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(head('area_m2'));
    expect(head('use')).toHaveAttribute('aria-expanded', 'false');
    expect(head('area_m2')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(chip('area_m2', P.area['30']));
    expect(currentIntakeView().area_m2).toMatchObject({ source: 'user', confirmed: true });
    expect(screen.getByTestId('v2p-val-area_m2').textContent).toBe(P.area['30']);
    fireEvent.click(chip('area_m2', P.area['40']));
    expect(screen.getByTestId('v2p-val-area_m2').textContent).toBe(`${P.area['30']}·${P.area['40']}`);
    fireEvent.click(head('use'));
    fireEvent.click(chip('use', S.use.rent));
    expect(currentIntakeView().use?.value).toBe('rent');
    expect(ANALYSIS_STORE_VERSION).toBe(19);
  });
  it('대출 "예"면 소득 줄이 생김(옛 질문과 같은 규칙)', () => {
    openAt('/profile');
    expect(screen.queryByTestId('v2p-row-income_band')).toBeNull();
    fireEvent.click(head('loan'));
    fireEvent.click(chip('loan', S.yes));
    expect(screen.getByTestId('v2p-row-income_band')).toBeInTheDocument();
  });
  it('확인 전 값(AI 기억)은 "추측" 배지 + 펼친 곳 "맞아요" → 확인됨 · 비우기 → 상관없음', () => {
    saveIntake((p) => setIntakeField(p, 'household', { kind: 'single' }, 'llm', { at: nowIso() }));
    openAt('/profile');
    expect(screen.getByTestId('v2p-guess-household').textContent).toBe(P.guess);
    fireEvent.click(head('household'));
    fireEvent.click(within(screen.getByTestId('v2p-body-household')).getByRole('button', { name: P.confirm }));
    expect(currentIntakeView().household?.confirmed).toBe(true);
    expect(screen.queryByTestId('v2p-guess-household')).toBeNull();
    fireEvent.click(within(screen.getByTestId('v2p-body-household')).getByRole('button', { name: P.clear }));
    expect(currentIntakeView().household).toBeUndefined();
    expect(screen.getByTestId('v2p-val-household').textContent).toBe(P.any);
  });
  it('?open=area_m2(가져오기 결과 ✎) → 그 줄을 펼친 채로', () => {
    openAt('/profile?open=area_m2');
    expect(head('area_m2')).toHaveAttribute('aria-expanded', 'true');
  });
  it('꼭 필요한 것 = 기존 조건 칩 전부(쉬운 이름, 버튼 10자 이하) · 여러 개 고르기', () => {
    openAt('/profile?open=must');
    const labels = within(screen.getByTestId('v2p-edit-must'))
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(labels.length).toBe(MUST_CHOICES.length);
    for (const c of MUST_CHOICES) expect(P.must[c.id as keyof typeof P.must], c.id).toBeTruthy();
    for (const l of labels) expect([...l!].length).toBeLessThanOrEqual(10);
    fireEvent.click(chip('must', P.must.station_near));
    fireEvent.click(chip('must', P.must.new_5y));
    expect(currentIntakeView().must?.value).toEqual(['new_5y', 'station_near']);
  });
  it('아래 고정: 지금 조건에 맞는 단지(세는 중) · 보기 → /list', () => {
    const r = openAt('/profile');
    expect(screen.getByTestId('v2p-count').textContent).toBe(S.countWait);
    fireEvent.click(screen.getByTestId('v2p-go-list'));
    expect(r.state.location.pathname).toBe('/list');
  });
  it('개발 모드 ?ui=v1 → 옛 조건 화면', () => {
    openAt('/profile?ui=v1');
    expect(screen.getByTestId('profile-page')).toBeInTheDocument();
  });
});
