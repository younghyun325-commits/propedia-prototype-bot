/**
 * P46 D118 새 기준값: 시나리오 4개를 새 5색 판정으로 센 수 = tests/helpers/fitBaseline.ts FIT_BASELINE(한 곳 상수).
 * countMatchingComplexes total = 초록, countWithLoan = 초록 + 파랑, byStatus = classifyAll 결과.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { countDataOf } from './helpers/p31Data';
import { FIT_BASELINE } from './helpers/fitBaseline';

const NOW = '2026-11-24T00:00:00.000Z';

describe('P46 신호등 기준값(5색, 시나리오 4개)', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: classifyAll·countMatchingComplexes = 기준값`, () => {
      const st = preset.build();
      const profile = applyDerive(profileFromSections(st.sections, { now: NOW, batchId: 'p46' }), { now: NOW }).profile;
      const data = countDataOf(st.sections);
      const counts = countByStatus(classifyAll(profile, data).value, null);
      if (process.env.P46_PRINT) console.log(preset.id, JSON.stringify(counts));
      expect(counts).toEqual(FIT_BASELINE[preset.id]);
      const mc = countMatchingComplexes(profile, data).value;
      expect(mc.total).toBe(counts.green);
      expect(mc.countWithLoan).toBe(counts.green + counts.blue);
      // 관심 동이 없는 시나리오는 칩 바 개수(byStatus) = 강남구 전체 기준값
      if (!st.sections.conditions.dongs?.length) expect(mc.byStatus).toEqual(counts);
    });
});
