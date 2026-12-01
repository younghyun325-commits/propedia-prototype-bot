/** A05-2 H 빠진 단지 보기: 이유별 개수·칩 거르기·이유 문장 5종·세대수 순·더 보기·규칙 상태 배지·뒤로 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openList, ready, seed } from './listHarness';
import { excludeSentence } from '../../../src/app/listup/listView';
import { LIST_COPY as C } from '../../../src/app/listup/listCopy';
import { est, money, row } from '../../listup/helpers';
import type { ExcludeReason } from '../../../src/engine/listup/types';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const why = (r: Partial<ExcludeReason> & Pick<ExcludeReason, 'code'>, x: Partial<Parameters<typeof excludeSentence>[1]> = {}) =>
  excludeSentence({ fact_ids: [], detail: '', ...r }, { row: undefined, money: money(80_000, 94_400), area: null, today: '2026-12-01', mustLabel: () => null, ...x });

describe('A05-2 이유 문장', () => {
  it('PRICE: 추정 하한(가장 싼 평형) / 실거래 중앙값과 예산 상한', () => {
    const cx = row('a', { summary: { est: { '20': est(300_000, 286_900, 346_900), '30': est(353_000, 319_100, 385_900) } } });
    expect(why({ code: 'PRICE', fact_ids: ['price.est.20.range80', 'price.est.30.range80'] }, { row: cx })).toBe('시세 추정 하한 약 28.7억이 예산 상한 약 9.4억보다 커요');
    const tr = row('b', { summary: { trades_36m: { '30': [['2026-01-01', 200_000], ['2026-02-01', 210_000], ['2026-03-01', 220_000]] } } });
    expect(why({ code: 'PRICE', fact_ids: ['trade.30.sales_36m'] }, { row: tr })).toBe('최근 실거래 중앙값 약 21억이 예산 상한 약 9.4억보다 커요');
  });
  it('REG · NO_AREA · TYPE · MUST', () => {
    expect(why({ code: 'REG' })).toBe("토지거래허가구역이라 '나중 입주·임대' 목적으로는 살 수 없어요");
    expect(why({ code: 'NO_AREA' }, { area: { min: 59, max: 84 } })).toBe('고른 평형(59~84㎡)이 이 단지에 없어요');
    expect(why({ code: 'TYPE' })).toBe('고른 매물 유형이 아니에요');
    expect(why({ code: 'MUST', fact_ids: ['complex.households'], detail: "필수 조건 '대단지'를 못 맞췄어요" }, { row: row('c', { households: 742 }) })).toBe("꼭 필요한 조건 '대단지'를 못 맞춰요(742세대)");
  });
});

describe('A05-2 빠진 단지 탭', () => {
  it('N4c: 제목·이유 칩(겹쳐 셈)·세대수 많은 순·REG 문장과 상태 배지·규칙 링크', async () => {
    seed('N4c');
    const { here } = openList();
    await ready();
    fireEvent.click(screen.getByTestId('list-why'));
    await waitFor(() => expect(here()).toBe('/list?view=excluded'));
    // A07b B-3: 빠진 단지 보기는 늦게 불러오는 묶음 — 그려질 때까지 기다린다
    const tab = await screen.findByTestId('excluded-tab');
    const title = within(tab).getByTestId('excluded-title').textContent!;
    const m = Number(/(\d[\d,]*)곳/.exec(title)![1]!.replace(/,/g, ''));
    expect(m).toBeGreaterThan(0);
    expect(within(tab).getByTestId('excluded-sort').textContent).toBe(C.excludedSort);
    const chips = within(within(tab).getByTestId('excluded-reasons')).getAllByRole('button').slice(1);
    const sum = chips.reduce((a, b) => a + Number(/(\d[\d,]*)$/.exec(b.textContent!)![1]!.replace(/,/g, '')), 0);
    expect(sum).toBeGreaterThanOrEqual(m);
    const rows = within(tab).getAllByTestId('excluded-row');
    expect(rows).toHaveLength(Math.min(20, m));
    const hs = rows.map((r) => Number(/(\d[\d,]*)세대/.exec(r.textContent ?? '')?.[1]?.replace(/,/g, '') ?? -1));
    expect([...hs].sort((a, b) => b - a)).toEqual(hs);
    const reg = within(tab).getAllByTestId('excluded-why-REG')[0]!;
    expect(reg.textContent).toContain('나중 입주·임대');
    expect(reg.querySelector('[data-rule-mark]')!.textContent).toMatch(/확인됨|확인 전/);
    expect(within(tab).getAllByTestId('excluded-rule-link')[0]!.getAttribute('target')).toBe('_blank');
    expect(rows[0]!.querySelector('a')!.getAttribute('href')).toMatch(/^\/complex\//);
  });
  it('이유 칩을 누르면 그 이유만, 더 보기 50줄씩, 돌아가기', async () => {
    seed('N4c');
    const { here } = openList('/list?view=excluded');
    await ready();
    fireEvent.click(await screen.findByTestId('excluded-reason-PRICE'));
    await waitFor(() => expect(here()).toBe('/list?view=excluded&reason=PRICE'));
    const rows = screen.getAllByTestId('excluded-row');
    for (const r of rows) expect(within(r).queryByTestId('excluded-why-PRICE')).toBeTruthy();
    const more = screen.queryByTestId('excluded-more');
    if (more) {
      fireEvent.click(more);
      await waitFor(() => expect(screen.getAllByTestId('excluded-row').length).toBeGreaterThan(20));
      expect(screen.getAllByTestId('excluded-row').length).toBeLessThanOrEqual(70);
    }
    fireEvent.click(screen.getByTestId('excluded-back'));
    await waitFor(() => expect(here()).toBe('/list'));
    expect(screen.getByTestId('list-tabs')).toBeTruthy();
  });
});
