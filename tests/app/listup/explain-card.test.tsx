/** A06-2 E 카드 설명 문장: 프리셋 N2c `/list` 위 카드마다 2~3줄(요약 설명 묶음), 문장을 누르면 조건별 보기가 펴짐, 금지어·걸어서 표현 없음 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openList, ready, seed } from './listHarness';
import { forbiddenIn } from '../../../src/lib/wording';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('A06-2 카드 설명 문장', () => {
  it('N2c 위 카드: 요약 설명 2~3줄, 문장을 누르면 근거(조건별 보기)', async () => {
    seed('N2c');
    openList();
    await ready();
    const cards = within(screen.getByTestId('list-known')).getAllByTestId('complex-card');
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) {
      const ex = within(c).getByTestId('card-explain');
      expect(ex.getAttribute('aria-label')).toBe('요약 설명');
      expect(ex.getAttribute('data-slot')).toBe('explain');
      await waitFor(() => expect(within(ex).getAllByTestId('card-explain-line').length).toBeGreaterThanOrEqual(2));
      const lines = within(ex).getAllByTestId('card-explain-line');
      expect(lines.length).toBeLessThanOrEqual(3);
      for (const l of lines) {
        expect(forbiddenIn(l.textContent ?? '')).toEqual([]);
        expect(l.textContent).not.toMatch(/도보|걸어서|추천|순위/);
      }
    }
    const first = cards[0]!;
    expect(within(first).queryByTestId('card-conds-list')).toBeNull();
    fireEvent.click(within(first).getAllByTestId('card-explain-line')[0]!);
    expect(within(first).getByTestId('card-conds-list')).toBeTruthy();
  });
});
