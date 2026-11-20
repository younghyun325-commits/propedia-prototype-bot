/**
 * 입력 상태(store) → 엔진 입력 → 계산 결과 묶음. 순수 함수(React·fetch 없음, 기준일은 인자).
 * 화면(S03~S09)과 요약 패널이 같은 계산을 쓰도록 한곳에 모은다.
 * 규제 숫자는 여기서도 쓰지 않는다(엔진이 rules에서 읽는다).
 */
import { noteRuleUse } from '../engine/ruleSpy';
import type {
  AssumptionValue,
  CreditProduct,
  MortgageProduct,
  Product,
  RatesFile,
  Rule,
} from '../data/types';
import { getRule } from '../engine/rules';
import {
  creditLimit,
  dsrHeadroom,
  existingAnnualDebtService,
  fundingPlan,
  ltvPreview,
  mortgageLimit,
  type CreditValue,
  type ExistingDebtInput,
  type ExistingDebtValue,
  type FundingPlanInput,
  type FundingPlanValue,
  type HeadroomValue,
  type LtvPreviewValue,
  type MortgageValue,
} from '../engine/loan';
import { maxAffordablePrice, type MaxPriceBoth } from '../engine/maxPrice';
import { latestRate, type LatestRate } from '../engine/products';
import { isPending, type RateType, type Result, type Tier, type Trace, type TraceRule } from '../engine/types';
import { toTraceRule } from '../engine/trace';
import type { AnalysisSections } from '../store/analysis';

export interface FundingContext {
  rules: readonly Rule[];
  /** YYYY-MM-DD */
  asOf: string;
  rates: RatesFile | null;
  products: readonly Product[] | null;
}

export interface RateChoice {
  /** 연 비율(0.0488) */
  rate: number;
  /** override: 사용자가 바꿈 / latest: 한국은행 최신 평균 / assumption: 규칙 가정(금리 수집 전) */
  source: 'override' | 'latest' | 'assumption';
  latest: LatestRate | null;
}

export interface FundingModel {
  equityMan: number;
  equityParts: { cashMan: number; disposableMan: number; returningMan: number };
  loanChoice: 'use' | 'none' | undefined;
  include: { mortgage: boolean; credit: boolean };
  mortgageTier: Tier;
  creditTier: Tier;
  creditProduct: CreditProduct | null;
  mortgageProduct: MortgageProduct | null;
  baseRate: RateChoice;
  termMonths: number;
  termSource: 'override' | 'assumption';
  mortgageDefault: AssumptionValue | null;
  creditDsrCalc: AssumptionValue | null;
  rateType: RateType;
  priceMan: number | null;
  existingInput: ExistingDebtInput;
  existingTotalMan: number;
  /** 기존 대출 연 원리금(소득이 없어도 계산) */
  existing: Result<ExistingDebtValue>;
  /** S03 미리보기: 1금융권 DSR 한도 기준 여유. 소득 입력 전이면 null */
  headroomTier1: Result<HeadroomValue> | null;
  /** 신용대출 금융권 기준 여유(S07 단독 한도). 소득 입력 전이면 null */
  headroomCredit: Result<HeadroomValue> | null;
  /** S06 미리보기. 시세·지역·주택 수 입력 전이면 null */
  ltv: Result<LtvPreviewValue> | null;
  /** S07: 주담대 없이 신용대출만 받을 때 한도 */
  creditAlone: Result<CreditValue> | null;
  planInput: FundingPlanInput | null;
  /** 계산할 수 없는 이유(빠진 입력). planInput이 null일 때만 */
  planMissing: string[];
  plan: Result<FundingPlanValue> | null;
  maxPrice: Result<MaxPriceBoth> | null;
  /** 비교: 주담대 2금융권 + 신용대출 1금융권. 주담대를 1금융권으로 볼 때만 */
  tier2Plan: Result<FundingPlanValue> | null;
  /** S08: 상품마다 내 조건 한도(같은 금융권·금리 유형이면 같다) */
  mortgageFor: (rateType: RateType, tier: Tier) => Result<MortgageValue> | null;
}

const n0 = (v: number | null | undefined) => (v === undefined || v === null ? 0 : Math.max(0, v));

function assumptionOf(rules: readonly Rule[], key: string, asOf: string): AssumptionValue | null {
  const r = getRule(rules, key, asOf);
  if (r) noteRuleUse(r);
  return r && r.unit === 'assumption' && r.value !== null ? r.value : null;
}

/** P23 D5: trace 밖에서 정한 가정(기존 대출 원리금 가정·주담대 기본 만기/금리)을 결과 근거에 덧붙인다(숫자는 그대로, 규칙 목록만) */
function traceWith(trace: Trace, extra: readonly TraceRule[]): Trace {
  const add = extra.filter((e) => !trace.rules.some((x) => x.rule_key === e.rule_key && x.version === e.version));
  return add.length ? { ...trace, rules: [...trace.rules, ...add] } : trace;
}
function withRules<T>(r: Result<T>, extra: readonly TraceRule[]): Result<T>;
function withRules<T>(r: Result<T> | null, extra: readonly TraceRule[]): Result<T> | null;
function withRules<T>(r: Result<T> | null, extra: readonly TraceRule[]): Result<T> | null {
  if (!r || isPending(r) || extra.length === 0) return r;
  return { ...r, trace: traceWith(r.trace, extra) };
}

/** 상품 금리 유형 → 엔진 금리 유형. 공시에는 고정(F)·변동(C)만 있다. 그 밖은 변동으로 본다. */
export function engineRateType(p: MortgageProduct | null): RateType {
  if (!p) return 'variable';
  return p.rate_type === 'fixed' ? 'fixed' : 'variable';
}

/** 대출 종류 선택 → 포함 여부. 미선택·'아직 모르겠어요'는 둘 다 */
export function includedLoans(s: AnalysisSections): { mortgage: boolean; credit: boolean } {
  if (s.funding.loanChoice !== 'use') return { mortgage: false, credit: false };
  const types = s.funding.loanTypes ?? [];
  const both = types.length === 0 || types.includes('unknown');
  return {
    mortgage: both || types.includes('mortgage'),
    credit: both || types.includes('credit'),
  };
}

export function computeFunding(s: AnalysisSections, ctx: FundingContext): FundingModel {
  const { rules, asOf } = ctx;
  const f = s.funding;
  const equityParts = {
    cashMan: n0(f.cashMan),
    disposableMan: n0(f.disposableAssetsMan),
    returningMan: n0(f.returningDepositMan),
  };
  // P31 보유 자산(합계) 직접 값(질문 3개·조건 칩)이 있으면 그 값, 없으면 세부의 합(기존과 같음)
  const equityMan =
    f.totalAssetsMan !== undefined && f.totalAssetsMan !== null
      ? f.totalAssetsMan
      : equityParts.cashMan + equityParts.disposableMan + equityParts.returningMan;
  const include = includedLoans(s);

  const products = ctx.products ?? [];
  const sp = s.selectedProducts;
  const creditProduct =
    (products.find((p) => p.kind === 'credit' && p.product_id === sp.credit) as
      CreditProduct | undefined) ?? null;
  const mortgageProduct =
    (products.find((p) => p.kind === 'mortgage' && p.product_id === sp.mortgage) as
      MortgageProduct | undefined) ?? null;
  const mortgageTier: Tier = mortgageProduct?.tier ?? sp.mortgageTier ?? 1;
  const creditTier: Tier = creditProduct?.tier ?? sp.creditTier ?? 1;

  const mortgageDefault = assumptionOf(rules, 'assumption.mortgage.default', asOf);
  const creditDsrCalc = assumptionOf(rules, 'assumption.credit.dsr_calc', asOf);
  const latest = ctx.rates ? latestRate(ctx.rates, 'loan.mortgage') : null;
  const overridePct = s.assumptions.mortgageRatePct;
  const baseRate: RateChoice =
    overridePct !== undefined && overridePct !== null
      ? { rate: overridePct / 100, source: 'override', latest }
      : latest
        ? { rate: latest.value / 100, source: 'latest', latest }
        : { rate: mortgageDefault?.rate ?? 0, source: 'assumption', latest: null };
  const termOverride = s.assumptions.mortgageTermMonths;
  const termMonths =
    termOverride !== undefined && termOverride !== null && termOverride > 0
      ? termOverride
      : (mortgageDefault?.term_months ?? 360);
  const termSource = termOverride ? 'override' : 'assumption';
  const rateType = engineRateType(mortgageProduct);

  const l = s.loanCommon;
  const existingInput: ExistingDebtInput = {
    mortgageBalanceMan: n0(l.existingMortgageMan),
    creditLimitTotalMan: n0(l.existingCreditLimitMan),
    otherBalanceMan: n0(l.existingOtherMan),
    monthlyPaymentOverrideMan: l.monthlyOverrideOn ? (l.monthlyPaymentMan ?? null) : null,
  };
  const existingTotalMan =
    existingInput.mortgageBalanceMan +
    existingInput.creditLimitTotalMan +
    existingInput.otherBalanceMan;
  const existing = existingAnnualDebtService(existingInput, rules, asOf);
  const income = l.annualIncomeMan;
  const hasIncome = income !== undefined && income !== null;
  const existingRaw = isPending(existing) ? null : existing.value.totalRaw;
  // P23 D5: 가정 규칙도 확인 전이라, 가정으로 만든 숫자의 근거에 그 규칙이 따라가게 한다
  const existingRefs: TraceRule[] = isPending(existing) ? [] : existing.trace.rules;
  const mortgageDefaultRule = getRule(rules, 'assumption.mortgage.default', asOf);
  const mortgageRefs: TraceRule[] =
    mortgageDefaultRule && (termSource === 'assumption' || baseRate.source === 'assumption')
      ? [toTraceRule(mortgageDefaultRule)]
      : [];

  const headroomAt = (tier: Tier) =>
    hasIncome && existingRaw !== null
      ? withRules(dsrHeadroom({ incomeMan: income, tier, existingAnnualMan: existingRaw }, rules, asOf), existingRefs)
      : null;
  const headroomTier1 = headroomAt(1);
  const headroomCredit = headroomAt(creditTier);

  const m = s.mortgage;
  const priceMan = m.priceMan === undefined || m.priceMan === null ? null : m.priceMan;
  const ltv =
    priceMan !== null && m.region && m.homes
      ? ltvPreview({ priceMan, region: m.region, homes: m.homes }, rules, asOf)
      : null;

  const creditAlone =
    headroomCredit && !isPending(headroomCredit)
      ? withRules(
          creditLimit(
            {
              productMaxMan: creditProduct ? creditProduct.max_amount_man : null,
              headroomAfterMortgageMan: headroomCredit.value.headroomRaw,
              existingCreditLimitMan: existingInput.creditLimitTotalMan,
              incomeMan: income ?? undefined,
            },
            rules,
            asOf,
          ),
          existingRefs,
        )
      : null;

  // ── S09 조달 계획 ─────────────────────────────────────────
  const planMissing: string[] = [];
  const usesLoans = include.mortgage || include.credit;
  if (usesLoans && !hasIncome) planMissing.push('세전 연 소득');
  if (include.mortgage) {
    if (priceMan === null) planMissing.push('주택 시세');
    if (!m.region) planMissing.push('집이 있는 곳');
    if (!m.homes) planMissing.push('지금 가진 집');
  }
  const planInput: FundingPlanInput | null =
    usesLoans && planMissing.length === 0
      ? {
          equityMan,
          incomeMan: income ?? 0,
          existing: existingInput,
          include,
          tier: mortgageTier,
          creditTier,
          mortgage: {
            priceMan: priceMan ?? 0,
            // 주담대를 보지 않으면 쓰이지 않는 자리 채움 값
            region: m.region ?? 'regulated',
            homes: m.homes ?? 'none_or_disposal',
            rateType,
            termMonths,
            baseRate: baseRate.rate,
          },
          credit: { productMaxMan: creditProduct ? creditProduct.max_amount_man : null },
        }
      : null;
  const planRefs = include.mortgage ? mortgageRefs : [];
  const plan = planInput ? withRules(fundingPlan(planInput, rules, asOf), planRefs) : null;
  const maxPriceRaw = planInput ? maxAffordablePrice(planInput, rules, asOf) : null;
  const maxPrice: Result<MaxPriceBoth> | null =
    maxPriceRaw && !isPending(maxPriceRaw) && planRefs.length
      ? {
          value: {
            withSelectedLoans: {
              ...maxPriceRaw.value.withSelectedLoans,
              trace: traceWith(maxPriceRaw.value.withSelectedLoans.trace, planRefs),
            },
            mortgageOnly: maxPriceRaw.value.mortgageOnly
              ? { ...maxPriceRaw.value.mortgageOnly, trace: traceWith(maxPriceRaw.value.mortgageOnly.trace, planRefs) }
              : null,
          },
          trace: traceWith(maxPriceRaw.trace, planRefs),
        }
      : maxPriceRaw;
  const tier2Plan =
    planInput && include.mortgage && mortgageTier === 1
      ? withRules(fundingPlan({ ...planInput, tier: 2, creditTier: 1 }, rules, asOf), planRefs)
      : null;

  const cache = new Map<string, Result<MortgageValue> | null>();
  const mortgageFor = (rt: RateType, tier: Tier): Result<MortgageValue> | null => {
    const key = `${rt}|${tier}`;
    if (cache.has(key)) return cache.get(key)!;
    let r: Result<MortgageValue> | null = null;
    if (priceMan !== null && m.region && m.homes && hasIncome && existingRaw !== null) {
      const h = dsrHeadroom(
        { incomeMan: income, tier, existingAnnualMan: existingRaw },
        rules,
        asOf,
      );
      r = isPending(h)
        ? h
        : mortgageLimit(
            {
              priceMan,
              region: m.region,
              homes: m.homes,
              tier,
              rateType: rt,
              termMonths,
              baseRate: baseRate.rate,
              headroomMan: h.value.headroomRaw,
            },
            rules,
            asOf,
          );
    }
    r = withRules(r, [...existingRefs, ...mortgageRefs]);
    cache.set(key, r);
    return r;
  };

  return {
    equityMan,
    equityParts,
    loanChoice: f.loanChoice,
    include,
    mortgageTier,
    creditTier,
    creditProduct,
    mortgageProduct,
    baseRate,
    termMonths,
    termSource,
    mortgageDefault,
    creditDsrCalc,
    rateType,
    priceMan,
    existingInput,
    existingTotalMan,
    existing,
    headroomTier1,
    headroomCredit,
    ltv,
    creditAlone,
    planInput,
    planMissing,
    plan,
    maxPrice,
    tier2Plan,
    mortgageFor,
  };
}

/** Pending의 규칙 이름(rules에서 label을 찾는다). also도 함께. */
export function pendingLabels(
  p: { rule_key: string; also?: string[] },
  rules: readonly Rule[],
): string[] {
  return [p.rule_key, ...(p.also ?? [])].map(
    (k) => rules.find((r) => r.rule_key === k)?.label ?? k,
  );
}
