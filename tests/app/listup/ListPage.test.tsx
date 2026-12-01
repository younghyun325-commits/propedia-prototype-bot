/** A05-1 `/list` 화면: 빈 상태·일부 확인 안내·탭(개수·기본 탭)·정렬 문장·보조 기준(통근 비활성)·켜는 조건·10 → 20개씩·묶음 2 접힘·no_budget·쿼리 유지 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openList, ready, seed } from './listHarness';
import { LIST_COPY as C } from '../../../src/app/listup/listCopy';
import { AUTO_SECONDARY_NOTE } from '../../../src/engine/listup/sort';
import type { IntakeProfile } from '../../../src/domain/intakeStored';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const unconfirmAll = (p: IntakeProfile): IntakeProfile => ({ ...p, fields: Object.fromEntries(Object.entries(p.fields).map(([k, f]) => [k, { ...f, confirmed: false }])) });
const noMoney = (p: IntakeProfile): IntakeProfile => {
  const fields = { ...p.fields };
  for (const k of ['cash_band', 'income_band', 'sell_band', 'loan', 'homes'] as const) delete fields[k];
  return { ...p, fields };
};
const cards = () => screen.queryAllByTestId('complex-card');

describe('A05-1 /list 빈 상태', () => {
  it('확인된 조건 0개: 리스트를 계산하지 않고 질문 7개 · 내 AI 기억 가져오기', async () => {
    seed(null);
    openList();
    await ready();
    expect(screen.getByTestId('list-empty-title').textContent).toBe(C.emptyTitle);
    expect(screen.getByTestId('list-empty-start').getAttribute('href')).toBe('/start');
    expect(screen.getByTestId('list-empty-import').getAttribute('href')).toBe('/import');
    expect(screen.queryByTestId('list-empty-unconfirmed')).toBeNull();
    expect(cards()).toHaveLength(0);
  });
  it('확인 안 된 값만 있으면 "확인 안 된 조건이 n개 있어요 · 확인하러 가기"', async () => {
    seed('N1', unconfirmAll);
    openList();
    await ready();
    const line = screen.getByTestId('list-empty-unconfirmed');
    expect(line.textContent).toMatch(/확인 안 된 조건이 \d+개 있어요/);
    expect(within(line).getByRole('link').getAttribute('href')).toBe('/profile');
  });
});

describe('A05-1 /list 리스트', () => {
  it('일부 확인: "확인 안 된 조건 n개는 거르는 데 쓰지 않았어요"', async () => {
    seed('N1');
    openList();
    await ready();
    expect(screen.getByTestId('list-ignored').textContent).toMatch(/확인 안 된 조건 \d+개는 거르는 데 쓰지 않았어요/);
  });
  it('탭 두 개(개수), 기본 아파트 탭, 정렬 문장과 보조 기준 자동 바꿈 줄, 번호 없음', async () => {
    seed('N2c');
    openList();
    await ready();
    const tabs = within(screen.getByTestId('list-tabs')).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([expect.stringMatching(/^아파트 \d+$/), expect.stringMatching(/^오피스텔 \d+$/)]);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('list-sort-sentence').textContent).toContain('충족한 조건이 많은 순이에요');
    expect(screen.getByTestId('list-sort-note').textContent).toBe(AUTO_SECONDARY_NOTE);
    for (const c of cards()) expect(c.getAttribute('data-group')).toBe('known_fit');
    expect(cards().every((c) => !/^\s*\d+[.)]/.test(c.textContent ?? ''))).toBe(true);
  });
  it('1인 가구(매물 유형 확인 전) → 오피스텔 탭 + "1인 가구라 오피스텔부터 보여 드려요 · 바꾸기"', async () => {
    seed('N3');
    const { here } = openList();
    await ready();
    expect(screen.getByTestId('list-tab-officetel').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('list-single-note').textContent).toContain(C.singleHousehold);
    fireEvent.click(within(screen.getByTestId('list-single-note')).getByRole('button'));
    await waitFor(() => expect(here()).toBe('/list?type=apt'));
    expect(screen.getByTestId('list-tab-apt').getAttribute('aria-selected')).toBe('true');
  });
  it('보조 기준: 통근은 비활성 + "통근 자료 준비 중", 세대수로 바꾸면 문장·쿼리', async () => {
    seed('N2c');
    const { here } = openList();
    await ready();
    const commute = screen.getByTestId('list-by-commute');
    expect(commute).toBeDisabled();
    expect(commute.textContent).toContain(C.commuteNotReady);
    expect(screen.getByTestId('list-by-price_margin').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('list-by-households'));
    await waitFor(() => expect(here()).toBe('/list?by=households'));
    expect(screen.getByTestId('list-sort-sentence').textContent).toContain('세대수가 많은 순');
  });
  it('켜는 조건 칩: 정비사업을 켜면 판정 목록에 들어감, 관리비는 비활성 + 안내', async () => {
    seed('N2c');
    const { here } = openList();
    await ready();
    const fee = screen.getByTestId('list-on-fee');
    expect(fee).toBeDisabled();
    expect(fee.getAttribute('title')).toBe(C.feeTip);
    fireEvent.click(screen.getByTestId('list-on-redevelopment'));
    await waitFor(() => expect(here()).toBe('/list?on=redevelopment'));
    expect(screen.getByTestId('list-on-redevelopment').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(cards()[0]!).getByTestId('card-conds-toggle'));
    expect(within(cards()[0]!).getByTestId('card-cond-redevelopment')).toBeTruthy();
  });
  it('묶음 1은 10개 → 더 보기마다 20개, 남은 개수 표시', async () => {
    seed('N2c');
    openList();
    await ready();
    const known = screen.getByTestId('list-known');
    expect(within(known).getAllByTestId('complex-card')).toHaveLength(10);
    const more = screen.getByTestId('list-known-more');
    expect(more.textContent).toMatch(/^더 보기 · 남은 \d+곳$/);
    fireEvent.click(more);
    await waitFor(() => expect(within(screen.getByTestId('list-known')).getAllByTestId('complex-card')).toHaveLength(30));
  });
  it('묶음 2 "가격 자료가 없는 단지"는 접힌 채 개수만, 펼치면 카드', async () => {
    seed('N2c');
    openList();
    await ready();
    const t = screen.getByTestId('list-group-unknown-toggle');
    expect(t.getAttribute('aria-expanded')).toBe('false');
    expect(t.textContent).toMatch(/가격 자료가 없는 단지 \d+곳/);
    expect(screen.queryByTestId('list-unknown')).toBeNull();
    fireEvent.click(t);
    await waitFor(() => expect(within(screen.getByTestId('list-unknown')).getAllByTestId('complex-card').length).toBeGreaterThan(0));
    for (const c of within(screen.getByTestId('list-unknown')).getAllByTestId('complex-card')) expect(c.getAttribute('data-group')).toBe('unknown_only');
  });
  it('돈 구간이 없으면 묶음 없이 한 목록 + "현금·소득 구간을 확인하면…"', async () => {
    seed('N2c', noMoney);
    openList();
    await ready();
    expect(screen.getByTestId('list-no-budget').textContent).toContain(C.noBudget);
    expect(screen.queryByTestId('list-group-known')).toBeNull();
    expect(within(screen.getByTestId('list-group-all')).getAllByTestId('complex-card')).toHaveLength(10);
  });
  it('보기 설정은 쿼리에서 읽는다(새로고침·뒤로 가기 유지)', async () => {
    seed('N2c');
    openList('/list?type=officetel&by=households&open=1&more1=1');
    await ready();
    expect(screen.getByTestId('list-tab-officetel').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('list-by-households').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('list-group-unknown-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(within(screen.getByTestId('list-known')).getAllByTestId('complex-card').length).toBeLessThanOrEqual(30);
    await act(async () => {});
  });
  it('마스터를 못 받으면 "단지 목록을 불러오지 못했어요 · 다시 시도"', async () => {
    const { failing } = await import('../../helpers/smokeHarness');
    seed('N2c');
    const { masterLoader } = await import('../../../src/app/listup/loadListupData');
    masterLoader.reset();
    openList('/list', () => failing.set('/data/gangnam/complex-master.json', '404'));
    await waitFor(() => expect(screen.getByTestId('list-error')).toBeTruthy(), { timeout: 15_000 });
    failing.clear();
    fireEvent.click(screen.getByTestId('list-retry'));
    await ready();
  });
});
