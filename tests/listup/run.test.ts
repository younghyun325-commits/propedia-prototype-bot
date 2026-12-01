/** A04 I listupRun: retired 제외, usedProfile·ignoredProfile, dataAsOf, counts 합 = total, 결과에 score·rank 칸 없음, 빠진 단지는 이유 1개 이상 */
import { describe, expect, it } from 'vitest';
import { listupRun } from '../../src/engine/listup/run';
import { loadListupData } from '../../scripts/listup/loadData';
import { dataOf, f, money, profileOf, row, ROOT, TODAY } from './helpers';

const keysDeep = (v: unknown, out: string[] = []): string[] => {
  if (Array.isArray(v)) for (const x of v) keysDeep(x, out);
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      out.push(k);
      keysDeep(x, out);
    }
  return out;
};

describe('A04 listupRun', () => {
  it('retired 단지는 넣지 않고 total에도 세지 않음', () => {
    const r = listupRun(profileOf({}), dataOf([row('a'), row('b', { retired: true })]), { today: TODAY });
    expect(r.counts).toEqual({ total: 1, items: 1, excluded: 0, knownFit: 0, unknownOnly: 0 });
    expect([...r.items, ...r.excluded].map((x) => x.cx_id)).toEqual(['a']);
  });
  it('usedProfile = 쓴 확인된 값 · ignoredProfile = 확인 전·빈 칸', () => {
    const r = listupRun(profileOf({ use: f('live'), area_m2: f({ min: 59, max: 85 }, false), cash_band: f('c4') }), dataOf([row('a')]), { today: TODAY });
    expect(r.usedProfile).toEqual(expect.arrayContaining([{ field: 'use', value: 'live' }, { field: 'cash_band', value: 'c4' }]));
    expect(r.ignoredProfile).toEqual(expect.arrayContaining([{ field: 'area_m2', reason: 'unconfirmed' }, { field: 'property_types', reason: 'empty' }]));
    expect(r.usedProfile.map((u) => u.field)).not.toContain('area_m2');
  });
  it('건너뛴 조건: 관리비 기준 미정 · 기본 꺼짐 2개 · 통근 프로필 없음', () => {
    const r = listupRun(profileOf({}), dataOf([row('a')]), { today: TODAY });
    expect(r.skippedConditions).toEqual([
      { id: 'commute', reason: 'no_profile_value' },
      { id: 'outside_land_permit', reason: 'off_by_default' },
      { id: 'redevelopment', reason: 'off_by_default' },
      { id: 'fee_level', reason: 'no_threshold' },
    ]);
  });
  it('강남구 전체(실제 자료): 개수 합 = 전체, 빠진 단지는 이유 1개 이상, 자료 기준일, score·rank 칸 없음', () => {
    const data = loadListupData(ROOT);
    const r = listupRun(profileOf({ use: f('rent'), property_types: f(['apartment']) }, money(100_000, 200_000)), data, { today: TODAY });
    expect(r.counts.items + r.counts.excluded).toBe(r.counts.total);
    expect(r.counts.total).toBe(data.master.complexes.filter((x) => !x.retired).length);
    for (const x of r.excluded) expect(x.reasons.length).toBeGreaterThan(0);
    expect(r.dataAsOf).toMatchObject({ master: data.master.built_at, estimates: data.master.data_as_of.estimates });
    expect(keysDeep(r).filter((k) => /score|rank/i.test(k))).toEqual([]);
  });
  it('오피스텔 항목에는 등급 상한 B(마스터 est_grade_cap)', () => {
    const r = listupRun(profileOf({}), dataOf([row('o', { type: 'officetel' })]), { today: TODAY });
    expect(r.items[0]!.gradeCap).toBe('B');
  });
});
