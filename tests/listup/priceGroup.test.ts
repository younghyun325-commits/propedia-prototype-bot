/** A05-0 A-1 가격 묶음 priceGroup(D296): 세 값, "아는 평형 모두 초과 + 모르는 평형 있음", 묶음 안 정렬, counts 합, 완화 제안 known_fit 기준 */
import { describe, expect, it } from 'vitest';
import { listupRun } from '../../src/engine/listup/run';
import { dataOf, est, f, money, profileOf, row, TODAY } from './helpers';

const fit = row('fit', { name: '가', area_types_m2: [84], households: 100, summary: { est: { '30': est(90_000, 80_000, 95_000) } } });
const noPrice = row('nop', { name: '나', area_types_m2: [84], households: 2000 });
// 20평대는 아는 가격이 예산 초과, 40평대+는 가격 자료 없음
const mixed = row('mix', { name: '다', area_types_m2: [70, 130], summary: { est: { '20': est(300_000, 280_000, 320_000) } } });
const over = row('over', { name: '라', area_types_m2: [84], summary: { est: { '30': est(300_000, 280_000, 320_000) } } });
const data = dataOf([fit, noPrice, mixed, over]);

describe('A05-0 priceGroup', () => {
  it('돈 구간이 있으면 known_fit · unknown_only로 나누고, 아는 평형이 모두 초과면 빠짐(PRICE)', () => {
    const r = listupRun(profileOf({}, money(100_000, 120_000)), data, { today: TODAY });
    const g = Object.fromEntries(r.items.map((x) => [x.cx_id, x.priceGroup]));
    expect(g).toEqual({ fit: 'known_fit', nop: 'unknown_only', mix: 'unknown_only' });
    expect(r.excluded.map((x) => [x.cx_id, x.reasons.map((y) => y.code)])).toEqual([['over', ['PRICE']]]);
  });
  it('아는 평형 모두 초과 + 모르는 평형 있음 → price_margin 미충족, priceNote known_areas_over_budget, unknownAreas', () => {
    const r = listupRun(profileOf({}, money(100_000, 120_000)), data, { today: TODAY });
    const m = r.items.find((x) => x.cx_id === 'mix')!;
    expect(m.priceNote).toBe('known_areas_over_budget');
    expect(m.unknownAreas).toEqual(['40p']);
    expect(m.fitAreas).toEqual(['40p']);
    expect(m.conds.find((c) => c.id === 'price_margin')).toMatchObject({ state: 'unmet', note: 'known_areas_over_budget', area: '20', value: 320_000 });
    // 가격 자료만 없는 단지는 그대로 확인 불가
    expect(r.items.find((x) => x.cx_id === 'nop')!.conds.find((c) => c.id === 'price_margin')).toMatchObject({ state: 'unknown', note: 'no_price' });
    expect(r.items.find((x) => x.cx_id === 'nop')!.priceNote).toBeUndefined();
  });
  it('돈 구간이 없으면 모두 no_budget', () => {
    const r = listupRun(profileOf({}), data, { today: TODAY });
    expect(new Set(r.items.map((x) => x.priceGroup))).toEqual(new Set(['no_budget']));
    expect(r.counts.knownFit).toBe(0);
    expect(r.counts.unknownOnly).toBe(0);
  });
  it('묶음 안에서만 정렬(known_fit 묶음이 먼저 — 충족 수가 더 많은 unknown_only 단지보다도)', () => {
    const r = listupRun(profileOf({}, money(100_000, 120_000)), data, { today: TODAY });
    const nop = r.items.find((x) => x.cx_id === 'nop')!;
    const fi = r.items.find((x) => x.cx_id === 'fit')!;
    expect(nop.metCount).toBeGreaterThanOrEqual(fi.metCount); // 대단지 ✓
    expect(r.items.map((x) => x.cx_id)).toEqual(['fit', 'nop', 'mix']);
  });
  it('counts 합: knownFit + unknownOnly = items(돈이 있을 때), items + excluded = total', () => {
    const r = listupRun(profileOf({}, money(100_000, 120_000)), data, { today: TODAY });
    expect(r.counts).toEqual({ total: 4, items: 3, excluded: 1, knownFit: 1, unknownOnly: 2 });
    expect(r.counts.knownFit + r.counts.unknownOnly).toBe(r.counts.items);
  });
  it('완화 제안 relaxBasis known_fit: 남은 단지가 많아도 예산 안 단지가 0~2곳이면 계산', () => {
    const p = profileOf({ must: f(['large_complex']) }, money(100_000, 120_000));
    const d = dataOf([fit, noPrice, mixed, over, row('nop2', { area_types_m2: [84], households: 3000 })]);
    const all = listupRun(p, d, { today: TODAY });
    expect(all.counts.items).toBe(3);
    expect(all.relax).toEqual([]);
    const kf = listupRun(p, d, { today: TODAY, relaxBasis: 'known_fit' });
    // 대단지 필수 → 'fit'(100세대)는 MUST로 빠짐, 예산 안 0곳 → 필수를 선택으로 바꾸면 1곳
    expect(kf.counts.knownFit).toBe(0);
    expect(kf.relax.map((x) => [x.id, x.count])).toEqual([['must_to_optional:large_complex', 1]]);
  });
});
