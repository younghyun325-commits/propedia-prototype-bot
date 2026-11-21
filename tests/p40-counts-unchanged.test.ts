/**
 * P40 판정 변경 없음: 출처 5가지·규칙표('해당 없음')를 넣은 뒤에도 시나리오 1~4의 신호등 수·동별 수·countMatchingComplexes가 P39 값과 같다.
 * 규칙표를 돌린 프로필(store가 쓰는 모양)과 돌리기 전 프로필이 같은 판정을 낸다. 실제 public/data로 센다.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { countDataOf } from './helpers/p31Data';

const NOW = '2026-11-20T00:00:00.000Z';

/** P32·P39 보고 값(시나리오 1 = 2·25·396·290 = 713, 시나리오 2 = 0·0·712·1, 시나리오 3 = 24·60·69·65, 시나리오 4 = 0·183·240·290) */
const P39: Record<string, { green: number; yellow: number; red: number; gray: number }> = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
};

describe('P40 판정 변경 없음(시나리오 4개)', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 신호등 수 = P39, 규칙표 전후 같은 판정·같은 동별 수`, () => {
      const s = preset.build().sections;
      const before = profileFromSections(s, { now: NOW, batchId: 'p40' });
      const after = applyDerive(before, { now: NOW }).profile;
      const data = countDataOf(s);
      const a = classifyAll(before, data).value;
      const b = classifyAll(after, data).value;
      expect(countByStatus(b, null)).toEqual(P39[preset.id]);
      expect(Object.fromEntries(Object.entries(b.byId).map(([k, v]) => [k, v.status]))).toEqual(Object.fromEntries(Object.entries(a.byId).map(([k, v]) => [k, v.status])));
      const ca = countMatchingComplexes(before, data).value;
      const cb = countMatchingComplexes(after, data).value;
      expect(cb).toEqual(ca);
    });
});
