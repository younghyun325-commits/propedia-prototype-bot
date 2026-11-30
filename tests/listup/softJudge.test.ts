/** A04 E 소프트 판정: 조건 10개 × (met·unmet·unknown) + no_threshold, 경계값(같으면 충족), 기본 꺼짐 조건 2개 */
import { describe, expect, it } from 'vitest';
import type { ListupConditions } from '../../src/engine/listup/types';
import { CONDITIONS, dataOf, est, evalCx, f, hub, money, profileOf, row } from './helpers';
import type { MasterRow } from '../../src/data/complexMaster';
import type { ListupProfile, ListupOpts, ListupData } from '../../src/engine/listup/types';

const state = (cx: MasterRow, id: string, p: ListupProfile = profileOf({}), data?: ListupData, opts: ListupOpts = {}) =>
  evalCx(cx, p, data ?? dataOf([cx]), opts).soft.conds.find((c) => c.id === id)?.state;

describe('A04 소프트 판정 — 조건마다 세 상태', () => {
  it('price_margin(가격 기준 ≤ 구간 하한 × 0.95)', () => {
    const cx = row('a', { area_types_m2: [84], summary: { est: { '30': est(90, 80, 95) } } });
    expect(state(cx, 'price_margin', profileOf({}, money(100, 200)))).toBe('met'); // 95 ≤ 95(경계 충족)
    expect(state(cx, 'price_margin', profileOf({}, money(99, 200)))).toBe('unmet');
    expect(state(cx, 'price_margin', profileOf({}))).toBe('unknown');
    expect(state(row('b', { area_types_m2: [84] }), 'price_margin', profileOf({}, money(100, 200)))).toBe('unknown');
  });
  it('commute(허용 분 이하)', () => {
    const cx = row('a');
    const p = profileOf({ commute: f({ hubId: 'h', minutes: 40 }) });
    expect(state(cx, 'commute', p, dataOf([cx], { commute: { h: hub('h', 'ok', { a: 40 }) } }))).toBe('met');
    expect(state(cx, 'commute', p, dataOf([cx], { commute: { h: hub('h', 'ok', { a: 41 }) } }))).toBe('unmet');
    expect(state(cx, 'commute', p, dataOf([cx], { commute: { h: hub('h', 'empty') } }))).toBe('unknown');
    expect(state(cx, 'commute', profileOf({}))).toBeUndefined(); // 프로필 값이 없으면 판정 목록 밖
  });
  it('station_near(500m 이하)', () => {
    expect(state(row('a', { summary: { station: { name: '대치', dist_m: 500 } } }), 'station_near')).toBe('met');
    expect(state(row('a', { summary: { station: { name: '대치', dist_m: 501 } } }), 'station_near')).toBe('unmet');
    expect(state(row('a'), 'station_near')).toBe('unknown');
  });
  it('large_complex(1,000세대 이상)', () => {
    expect(state(row('a', { households: 1000 }), 'large_complex')).toBe('met');
    expect(state(row('a', { households: 999 }), 'large_complex')).toBe('unmet');
    expect(state(row('a'), 'large_complex')).toBe('unknown');
  });
  it('newish(사용승인 + 10년 ≥ 건물 자료 기준일)', () => {
    expect(state(row('a', { approved_date: '2016-11-09' }), 'newish')).toBe('met');
    expect(state(row('a', { approved_date: '2016-11-08' }), 'newish')).toBe('unmet');
    expect(state(row('a', { approved_year: 2016 }), 'newish')).toBe('met'); // 연도만
    expect(state(row('a'), 'newish')).toBe('unknown');
  });
  it('school_near(600m 이하)', () => {
    expect(state(row('a', { summary: { school: { name: '초', dist_m: 600 } } }), 'school_near')).toBe('met');
    expect(state(row('a', { summary: { school: { name: '초', dist_m: 601 } } }), 'school_near')).toBe('unmet');
    expect(state(row('a', { summary: { school: { name: '초', dist_m: null } } }), 'school_near')).toBe('unknown');
  });
  it('academy(100곳 이상)', () => {
    expect(state(row('a', { summary: { academy_r1km: 100 } }), 'academy')).toBe('met');
    expect(state(row('a', { summary: { academy_r1km: 99 } }), 'academy')).toBe('unmet');
    expect(state(row('a'), 'academy')).toBe('unknown');
  });
  it('outside_land_permit(켰을 때만 — P55 판정 그대로)', () => {
    const on = { enable: ['outside_land_permit'] as const };
    expect(state(row('o', { type: 'officetel' }), 'outside_land_permit', profileOf({}), undefined, on)).toBe('met');
    expect(state(row('a', { jibun: '1' }), 'outside_land_permit', profileOf({}), undefined, on)).toBe('unmet');
    expect(state(row('a', { jibun: null }), 'outside_land_permit', profileOf({}), undefined, on)).toBe('unknown');
  });
  it('redevelopment(켰을 때만)', () => {
    const on = { enable: ['redevelopment'] as const };
    expect(state(row('a', { summary: { redevelopment: 'notice' } }), 'redevelopment', profileOf({}), undefined, on)).toBe('met');
    expect(state(row('a', { summary: { redevelopment: 'none' } }), 'redevelopment', profileOf({}), undefined, on)).toBe('unmet');
    expect(state(row('a', { summary: { redevelopment: 'out' } }), 'redevelopment', profileOf({}), undefined, on)).toBe('unknown');
  });
  it('fee_level: 기준 미정이면 no_threshold, 기준을 넣으면 세 상태', () => {
    expect(state(row('a', { summary: { fee_per_m2: 1000 } }), 'fee_level')).toBe('no_threshold');
    const conds: ListupConditions = { ...CONDITIONS, conditions: CONDITIONS.conditions.map((c) => (c.id === 'fee_level' ? { ...c, threshold: 2000 } : c)) };
    const d = (cx: MasterRow) => ({ ...dataOf([cx]), conditions: conds });
    const a = row('a', { summary: { fee_per_m2: 2000 } });
    const b = row('b', { summary: { fee_per_m2: 2001 } });
    const c = row('c');
    expect(state(a, 'fee_level', profileOf({}), d(a))).toBe('met');
    expect(state(b, 'fee_level', profileOf({}), d(b))).toBe('unmet');
    expect(state(c, 'fee_level', profileOf({}), d(c))).toBe('unknown');
  });
});

describe('A04 기본 꺼짐 조건', () => {
  it('정비사업·토지거래허가구역 밖은 기본 판정 목록에 없다(필수 조건이나 켰을 때만)', () => {
    const cx = row('a', { summary: { redevelopment: 'notice' } });
    const ids = evalCx(cx, profileOf({})).soft.conds.map((c) => c.id);
    expect(ids).not.toContain('redevelopment');
    expect(ids).not.toContain('outside_land_permit');
    expect(evalCx(cx, profileOf({ must: f(['in_redevelopment']) })).soft.conds.map((c) => c.id)).toContain('redevelopment');
  });
  it('value는 사실 값 그대로', () => {
    const c = evalCx(row('a', { summary: { station: { name: '대치', dist_m: 362 } } }), profileOf({})).soft.conds.find((x) => x.id === 'station_near')!;
    expect(c).toMatchObject({ value: 362, threshold: 500, fact_ids: ['transit.station.dist_m'] });
  });
});
