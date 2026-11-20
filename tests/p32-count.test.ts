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
      expect(Object.keys(c.value).sort()).toEqual(['byDong', 'byStatus', 'total']);
      expect(Object.keys(c.value.byStatus).sort()).toEqual(['gray', 'green', 'red', 'yellow']);
      const all = classifyAll(p, data).value;
      const n = Object.keys(all.byId).length;
      const b = c.value.byStatus;
      expect(b.green + b.yellow + b.red + b.gray).toBe(n);
      expect(c.value.total).toBe(b.green);
      expect(Object.values(c.value.byDong).reduce((x, y) => x + y, 0)).toBe(c.value.total);
      expect(c.value.total).toBe(
        Object.values(all.byId).filter((r) => r.status === 'green').length,
      );
    });
});
