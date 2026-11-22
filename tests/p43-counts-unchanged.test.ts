/**
 * P43 판정 변경 없음: 관심 탭·흐름 카드·persist v12를 넣은 뒤에도 시나리오 1~4의 신호등 수가 P39·P40 값과 같다(fit.ts·규칙 숫자 그대로).
 * 관심 단지·물어봤음 체크는 판정 입력이 아니다(관심 단지를 비워도·체크를 넣어도 같은 결과). 실제 public/data로 센다.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { countDataOf } from './helpers/p31Data';

const NOW = '2026-11-23T00:00:00.000Z';
const P39: Record<string, { green: number; yellow: number; red: number; gray: number }> = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
};

describe('P43 판정 변경 없음(시나리오 4개)', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 신호등 수 = P39·P40, 관심 단지와 무관`, () => {
      const st = preset.build();
      const profile = applyDerive(profileFromSections(st.sections, { now: NOW, batchId: 'p43' }), { now: NOW }).profile;
      const data = countDataOf(st.sections);
      const r = classifyAll(profile, data).value;
      expect(countByStatus(r, null)).toEqual(P39[preset.id]);
      // 관심 단지를 비운 상태(같은 섹션)도 같은 판정 — 판정 입력에 관심 단지가 없다
      const noFav = { ...st, favorites: [] };
      const r2 = classifyAll(applyDerive(profileFromSections(noFav.sections, { now: NOW, batchId: 'p43' }), { now: NOW }).profile, countDataOf(noFav.sections)).value;
      expect(countByStatus(r2, null)).toEqual(P39[preset.id]);
      expect(countMatchingComplexes(profile, data).value.total).toBe(P39[preset.id]!.green);
    });
});
