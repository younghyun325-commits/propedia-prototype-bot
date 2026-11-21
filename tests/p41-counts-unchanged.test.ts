/**
 * P41 판정 변경 없음: 공유 코드를 node용으로 옮긴 뒤(store/sections·domain/countData)에도 시나리오 1~4의 신호등 수·동별 수·
 * countMatchingComplexes가 P40 값과 같다(fit.ts·규칙 숫자는 고치지 않았다). 실제 public/data로 센다.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { matchCountDataOf as fromDomain } from '../src/domain/countData';
import { matchCountDataOf as fromLib } from '../src/lib/conditionProfileModel';
import { countDataOf } from './helpers/p31Data';

const NOW = '2026-11-20T00:00:00.000Z';

/** P39·P40 보고 값 */
const P40: Record<string, { green: number; yellow: number; red: number; gray: number }> = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
};

describe('P41 판정 변경 없음(시나리오 4개)', () => {
  it('lib에서 다시 내보낸 matchCountDataOf = domain의 같은 함수', () => {
    expect(fromLib).toBe(fromDomain);
  });
  for (const preset of PRESETS)
    it(`${preset.id}: 신호등 수 = P40, 동별 초록 수·countMatchingComplexes 그대로`, () => {
      const s = preset.build().sections;
      const profile = applyDerive(profileFromSections(s, { now: NOW, batchId: 'p41' }), { now: NOW }).profile;
      const data = countDataOf(s);
      const all = classifyAll(profile, data).value;
      expect(countByStatus(all, null)).toEqual(P40[preset.id]);
      const mc = countMatchingComplexes(profile, data).value;
      expect(mc.total).toBe(P40[preset.id]!.green);
      expect(Object.values(mc.byDong).reduce((a, b) => a + b, 0)).toBe(mc.total);
    });
});
