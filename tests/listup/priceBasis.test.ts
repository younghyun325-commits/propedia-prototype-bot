/** A04 D-3 가격 기준(D293): estimate / trades(3건·2건·24개월 밖 거래 제외) / unknown, 범위 걸침 */
import { describe, expect, it } from 'vitest';
import { median, monthsBefore, priceBasis, priceValue } from '../../src/engine/listup/priceBasis';
import { est, row, TODAY } from './helpers';

const sales = (xs: [string, number][]) => ({ trades_36m: { '30': xs } });

describe('A04 priceBasis', () => {
  it('추정 범위가 다 있으면 estimate(하한·상한·등급)', () => {
    const b = priceBasis(row('a', { summary: { est: { '30': est(200, 180, 220, 'B') } } }), '30', TODAY, { estimates: '2026-10' });
    expect(b).toEqual({ kind: 'estimate', area: '30', p50: 200, low80: 180, high80: 220, asOf: '2026-10', grade: 'B' });
    expect(priceValue(b)).toBe(220);
  });
  it('추정 중심만 있고 범위가 없으면 추정을 쓰지 않음', () => {
    const b = priceBasis(row('a', { summary: { est: { '30': { p50: 200, low: null, high: null } } } }), '30', TODAY);
    expect(b.kind).toBe('unknown');
  });
  it('24개월 안 3건 이상이면 trades 중앙값(건수·기간)', () => {
    const b = priceBasis(row('a', { summary: sales([['2026-11-01', 300], ['2026-05-01', 100], ['2025-01-01', 200]]) }), '30', TODAY);
    expect(b).toEqual({ kind: 'trades', area: '30', median: 200, count: 3, from: '2024-12-01', to: TODAY });
    expect(priceValue(b)).toBe(200);
  });
  it('짝수 건이면 가운데 두 값의 평균', () => {
    expect(median([1, 2, 3, 10])).toBe(2.5);
  });
  it('2건이면 too_few_trades, 24개월 밖 거래는 세지 않음', () => {
    expect(priceBasis(row('a', { summary: sales([['2026-11-01', 300], ['2026-05-01', 100]]) }), '30', TODAY)).toMatchObject({ kind: 'unknown', reason: 'too_few_trades' });
    const old = priceBasis(row('a', { summary: sales([['2026-11-01', 300], ['2026-05-01', 100], ['2024-12-01', 200], ['2024-01-01', 1]]) }), '30', TODAY);
    expect(old).toMatchObject({ kind: 'unknown', reason: 'too_few_trades' });
    expect(priceBasis(row('a'), '30', TODAY)).toEqual({ kind: 'unknown', area: '30', reason: 'no_estimate_no_trades' });
    expect(priceValue(priceBasis(row('a'), '30', TODAY))).toBeNull();
  });
  it('n개월 전(말일 맞춤)', () => {
    expect(monthsBefore('2026-12-01', 24)).toBe('2024-12-01');
    expect(monthsBefore('2026-03-31', 1)).toBe('2026-02-28');
    expect(monthsBefore('2028-03-31', 1)).toBe('2028-02-29');
  });
});
