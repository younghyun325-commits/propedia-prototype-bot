/**
 * P7 S10·S11: 입력 상태 + 자금 계산(FundingModel) → 기회비용 엔진 입력과 결과. 순수 함수.
 *   - 매입가·대출: S09 결과에서 가져온다. 기준 가격은 S06 시세(entered) 또는 S09 최대 시세(max).
 *   - 주담대: S09 금리·만기(원리금균등). 신용대출: 고른 상품의 내 신용점수 구간 공시 금리 →
 *     없으면 한국은행 일반신용대출 최신 평균 → 없으면 규칙 가정(assumption.credit.dsr_calc), 만기는 규칙 가정.
 *   - 예금 금리: ECOS 저축성수신(기본) / 은행 정기예금 12개월 중앙값 / 상위 5개 중앙값 / 직접 입력(P8 은행권만).
 *   - P16 비교 기준: 예금(위 네 가지) 또는 주가지수(indices.json 지수 × 3·5·10년 연평균). 선택은 store opportunity.benchmark.
 * 규제·세율 숫자는 여기서 쓰지 않는다(엔진이 rules에서 읽는다).
 */
import { noteRuleUse } from '../engine/ruleSpy';
import type { CreditProduct, MortgageProduct, RatesFile, Rule } from '../data/types';
import type { RepayKind } from '../engine/finance';
import { creditRateForScore, formatMonthKo, latestRate } from '../engine/products';
import {
  opportunityCost,
  type Benchmark,
  type IndexSensitivityRow,
  type OppLoan,
  type OpportunityInput as EngineOppInput,
  type OpportunityValue,
} from '../engine/opportunity';
import type { IndexSeriesKey, IndexYears, IndicesFile } from '../data/indices';
import {
  DEFAULT_BENCHMARK,
  INDEX_LABEL,
  INDEX_NOTES,
  benchmarkShortName,
  indexBenchmarkOf,
  indexChoiceBenchmark,
  indexSensitivityRows,
  indexSeries,
  medianBenchmarkOf,
  medianDescription,
  medianLabel,
} from './benchmark';
import { getRule } from '../engine/rules';
import { fundingPlan } from '../engine/loan';
import { isPending, type Result, type Trace } from '../engine/types';
import type { AnalysisSections, BenchmarkChoice, DepositRateSource, PriceBasis, UseKind } from '../store/analysis';
import { LEGACY_RATE_SOURCE, listingUse } from '../store/sections';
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

/** 화면 계산 묶음(규칙·금리·지수) */
export interface OppCtx {
  rules: readonly Rule[];
  asOf: string;
  rates: RatesFile | null;
  /** P16 주가지수 통계. 없으면 지수 기준은 '자료 없음' */
  indices?: IndicesFile | null;
}

/** P16 지금 고른 비교 기준을 데이터로 푼 것 */
export interface ResolvedBenchmark {
  choice: BenchmarkChoice;
  /** 값이 없으면(금리 미입력·지수 자료 없음) null */
  benchmark: Benchmark | null;
  /** 지금 고른 예금 선택지(예금 탭, S11 표 예금 행) */
  deposit: RateOption;
  /** "KOSPI 5년 기준" / "예금 기준" */
  shortName: string;
  /** benchmark가 null인 이유 */
  missing: string | null;
  indexSensitivity: IndexSensitivityRow[];
}

export function benchmarkChoiceOf(s: AnalysisSections): BenchmarkChoice {
  return s.opportunity.benchmark ?? DEFAULT_BENCHMARK;
}

export function resolveBenchmark(
  s: AnalysisSections,
  rates: RatesFile | null,
  indices: IndicesFile | null | undefined,
): ResolvedBenchmark {
  const choice = benchmarkChoiceOf(s);
  const deposit = selectedDepositRate(s, rates);
  const shortName = benchmarkShortName(choice);
  if (choice.kind === 'deposit') {
    return {
      choice,
      benchmark:
        deposit.ratePct === null
          ? null
          : { kind: 'deposit', source: deposit.key, ratePre: deposit.ratePct / 100 },
      deposit,
      shortName,
      missing: deposit.ratePct === null ? '비교할 예금 금리' : null,
      indexSensitivity: [],
    };
  }
  const b = indexChoiceBenchmark(indices, choice);
  const unavailable = indices?.series[choice.series]?.status === 'unavailable';
  return {
    choice,
    benchmark: b,
    deposit,
    shortName,
    missing: b
      ? null
      : unavailable
        ? `${INDEX_LABEL[choice.series]}: ${INDEX_NOTES.unavailable}`
        : indices
          ? choice.basis === 'rolling5_median'
            ? `${INDEX_LABEL[choice.series]} 5년 연평균의 과거 중앙값(자료 없음)`
            : `${INDEX_LABEL[choice.series]} ${choice.years}년 연평균(자료 기간이 짧음)`
          : '주가지수 통계(불러오는 중이거나 없음)',
    indexSensitivity: indexSensitivityRows(indices, choice.series),
  };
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
      /** P16 지금 고른 비교 기준 */
      benchmark: ResolvedBenchmark;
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

/** P16 A-2 상환 방식 대응 규칙 한 줄(도우미·고른 대출 근거) */
export function mortgageRepayNote(p: MortgageProduct | null): string {
  if (!p) return '상품을 고르지 않아 원리금균등으로 계산했어요';
  const raw = p.repay_type ?? '';
  if (raw.includes('만기일시'))
    return `공시 '${raw}'은 만기일시상환(보유기간 동안 이자만 내고 만기에 원금)으로 계산했어요`;
  return `공시 '${raw || '상환 방식 없음'}'은 원리금균등으로 계산했어요. 공시가 원리금균등·원금균등을 구분하지 않아요.`;
}
export function creditRepayNote(p: CreditProduct | null): string {
  if (!p) return '상품을 고르지 않아 원리금균등으로 계산했어요';
  if (p.credit_type === 'overdraft')
    return '마이너스통장은 만기일시상환(쓴 만큼 이자만 내고 만기에 원금)으로 계산했어요';
  return '신용대출은 원리금균등으로 계산했어요. 공시에 상환 방식 구분이 없어요.';
}

/** S10에서 고른 예금 금리(없으면 ECOS 저축성수신) */
export function selectedDepositRate(s: AnalysisSections, rates: RatesFile | null): RateOption {
  const o = s.opportunity;
  const rateOptions = depositRateOptions(rates, o.manualRatePct);
  const src = depositSourceOf(s);
  return rateOptions.find((r) => r.key === src) ?? rateOptions[0]!;
}

/** 지금 고른 예금 선택지: 예금 탭이면 그 값, 주가지수 탭이면 마지막으로 고른 예금(depositSource) → ECOS */
export function depositSourceOf(s: AnalysisSections): DepositRateSource {
  const o = s.opportunity;
  const raw = o.benchmark?.kind === 'deposit' ? o.benchmark.source : (o.depositSource ?? 'ecos');
  return LEGACY_RATE_SOURCE[raw] ?? raw;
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
  ctx: OppCtx,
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
  const bench = resolveBenchmark(s, ctx.rates, ctx.indices);
  const years = o.holdYears ?? DEFAULT_HOLD_YEARS;
  const use: UseKind = listingUse(s);
  const resultMissing: string[] = [];
  if (bench.missing) resultMissing.push(bench.missing);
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
          ...benchmarkInput(bench.benchmark!, bench.indexSensitivity),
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
  // P15 B-4: 고른 대출과 검토 가격이 들어갔는지 근거에 한 줄씩(P16 A-2 상환 방식 대응도)
  if (chosen && result && !isPending(result)) {
    if (chosen.creditMan > 0)
      result.trace.assumptions.unshift({
        key: 'chosen_repay_credit',
        label: '신용대출 상환 방식',
        value: creditRepayNote(m.creditProduct),
      });
    if (chosen.mortgageMan > 0)
      result.trace.assumptions.unshift({
        key: 'chosen_repay_mortgage',
        label: '주택담보대출 상환 방식',
        value: mortgageRepayNote(m.mortgageProduct),
      });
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
    benchmark: bench,
    years,
    use,
    result,
    resultMissing,
  };
}

/** 엔진 입력의 비교 기준 부분(예금은 depositRatePre도 함께 → 기존 예금 경로와 같은 값) */
export function benchmarkInput(
  b: Benchmark,
  indexSensitivity: readonly IndexSensitivityRow[] = [],
): Pick<EngineOppInput, 'depositRatePre' | 'benchmark' | 'indexSensitivity'> {
  return b.kind === 'deposit'
    ? { depositRatePre: b.ratePre, benchmark: b }
    : { depositRatePre: 0, benchmark: b, indexSensitivity };
}

/** P16 S11 "비교 기준별 필요 상승률" 한 행 */
export interface BenchmarkRow {
  key: string;
  label: string;
  kind: 'deposit' | 'index';
  series?: IndexSeriesKey;
  years?: IndexYears;
  /** 기준 연 수익률(예금은 세후, 지수는 연평균) */
  rate: number | null;
  mdd: number | null;
  g: number | null;
  gTotal: number | null;
  /** 자료가 없어 계산하지 않은 이유(S&P500 자료 출처 확인 중 등) */
  unavailable: string | null;
  current: boolean;
  /** P17 A-1 행 아래 설명 한 줄(중앙값 기준) */
  note?: string;
  basis?: 'rolling5_median';
}

/**
 * P16 같은 가격·대출·보유기간으로 비교 기준만 바꿔 g를 낸다: 예금(지금 고른 선택지), KOSPI 3·5·10년, S&P500(원화) 3·5·10년.
 * S&P500(달러)은 표에 넣지 않는다(참고 한 줄).
 */
export function benchmarkTable(
  opp: Extract<OpportunityModel, { ready: true }>,
  s: AnalysisSections,
  ctx: OppCtx,
): BenchmarkRow[] {
  const o = s.opportunity;
  const D = opp.use === 'jeonse' ? o.jeonseDepositMan : opp.use === 'wolse' ? o.wolseDepositMan : 0;
  const base = {
    priceMan: opp.price.priceMan,
    loans: opp.price.loans,
    years: opp.years,
    holdingTaxAnnualMan: o.holdingTaxMan ?? null,
    otherCostAnnualMan: o.otherCostMan ?? null,
    use: opp.use,
    depositReceivedMan: D ?? 0,
    rentMonthlyMan: opp.use === 'wolse' ? (o.wolseRentMan ?? null) : null,
    shortfallMan: opp.price.shortfallMan,
  };
  const choice = opp.benchmark.choice;
  const run = (b: Benchmark) => {
    if (opp.use !== 'live' && (D === undefined || D === null)) return null;
    const r = opportunityCost({ ...base, ...benchmarkInput(b) }, ctx.rules, ctx.asOf);
    return isPending(r) ? null : r.value;
  };
  const rows: BenchmarkRow[] = [];
  const dep = opp.rate;
  const depB: Benchmark | null =
    dep.ratePct === null ? null : { kind: 'deposit', source: dep.key, ratePre: dep.ratePct / 100 };
  const dv = depB ? run(depB) : null;
  rows.push({
    key: 'deposit',
    label: `예금(${dep.label})`,
    kind: 'deposit',
    rate: dv ? dv.i_after : null,
    mdd: null,
    g: dv?.g ?? null,
    gTotal: dv?.g_total ?? null,
    unavailable: depB ? null : '금리 없음',
    current: choice.kind === 'deposit',
  });
  for (const series of ['kospi', 'sp500_krw'] as const)
    for (const years of [3, 5, 10] as const) {
      const b = indexBenchmarkOf(ctx.indices, series, years);
      const v = b ? run(b) : null;
      const st = ctx.indices?.series[series];
      rows.push({
        key: `${series}_${years}`,
        label: `${INDEX_LABEL[series]} ${years}년`,
        kind: 'index',
        series,
        years,
        rate: b?.rate ?? null,
        mdd: b?.mdd ?? null,
        g: v?.g ?? null,
        gTotal: v?.g_total ?? null,
        unavailable: b
          ? null
          : st?.status === 'unavailable'
            ? INDEX_NOTES.unavailable
            : '자료 없음',
        current:
          choice.kind === 'index' &&
          choice.basis !== 'rolling5_median' &&
          choice.series === series &&
          choice.years === years,
      });
      // P17 A-1 KOSPI 10년 아래에 "5년 연평균의 과거 중앙값" 행
      if (series === 'kospi' && years === 10) {
        const mb = medianBenchmarkOf(ctx.indices, 'kospi');
        const mv = mb ? run(mb) : null;
        const ks = indexSeries(ctx.indices, 'kospi');
        rows.push({
          key: 'kospi_median',
          label: ks
            ? (medianLabel(ks) ?? 'KOSPI 5년 연평균의 과거 중앙값')
            : 'KOSPI 5년 연평균의 과거 중앙값',
          kind: 'index',
          series: 'kospi',
          years: 5,
          basis: 'rolling5_median',
          rate: mb?.rate ?? null,
          mdd: null,
          g: mv?.g ?? null,
          gTotal: mv?.g_total ?? null,
          unavailable: mb
            ? null
            : ctx.indices?.series.kospi?.status === 'unavailable'
              ? INDEX_NOTES.unavailable
              : '자료 없음',
          current:
            choice.kind === 'index' &&
            choice.series === 'kospi' &&
            choice.basis === 'rolling5_median',
          ...(ks ? { note: medianDescription(ks) } : {}),
        });
      }
    }
  return rows;
}

/** 세후 금리(표시용). 이자소득세율 규칙 값이 없으면 null */
export function afterTaxPct(
  ratePct: number,
  rules: readonly Rule[],
  asOf: string,
): { afterPct: number; taxRate: number; label: string; rules: string[]; verified: boolean } | null {
  const r = getRule(rules, 'tax.interest_income.rate', asOf);
  if (r) noteRuleUse(r);
  if (!r || r.unit !== 'ratio' || r.value === null) return null;
  // P20 A-1 trace 밖에서 읽던 규칙: 쓴 규칙 id·검증 여부를 함께 돌려준다(숫자는 그대로)
  return { afterPct: ratePct * (1 - r.value.ratio), taxRate: r.value.ratio, label: r.label, rules: [r.rule_key], verified: r.verified };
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
  ctx: OppCtx,
  priceMan: number,
  /**
   * P9 B-5 전세·월세 모드: 동 보증금 중앙값·환산 월세로 바꿔 계산. 받는 보증금이 있으면 대출은 0
   * (전세·월세를 놓은 상태의 대출 조건 loan.with_tenant_deposit 미확인)
   */
  override?: { depositMan?: number; rentMonthlyMan?: number | null; noLoans?: boolean },
): RequiredGrowthAt {
  const o = s.opportunity;
  const bench = resolveBenchmark(s, ctx.rates, ctx.indices);
  const years = o.holdYears ?? DEFAULT_HOLD_YEARS;
  const use: UseKind = listingUse(s);
  const missing: string[] = [];
  if (bench.missing) missing.push(`${bench.missing}(S10)`);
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
      ...benchmarkInput(bench.benchmark!, bench.indexSensitivity),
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
