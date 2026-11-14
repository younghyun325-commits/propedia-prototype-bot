import { describe, expect, it } from 'vitest';
import {
  annualPayment,
  floorTo100,
  principalFromAnnualPayment,
  roundMan,
  roundMonthly,
  percentOf,
  roundRatePct,
} from './finance';

describe('finance 원리금균등', () => {
  it('기존 신용 3,000만·5년·6% → 연 695.98', () => {
    expect(annualPayment(3000, 0.06, 60)).toBeCloseTo(695.98, 2);
  });

  it('기존 기타 500만·3년·8% → 연 188.02', () => {
    expect(annualPayment(500, 0.08, 36)).toBeCloseTo(188.02, 2);
  });

  it('금리 0이면 원금 ÷ 개월 × 12', () => {
    expect(annualPayment(1200, 0, 24)).toBe(600);
    expect(principalFromAnnualPayment(600, 0, 24)).toBe(1200);
  });

  it('역함수가 맞다', () => {
    const p = principalFromAnnualPayment(1316, 0.075, 360);
    expect(p).toBeCloseTo(15684.28, 1);
    expect(annualPayment(p, 0.075, 360)).toBeCloseTo(1316, 8);
  });

  it('0 이하 금액은 0', () => {
    expect(annualPayment(0, 0.05, 60)).toBe(0);
    expect(principalFromAnnualPayment(-5, 0.05, 60)).toBe(0);
  });

  it('개월 수가 0이면 오류', () => {
    expect(() => annualPayment(100, 0.05, 0)).toThrow(RangeError);
  });

  it('반올림 규칙', () => {
    expect(roundMan(695.98)).toBe(696);
    expect(roundMan(188.02)).toBe(188);
    expect(floorTo100(15684.28)).toBe(15600);
    expect(floorTo100(5811.32)).toBe(5800);
    expect(floorTo100(15599.9999999)).toBe(15600);
    expect(floorTo100(-3)).toBe(0);
    expect(roundMonthly(79.04)).toBe(79);
  });
});

describe('percentOf · roundRatePct', () => {
  it('정수 % 내림, 분모 0이면 null', () => {
    expect(percentOf(27600, 40000)).toBe(69);
    expect(percentOf(40000, 40000)).toBe(100);
    expect(percentOf(1, 0)).toBeNull();
  });
  it('금리 표시값', () => {
    expect(roundRatePct(0.0488)).toBe(4.88);
    expect(roundRatePct(0.045)).toBe(4.5);
  });
});
