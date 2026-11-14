/**
 * P7 기회비용 엔진 테스트
 *
 * 검산(손계산):
 *   대출 0, 비용 0, D = R = 0이면 매입 경로 순자산 = P_N, 예금 경로 W = price × (1+i)^N 이므로
 *   P_N* = price × (1+i)^N, g = (P_N* ÷ price)^(1/N) − 1 = i.
 *   예: i_pre 3.00% → i = 3.00% × (1 − 0.154) = 2.538%
 *       N = 5, price = equity = 100,000만 원
 *       (1.02538)^5 = 1.02538 × 1.02538 = 1.051404 → × 1.02538 = 1.078089(3제곱)
 *                   → × 1.02538 = 1.105451(4제곱) → × 1.02538 = 1.133507(5제곱)
 *       P_N* = 100,000 × 1.133507 ≈ 113,351만 원(엔진 113,350.7), g = 2.538%
 */
import { describe, expect, it } from 'vitest';
import { remainingBalance } from './finance';
import {
  breakEvenRent,
  convertedRent,
  loanCashflows,
  opportunityCost,
  type OpportunityInput,
} from './opportunity';
import { loadTestRules, ok } from './testRules';
import { isPending } from './types';
import type { Rule } from '../data/types';

const rules = loadTestRules();
const asOf = '2026-11-14';

const base: OpportunityInput = {
  priceMan: 100000,
  loans: [],
  years: 5,
  depositRatePre: 0.03,
  holdingTaxAnnualMan: null,
  otherCostAnnualMan: null,
  use: 'live',
  depositReceivedMan: 0,
  rentMonthlyMan: null,
};

const mortgage = (principalMan: number, termMonths = 360, annualRate = 0.045) => ({
  kind: 'mortgage' as const,
  label: '주택담보대출',
  principalMan,
  annualRate,
  termMonths,
  repay: 'annuity' as const,
});

describe('opportunityCost 검산', () => {
  it('레버리지·비용 0이면 g = 세후 금리(검산 예시 113,351)', () => {
    const v = ok(opportunityCost(base, rules, asOf)).value;
    expect(v.i_after).toBeCloseTo(0.02538, 10);
    expect(Math.round(v.P_N_star)).toBe(113351);
    expect(v.g).toBeCloseTo(v.i_after, 12);
    expect(v.g_total).toBeCloseTo(0.133507, 5);
  });

  it('예금 금리가 오르면 g도 오른다(단조성)', () => {
    const x = { ...base, loans: [mortgage(40000)], holdingTaxAnnualMan: 300 };
    const gs = [0.02, 0.03, 0.04, 0.05].map(
      (r) => ok(opportunityCost({ ...x, depositRatePre: r }, rules, asOf)).value.g!,
    );
    for (let k = 1; k < gs.length; k++) expect(gs[k]!).toBeGreaterThan(gs[k - 1]!);
  });

  it('손익분기 매도가가 0 이하면 상승률을 만들지 않고 경고(보증금이 매입가보다 아주 클 때)', () => {
    const r = ok(
      opportunityCost(
        { ...base, priceMan: 20000, use: 'wolse', depositReceivedMan: 100000, rentMonthlyMan: 300 },
        rules,
        asOf,
      ),
    );
    expect(r.value.g).toBeNull();
    expect(r.value.g_total).toBeNull();
    expect(r.trace.warnings.map((w) => w.code)).toContain('break_even_nonpositive');
  });

  it('원리금균등 대출의 Bal_N이 닫힌 식 잔액과 같다', () => {
    const { balance, pay } = loanCashflows([mortgage(40000)], 5);
    expect(balance).toBeCloseTo(remainingBalance(40000, 0.045, 360, 60), 6);
    expect(pay).toHaveLength(5);
    expect(pay[0]!).toBeCloseTo(pay[4]!, 6); // 원리금균등: 해마다 같다
  });

  it('손익분기 월세에서 g ≈ 0(±0.01%p)', () => {
    const x: OpportunityInput = {
      ...base,
      loans: [mortgage(40000)],
      use: 'wolse',
      depositReceivedMan: 10000,
      rentMonthlyMan: null,
    };
    const v0 = ok(opportunityCost(x, rules, asOf)).value;
    expect(v0.R_star).not.toBeNull();
    expect(v0.r_star_clamped).toBe(false);
    const v1 = ok(opportunityCost({ ...x, rentMonthlyMan: v0.R_star }, rules, asOf)).value;
    expect(Math.abs(v1.g!)).toBeLessThan(0.0001);
  });

  it('R* < 0이면 0으로 자르고 표시한다', () => {
    // 예금 경로가 매입 경로(집값 그대로)보다 작으면 R*가 음수 → 0, clamped
    const neg = breakEvenRent({ W0: 90000, annuity: 5, price: 100000, s: 0, bal: 0, D: 0 });
    expect(neg.raw).toBeLessThan(0);
    expect(neg).toMatchObject({ value: 0, clamped: true });
    // 예금 금리 0%·대출 없음이면 정확히 0(자르지 않음)
    const v = ok(
      opportunityCost(
        { ...base, depositRatePre: 0, use: 'wolse', depositReceivedMan: 20000 },
        rules,
        asOf,
      ),
    ).value;
    expect(v.R_star).toBeCloseTo(0, 9);
  });

  it('대출 기간 < 보유기간이면 경고, 보증금 > 자기자본이면 equity_negative', () => {
    const r = ok(
      opportunityCost(
        {
          ...base,
          years: 10,
          loans: [mortgage(40000, 60)],
          use: 'jeonse',
          depositReceivedMan: 70000,
        },
        rules,
        asOf,
      ),
    );
    const codes = r.trace.warnings.map((w) => w.code);
    expect(codes).toContain('loan_term_shorter_than_N');
    expect(codes).toContain('equity_negative');
    expect(r.value.bal_N).toBe(0);
  });

  it('excluded: 매도 중개보수·양도소득세·보유세(미입력) 등 null 규칙은 계산에서 빼고 기록', () => {
    const v = ok(opportunityCost(base, rules, asOf)).value;
    const keys = v.excluded.map((e) => e.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        'cost.sale_brokerage.rate',
        'tax.capital_gains',
        'tax.holding',
        'tax.acquisition.rate',
      ]),
    );
    expect(v.sell_cost_rate).toBe(0);
    expect(v.acq_cost).toBe(0);
    // 보유세를 넣으면 excluded에서 빠진다
    const v2 = ok(opportunityCost({ ...base, holdingTaxAnnualMan: 200 }, rules, asOf)).value;
    expect(v2.excluded.map((e) => e.key)).not.toContain('tax.holding');
  });

  it('민감도 9칸: 금리 −1%p·그대로·+1%p × 3·5·10년, 지금 칸은 본 결과와 같다', () => {
    const x = { ...base, loans: [mortgage(40000)] };
    const v = ok(opportunityCost(x, rules, asOf)).value;
    expect(v.sensitivity).toHaveLength(9);
    const cur = v.sensitivity.find((c) => c.years === 5 && Math.abs(c.ratePre - 0.03) < 1e-12)!;
    expect(cur.g!).toBeCloseTo(v.g!, 12);
    expect(v.sensitivity.map((c) => c.years)).toEqual([3, 5, 10, 3, 5, 10, 3, 5, 10]);
  });

  it('이자소득세율 규칙이 null이면 Pending(숫자를 지어내지 않음)', () => {
    const nulled: Rule[] = rules.map((r) =>
      r.rule_key === 'tax.interest_income.rate' ? ({ ...r, value: null } as Rule) : r,
    );
    const r = opportunityCost(base, nulled, asOf);
    expect(isPending(r)).toBe(true);
  });

  it('연도별 흐름: 예금 경로 누적 마지막 값 = W', () => {
    const v = ok(
      opportunityCost(
        { ...base, loans: [mortgage(40000)], holdingTaxAnnualMan: 300, otherCostAnnualMan: 100 },
        rules,
        asOf,
      ),
    ).value;
    expect(v.yearly).toHaveLength(5);
    expect(v.yearly.at(-1)!.deposit_path_balance).toBeCloseTo(v.W, 6);
    expect(v.yearly[0]!.c_t).toBeCloseTo(v.yearly[0]!.pay + 300 + 100, 6);
  });

  it('환산 월세 = (전세 중앙값 − 보증금) × 전환율 ÷ 12, 보증금이 더 크면 0', () => {
    expect(convertedRent(100000, 40000, 0.04)).toBeCloseTo(200);
    expect(convertedRent(100000, 120000, 0.04)).toBe(0);
  });
});
