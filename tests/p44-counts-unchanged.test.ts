/**
 * P44 판정 변경 없음: 평형 정보는 표시만 한다. 시나리오 1~4 신호등 수가 P39~P43 값과 같고(fit.ts·규칙 숫자 그대로),
 * 평형대 경계(src/engine/areaBand.ts 49.5·82.5·115.5㎡, 경계값은 위 구간)도 그대로다. 실제 public/data로 센다.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { AREA_BAND_LOWER_M2, areaBand } from '../src/engine/areaBand';
import { countDataOf } from './helpers/p31Data';

const NOW = '2026-11-24T00:00:00.000Z';
const P43: Record<string, { green: number; yellow: number; red: number; gray: number }> = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
};

describe('P44 판정 변경 없음(시나리오 4개)', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 신호등 수 = P43`, () => {
      const st = preset.build();
      const profile = applyDerive(profileFromSections(st.sections, { now: NOW, batchId: 'p44' }), { now: NOW }).profile;
      const data = countDataOf(st.sections);
      expect(countByStatus(classifyAll(profile, data).value, null)).toEqual(P43[preset.id]);
      expect(countMatchingComplexes(profile, data).value.total).toBe(P43[preset.id]!.green);
    });

  it('평형대 경계 그대로(경계값은 위 구간)', () => {
    expect(AREA_BAND_LOWER_M2).toEqual({ '10': 0, '20': 49.5, '30': 82.5, '40+': 115.5 });
    expect([49.49, 49.5, 82.49, 82.5, 115.49, 115.5].map(areaBand)).toEqual(['10', '20', '20', '30', '30', '40+']);
  });
});
