/**
 * P7 S10·S11: 입력 상태 + 자금 계산(FundingModel) → 기회비용 엔진 입력과 결과. 순수 함수.
 *   - 매입가·대출: S09 결과에서 가져온다. 기준 가격은 S06 시세(entered) 또는 S09 최대 시세(max).
 *   - 주담대: S09 금리·만기(원리금균등). 신용대출: 고른 상품의 내 신용점수 구간 공시 금리 →
 *     없으면 한국은행 일반신용대출 최신 평균 → 없으면 규칙 가정(assumption.credit.dsr_calc), 만기는 규칙 가정.
 *   - 예금 금리: ECOS 저축성수신(기본) / finlife 12개월 중앙값 / 상위 5개 중앙값 / 직접 입력.
 * 규제·세율 숫자는 여기서 쓰지 않는다(엔진이 rules에서 읽는다).
 */
import type { RatesFile, Rule } from '../data/types';
import { creditRateForScore, formatMonthKo, latestRate } from '../engine/products';
import { opportunityCost, type OppLoan, type OpportunityValue } from '../engine/opportunity';
import { getRule } from '../engine/rules';
import { isPending, type Result } from '../engine/types';
import type { AnalysisSections, DepositRateSource, PriceBasis, UseKind } from '../store/analysis';
import type { FundingModel } from './fundingModel';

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
  key: PriceBasis;
  priceMan: number;
  loans: OppLoan[];
  /** 부족한 금액을 따로 마련한다고 보는지(entered + 부족) */
  shortfallMan: number;
}

export type OpportunityModel =
  | { ready: false; missing: string[] }
  | {
      ready: true;
      priceBasis: PriceBasis;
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
  const f = d?.finlife_12m ?? null;
  return [
    {
      key: 'ecos',
      label: '예금은행 저축성수신 평균(신규)',
      ratePct: e?.rate ?? null,
      basis: e ? `${formatMonthKo(e.month)} 기준` : '데이터 없음',
      source: '한국은행 ECOS 금융기관 가중평균금리(121Y002 저축성수신)',
    },
    {
      key: 'finlife_median',
      label: '정기예금 12개월 상품 중앙값',
      ratePct: f?.median ?? null,
      basis: f ? `${formatMonthKo(f.disclosed_month)} 공시 · ${f.n}개 상품` : '데이터 없음',
      source: '금융감독원 금융상품통합비교공시(기본금리, 우대 전)',
    },
    {
      key: 'finlife_top5',
      label: '정기예금 12개월 상위 5개 중앙값',
      ratePct: f?.top5_median ?? null,
      basis: f ? `${formatMonthKo(f.disclosed_month)} 공시` : '데이터 없음',
      source: '금융감독원 금융상품통합비교공시(기본금리, 우대 전)',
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

function creditLoanTerms(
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

function loansFor(
  mortgageMan: number,
  creditMan: number,
  s: AnalysisSections,
  m: FundingModel,
  rates: RatesFile | null,
): OppLoan[] {
  const out: OppLoan[] = [];
  if (mortgageMan > 0)
    out.push({
      kind: 'mortgage',
      label: '주택담보대출',
      principalMan: mortgageMan,
      annualRate: m.baseRate.rate,
      termMonths: m.termMonths,
      repay: 'annuity',
    });
  if (creditMan > 0) {
    const c = creditLoanTerms(s, m, rates);
    out.push({
      kind: 'credit',
      label: '신용대출',
      principalMan: creditMan,
      annualRate: c.rate,
      termMonths: c.termMonths,
      repay: 'annuity',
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

export function computeOpportunity(
  s: AnalysisSections,
  m: FundingModel,
  ctx: { rules: readonly Rule[]; asOf: string; rates: RatesFile | null },
): OpportunityModel {
  const po = priceOptions(s, m, ctx.rates);
  if (!po.options.length) return { ready: false, missing: po.missing };
  const o = s.opportunity;
  const preferred: PriceBasis =
    o.priceBasis ??
    (po.options.find((x) => x.key === 'entered' && x.shortfallMan === 0) ? 'entered' : 'max');
  const price = po.options.find((x) => x.key === preferred) ?? po.options[0]!;
  const rateOptions = depositRateOptions(ctx.rates, o.manualRatePct);
  const rate = rateOptions.find((r) => r.key === (o.rateSource ?? 'ecos')) ?? rateOptions[0]!;
  const years = o.holdYears ?? DEFAULT_HOLD_YEARS;
  const use: UseKind = o.use ?? 'live';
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
        },
        ctx.rules,
        ctx.asOf,
      );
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
