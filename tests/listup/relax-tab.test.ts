/** A06-0 A-3 완화 제안을 탭(유형) 기준으로: relaxScope type이 있으면 그 유형의 '예산 안에서 맞는 단지'만 세고, 매물 유형 더하기 제안은 없다. 돈 조건 제안 없음 */
import { describe, expect, it } from 'vitest';
import { listupRun } from '../../src/engine/listup/run';
import type { IntakeFields } from '../../src/domain/intakeStored';
import { dataOf, est, f, money, row, TODAY } from './helpers';

const apt = (id: string, households: number) => row(id, { households, area_types_m2: [84], summary: { est: { '30': est(60_000, 55_000, 65_000) } } });
const off = (id: string, households: number) => row(id, { type: 'officetel', households, area_types_m2: [30], summary: { est: { O2: est(30_000, 28_000, 32_000) } } });
const m = money(100_000, 120_000);
const run = (fields: IntakeFields, rows: ReturnType<typeof row>[], type?: 'apt' | 'officetel') =>
  listupRun({ fields, money: m }, dataOf(rows), { today: TODAY, relaxScope: { basis: 'known_fit', type } });
const kf = (r: ReturnType<typeof run>, t: 'apt' | 'officetel') => r.items.filter((x) => x.type === t && x.priceGroup === 'known_fit').length;
const NO_MONEY_ID = /cash|income|loan|price|money|budget/;

describe('A06-0 A-3 탭 기준 완화 제안', () => {
  const both: IntakeFields = { use: f('live'), property_types: f(['apartment', 'officetel']), must: f(['large_complex']) };
  const rows = [apt('a1', 300), apt('a2', 400), apt('big', 2000), off('o1', 1500), off('o2', 1600), off('o3', 1700)];
  it('전체로는 3곳 이상이라 제안이 없지만, 아파트 탭 기준(1곳)이면 제안이 나온다', () => {
    const all = listupRun({ fields: both, money: m }, dataOf(rows), { today: TODAY, relaxBasis: 'known_fit' });
    expect(all.counts.knownFit).toBeGreaterThan(2);
    expect(all.relax).toEqual([]);
    const r = run(both, rows, 'apt');
    expect(kf(r, 'apt')).toBe(1);
    expect(r.relax.length).toBeGreaterThan(0);
    expect(r.relax[0]!.sentence).toContain("필수 조건 '대단지'를 선택으로 바꾸면 3곳이 나와요.");
    for (const s of r.relax) {
      expect(s.id).not.toMatch(/^add_/);
      expect(s.id).not.toMatch(NO_MONEY_ID);
    }
  });
  for (const n of [0, 1, 2])
    it(`아파트 탭 ${n}곳이면 제안을 계산(유형 고정 — add_officetel 없음)`, () => {
      const big = Array.from({ length: n }, (_, i) => apt(`big${i}`, 2000 + i));
      const fields: IntakeFields = { use: f('live'), property_types: f(['apartment']), must: f(['large_complex']) };
      const r = run(fields, [apt('a1', 300), apt('a2', 400), ...big], 'apt');
      expect(kf(r, 'apt')).toBe(n);
      expect(r.relax.map((s) => s.id)).not.toContain('add_officetel');
      expect(r.relax.some((s) => s.id === 'must_to_optional:large_complex')).toBe(true);
    });
  it('탭을 안 주면(옛 relaxBasis) 매물 유형 더하기 제안이 그대로 있다', () => {
    const fields: IntakeFields = { use: f('live'), property_types: f(['apartment']), must: f(['large_complex']) };
    const r = listupRun({ fields, money: m }, dataOf([apt('a1', 300), off('o1', 1500), off('o2', 1600)]), { today: TODAY, relaxBasis: 'known_fit' });
    expect(r.relax.map((s) => s.id)).toContain('add_officetel');
  });
});
