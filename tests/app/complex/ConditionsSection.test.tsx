/** A07-1 C 내 조건으로 보면: 리스트 카드 "조건별 보기"와 같은 부품·같은 글, 빠진 단지는 빠진 단지 보기와 같은 이유 문장 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openList, ready, seed } from '../listup/listHarness';
import { SAMPLE } from './samples';

vi.setConfig({ testTimeout: 60_000 });
afterEach(() => cleanup());

describe('A07-1 ConditionsSection', () => {
  it('리스트에 있는 단지: 카드 조건별 줄 글 = 상세 조건 줄 글', async () => {
    seed('N2c');
    const { r } = openList('/list?more1=20');
    await ready();
    const card = await waitFor(() => {
      const c = screen.getAllByTestId('complex-card').find((x) => x.getAttribute('data-cx') === 'kapt:A10027985');
      if (!c) throw new Error('카드 없음');
      return c;
    });
    fireEvent.click(within(card).getByTestId('card-conds-toggle'));
    const cardText = (await within(card).findByTestId('card-conds-list')).textContent;
    await r.navigate(`/complex/${SAMPLE.jagok}`);
    const sec = await screen.findByTestId('complex-sec-conds', {}, { timeout: 20_000 });
    expect(within(sec).getByTestId('card-conds-list').textContent).toBe(cardText);
  });
  it('빠진 단지: 빠진 단지 보기(리스트)의 이유 문장 = 상세 이유 문장', async () => {
    seed('N2c');
    const { r } = openList('/list?view=excluded&xmore=20');
    await ready();
    const rowEl = await waitFor(() => {
      const x = screen.getAllByTestId('excluded-row').find((e) => e.getAttribute('data-cx') === 'kapt:A13583507');
      if (!x) throw new Error('줄 없음');
      return x;
    });
    const listWhy = [...rowEl.querySelectorAll('[data-testid^="excluded-why-"]')].map((e) => e.firstChild?.textContent);
    await r.navigate(`/complex/${SAMPLE.eunma}`);
    const sec = await screen.findByTestId('conds-excluded', {}, { timeout: 20_000 });
    const detailWhy = [...sec.querySelectorAll('[data-testid^="conds-why-"]')].map((e) => e.children[1]?.textContent);
    expect(listWhy.length).toBeGreaterThan(0);
    expect(listWhy.every((x) => !!x && x.length > 5)).toBe(true);
    expect(detailWhy).toEqual(listWhy);
  });
});
