/**
 * P32 A-7 classifyAll: 강남구 전체를 시나리오 4개에서 각각 50ms 이내(개발 PC). 느린 CI면 실패하지 않고 경고만 남긴다.
 * 같은 입력이면 다시 계산하지 않는다(같은 객체).
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { classifyAll } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';

export const FIT_BUDGET_MS = 50;

describe('P32 classifyAll 속도', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 50ms 이내(넘으면 경고), 같은 입력은 메모`, () => {
      const s = preset.build().sections;
      const p = profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'm' });
      const data = countDataOf(s);
      const t0 = performance.now();
      const a = classifyAll(p, data);
      const ms = performance.now() - t0;
      expect(Object.keys(a.value.byId).length).toBeGreaterThan(100);
      if (ms > FIT_BUDGET_MS)
        console.warn(
          `[P32 perf] ${preset.id} classifyAll ${ms.toFixed(1)}ms > ${FIT_BUDGET_MS}ms (경고만)`,
        );
      expect(ms).toBeLessThan(FIT_BUDGET_MS * 10);
      expect(classifyAll(p, data)).toBe(a);
    });
});
