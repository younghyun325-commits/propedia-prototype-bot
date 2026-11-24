/**
 * 대출 한도 엔진. 순수 함수(React·fetch·Date.now 없음). 기준일 asOf는 인자로 받는다.
 * 금액 단위는 만 원. 규제 숫자는 모두 rules.json에서 읽는다(코드에 상수로 쓰지 않는다).
 */
import type { Rule } from '../data/types';
import { isBlocked, priceBandCap } from './rules';
import { withJosa } from '../lib/josa';
import {
  annualPayment,
  floorTo100,
  principalFromAnnualPayment,
  roundMan,
  roundMonthly,
} from './finance';
import { man, pct, run, term, unwrap, type TraceBuilder } from './trace';
import type {
  Binding,
  Calc,
  Homes,
  Pending,
  PropertyType,
  RateType,
  Region,
  Result,
  Tier,
} from './types';

// ── 기존 대출 연 원리금 ───────────────────────────────────────

export interface ExistingDebtInput {
  /** 기존 주택담보대출 잔액 */
  mortgageBalanceMan: number;
  /** 신용대출 + 마이너스통장 약정 한도 전액(잔액으로 본다) */
  creditLimitTotalMan: number;
  /** 기타 대출 잔액 */
  otherBalanceMan: number;
  /** 사용자가 직접 넣은 월 상환액 합계. 넣으면 가정을 쓰지 않는다. */
  monthlyPaymentOverrideMan?: number | null;
}

export interface DebtPart {
  balanceMan: number;
  raw: number;
  man: number;
}

export interface ExistingDebtValue {
  source: 'override' | 'assumption';
  /** 반올림 전 연 원리금(다음 계산에 쓴다) */
  totalRaw: number;
  /** 표시값: 만 원 단위 반올림 */
  totalMan: number;
  parts: { mortgage: DebtPart; credit: DebtPart; other: DebtPart } | null;
}

const EXISTING_PARTS = [
  { k: 'mortgage', field: 'mortgageBalanceMan', name: '주담대', label: '기존 주택담보대출' },
  { k: 'credit', field: 'creditLimitTotalMan', name: '신용', label: '기존 신용대출(한도 전액)' },
  { k: 'other', field: 'otherBalanceMan', name: '기타', label: '기존 기타 대출' },
] as const;

export function existingAnnualDebtService(
  input: ExistingDebtInput,
  rules: readonly Rule[],
  asOf: string,
): Result<ExistingDebtValue> {
  return run<ExistingDebtValue>(rules, asOf, (t) => {
    const override = input.monthlyPaymentOverrideMan;
    if (override !== undefined && override !== null) {
      const raw = Math.max(0, override) * 12;
      return {
        value: { source: 'override', totalRaw: raw, totalMan: roundMan(raw), parts: null },
        formula: `직접 입력한 월 상환액 ${man(override)} × 12 = ${man(raw)}`,
      };
    }

    const parts = {} as Record<'mortgage' | 'credit' | 'other', DebtPart>;
    const terms: string[] = [];
    let total = 0;
    for (const p of EXISTING_PARTS) {
      const balance = Math.max(0, input[p.field]);
      let raw = 0;
      if (balance > 0) {
        const a = t.assumption(`assumption.existing.${p.k}`);
        t.assume(
          `assumption.existing.${p.k}`,
          p.label,
          `${term(a.term_months)}·${pct(a.rate)} 원리금균등`,
        );
        raw = annualPayment(balance, a.rate, a.term_months);
        terms.push(`${p.name} ${man(balance)}(${term(a.term_months)}·${pct(a.rate)}) ${man(raw)}`);
      }
      parts[p.k] = { balanceMan: balance, raw, man: roundMan(raw) };
      total += raw;
    }
    return {
      value: { source: 'assumption', totalRaw: total, totalMan: roundMan(total), parts },
      formula: terms.length ? `${terms.join(' + ')} = ${man(total)}` : '기존 대출 없음 = 0원',
    };
  });
}

// ── DSR 여유 ─────────────────────────────────────────────────

export interface HeadroomInput {
  incomeMan: number;
  tier: Tier;
  /** 기존 연 원리금(반올림 전 값을 넣는다) */
  existingAnnualMan: number;
}

export interface HeadroomValue {
  capRatio: number;
  /** 연소득 × DSR 한도 */
  capAnnualRaw: number;
  headroomRaw: number;
  headroomMan: number;
}

function headroomBody(t: TraceBuilder, input: HeadroomInput) {
  const ratio = t.ratio(`dsr.cap.tier${input.tier}`);
  const income = Math.max(0, input.incomeMan);
  const cap = income * ratio;
  const left = cap - input.existingAnnualMan;
  if (left < 0) {
    t.warn(
      'dsr_exceeded',
      `기존 대출 연 원리금(${man(input.existingAnnualMan)})이 DSR 한도(${man(cap)})를 넘어 새 대출 여유가 없어요`,
    );
  }
  const headroom = Math.max(0, left);
  return {
    value: {
      capRatio: ratio,
      capAnnualRaw: cap,
      headroomRaw: headroom,
      headroomMan: roundMan(headroom),
    },
    formula: `${man(income)} × ${pct(ratio)} − ${man(input.existingAnnualMan)} = ${man(headroom)}`,
  };
}

export function dsrHeadroom(
  input: HeadroomInput,
  rules: readonly Rule[],
  asOf: string,
): Result<HeadroomValue> {
  return run(rules, asOf, (t) => headroomBody(t, input));
}

// ── 주택담보대출 한도 ─────────────────────────────────────────

export interface MortgageInput {
  priceMan: number;
  region: Region;
  homes: Homes;
  /** 없으면 아파트(주택) */
  propertyType?: PropertyType;
  tier: Tier;
  rateType: RateType;
  termMonths: number;
  /** 기본 금리(연, 0.045 = 4.5%) */
  baseRate: number;
  /** DSR 여유(반올림 전 값을 넣는다) */
  headroomMan: number;
  /**
   * P46 D114: 소득을 넣지 않아 DSR(소득에 따른 한도) 단계만 건너뛴다(집값 기준 한도 = LTV·가격 구간만).
   * 이 단계만 빼고 나머지 계산은 그대로라 숫자가 바뀌지 않는다(넣지 않으면 지금과 같음).
   */
  dsrSkipped?: boolean;
}

export interface MortgageValue {
  limitMan: number;
  binding: Binding;
  /** 세 후보(반올림 전). 가격 구간이 적용되지 않는 지역이면 priceBand는 null */
  candidates: { ltv: number; priceBand: number | null; dsr: number };
  ltvRatio: number;
  blocked: boolean;
  /** DSR 계산 금리 = 기본 금리 + 가산금리 × 적용 비율 */
  stressRate: number;
  /** 한도 금액의 연 원리금(스트레스 금리, 반올림 전) */
  annualStressRaw: number;
  /** 한도 금액의 월 상환액(기본 금리, 스트레스 제외, 만 원 반올림) */
  monthlyPaymentMan: number;
}

const HOMES_KEY: Record<Homes, string> = {
  none_or_disposal: 'no_home',
  first_buyer: 'first_buyer',
  keep_one_or_more: 'multi_home',
};

function ltvRuleKey(region: Region, homes: Homes, propertyType: PropertyType = 'apt'): string {
  // 오피스텔은 비주택 담보대출 규칙. 값이 확인 전(null)이면 Pending이 된다(숫자를 만들지 않는다).
  if (propertyType === 'officetel') {
    return region === 'regulated' ? 'ltv.non_housing.regulated' : 'ltv.non_housing.other';
  }
  if (region === 'regulated') return `ltv.regulated.${HOMES_KEY[homes]}`;
  return region === 'capital_nonregulated' ? 'ltv.capital_nonregulated' : 'ltv.non_capital';
}

/** 스트레스 DSR 금리 = 기본 금리 + 가산금리 × 적용 비율(§3-4 보수적 대체 포함) */
function stressRateOf(
  t: TraceBuilder,
  region: Region,
  rateType: RateType,
  baseRate: number,
): { rate: number; formula: string } {
  // 비수도권은 별도 가산금리 규칙(dsr.stress.non_capital). 값이 null이면 Pending.
  const pp = t.pp(
    region === 'non_capital' ? 'dsr.stress.non_capital' : 'dsr.stress.capital_variable',
  );
  let factor = 1; // 변동금리: 가산금리 그대로
  if (rateType !== 'variable') {
    const f = t.ratioOrNull(`dsr.stress.factor.${rateType}`);
    if (f.value === null) {
      // §3-4: 고정형·혼합형·주기형 적용 비율이 확인 전이면 변동금리와 같은 1.0으로 계산(한도가 줄어드는 쪽)
      t.warn(
        'stress_factor_unverified',
        `${withJosa(f.rule.label, '을/를')} 아직 확인하지 못해 변동금리 기준(가산금리 그대로)으로 보수적으로 계산했어요`,
        f.rule.rule_key,
      );
    } else {
      factor = f.value;
    }
  }
  const rate = baseRate + (pp / 100) * factor;
  const formula =
    factor === 1
      ? `${pct(baseRate)} + ${pp}%p = ${pct(rate)}`
      : `${pct(baseRate)} + ${pp}%p × ${pct(factor)} = ${pct(rate)}`;
  return { rate, formula };
}

function mortgageBody(t: TraceBuilder, input: MortgageInput) {
  const price = Math.max(0, input.priceMan);
  const ltvRule = t.rule(ltvRuleKey(input.region, input.homes, input.propertyType));
  if (isBlocked(ltvRule)) {
    t.warn('mortgage_blocked', ltvRule.value.message, ltvRule.rule_key);
    return {
      value: {
        limitMan: 0,
        binding: 'ltv' as Binding,
        candidates: { ltv: 0, priceBand: null, dsr: 0 },
        ltvRatio: 0,
        blocked: true,
        stressRate: input.baseRate,
        annualStressRaw: 0,
        monthlyPaymentMan: 0,
      },
      formula: `${ltvRule.label}: ${ltvRule.value.message} → 0원`,
    };
  }

  // LTV와 스트레스 가산금리가 모두 확인 전이면 둘 다 알린다(대표는 LTV).
  const pending: Pending[] = [];
  const ltvRatioOrU = t.attempt(pending, () => t.ratio(ltvRule.rule_key));
  // P46 D114: DSR을 건너뛰면 스트레스 가산금리 규칙도 읽지 않는다(DSR 계산에만 쓰임)
  const stressOrU = input.dsrSkipped
    ? { rate: input.baseRate, formula: `${pct(input.baseRate)}` }
    : t.attempt(pending, () => stressRateOf(t, input.region, input.rateType, input.baseRate));
  t.throwCollected(pending);
  const ltvRatio = ltvRatioOrU as number;
  const stress = stressOrU as { rate: number; formula: string };
  const ltvCand = price * ltvRatio;

  const bandApplies = input.region === 'regulated' || input.region === 'capital_nonregulated';
  const bandCand = bandApplies ? priceBandCap(t.bands('cap.price_band'), price) : null;

  const dsrCand = input.dsrSkipped
    ? Infinity
    : principalFromAnnualPayment(input.headroomMan, stress.rate, input.termMonths);

  const cands: [Binding, number][] = [['ltv', ltvCand]];
  if (bandCand !== null) cands.push(['price_band', bandCand]);
  if (!input.dsrSkipped) cands.push(['dsr', dsrCand]);
  let [binding, min] = cands[0]!;
  for (const [k, v] of cands) {
    if (v < min) [binding, min] = [k, v];
  }
  const limit = floorTo100(min);

  const parts = [
    `LTV ${man(price)} × ${pct(ltvRatio)} = ${man(ltvCand)}`,
    ...(bandCand !== null ? [`가격 구간 ${man(bandCand)}`] : []),
    input.dsrSkipped
      ? 'DSR(소득 미입력이라 뺌)'
      : `DSR 여유 ${man(input.headroomMan)}·${stress.formula}·${term(input.termMonths)} = ${man(dsrCand)}`,
  ];
  return {
    value: {
      limitMan: limit,
      binding,
      candidates: { ltv: ltvCand, priceBand: bandCand, dsr: dsrCand },
      ltvRatio,
      blocked: false,
      stressRate: stress.rate,
      annualStressRaw: annualPayment(limit, stress.rate, input.termMonths),
      monthlyPaymentMan: roundMonthly(annualPayment(limit, input.baseRate, input.termMonths) / 12),
    },
    formula: `min(${parts.join(', ')}) → 100만 원 단위 내림 ${man(limit)}`,
  };
}

export function mortgageLimit(
  input: MortgageInput,
  rules: readonly Rule[],
  asOf: string,
): Result<MortgageValue> {
  return run(rules, asOf, (t) => mortgageBody(t, input));
}

// ── LTV 미리보기(S06) ─────────────────────────────────────────

export interface LtvPreviewValue {
  /** LTV 비율(제한이면 0) */
  ratio: number;
  /** 시세 × LTV(반올림 전) */
  amountRaw: number;
  blocked: boolean;
  /** 제한 규칙의 문구(제한이 아니면 null) */
  blockedMessage: string | null;
  ruleKey: string;
}

/** 시세 × LTV. 규칙 값이 확인 전이면 Pending(숫자를 만들지 않는다). */
export function ltvPreview(
  input: { priceMan: number; region: Region; homes: Homes; propertyType?: PropertyType },
  rules: readonly Rule[],
  asOf: string,
): Result<LtvPreviewValue> {
  return run<LtvPreviewValue>(rules, asOf, (t) => {
    const price = Math.max(0, input.priceMan);
    const r = t.rule(ltvRuleKey(input.region, input.homes, input.propertyType));
    if (isBlocked(r)) {
      return {
        value: {
          ratio: 0,
          amountRaw: 0,
          blocked: true,
          blockedMessage: r.value.message,
          ruleKey: r.rule_key,
        },
        formula: `${r.label}: ${r.value.message}`,
      };
    }
    const ratio = t.ratio(r.rule_key);
    const amount = price * ratio;
    return {
      value: {
        ratio,
        amountRaw: amount,
        blocked: false,
        blockedMessage: null,
        ruleKey: r.rule_key,
      },
      formula: `${man(price)} × ${pct(ratio)} = ${man(amount)}`,
    };
  });
}

// ── 신용대출 한도 ─────────────────────────────────────────────

export interface CreditInput {
  /** 상품 최대 한도. 공시에 숫자가 없으면 null(상품 한도는 계산에 넣지 않고 경고를 단다) */
  productMaxMan: number | null;
  /** 주담대 배정 후 남은 DSR 여유(반올림 전) */
  headroomAfterMortgageMan: number;
  /** 기존 신용대출·마이너스통장 약정 한도 합계 */
  existingCreditLimitMan: number;
  /** credit.income_multiple이 확인되면 쓰는 연소득(없으면 소득 기준 한도를 계산하지 않는다) */
  incomeMan?: number;
}

export interface CreditValue {
  limitMan: number;
  /** 남은 여유로 갚을 수 있는 원금(반올림 전) */
  dsrCand: number;
  productMaxMan: number | null;
  incomeCand: number | null;
}

function creditBody(t: TraceBuilder, input: CreditInput) {
  const a = t.assumption('assumption.credit.dsr_calc');
  t.assume(
    'assumption.credit.dsr_calc',
    '신규 신용대출 DSR 계산',
    `${term(a.term_months)}·${pct(a.rate)} 원리금균등`,
  );
  const dsrCand = principalFromAnnualPayment(input.headroomAfterMortgageMan, a.rate, a.term_months);

  const mult = t.ratioOrNull('credit.income_multiple');
  let incomeCand: number | null = null;
  if (mult.value === null || input.incomeMan === undefined) {
    if (mult.value === null) {
      t.warn(
        'income_multiple_unverified',
        '연소득 기준 신용대출 한도는 아직 반영하지 않았어요',
        mult.rule.rule_key,
      );
    }
  } else {
    incomeCand = Math.max(0, input.incomeMan) * mult.value;
  }

  const productMax = input.productMaxMan === null ? null : Math.max(0, input.productMaxMan);
  if (productMax === null) {
    t.warn(
      'product_max_unknown',
      '상품 최대 한도는 공시에 숫자가 없어(상품 설명 참고) 계산에 넣지 않았어요',
    );
  }
  const min = Math.min(productMax ?? Infinity, dsrCand, incomeCand ?? Infinity);
  const limit = floorTo100(min);

  const over = t.rule('credit.over_100m');
  const threshold = over.condition.credit_total_over_man;
  if (typeof threshold !== 'number') {
    throw new TypeError('credit.over_100m의 condition.credit_total_over_man이 숫자가 아닙니다');
  }
  const totalCredit = Math.max(0, input.existingCreditLimitMan) + limit;
  if (totalCredit > threshold && over.unit === 'blocked' && over.value !== null) {
    t.warn(
      'credit_over_100m',
      `신용대출 합계 ${man(totalCredit)}이 ${man(threshold)}을 넘어요: ${over.value.message}`,
      over.rule_key,
    );
  }

  const parts = [
    ...(productMax !== null ? [`상품 최대 ${man(productMax)}`] : []),
    `남은 여유 ${man(input.headroomAfterMortgageMan)}·${term(a.term_months)}·${pct(a.rate)} = ${man(dsrCand)}`,
    ...(incomeCand !== null ? [`연소득 기준 ${man(incomeCand)}`] : []),
  ];
  return {
    value: { limitMan: limit, dsrCand, productMaxMan: productMax, incomeCand },
    formula: `min(${parts.join(', ')}) → 100만 원 단위 내림 ${man(limit)}`,
  };
}

export function creditLimit(
  input: CreditInput,
  rules: readonly Rule[],
  asOf: string,
): Result<CreditValue> {
  return run(rules, asOf, (t) => creditBody(t, input));
}

// ── 종합: S09 조달 계획 ───────────────────────────────────────

export interface FundingPlanInput {
  equityMan: number;
  incomeMan: number;
  existing: ExistingDebtInput;
  /** 어떤 대출을 함께 볼지 */
  include: { mortgage: boolean; credit: boolean };
  /** 주담대 금융권(DSR 한도 결정) */
  tier: Tier;
  /** 신용대출 금융권. 신용대출을 내주는 금융권의 DSR 한도로 남은 여유를 다시 계산한다. */
  creditTier: Tier;
  mortgage: Omit<MortgageInput, 'headroomMan' | 'tier'>;
  credit: { productMaxMan: number | null };
}

export interface FundingPlanValue {
  equityMan: number;
  priceMan: number;
  existing: Calc<ExistingDebtValue>;
  headroom: Calc<HeadroomValue>;
  mortgage: Calc<MortgageValue> | null;
  /** 주담대 배정 후 신용대출 금융권 기준 남은 여유 */
  creditHeadroom: Calc<HeadroomValue> | null;
  credit: Calc<CreditValue> | null;
  mortgageMan: number;
  creditMan: number;
  totalMan: number;
  shortfallMan: number;
  /** 주담대 월 상환액(기본 금리, 스트레스 제외) */
  mortgageMonthlyMan: number;
}

/**
 * 순서 고정: 주담대를 먼저 배정하고, 그 연 원리금(스트레스 금리 포함)을 여유에서 빼고,
 * 남은 여유로 신용대출을 계산한다.
 */
export function fundingPlan(
  input: FundingPlanInput,
  rules: readonly Rule[],
  asOf: string,
): Result<FundingPlanValue> {
  return run(rules, asOf, (t) => {
    const existing = unwrap(existingAnnualDebtService(input.existing, rules, asOf));
    t.merge(existing.trace);
    const headroom = unwrap(
      dsrHeadroom(
        {
          incomeMan: input.incomeMan,
          tier: input.tier,
          existingAnnualMan: existing.value.totalRaw,
        },
        rules,
        asOf,
      ),
    );
    t.merge(headroom.trace);

    let mortgage: Calc<MortgageValue> | null = null;
    if (input.include.mortgage) {
      mortgage = unwrap(
        mortgageLimit(
          {
            ...input.mortgage,
            tier: input.tier,
            headroomMan: headroom.value.headroomRaw,
          },
          rules,
          asOf,
        ),
      );
      t.merge(mortgage.trace);
    }
    const mortgageMan = mortgage?.value.limitMan ?? 0;
    const mortgageAnnual = mortgage?.value.annualStressRaw ?? 0;

    let creditHeadroom: Calc<HeadroomValue> | null = null;
    let credit: Calc<CreditValue> | null = null;
    if (input.include.credit) {
      creditHeadroom = unwrap(
        dsrHeadroom(
          {
            incomeMan: input.incomeMan,
            tier: input.creditTier,
            existingAnnualMan: existing.value.totalRaw + mortgageAnnual,
          },
          rules,
          asOf,
        ),
      );
      t.merge(creditHeadroom.trace);
      credit = unwrap(
        creditLimit(
          {
            productMaxMan: input.credit.productMaxMan,
            headroomAfterMortgageMan: creditHeadroom.value.headroomRaw,
            existingCreditLimitMan: input.existing.creditLimitTotalMan,
            incomeMan: input.incomeMan,
          },
          rules,
          asOf,
        ),
      );
      t.merge(credit.trace);
    }
    const creditMan = credit?.value.limitMan ?? 0;

    const equity = Math.max(0, input.equityMan);
    const total = equity + mortgageMan + creditMan;
    const price = Math.max(0, input.mortgage.priceMan);
    const shortfall = Math.max(0, price - total);
    return {
      value: {
        equityMan: equity,
        priceMan: price,
        existing,
        headroom,
        mortgage,
        creditHeadroom,
        credit,
        mortgageMan,
        creditMan,
        totalMan: total,
        shortfallMan: shortfall,
        mortgageMonthlyMan: mortgage?.value.monthlyPaymentMan ?? 0,
      },
      formula: `자기자본 ${man(equity)} + 주담대 ${man(mortgageMan)} + 신용대출 ${man(creditMan)} = ${man(total)}`,
    };
  });
}
