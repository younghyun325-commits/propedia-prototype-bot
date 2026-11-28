/**
 * P63-1 §8-6 단지 수 묶음을 자료에서 읽는다(tests/helpers/dataCounts.ts complexCounts — 8개 테스트 파일이 쓴다).
 * (가) 자료에 단지를 더한 시험 자료면 기대값이 따라오고, (나) 점과 위치 없음이 합과 어긋난 틀린 자료는 걸린다.
 */
import { describe, expect, it } from 'vitest';
import { complexCounts } from './helpers/dataCounts';

describe('complexCounts', () => {
  it('지금 자료: 합 = 아파트 + 오피스텔 = 대표점 + 위치 없음', () => {
    const k = complexCounts();
    expect(k.total).toBe(k.apartment + k.officetel);
    expect(k.located + k.noLocation).toBe(k.total);
  });
  it('(가) 단지가 하나 늘어난 시험 자료면 기대값도 하나 늘어난다(옛 고정 숫자는 맞지 않게 됨)', () => {
    const now = complexCounts();
    const more = complexCounts({ complexes: new Array(now.apartment + 1).fill({}) }, { complexes: new Array(now.officetel).fill({}) }, {
      points: Object.fromEntries(Array.from({ length: now.located + 1 }, (_, i) => [`p${i}`, {}])),
      no_location: new Array(now.noLocation).fill(''),
    });
    expect(more.total).toBe(now.total + 1);
    expect(more.located + more.noLocation).toBe(more.total);
    expect(more.total).not.toBe(now.total);
  });
  it('(나) 점이 빠진 틀린 자료는 합 검사에 걸린다', () => {
    const now = complexCounts();
    const bad = complexCounts(undefined, undefined, { points: {}, no_location: [] });
    expect(bad.located + bad.noLocation).not.toBe(now.total);
  });
});
