/**
 * P42d 판정 변경 없음: why를 붙이고 출처 이름을 바꿔도 시나리오 1~4의 신호등 수가 P39·P40·P42와 같다.
 * 같은 값을 AI가 추론(llm + why)으로 넣어도 판정(fit.ts)은 출처·why를 보지 않는다.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';
import type { ConditionProfile } from '../src/engine/conditions/types';

const NOW = '2026-11-22T00:00:00.000Z';
const P42: Record<string, { green: number; yellow: number; red: number; gray: number }> = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
};

/** 모든 칸을 AI가 추론(llm) + why로 바꾼 프로필(값은 그대로) */
const asInferred = (p: ConditionProfile): ConditionProfile => ({
  ...p,
  fields: Object.fromEntries(
    Object.entries(p.fields).map(([k, f]) => [k, f.source === 'user' || f.source === 'said' ? { ...f, source: 'llm', locked: false, why: '대화에서 추론했어요' } : f]),
  ),
});

describe('P42d 판정 변경 없음(시나리오 4개)', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 신호등 수 = P42, why·출처가 달라도 같은 판정`, () => {
      const s = preset.build().sections;
      const p = applyDerive(profileFromSections(s, { now: NOW, batchId: 'p42d' }), { now: NOW }).profile;
      const data = countDataOf(s);
      const a = classifyAll(p, data).value;
      expect(countByStatus(a, null)).toEqual(P42[preset.id]);
      const b = classifyAll(asInferred(p), data).value;
      expect(countByStatus(b, null)).toEqual(P42[preset.id]);
    });
});
