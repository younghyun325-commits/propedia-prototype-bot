/**
 * A05-1 G 화면 간 숫자 일치: 프리셋 N2c `/list` 위 10곳 카드의 추정 범위·세대수·준공 연도가 `/pro`가 같은 단지에 보여 주는 값과 같다.
 *  - 추정 범위: 숨은 표식 est-range(lo·hi 원) = estimates.json 같은 단지×평형대 low_man·high_man(S12 단지 목록이 같은 표식을 둠), 보이는 글은 /pro와 같은 formatRange 결과
 *  - 세대수 = complexes.json households(/pro 인스펙터) · 준공 연도 = complex-buildings.json approvedYear(/pro S12·S14 BuiltYearCell)
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import { openList, ready, seed } from './listHarness';
import { formatRange } from '../../../src/lib/estimateView';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const read = <T,>(p: string) => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../public/data/gangnam', p), 'utf8')) as T;

describe('A05-1 /list ↔ /pro 숫자', () => {
  it('N2c 위 10곳: 추정 범위·세대수·준공 연도', async () => {
    const est = read<{ rows: { complex_id: string; area_band: string; low_man: number | null; high_man: number | null }[] }>('estimates.json').rows;
    const cx = new Map(read<{ complexes: { complex_id: string; households: number | null }[] }>('complexes.json').complexes.map((c) => [c.complex_id, c]));
    const bld = new Map(read<{ complexes: { complexId: string; approvedYear: number | null }[] }>('complex-buildings.json').complexes.map((c) => [c.complexId, c]));
    seed('N2c');
    openList();
    await ready();
    const cards = within(screen.getByTestId('list-known')).getAllByTestId('complex-card');
    expect(cards).toHaveLength(10);
    let ranges = 0;
    for (const c of cards) {
      const id = c.getAttribute('data-cx')!;
      const mark = c.querySelector('[data-testid="est-range"]');
      if (mark) {
        const row = est.find((r) => r.complex_id === id && r.area_band === mark.getAttribute('data-area'));
        expect(row, id).toBeTruthy();
        expect([mark.getAttribute('data-lo'), mark.getAttribute('data-hi')], id).toEqual([String(row!.low_man! * 10_000), String(row!.high_man! * 10_000)]);
        expect(within(c).getByTestId('card-price').textContent, id).toContain(formatRange(row!.low_man!, row!.high_man!));
        ranges += 1;
      }
      const h = cx.get(id)?.households;
      if (h != null) expect(within(c).getByTestId('card-households').textContent, id).toBe(`${h.toLocaleString('ko-KR')}세대`);
      const y = bld.get(id)?.approvedYear;
      if (y != null) expect(within(c).getByTestId('card-approved').textContent, id).toBe(`${y}년 준공`);
    }
    expect(ranges).toBeGreaterThan(0);
  });
});
