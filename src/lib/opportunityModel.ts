/**
 * P7 S10·S11: 입력 상태 + 자금 계산(FundingModel) → 기회비용 엔진 입력과 결과. 순수 함수.
 *   - 매입가·대출: S09 결과에서 가져온다. 기준 가격은 S06 시세(entered) 또는 S09 최대 시세(max).
 *   - 주담대: S09 금리·만기(원리금균등). 신용대출: 고른 상품의 내 신용점수 구간 공시 금리 →
 *     없으면 한국은행 일반신용대출 최신 평균 → 없으면 규칙 가정(assumption.credit.dsr_calc), 만기는 규칙 가정.
 *   - 예금 금리: ECOS 저축성수신(기본) / 은행 정기예금 12개월 중앙값 / 상위 5개 중앙값 / 직접 입력(P8 은행권만).
 * 규제·세율 숫자는 여기서 쓰지 않는다(엔진이 rules에서 읽는다).
 */
import type { CreditProduct, MortgageProduct, RatesFile, Rule } from '../data/types';
import type { RepayKind } from '../engine/finance';
import { creditRateForScore, formatMonthKo, latestRate } from '../engine/products';
import { opportunityCost, type OppLoan, type OpportunityValue } from '../engine/opportunity';
import { getRule } from '../engine/rules';
import { fundingPlan } from '../engine/loan';
import { isPending, type Result, type Trace } from '../engine/types';
import {
  LEGACY_RATE_SOURCE,
  listingUse,
  type AnalysisSections,
  type DepositRateSource,
  type PriceBasis,
  type UseKind,
} from '../store/analysis';
import type { FundingModel } from './fundingModel';
import { formatManShort } from './money';

export const DEFAULT_HOLD_YEARS = 5;
export const HOLD_YEAR_CHIPS = [3, 5, 10] as const;

export interface RateOption {
  key: DepositRateSource;
  label: string;
  /** 연 %(직접 입력은 사용자가 넣은 값). 데이터가 없으면 null */
  ratePct: number | null;
  /** "2026년 9월 기준" 등 */
  basis: string;
  source: string;
}

export interface PriceOption {
  /** P15 'chosen': S09 자금 구성 도우미에서 고른 대출(있으면 이것 하나) */
  key: PriceBasis | 'chosen';
  priceMan: number;
  loans: OppLoan[];
  /** 부족한 금액을 따로 마련한다고 보는지(entered + 부족) */
  shortfallMan: number;
}

export type OpportunityModel =
  | { ready: false; missing: string[] }
  | {
      ready: true;
      priceBasis: PriceBasis | 'chosen';
      priceOptions: PriceOption[];
      price: PriceOption;
      rateOptions: RateOption[];
      rate: RateOption;
      years: number;
      use: UseKind;
      result: Result<OpportunityValue> | null;
      /** 결과를 낼 수 없는 이유(입력 빠짐) */
      resultMissing: string[];
    };

export function depositRateOptions(
  rates: RatesFile | null,
  manualPct: number | null | undefined,
): RateOption[] {
  const d = rates?.deposit;
  const e = d?.ecos_savings_new ?? null;
  const f = d?.finlife_12m_bank ?? null;
  return [
    {
      key: 'ecos',
      label: '예금은행 저축성수신 평균(신규)',
      ratePct: e?.rate ?? null,
      basis: e ? `${formatMonthKo(e.month)} 기준` : '데이터 없음',
      source: '한국은행 ECOS 금융기관 가중평균금리(121Y002 저축성수신)',
    },
    {
      key: 'finlife_median_bank',
      label: '은행 정기예금 12개월 중앙값',
      ratePct: f?.median ?? null,
      basis: f ? `${formatMonthKo(f.disclosed_month)} 공시 · 은행 ${f.n}개 상품` : '데이터 없음',
      source: '금융감독원 금융상품통합비교공시(은행권, 기본금리, 우대 전)',
    },
    {
      key: 'finlife_top5_bank',
      label: '은행 정기예금 12개월 상위 5개',
      ratePct: f?.top5_median ?? null,
      basis: f ? `${formatMonthKo(f.disclosed_month)} 공시 · 상위 5개 중앙값` : '데이터 없음',
      source: '금융감독원 금융상품통합비교공시(은행권, 기본금리, 우대 전)',
    },
    {
      key: 'manual',
      label: '직접 입력',
      ratePct: manualPct ?? null,
      basis: '직접 입력',
      source: '사용자 입력',
    },
  ];
}

/**
 * P15 상품 상환 방식 → 상환 스케줄. 공시 '만기일시상환방식'은 만기일시, 그 밖('분할상환방식' 등)은 원리금균등(기존 가정).
 * 신용대출: 마이너스통장(overdraft)은 만기일시(쓴 만큼 이자만), 그 밖은 원리금균등.
 * 고른 대출(funding.chosen)과 자금 구성 도우미 행에서만 쓴다. 고르지 않았으면 지금처럼 원리금균등.
 */
export function mortgageRepayOf(p: MortgageProduct | null): RepayKind {
  return p?.repay_type?.includes('만기일시') ? 'bullet' : 'annuity';
}
export function creditRepayOf(p: CreditProduct | null): RepayKind {
  return p?.credit_type === 'overdraft' ? 'bullet' : 'annuity';
}

/** S10에서 고른 예금 금리(없으면 ECOS 저축성수신) */
export function selectedDepositRate(s: AnalysisSections, rates: RatesFile | null): RateOption {
  const o = s.opportunity;
  const rateOptions = depositRateOptions(rates, o.manualRatePct);
  const src = o.rateSource ? (LEGACY_RATE_SOURCE[o.rateSource] ?? o.rateSource) : 'ecos';
  return rateOptions.find((r) => r.key === src) ?? rateOptions[0]!;
}

export function creditLoanTerms(
  s: AnalysisSections,
  m: FundingModel,
  rates: RatesFile | null,
): { rate: number; termMonths: number; rateLabel: string } {
  const band = s.loanCommon.creditScoreBand;
  const p = m.creditProduct;
  const term = m.creditDsrCalc?.term_months ?? 60;
  const own = p && band ? creditRateForScore(p, band) : null;
  if (own !== null) return { rate: own / 100, termMonths: term, rateLabel: `${p!.bank} 공시 금리` };
  const ecos = rates ? latestRate(rates, 'loan.credit') : null;
  if (ecos)
    return {
      rate: ecos.value / 100,
      termMonths: term,
      rateLabel: `한국은행 일반신용대출 평균(${formatMonthKo(ecos.month)})`,
    };
  return { rate: m.creditDsrCalc?.rate ?? 0, termMonths: term, rateLabel: '규칙 가정' };
}

export function loansFor(
  mortgageMan: number,
  creditMan: number,
  s: AnalysisSections,
  m: FundingModel,
  rates: RatesFile | null,
  /** P15 고른 대출이면 상품 상환 방식(mortgageRepayOf·creditRepayOf) */
  productRepay = false,
): OppLoan[] {
  const out: OppLoan[] = [];
  if (mortgageMan > 0)
    out.push({
      kind: 'mortgage',
      label: '주택담보대출',
      principalMan: mortgageMan,
      annualRate: m.baseRate.rate,
      termMonths: m.termMonths,
      repay: productRepay ? mortgageRepayOf(m.mortgageProduct) : 'annuity',
    });
  if (creditMan > 0) {
    const c = creditLoanTerms(s, m, rates);
    out.push({
      kind: 'credit',
      label: '신용대출',
      principalMan: creditMan,
      annualRate: c.rate,
      termMonths: c.termMonths,
      repay: productRepay ? creditRepayOf(m.creditProduct) : 'annuity',
    });
  }
  return out;
}

/** S09 결과로 고를 수 있는 기준 가격. 계산이 안 끝났으면 missing */
export function priceOptions(
  s: AnalysisSections,
  m: FundingModel,
  rates: RatesFile | null,
): { options: PriceOption[]; missing: string[] } {
  const usesLoans = m.include.mortgage || m.include.credit;
  if (!usesLoans) {
    const opts: PriceOption[] = [];
    if (m.priceMan !== null && m.priceMan > 0)
      opts.push({
        key: 'entered',
        priceMan: m.priceMan,
        loans: [],
        shortfallMan: Math.max(0, m.priceMan - m.equityMan),
      });
    if (m.equityMan > 0)
      opts.push({ key: 'max', priceMan: m.equityMan, loans: [], shortfallMan: 0 });
    return { options: opts, missing: opts.length ? [] : ['투자 가능 재산(S02)'] };
  }
  if (!m.plan) return { options: [], missing: m.planMissing.length ? m.planMissing : ['S09 계산'] };
  if (isPending(m.plan))
    return { options: [], missing: ['확인 전 규칙이 있어 S09 계산이 끝나지 않음'] };
  const v = m.plan.value;
  const opts: PriceOption[] = [];
  if (v.priceMan > 0)
    opts.push({
      key: 'entered',
      priceMan: v.priceMan,
      loans: loansFor(v.mortgageMan, v.creditMan, s, m, rates),
      shortfallMan: v.shortfallMan,
    });
  if (m.maxPrice && !isPending(m.maxPrice)) {
    const sel = m.maxPrice.value.withSelectedLoans.value;
    if (sel.priceMan > 0)
      opts.push({
        key: 'max',
        priceMan: sel.priceMan,
        loans: loansFor(sel.mortgageMan, sel.creditMan, s, m, rates),
        shortfallMan: 0,
      });
  }
  return { options: opts, missing: opts.length ? [] : ['매입가(S06 시세 또는 S09 최대 시세)'] };
}

/** S10 진입 가능 여부(흐름 엔진 fundingReady) */
export function fundingReady(
  s: AnalysisSections,
  m: FundingModel | null,
  rates: RatesFile | null,
): boolean {
  return !!m && priceOptions(s, m, rates).options.length > 0;
}

/** P15 S09 도우미에서 고른 대출(유효할 때만, lib/fundingMixModel.ts chosenStatus) */
export interface ChosenFunding {
  priceMan: number;
  mortgageMan: number;
  creditMan: number;
  /** 보유 자산으로 모자라는 금액(따로 마련한다고 본다) */
  shortfallMan: number;
  priceLabel: string;
}

export function computeOpportunity(
  s: AnalysisSections,
  m: FundingModel,
  ctx: { rules: readonly Rule[]; asOf: string; rates: RatesFile | null },
  /** P15 고른 대출이 있으면 그 대출로만 계산(기준 가격 선택 없음) */
  chosen: ChosenFunding | null = null,
): OpportunityModel {
  const po: { options: PriceOption[]; missing: string[] } = chosen
    ? {
        options: [
          {
            key: 'chosen',
            priceMan: chosen.priceMan,
            loans: loansFor(chosen.mortgageMan, chosen.creditMan, s, m, ctx.rates, true),
            shortfallMan: chosen.shortfallMan,
          },
        ],
        missing: [],
      }
    : priceOptions(s, m, ctx.rates);
  if (!po.options.length) return { ready: false, missing: po.missing };
  const o = s.opportunity;
  const preferred: PriceBasis | 'chosen' = chosen
    ? 'chosen'
    : (o.priceBasis ??
      (po.options.find((x) => x.key === 'entered' && x.shortfallMan === 0) ? 'entered' : 'max'));
  const price = po.options.find((x) => x.key === preferred) ?? po.options[0]!;
  const rateOptions = depositRateOptions(ctx.rates, o.manualRatePct);
  const rate = selectedDepositRate(s, ctx.rates);
  const years = o.holdYears ?? DEFAULT_HOLD_YEARS;
  const use: UseKind = listingUse(s);
  const resultMissing: string[] = [];
  if (rate.ratePct === null) resultMissing.push('비교할 예금 금리');
  if (!(Number.isInteger(years) && years >= 1 && years <= 30))
    resultMissing.push('보유기간(1~30년)');
  const D = use === 'jeonse' ? o.jeonseDepositMan : use === 'wolse' ? o.wolseDepositMan : 0;
  if (use !== 'live' && (D === undefined || D === null))
    resultMissing.push(use === 'jeonse' ? '받을 전세 보증금' : '월세 보증금');
  const result = resultMissing.length
    ? null
    : opportunityCost(
        {
          priceMan: price.priceMan,
          loans: price.loans,
          years,
          depositRatePre: rate.ratePct! / 100,
          holdingTaxAnnualMan: o.holdingTaxMan ?? null,
          otherCostAnnualMan: o.otherCostMan ?? null,
          use,
          depositReceivedMan: D ?? 0,
          rentMonthlyMan: use === 'wolse' ? (o.wolseRentMan ?? null) : null,
          shortfallMan: price.shortfallMan,
        },
        ctx.rules,
        ctx.asOf,
      );
  // P15 B-4: 고른 대출과 검토 가격이 들어갔는지 근거에 한 줄씩
  if (chosen && result && !isPending(result)) {
    result.trace.assumptions.unshift(
      {
        key: 'chosen_price',
        label: '검토 가격(S09 자금 구성 도우미)',
        value: `${formatManShort(chosen.priceMan)} (${chosen.priceLabel})`,
      },
      {
        key: 'chosen_loans',
        label: '고른 대출(S09 자금 구성 도우미)',
        value: `주택담보대출 ${formatManShort(chosen.mortgageMan)} + 신용대출 ${formatManShort(chosen.creditMan)}`,
      },
    );
  }
  return {
    ready: true,
    priceBasis: price.key,
    priceOptions: po.options,
    price,
    rateOptions,
    rate,
    years,
    use,
    result,
    resultMissing,
  };
}

/** 세후 금리(표시용). 이자소득세율 규칙 값이 없으면 null */
export function afterTaxPct(
  ratePct: number,
  rules: readonly Rule[],
  asOf: string,
): { afterPct: number; taxRate: number; label: string } | null {
  const r = getRule(rules, 'tax.interest_income.rate', asOf);
  if (!r || r.unit !== 'ratio' || r.value === null) return null;
  return { afterPct: ratePct * (1 - r.value.ratio), taxRate: r.value.ratio, label: r.label };
}

/** P8 A-4: S11 핵심 카드 아래 문구. 부족액이 없으면 null */
export function shortfallAssumptionNote(shortfallMan: number): string | null {
  if (!(shortfallMan > 0)) return null;
  return `부족한 ${formatManShort(shortfallMan)}은 따로 마련한다고 가정했어요(자기자본에 포함)`;
}

/** P8 C-2 #6: 주어진 매입가로 다시 계산한 필요 연 상승률 */
export type RequiredGrowthAt =
  | { status: 'ok'; g: number | null; priceMan: number; loanTotalMan: number; trace: Trace }
  | { status: 'pending'; ruleKeys: string[] }
  | { status: 'missing'; missing: string[] };

/**
 * S12 동별 필요 연 상승률: 매입가만 바꾸고(동 추정 중심 중앙값) 대출은 S09에서 고른 상품·조건으로
 * 그 매입가에 다시 맞춘 한도(loan 엔진 fundingPlan)를 쓴다. 예금 금리·보유기간·활용 방식·보증금·월세는 S10 값.
 * 대출 합계가 매입가를 넘지 않게 신용대출을 줄인다(자기자본이 음수가 되지 않게).
 */
export function requiredGrowthAt(
  s: AnalysisSections,
  m: FundingModel,
  ctx: { rules: readonly Rule[]; asOf: string; rates: RatesFile | null },
  priceMan: number,
  /**
   * P9 B-5 전세·월세 모드: 동 보증금 중앙값·환산 월세로 바꿔 계산. 받는 보증금이 있으면 대출은 0
   * (전세·월세를 놓은 상태의 대출 조건 loan.with_tenant_deposit 미확인)
   */
  override?: { depositMan?: number; rentMonthlyMan?: number | null; noLoans?: boolean },
): RequiredGrowthAt {
  const o = s.opportunity;
  const rateOptions = depositRateOptions(ctx.rates, o.manualRatePct);
  const src = o.rateSource ? (LEGACY_RATE_SOURCE[o.rateSource] ?? o.rateSource) : 'ecos';
  const rate = rateOptions.find((r) => r.key === src) ?? rateOptions[0]!;
  const years = o.holdYears ?? DEFAULT_HOLD_YEARS;
  const use: UseKind = listingUse(s);
  const missing: string[] = [];
  if (rate.ratePct === null) missing.push('비교할 예금 금리(S10)');
  if (!(Number.isInteger(years) && years >= 1 && years <= 30)) missing.push('보유기간(S10)');
  const D =
    override?.depositMan ??
    (use === 'jeonse' ? o.jeonseDepositMan : use === 'wolse' ? o.wolseDepositMan : 0);
  if (use !== 'live' && (D === undefined || D === null))
    missing.push(use === 'jeonse' ? '받을 전세 보증금(S10)' : '월세 보증금(S10)');
  const rent =
    use === 'wolse'
      ? override?.rentMonthlyMan !== undefined && override.rentMonthlyMan !== null
        ? override.rentMonthlyMan
        : (o.wolseRentMan ?? null)
      : null;

  let loans: OppLoan[] = [];
  let shortfall: number;
  if (override?.depositMan !== undefined && use !== 'live') {
    shortfall = Math.max(0, priceMan - override.depositMan - m.equityMan);
  } else if (override?.noLoans) {
    // P10 B-0 오피스텔: 대출 조건을 확인하지 못해 대출 없이 계산
    shortfall = Math.max(0, priceMan - m.equityMan);
  } else if (m.include.mortgage || m.include.credit) {
    if (!m.planInput) return { status: 'missing', missing: [...m.planMissing, ...missing] };
    const plan = fundingPlan(
      { ...m.planInput, mortgage: { ...m.planInput.mortgage, priceMan } },
      ctx.rules,
      ctx.asOf,
    );
    if (isPending(plan))
      return { status: 'pending', ruleKeys: [plan.rule_key, ...(plan.also ?? [])] };
    const mort = Math.min(plan.value.mortgageMan, priceMan);
    const cred = Math.min(plan.value.creditMan, Math.max(0, priceMan - mort));
    loans = loansFor(mort, cred, s, m, ctx.rates);
    shortfall = plan.value.shortfallMan;
  } else {
    shortfall = Math.max(0, priceMan - m.equityMan);
  }
  if (missing.length) return { status: 'missing', missing };
  const r = opportunityCost(
    {
      priceMan,
      loans,
      years,
      depositRatePre: rate.ratePct! / 100,
      holdingTaxAnnualMan: o.holdingTaxMan ?? null,
      otherCostAnnualMan: o.otherCostMan ?? null,
      use,
      depositReceivedMan: D ?? 0,
      rentMonthlyMan: rent,
      shortfallMan: shortfall,
    },
    ctx.rules,
    ctx.asOf,
  );
  if (isPending(r)) return { status: 'pending', ruleKeys: [r.rule_key, ...(r.also ?? [])] };
  return {
    status: 'ok',
    g: r.value.g,
    priceMan,
    loanTotalMan: r.value.loan_total,
    trace: r.trace,
  };
}
