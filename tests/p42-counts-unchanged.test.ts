/**
 * P42 판정 변경 없음: 동 이름 표·조사 도우미·연결 코드를 더한 뒤에도 시나리오 1~4의 신호등 수가 P41 값과 같다(fit.ts·규칙 숫자는 고치지 않았다).
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { countDataOf } from './helpers/p31Data';

const NOW = '2026-11-22T00:00:00.000Z';

/** P41 끝 값(P40과 같음) */
const P41: Record<string, { green: number; yellow: number; red: number; gray: number }> = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
};

describe('P42 판정 변경 없음(시나리오 4개)', () => {
  it('시나리오는 4개', () => expect(PRESETS.map((p) => p.id).sort()).toEqual(Object.keys(P41).sort()));
  for (const preset of PRESETS)
    it(`${preset.id}: 신호등 수 = P41`, () => {
      const s = preset.build().sections;
      const profile = applyDerive(profileFromSections(s, { now: NOW, batchId: 'p42' }), { now: NOW }).profile;
      const data = countDataOf(s);
      expect(countByStatus(classifyAll(profile, data).value, null)).toEqual(P41[preset.id]);
      expect(countMatchingComplexes(profile, data).value.total).toBe(P41[preset.id]!.green);
    });
});
