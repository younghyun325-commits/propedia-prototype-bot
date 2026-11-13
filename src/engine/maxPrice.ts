/**
 * 최대 시세 탐색. 순수 함수.
 * 조건: V + costs(V) ≤ 자기자본 + 주담대 한도(V) + 신용대출 한도(V)
 * 를 만족하는 가장 큰 V를 0~500,000(만 원) 범위에서 이분탐색으로 찾는다(100만 원 단위로 수렴).
 * 하한은 자기자본이다.
 */
import type { Rule } from '../data/types';
import { fundingPlan, type FundingPlanInput, type FundingPlanValue } from './loan';
import { man, run, unwrap } from './trace';
import { roundMan } from './finance';
import type { Binding, Calc, Result } from './types';

/** 탐색 범위 상한(만 원). 계산 범위일 뿐 규제 값이 아니다. */
export const MAX_PRICE_SEARCH_UPPER_MAN = 500_000;
const STEP = 100;

export type MaxPriceInput = Omit<FundingPlanInput, 'mortgage'> & {
  mortgage: Omit<FundingPlanInput['mortgage'], 'priceMan'>;
};

/** 부대비용(만 원). 기본값은 0(부대비용은 P7 이후). */
export type CostsFn = (priceMan: number) => number;
const zeroCosts: CostsFn = () => 0;

export interface MaxPriceValue {
  priceMan: number;
  /** V에서 주담대 한도를 정한 요인(주담대를 보지 않으면 null) */
  binding: Binding | null;
  mortgageMan: number;
  creditMan: number;
  totalMan: number;
  costsMan: number;
  /** V에서 주담대 연 원리금(스트레스 금리 포함, 만 원 반올림) */
  mortgageAnnualStressMan: number;
  /** 주담대 금융권 기준 DSR 여유(만 원 반올림) */
  headroomMan: number;
  /** 주담대 연 원리금이 DSR 여유 안에 들어오는지 */
  withinDsr: boolean;
  plan: Calc<FundingPlanValue>;
}

/** 한 가지 대출 조합(input.include)으로 최대 시세를 찾는다. */
export function searchMaxPrice(
  input: MaxPriceInput,
  rules: readonly Rule[],
  asOf: string,
  costs: CostsFn = zeroCosts,
): Result<MaxPriceValue> {
  return run(rules, asOf, (t) => {
    const planAt = (v: number) =>
      unwrap(fundingPlan({ ...input, mortgage: { ...input.mortgage, priceMan: v } }, rules, asOf));
    const feasible = (v: number) => v + costs(v) <= planAt(v).value.totalMan;

    const equity = Math.max(0, input.equityMan);
    // 100만 원 격자에서 탐색: lo는 만족, hi는 불만족
    let lo = Math.floor(equity / STEP);
    let hi = Math.floor(MAX_PRICE_SEARCH_UPPER_MAN / STEP);
    let found: number;
    if (lo >= hi) {
      found = lo * STEP;
    } else if (feasible(hi * STEP)) {
      found = hi * STEP;
    } else {
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (feasible(mid * STEP)) lo = mid;
        else hi = mid;
      }
      found = lo * STEP;
    }
    const price = Math.max(found, equity);

    const plan = planAt(price);
    t.merge(plan.trace);
    const p = plan.value;
    const m = p.mortgage?.value ?? null;
    const annualStress = m ? m.annualStressRaw : 0;
    const headroomRaw = p.headroom.value.headroomRaw;
    const costsMan = costs(price);
    return {
      value: {
        priceMan: price,
        binding: m ? m.binding : null,
        mortgageMan: p.mortgageMan,
        creditMan: p.creditMan,
        totalMan: p.totalMan,
        costsMan,
        mortgageAnnualStressMan: roundMan(annualStress),
        headroomMan: roundMan(headroomRaw),
        withinDsr: annualStress <= headroomRaw + 1e-9,
        plan,
      },
      formula:
        `V + 부대비용 ≤ 자기자본 + 주담대(V) + 신용대출(V)를 만족하는 가장 큰 V: ` +
        `${man(price)}${costsMan ? ` + ${man(costsMan)}` : ''} ≤ ${man(equity)} + ${man(p.mortgageMan)} + ${man(p.creditMan)} = ${man(p.totalMan)}`,
    };
  });
}

export interface MaxPriceBoth {
  /** 주 표시값: 사용자가 고른 대출 종류만 포함(신용 미선택이면 신용 0, 주담대 미선택이면 주담대 0) */
  withSelectedLoans: Calc<MaxPriceValue>;
  /** 비교용: 주담대만 기준. 주담대를 고르지 않았으면 null */
  mortgageOnly: Calc<MaxPriceValue> | null;
}

/**
 * 최대 시세. 사용자가 고른 대출 종류를 모두 포함한 값(withSelectedLoans)을 주 값으로 하고,
 * 주담대만 기준값(mortgageOnly)을 비교용으로 함께 낸다. 하나라도 Pending이면 Pending.
 * trace는 withSelectedLoans의 것을 쓴다.
 */
export function maxAffordablePrice(
  input: MaxPriceInput,
  rules: readonly Rule[],
  asOf: string,
  costs: CostsFn = zeroCosts,
): Result<MaxPriceBoth> {
  return run(rules, asOf, (t) => {
    const selected = unwrap(searchMaxPrice(input, rules, asOf, costs));
    t.merge(selected.trace);
    const mortgageOnly = input.include.mortgage
      ? unwrap(
          searchMaxPrice(
            { ...input, include: { mortgage: true, credit: false } },
            rules,
            asOf,
            costs,
          ),
        )
      : null;
    return {
      value: { withSelectedLoans: selected, mortgageOnly },
      formula: selected.trace.formula,
    };
  });
}
