/**
 * P32 B-1 countMatchingComplexes: 반환 모양 유지(total·byDong) + byStatus 추가. total = 초록, byStatus 합계 = 판정한 단지 수.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { classifyAll } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';

describe('P32 countMatchingComplexes(초록 기준)', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 모양 유지 + byStatus 합계 = 단지 수, total = 초록 = byDong 합`, () => {
      const s = preset.build().sections;
      const p = profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'm' });
      const data = countDataOf(s);
      const c = countMatchingComplexes(p, data);
      expect(Object.keys(c).sort()).toEqual(['trace', 'value']);
      // P46 D117 파랑·countWithLoan 추가
      expect(Object.keys(c.value).sort()).toEqual(['byDong', 'byStatus', 'countWithLoan', 'total']);
      expect(Object.keys(c.value.byStatus).sort()).toEqual(['blue', 'gray', 'green', 'red', 'yellow']);
      expect(c.value.countWithLoan).toBe(c.value.byStatus.green + c.value.byStatus.blue);
      const all = classifyAll(p, data).value;
      const n = Object.keys(all.byId).length;
      const b = c.value.byStatus;
      expect(b.green + b.blue + b.yellow + b.red + b.gray).toBe(n);
      expect(c.value.total).toBe(b.green);
      expect(Object.values(c.value.byDong).reduce((x, y) => x + y, 0)).toBe(c.value.total);
      expect(c.value.total).toBe(
        Object.values(all.byId).filter((r) => r.status === 'green').length,
      );
    });
});
