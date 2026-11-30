/** A04 D 하드 필터: 이유 코드 6개(걸림·안 걸림), 확인 안 된 칸 건너뜀, 자료 없으면 안 뺌, 여러 이유, REG rule_status, COMMUTE는 지금 작동 안 함 */
import { describe, expect, it } from 'vitest';
import { dataOf, est, evalCx, f, hub, money, profileOf, REGULATIONS, row } from './helpers';

describe('A04 TYPE', () => {
  it('확인된 매물 유형에 없으면 빠짐 · 있으면 남음', () => {
    expect(evalCx(row('a'), profileOf({ property_types: f(['officetel']) })).codes).toEqual(['TYPE']);
    expect(evalCx(row('a'), profileOf({ property_types: f(['apartment', 'officetel']) })).codes).toEqual([]);
    expect(evalCx(row('o', { type: 'officetel' }), profileOf({ property_types: f(['apartment']) })).codes).toEqual(['TYPE']);
  });
  it('확인 안 된 매물 유형은 건너뜀', () => {
    expect(evalCx(row('a'), profileOf({ property_types: f(['officetel'], false) })).codes).toEqual([]);
  });
});

describe('A04 NO_AREA', () => {
  it('확인된 면적과 겹치는 거래 면적이 없으면 빠짐 · 있으면 남음(대상 평형대)', () => {
    const cx = row('a', { area_types_m2: [114.2, 135] });
    expect(evalCx(cx, profileOf({ area_m2: f({ min: 59, max: 85 }) })).codes).toEqual(['NO_AREA']);
    const r = evalCx(row('b', { area_types_m2: [59.9, 84.9, 114] }), profileOf({ area_m2: f({ min: 59, max: 85 }) }));
    expect(r.codes).toEqual([]);
    expect(r.plan.targetAreas).toEqual(['20', '30']);
  });
  it('경계: 하한 포함·상한 미포함(85 범위 상한이면 85.0 제외)', () => {
    expect(evalCx(row('a', { area_types_m2: [85] }), profileOf({ area_m2: f({ min: 59, max: 85 }) })).codes).toEqual(['NO_AREA']);
    expect(evalCx(row('a', { area_types_m2: [59] }), profileOf({ area_m2: f({ min: 59, max: 85 }) })).codes).toEqual([]);
  });
  it('거래 면적 자료가 없으면 빼지 않음 · 확인 안 된 면적은 건너뜀', () => {
    expect(evalCx(row('a'), profileOf({ area_m2: f({ min: 59, max: 85 }) })).codes).toEqual([]);
    expect(evalCx(row('a', { area_types_m2: [135] }), profileOf({ area_m2: f({ min: 59, max: 85 }, false) })).codes).toEqual([]);
  });
});

describe('A04 PRICE(D293)', () => {
  const cx = row('a', { area_types_m2: [84], summary: { est: { '30': est(200_000, 180_000, 220_000) } } });
  it('추정 하한 > 구간 상한이면 빠짐', () => {
    expect(evalCx(cx, profileOf({}, money(100_000, 170_000))).codes).toEqual(['PRICE']);
  });
  it('하한 ≤ 상한 < 범위 상한(걸침)이면 남기고 가격 여유는 미충족 + range_overlap', () => {
    const r = evalCx(cx, profileOf({}, money(150_000, 200_000)));
    expect(r.codes).toEqual([]);
    const pm = r.soft.conds.find((c) => c.id === 'price_margin')!;
    expect(pm.state).toBe('unmet');
    expect(pm.note).toBe('range_overlap');
  });
  it('실거래 중앙값 > 상한이면 빠짐 · 가격 모름이면 안 뺌', () => {
    const t = row('t', { area_types_m2: [84], summary: { trades_36m: { '30': [['2026-10-01', 300_000], ['2026-09-01', 310_000], ['2026-08-01', 290_000]] } } });
    expect(evalCx(t, profileOf({}, money(100_000, 200_000))).codes).toEqual(['PRICE']);
    expect(evalCx(t, profileOf({}, money(100_000, 400_000))).codes).toEqual([]);
    expect(evalCx(row('u', { area_types_m2: [84] }), profileOf({}, money(1, 2))).codes).toEqual([]);
  });
  it('돈 구간이 없으면 건너뜀', () => {
    expect(evalCx(cx, profileOf({})).codes).toEqual([]);
  });
  it('평형대 하나라도 통과하면 남고 fitAreas에 그 평형대', () => {
    const two = row('b', { area_types_m2: [59, 84], summary: { est: { '20': est(100_000, 90_000, 110_000), '30': est(200_000, 180_000, 220_000) } } });
    const r = evalCx(two, profileOf({}, money(120_000, 150_000)));
    expect(r.codes).toEqual([]);
    expect(r.plan.fitAreas).toEqual(['20']);
  });
});

describe('A04 REG(D294)', () => {
  const apt = row('a', { jibun: '316' });
  it('나중 입주·임대 + 토지거래허가 아파트면 빠짐(규칙 id·rule_status, 숫자 없음)', () => {
    for (const use of ['later', 'rent'] as const) {
      const r = evalCx(apt, profileOf({ use: f(use) }));
      expect(r.codes).toEqual(['REG']);
      expect(r.reasons[0]).toMatchObject({ rule_id: 'land-permit-seoul-apt', rule_status: 'verified' });
      expect(r.reasons[0]!.detail).not.toMatch(/\d/);
    }
  });
  it('규제 자료가 확인 전이면 rule_status unverified(그래도 뺌)', () => {
    const regs = { ...REGULATIONS, regulations: REGULATIONS.regulations.map((x) => ({ ...x, verified: false })) };
    const r = evalCx(apt, profileOf({ use: f('rent') }), dataOf([apt], { regulations: regs }));
    expect(r.reasons[0]).toMatchObject({ code: 'REG', rule_status: 'unverified' });
  });
  it('실거주·확인 안 된 활용·오피스텔·대표 지번 없는 아파트는 안 뺌', () => {
    expect(evalCx(apt, profileOf({ use: f('live') })).codes).toEqual([]);
    expect(evalCx(apt, profileOf({ use: f('rent', false) })).codes).toEqual([]);
    expect(evalCx(row('o', { type: 'officetel' }), profileOf({ use: f('rent') })).codes).toEqual([]);
    expect(evalCx(row('n', { jibun: null }), profileOf({ use: f('rent') })).codes).toEqual([]);
  });
});

describe('A04 COMMUTE(D295)', () => {
  const cx = row('a');
  const prof = profileOf({ commute: f({ hubId: 'gangnam', minutes: 40 }) });
  it('지금(목적지 파일 empty)은 작동하지 않음 — 통근 조건은 확인 불가', () => {
    const r = evalCx(cx, prof, dataOf([cx], { commute: { gangnam: hub('gangnam', 'empty') } }));
    expect(r.codes).toEqual([]);
    expect(r.soft.conds.find((c) => c.id === 'commute')!.state).toBe('unknown');
    expect(evalCx(cx, prof, dataOf([cx], { commute: { gangnam: hub('gangnam', 'sample', { a: 90 }) } })).codes).toEqual([]);
  });
  it('값이 ok이고 허용 + 10분 초과면 빠짐 · 이내면 남음(미충족)', () => {
    expect(evalCx(cx, prof, dataOf([cx], { commute: { gangnam: hub('gangnam', 'ok', { a: 51 }) } })).codes).toEqual(['COMMUTE']);
    const r = evalCx(cx, prof, dataOf([cx], { commute: { gangnam: hub('gangnam', 'ok', { a: 50 }) } }));
    expect(r.codes).toEqual([]);
    expect(r.soft.conds.find((c) => c.id === 'commute')!.state).toBe('unmet');
  });
});

describe('A04 MUST', () => {
  it('필수 조건 미충족이면 빠짐 · 충족이면 남음 · 자료 없으면 mustUnknown', () => {
    const prof = profileOf({ must: f(['large_complex']) });
    expect(evalCx(row('a', { households: 300 }), prof).codes).toEqual(['MUST']);
    expect(evalCx(row('a', { households: 300 }), prof).reasons[0]!.detail).toContain("'대단지'를");
    expect(evalCx(row('a', { households: 2000 }), prof).codes).toEqual([]);
    const u = evalCx(row('a'), prof);
    expect(u.codes).toEqual([]);
    expect(u.mustUnknown).toEqual(['large_complex']);
  });
  it('뜻이 같은 조건이 없는 칩은 필수로 쓰지 않고 ignored(no_condition)', () => {
    const r = evalCx(row('a'), profileOf({ must: f(['elementary', 'new_5y']) }));
    expect(r.codes).toEqual([]);
    expect(r.ctx.ignored).toEqual(expect.arrayContaining([{ field: 'must.elementary', reason: 'no_condition' }, { field: 'must.new_5y', reason: 'no_condition' }]));
  });
});

describe('A04 여러 이유', () => {
  it('한 단지에 걸린 이유를 모두 적는다', () => {
    const cx = row('a', { households: 100, area_types_m2: [135], jibun: '1' });
    const r = evalCx(cx, profileOf({ property_types: f(['officetel']), area_m2: f({ min: 59, max: 85 }), use: f('rent'), must: f(['large_complex']) }));
    expect(r.codes).toEqual(['TYPE', 'NO_AREA', 'REG', 'MUST']);
    for (const x of r.reasons) expect(x.detail.length).toBeGreaterThan(0);
  });
});
