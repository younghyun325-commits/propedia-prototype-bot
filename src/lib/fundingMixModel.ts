/**
 * P15 S09 자금 구성 도우미: 입력 상태 + 자금 계산(FundingModel) → fundingMix 엔진 입력과 결과. 순수 함수.
 *   - 검토 가격: 도우미 직접 입력(manual) → S06 시세(s06) → S09 최대 매입가(s09_max)
 *   - 한도: 그 가격으로 loan 엔진 fundingPlan을 다시 부른다(S09와 같은 상품·금리·만기·금융권)
 *   - 대출 조건: 주담대 = S09 금리·만기, 신용 = S10과 같은 금리(opportunityModel creditLoanTerms)
 *   - 기회비용: S10 설정(예금 금리·보유기간·보증금·비용), 활용 방식은 S01
 *   - 고른 대출(funding.chosen): 같은 가격·같은 행이 표에 있으면 valid, 아니면 stale(지우지 않고 배너)
 * 사용자 입력은 브라우저 밖으로 나가지 않는다.
 */
import type { IndicesFile } from '../data/indices';
import type { RatesFile } from '../data/types';
import {
  BASIS_TEXT,
  fundingMix,
  type FundingMixValue,
  type MixOpportunity,
  type MixPriceBasis,
  type MixRow,
} from '../engine/fundingMix';
import { fundingPlan } from '../engine/loan';
import { isPending, type Calc } from '../engine/types';
import { listingUse, type AnalysisSections, type FundingChosen } from '../store/analysis';
import type { FundingModel } from './fundingModel';
import {
  DEFAULT_HOLD_YEARS,
  creditLoanTerms,
  creditRepayOf,
  creditRepayNote,
  mortgageRepayNote,
  mortgageRepayOf,
  resolveBenchmark,
  type OppCtx,
  type ChosenFunding,
} from './opportunityModel';
import { formatManShort } from './money';

export type ChosenStatus =
  | { status: 'none' }
  | { status: 'valid'; chosen: FundingChosen; row: MixRow; funding: ChosenFunding }
  | { status: 'stale'; chosen: FundingChosen; reason: 'price_changed' | 'row_missing' };

export type FundingMixModel =
  | { status: 'missing'; missing: string[] }
  | { status: 'pending'; ruleKeys: string[] }
  | {
      status: 'ready';
      /** 대출 없이 진행(S02 '대출 없이'): 대출 0 한 줄만 */
      noLoans: boolean;
      price: number;
      priceBasis: MixPriceBasis;
      years: number;
      result: Calc<FundingMixValue>;
      opportunity: MixOpportunity | null;
      chosen: ChosenStatus;
    };

export const CHOSEN_STALE_TEXT = '조건이 바뀌어 다시 골라야 해요';

export function holdYearsOf(s: AnalysisSections): number {
  const y = s.opportunity.holdYears;
  return y !== undefined && y !== null && Number.isInteger(y) && y >= 1 && y <= 30
    ? y
    : DEFAULT_HOLD_YEARS;
}

/** 검토 가격과 출처(B-1). 정할 수 없으면 null */
export function reviewPrice(
  s: AnalysisSections,
  m: FundingModel,
): { price: number; basis: MixPriceBasis } | null {
  const manual = s.funding.mix?.priceMan;
  if (manual !== undefined && manual !== null && manual > 0)
    return { price: manual, basis: 'manual' };
  if (m.priceMan !== null && m.priceMan > 0) return { price: m.priceMan, basis: 's06' };
  // 대출 없이 진행이면 S09 최대 매입가 = 자기자본
  if (!(m.include.mortgage || m.include.credit))
    return m.equityMan > 0 ? { price: m.equityMan, basis: 's09_max' } : null;
  if (m.maxPrice && !isPending(m.maxPrice)) {
    const p = m.maxPrice.value.withSelectedLoans.value.priceMan;
    if (p > 0) return { price: p, basis: 's09_max' };
  }
  return null;
}

export function mixOpportunity(
  s: AnalysisSections,
  rates: RatesFile | null,
  indices: IndicesFile | null = null,
): MixOpportunity | null {
  const bench = resolveBenchmark(s, rates, indices);
  const rate = bench.deposit;
  if (!bench.benchmark) return null;
  const o = s.opportunity;
  const use = listingUse(s);
  const defaultsUsed: string[] = [];
  if (!o.benchmark) defaultsUsed.push(`예금 금리(${rate.label})`);
  if (o.holdYears === undefined || o.holdYears === null)
    defaultsUsed.push(`보유기간(${DEFAULT_HOLD_YEARS}년)`);
  const D =
    use === 'jeonse'
      ? (o.jeonseDepositMan ?? null)
      : use === 'wolse'
        ? (o.wolseDepositMan ?? null)
        : 0;
  return {
    depositRatePre: bench.benchmark.kind === 'deposit' ? bench.benchmark.ratePre : 0,
    depositRateLabel: rate.label,
    benchmark: bench.benchmark,
    indexSensitivity: bench.indexSensitivity,
    benchmarkName: bench.shortName,
    use,
    depositReceivedMan: D,
    rentMonthlyMan: use === 'wolse' ? (o.wolseRentMan ?? null) : null,
    holdingTaxAnnualMan: o.holdingTaxMan ?? null,
    otherCostAnnualMan: o.otherCostMan ?? null,
    defaultsUsed,
  };
}

export function chosenStatusOf(
  chosen: FundingChosen | null | undefined,
  price: number,
  rows: readonly MixRow[],
): ChosenStatus {
  if (!chosen) return { status: 'none' };
  if (chosen.price !== price) return { status: 'stale', chosen, reason: 'price_changed' };
  const row = rows.find((r) => r.mortgage === chosen.mortgage && r.credit === chosen.credit);
  if (!row) return { status: 'stale', chosen, reason: 'row_missing' };
  return {
    status: 'valid',
    chosen,
    row,
    funding: {
      priceMan: chosen.price,
      mortgageMan: chosen.mortgage,
      creditMan: chosen.credit,
      shortfallMan: row.shortfall,
      priceLabel: BASIS_TEXT[chosen.priceBasis],
    },
  };
}

export function computeFundingMix(
  s: AnalysisSections,
  m: FundingModel,
  ctx: OppCtx,
): FundingMixModel {
  const noLoans = !(m.include.mortgage || m.include.credit);
  if (!noLoans && !m.planInput)
    return { status: 'missing', missing: m.planMissing.length ? m.planMissing : ['S09 계산'] };
  const rp = reviewPrice(s, m);
  if (!rp)
    return {
      status: 'missing',
      missing: [noLoans ? '투자 가능 재산(S02)' : '검토 가격(S06 시세 또는 직접 입력)'],
    };
  const plan = m.planInput
    ? fundingPlan(
        { ...m.planInput, mortgage: { ...m.planInput.mortgage, priceMan: rp.price } },
        ctx.rules,
        ctx.asOf,
      )
    : null;
  if (plan && isPending(plan))
    return { status: 'pending', ruleKeys: [plan.rule_key, ...(plan.also ?? [])] };
  const pv = plan?.value ?? null;
  const credit = m.include.credit ? creditLoanTerms(s, m, ctx.rates) : null;
  const opportunity = mixOpportunity(s, ctx.rates, ctx.indices ?? null);
  const years = holdYearsOf(s);
  const chosen = s.funding.chosen ?? null;
  const mix = s.funding.mix ?? {};
  const r = fundingMix(
    {
      price: rp.price,
      priceBasis: rp.basis,
      assets: m.equityMan,
      income: m.planInput?.incomeMan ?? s.loanCommon.annualIncomeMan ?? 0,
      existingAnnualDebtPayment: pv?.existing.value.totalRaw ?? 0,
      products: {
        ...(m.include.mortgage && pv?.mortgage
          ? {
              mortgage: {
                label: '주택담보대출',
                rate: m.baseRate.rate,
                termMonths: m.termMonths,
                repay: mortgageRepayOf(m.mortgageProduct),
                repayNote: mortgageRepayNote(m.mortgageProduct),
                tier: m.mortgageTier,
                stressRate: pv.mortgage.value.stressRate,
              },
            }
          : {}),
        ...(credit
          ? {
              credit: {
                label: '신용대출',
                rate: credit.rate,
                termMonths: credit.termMonths,
                repay: creditRepayOf(m.creditProduct),
                repayNote: creditRepayNote(m.creditProduct),
                tier: m.creditTier,
              },
            }
          : {}),
      },
      limits: { mortgageMax: pv?.mortgageMan ?? 0, creditMax: pv?.creditMan ?? 0 },
      holdingYears: years,
      opportunity,
      conditions: {
        maxMonthlyPayment: mix.maxMonthlyPayment ?? null,
        livingCostMonthly: mix.livingCostMonthly ?? null,
        bufferMonths: mix.bufferMonths ?? null,
      },
      current:
        chosen && chosen.price === rp.price
          ? { mortgage: chosen.mortgage, credit: chosen.credit }
          : null,
      inherit: plan ? [plan.trace] : [],
    },
    ctx.rules,
    ctx.asOf,
  );
  if (isPending(r)) return { status: 'pending', ruleKeys: [r.rule_key, ...(r.also ?? [])] };
  return {
    status: 'ready',
    noLoans,
    price: rp.price,
    priceBasis: rp.basis,
    years,
    result: r,
    opportunity,
    chosen: chosenStatusOf(chosen, rp.price, r.value.rows),
  };
}

/** S10·S11 맨 위 한 줄: "자금 구성: 대출 n(담보 n·신용 n), 자기자본 n — S09에서 고름" */
export function chosenLine(c: ChosenFunding, equityMan: number): string {
  const total = c.mortgageMan + c.creditMan;
  return `자금 구성: 대출 ${formatManShort(total)}(담보 ${formatManShort(c.mortgageMan)}·신용 ${formatManShort(c.creditMan)}), 자기자본 ${formatManShort(Math.max(0, equityMan))} — S09에서 고름`;
}

/** 고른 대출이 없을 때 S10·S11이 쓰는 방식 */
export const CHOSEN_NONE_TEXT =
  '자금 구성: S09 기본 계산(기준 가격에서 받을 수 있는 대출 한도 전액)으로 계산해요. S09 "대출을 얼마나 쓸까요?"에서 대출 액수를 고를 수 있어요.';

/** S10·S11 계산에 쓸 고른 대출(표에 있을 때만). 화면 훅과 요약 패널이 같이 쓴다 */
export function validChosenFunding(mix: FundingMixModel | null): ChosenFunding | null {
  return mix?.status === 'ready' && mix.chosen.status === 'valid' ? mix.chosen.funding : null;
}
