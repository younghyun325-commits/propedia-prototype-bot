/**
 * P46 D114 신호등 파랑("대출을 더하면 맞아요")에 쓰는 대출 추정. 순수 함수(React·fetch·Date 없음).
 * 새 공식·새 규제 숫자 없음 — 지금 엔진(loan.ts fundingPlan·mortgageLimit, maxPrice.ts searchMaxPrice)과 rules.json만 쓴다.
 *
 * 방법 세 가지:
 *  - ltv_only(소득 미입력): 집값 기준 한도(LTV·가격 구간)만 적용한 최대치. DSR(소득에 따른 한도) 단계만 건너뛴다(mortgageLimit dsrSkipped).
 *  - with_income(소득 입력): DSR까지 지금 엔진 그대로(주택담보대출만, 신용대출은 상품을 골라야 해서 더하지 않음).
 *  - fixed(사용자가 대출 금액 고정): 그 금액. 같은 가격에서 규칙 한도보다 크면 경고 `loan_over_rule`(판정은 사용자 값으로).
 * 규칙 값이 null이면 Pending(숫자를 만들지 않는다) — 부르는 쪽(fit.ts)은 파랑을 계산하지 않는다.
 * 결과 가격 = 보유 자산(합계) + 대출(100만 원 격자 이분탐색, searchMaxPrice와 같음). 부대비용은 지금 최대 매입가와 같게 0.
 */
import type { Rule } from '../data/types';
import { searchMaxPrice } from './maxPrice';
import { fundingPlan, mortgageLimit, type ExistingDebtInput } from './loan';
import { man, run, unwrap } from './trace';
import { isPending, type Homes, type RateType, type Region, type Result, type Tier } from './types';

export type LoanFitMethod = 'ltv_only' | 'with_income' | 'fixed';

export interface LoanFitInput {
  /** 보유 자산(합계, 만 원) */
  equityMan: number;
  /** 연소득(만 원). 없으면 DSR을 건너뛴다 */
  incomeMan: number | null;
  existing: ExistingDebtInput;
  region: Region;
  homes: Homes;
  rateType: RateType;
  termMonths: number;
  baseRate: number;
  tier: Tier;
  /** 사용자가 고정한 대출 금액(만 원). null이면 자동 */
  fixedLoanMan: number | null;
  /** 입력이 없어 정한 값 등 trace 가정(부르는 쪽이 적음) */
  notes?: readonly { key: string; label: string; value: string }[];
}

export interface LoanFitValue {
  method: LoanFitMethod;
  /** 내 돈(보유 자산 합계) */
  cashLimitMan: number;
  /** 더한 대출 추정(만 원) */
  loanMan: number;
  /** 내 돈 + 대출 = 볼 수 있는 가격 */
  limitMan: number;
  /** 고정 금액이 같은 가격의 규칙 한도보다 큰가 */
  overRule: boolean;
  /** 고정 금액일 때 비교한 규칙 한도(계산하지 못했으면 null) */
  ruleLoanMan: number | null;
}

export const LOAN_FIT_METHOD_TEXT: Record<LoanFitMethod, string> = {
  ltv_only: '집값 기준',
  with_income: '소득 반영',
  fixed: '직접 고정',
};

/** 소득 미입력일 때 trace 가정 문장 */
export const NO_INCOME_ASSUMPTION = '소득 미입력 — 소득에 따른 한도(DSR)는 빼고 계산';

export function loanFitLimit(input: LoanFitInput, rules: readonly Rule[], asOf: string): Result<LoanFitValue> {
  return run<LoanFitValue>(rules, asOf, (t) => {
    const equity = Math.max(0, input.equityMan);
    const noIncome = input.incomeMan === null || !(input.incomeMan > 0);
    t.assume('loan_fit.scope', '더한 대출', '주택담보대출만(신용대출은 더하지 않음)');
    if (noIncome) t.assume('loan_fit.income', '연소득', NO_INCOME_ASSUMPTION);
    for (const n of input.notes ?? []) t.assume(n.key, n.label, n.value);
    const mortgage = {
      region: input.region,
      homes: input.homes,
      rateType: input.rateType,
      termMonths: input.termMonths,
      baseRate: input.baseRate,
      ...(noIncome ? { dsrSkipped: true } : {}),
    };

    if (input.fixedLoanMan !== null) {
      const loan = Math.max(0, input.fixedLoanMan);
      const price = equity + loan;
      t.assume('loan_fit.fixed', '대출 금액', `직접 고정 ${man(loan)}`);
      // 같은 가격에서 규칙 한도와 비교(규칙이 확인 전이면 비교하지 않음 — 판정은 사용자 값).
      // 소득이 있으면 DSR 여유까지 본 지금 엔진의 조달 계획(fundingPlan)과 같은 계산, 없으면 집값 기준 한도만.
      let ruleLoan: number | null = null;
      const r = noIncome
        ? mortgageLimit({ ...mortgage, priceMan: price, tier: input.tier, headroomMan: 0 }, rules, asOf)
        : null;
      const p = noIncome
        ? null
        : fundingPlan(
            {
              equityMan: equity,
              incomeMan: input.incomeMan ?? 0,
              existing: input.existing,
              include: { mortgage: true, credit: false },
              tier: input.tier,
              creditTier: input.tier,
              mortgage: { ...mortgage, priceMan: price },
              credit: { productMaxMan: null },
            },
            rules,
            asOf,
          );
      if (r && !isPending(r)) {
        t.merge(r.trace);
        ruleLoan = r.value.limitMan;
      } else if (p && !isPending(p)) {
        t.merge(p.trace);
        ruleLoan = p.value.mortgageMan;
      }
      const overRule = ruleLoan !== null && loan > ruleLoan;
      if (overRule) t.warn('loan_over_rule', `직접 넣은 대출 ${man(loan)}이 규칙 한도(확인 전) ${man(ruleLoan!)}보다 커요`);
      return {
        value: { method: 'fixed', cashLimitMan: equity, loanMan: loan, limitMan: price, overRule, ruleLoanMan: ruleLoan },
        formula: `내 돈 ${man(equity)} + 대출(직접 고정) ${man(loan)} = ${man(price)}`,
      };
    }

    const s = unwrap(
      searchMaxPrice(
        {
          equityMan: equity,
          incomeMan: noIncome ? 0 : (input.incomeMan ?? 0),
          existing: input.existing,
          include: { mortgage: true, credit: false },
          tier: input.tier,
          creditTier: input.tier,
          mortgage,
          credit: { productMaxMan: null },
        },
        rules,
        asOf,
      ),
    );
    t.merge(s.trace);
    const method: LoanFitMethod = noIncome ? 'ltv_only' : 'with_income';
    const loan = Math.max(0, s.value.priceMan - equity);
    return {
      value: { method, cashLimitMan: equity, loanMan: loan, limitMan: s.value.priceMan, overRule: false, ruleLoanMan: null },
      formula: `내 돈 ${man(equity)} + 대출 추정 ${man(loan)}(${LOAN_FIT_METHOD_TEXT[method]}) = ${man(s.value.priceMan)}`,
    };
  });
}
