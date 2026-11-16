/**
 * P7 기회비용(S10·S11). 순수 함수(React·fetch·Date 없음). 금액은 만 원, 금리는 연 비율(0.03 = 3%).
 *
 * 같은 돈을 세후 예금에 넣었을 때의 보유기간 말 금액(W)과 집을 사서 N년 뒤 팔았을 때의 순자산을 비교한다.
 *   1. 세후 예금 금리 i = i_pre × (1 − tax.interest_income.rate)
 *   2. 대출: 원리금균등 월별 상환 스케줄 → 연도별 상환액 합계 pay_t, N년 말 잔액 Bal_N
 *   3. 연간 순유출 c_t = pay_t + 보유세 + 기타 비용 − 12R (연말에 생긴다고 본다)
 *   4. 예금 경로 W = (자기자본 − D)(1+i)^N + Σ_{t=1..N} c_t (1+i)^(N−t)
 *   5. 매입 경로 순자산 = P_N × (1 − s) − Bal_N − D   (s 매도 비용률, 규칙이 null이면 0으로 두고 excluded)
 *   6. 손익분기 매도가 P_N* = (W + Bal_N + D) ÷ (1 − s)
 *   7. 필요 연 상승률 g = (P_N* ÷ 매입가)^(1/N) − 1, 보유기간 총 필요 상승률 = P_N* ÷ 매입가 − 1
 *   8. 손익분기 월세 R*(월세): 집값이 그대로(P_N = 매입가)일 때 4와 5가 같아지는 R. W가 R에 대해 선형이라 닫힌 식.
 *   9. 민감도: 예금 금리 −1%p·그대로·+1%p × 보유 3·5·10년의 g(9칸)
 * P16 비교 기준(Benchmark): 예금이면 위 1(세후 금리). 주가지수면 i = 지수 과거 n년 연평균 상승률(cagr[n]) 그대로
 *   (세금·수수료 규칙이 null이라 세후 조정 없음, excluded에 남김). 음수여도 그대로 계산한다. 공식은 같다(새 공식 없음).
 *   민감도는 지수 3·5·10년 연평균 × 보유 3·5·10년.
 * 자기자본 = 매입가 + 취득 부대비용 − 대출 합계. 취득세·매수 중개보수 규칙이 null이면 0으로 두고 excluded에 남긴다.
 * 근거가 확인되지 않은 세금·비용은 지어내지 않는다. 판단 문구를 만들지 않는다(숫자만).
 */
import type { Rule } from '../data/types';
import { repaymentSchedule, type RepayKind } from './finance';
import { man, pct, run, type TraceBuilder } from './trace';
import type { Result } from './types';

export type UseKind = 'live' | 'jeonse' | 'wolse';

/** P16 예금 선택지(S10 예금 탭). 키는 P8 이름 그대로 */
export type DepositBenchmarkSource =
  'ecos' | 'finlife_median_bank' | 'finlife_top5_bank' | 'manual';
export type IndexBenchmarkSeries = 'kospi' | 'sp500_krw' | 'sp500_usd';
export type IndexBenchmarkYears = 3 | 5 | 10;

/** P16 비교 기준. 예금은 세전 금리(세후는 엔진이 계산), 지수는 과거 n년 연평균 상승률(비율)과 같은 기간 최대 하락폭 */
export type Benchmark =
  | { kind: 'deposit'; source: DepositBenchmarkSource; ratePre: number }
  | {
      kind: 'index';
      series: IndexBenchmarkSeries;
      years: IndexBenchmarkYears;
      rate: number;
      mdd: number | null;
      /** P17 A-1 'rolling5_median': rate = 이동 5년 연평균의 과거 중앙값(years는 5). 없으면 cagr[years] */
      basis?: 'rolling5_median';
    };

/** 지수 기준 민감도 행(같은 지수 3·5·10년 연평균) */
export interface IndexSensitivityRow {
  years: IndexBenchmarkYears;
  rate: number;
}

/** 지수 기준일 때 반영 안 됨으로 남기는 규칙(국내·해외 양도세는 지수에 따라 하나) */
export function stockRuleKeys(series: IndexBenchmarkSeries): string[] {
  return [
    series === 'kospi' ? 'tax.stock.domestic_capital_gains' : 'tax.stock.overseas_capital_gains',
    'tax.stock.dividend',
    'cost.stock.trading',
  ];
}

export interface OppLoan {
  kind: 'mortgage' | 'credit';
  label: string;
  principalMan: number;
  annualRate: number;
  termMonths: number;
  /** 원리금균등(기본, loan 엔진과 같은 형식). P15: 자금 구성 도우미에서 고른 대출은 상품 상환 방식(원금균등·만기일시)도 */
  repay: RepayKind;
}

export interface OpportunityInput {
  priceMan: number;
  loans: readonly OppLoan[];
  /** 보유기간(년, 1~30) */
  years: number;
  /** 예금 금리(세전, 연 비율). benchmark가 있으면 benchmark를 쓴다 */
  depositRatePre: number;
  /** P16 비교 기준. 없으면 { kind: 'deposit', ratePre: depositRatePre }와 같다 */
  benchmark?: Benchmark;
  /** P16 지수 기준 민감도 행(없으면 지금 기준 한 줄) */
  indexSensitivity?: readonly IndexSensitivityRow[];
  /** 연 보유세(재산세+종부세). null이면 반영하지 않음 */
  holdingTaxAnnualMan: number | null;
  /** 기타 연 비용. null이면 반영하지 않음 */
  otherCostAnnualMan: number | null;
  use: UseKind;
  /** 받는 보증금 D(실거주면 0으로 본다) */
  depositReceivedMan: number;
  /** 받는 월세 R(월세만, null이면 0으로 계산하고 손익분기 월세만 본다) */
  rentMonthlyMan: number | null;
  /**
   * P8 A-4: S09 부족액(따로 마련한다고 가정해 자기자본에 포함된 금액). 근거에 자기자본 구성을 나눠 적는 데만 쓴다.
   * 없으면 0
   */
  shortfallMan?: number;
}

export interface Excluded {
  key: string;
  label: string;
  reason: string;
}

export interface YearRow {
  t: number;
  pay: number;
  tax: number;
  other: number;
  rent: number;
  c_t: number;
  /** 예금 경로 연말 잔액 B_t = B_{t−1}(1+i) + c_t, B_0 = 자기자본 − D */
  deposit_path_balance: number;
}

export interface SensitivityCell {
  /** 예금: 세전 금리 / 지수: 그 기간 연평균 상승률 */
  ratePre: number;
  /** P16 지수 기준일 때 연평균을 낸 기간(년) */
  periodYears?: IndexBenchmarkYears;
  years: number;
  /** 손익분기 매도가가 0 이하면 null */
  g: number | null;
}

export interface OpportunityValue {
  /** P16 계산에 쓴 비교 기준 */
  benchmark: Benchmark;
  /** 예금: 세전 금리 / 지수: 연평균 상승률 */
  i_pre: number;
  /** 예금: 세후 금리 / 지수: 연평균 상승률(세후 조정 없음) */
  i_after: number;
  equity: number;
  acq_cost: number;
  loan_total: number;
  sell_cost_rate: number;
  W: number;
  bal_N: number;
  P_N_star: number;
  /** 손익분기 매도가가 0 이하(받는 보증금이 아주 큰 경우 등)면 null — 상승률을 만들지 않는다 */
  g: number | null;
  g_total: number | null;
  /** 월세일 때만. 0 미만이면 0으로 자르고 r_star_clamped */
  R_star: number | null;
  r_star_clamped: boolean;
  yearly: YearRow[];
  sensitivity: SensitivityCell[];
  excluded: Excluded[];
}

/**
 * 손익분기 월세 R*: W(R) = W0 − 12R·A(A = Σ(1+i)^(N−t))와 집값이 그대로일 때 매입 경로
 * price(1−s) − Bal − D가 같아지는 R. 음수면 0으로 자르고 clamped(상승 없이도 같아짐).
 */
export function breakEvenRent(x: {
  W0: number;
  annuity: number;
  price: number;
  s: number;
  bal: number;
  D: number;
}): { value: number; raw: number; clamped: boolean } {
  const raw = (x.W0 - x.price * (1 - x.s) + x.bal + x.D) / (12 * x.annuity);
  return { value: Math.max(0, raw), raw, clamped: raw < 0 };
}

/** 필요 연 상승률 (P* ÷ 매입가)^(1/N) − 1. P*나 매입가가 0 이하면 null */
export function requiredGrowth(Pstar: number, price: number, years: number): number | null {
  if (!(Pstar > 0) || !(price > 0)) return null;
  return Math.pow(Pstar / price, 1 / years) - 1;
}

export const SENSITIVITY_YEARS = [3, 5, 10] as const;
export const SENSITIVITY_DELTAS = [-0.01, 0, 0.01] as const;

interface Core {
  W: number;
  W0: number;
  annuity: number;
  bal: number;
  yearly: YearRow[];
}

/** 대출 연도별 상환액 합계와 N년 말 잔액 */
export function loanCashflows(
  loans: readonly OppLoan[],
  years: number,
): { pay: number[]; balance: number } {
  const months = years * 12;
  const pay = Array.from({ length: years }, () => 0);
  let balance = 0;
  for (const l of loans) {
    if (!(l.principalMan > 0)) continue;
    const s = repaymentSchedule(l.repay, l.principalMan, l.annualRate, l.termMonths, months);
    s.forEach((m, k) => (pay[Math.floor(k / 12)]! += m.payment));
    balance += s[months - 1]?.balance ?? 0;
  }
  return { pay, balance };
}

function core(
  x: OpportunityInput,
  equity: number,
  i: number,
  years: number,
  rentMonthly: number,
): Core {
  const { pay, balance } = loanCashflows(x.loans, years);
  const tax = x.holdingTaxAnnualMan ?? 0;
  const other = x.otherCostAnnualMan ?? 0;
  const D = x.use === 'live' ? 0 : x.depositReceivedMan;
  let B = equity - D;
  let W0 = equity - D;
  let annuity = 0;
  const yearly: YearRow[] = [];
  for (let t = 1; t <= years; t++) {
    const rent = 12 * rentMonthly;
    const c = pay[t - 1]! + tax + other - rent;
    B = B * (1 + i) + c;
    W0 = W0 * (1 + i) + pay[t - 1]! + tax + other;
    annuity = annuity * (1 + i) + 1;
    yearly.push({ t, pay: pay[t - 1]!, tax, other, rent, c_t: c, deposit_path_balance: B });
  }
  return { W: B, W0, annuity, bal: balance, yearly };
}

const pp = (r: number) => `${(Math.round(r * 10000) / 100).toFixed(2)}%`;

function readRatioOrExclude(
  t: TraceBuilder,
  key: string,
  excluded: Excluded[],
  reason: string,
): number {
  const { rule, value } = t.ratioOrNull(key);
  if (value === null) {
    excluded.push({ key, label: rule.label, reason });
    return 0;
  }
  return value;
}

export function opportunityCost(
  x: OpportunityInput,
  rules: readonly Rule[],
  asOf: string,
): Result<OpportunityValue> {
  return run(rules, asOf, (t) => {
    const bm: Benchmark = x.benchmark ?? {
      kind: 'deposit',
      source: 'manual',
      ratePre: x.depositRatePre,
    };
    const isIndex = bm.kind === 'index';
    // 지수는 이자소득세를 쓰지 않는다(규칙을 읽지 않음 → 이자소득세율이 없어도 계산)
    const taxRate = isIndex ? 0 : t.ratio('tax.interest_income.rate');
    const excluded: Excluded[] = [];
    // 취득 부대비용: 확인된 규칙만(지금은 모두 null → 0)
    const acqRate =
      readRatioOrExclude(t, 'tax.acquisition.rate', excluded, '규칙 확인 전이라 0으로 계산') +
      readRatioOrExclude(t, 'cost.purchase_brokerage.rate', excluded, '규칙 확인 전이라 0으로 계산');
    const s = readRatioOrExclude(
      t,
      'cost.sale_brokerage.rate',
      excluded,
      '규칙 확인 전이라 매도 비용 0으로 계산',
    );
    const cg = t.rule('tax.capital_gains');
    excluded.push({
      key: cg.rule_key,
      label: cg.label,
      reason: cg.note || '이번 범위에서 계산하지 않음',
    });
    if (x.holdingTaxAnnualMan === null) {
      const h = t.rule('tax.holding');
      excluded.push({ key: h.rule_key, label: h.label, reason: '입력하지 않아 반영 안 함' });
    }
    if (x.otherCostAnnualMan === null)
      excluded.push({
        key: 'input.other_cost',
        label: '기타 연 비용',
        reason: '입력하지 않아 반영 안 함',
      });

    const price = Math.max(0, x.priceMan);
    const acq = price * acqRate;
    const loanTotal = x.loans.reduce((a, l) => a + Math.max(0, l.principalMan), 0);
    const equity = price + acq - loanTotal;
    const years = Math.max(1, Math.round(x.years));
    const ratePre = bm.kind === 'index' ? bm.rate : Math.max(0, bm.ratePre);
    const i = bm.kind === 'index' ? bm.rate : ratePre * (1 - taxRate);
    if (bm.kind === 'index') {
      for (const k of stockRuleKeys(bm.series)) {
        const r = t.rule(k);
        excluded.push({
          key: k,
          label: r.label,
          reason: `주식 세금·수수료(반영 안 됨) — ${r.note || '확인 전'}`,
        });
      }
      if (bm.rate < 0)
        t.warn(
          'benchmark_negative',
          `비교 기준 연평균 상승률이 음수(${pp(bm.rate)})라 그대로 계산했어요. 필요 연 상승률이 음수일 수 있어요`,
        );
    }
    const D = x.use === 'live' ? 0 : Math.max(0, x.depositReceivedMan);
    const Ruser = x.use === 'wolse' ? Math.max(0, x.rentMonthlyMan ?? 0) : 0;

    if (D > equity)
      t.warn(
        'equity_negative',
        `받는 보증금(${man(D)})이 자기자본(${man(equity)})보다 커서 예금 경로 시작 금액이 음수예요`,
      );
    for (const l of x.loans)
      if (l.principalMan > 0 && l.termMonths < years * 12)
        t.warn(
          'loan_term_shorter_than_N',
          `${l.label} 만기(${l.termMonths}개월)가 보유기간보다 짧아 중간에 다 갚는 것으로 계산했어요`,
        );
    if (x.use === 'wolse' && x.rentMonthlyMan === null)
      t.assume('rent', '월세', '입력하지 않아 0원으로 계산(손익분기 월세만 봄)');

    const c = core({ ...x, depositReceivedMan: D }, equity, i, years, Ruser);
    const W = c.W;
    const Pstar = (W + c.bal + D) / (1 - s);
    const g = requiredGrowth(Pstar, price, years);
    if (g === null)
      t.warn(
        'break_even_nonpositive',
        '손익분기 매도가가 0원 이하라 필요 상승률을 계산하지 않았어요(받는 보증금이 매입가에 비해 커요)',
      );

    let Rstar: number | null = null;
    let clamped = false;
    if (x.use === 'wolse') {
      const be = breakEvenRent({ W0: c.W0, annuity: c.annuity, price, s, bal: c.bal, D });
      Rstar = be.value;
      clamped = be.clamped;
    }

    const sensitivity: SensitivityCell[] = [];
    const cell = (rPre: number, rAfter: number, N: number, periodYears?: IndexBenchmarkYears) => {
      const cc = core({ ...x, depositReceivedMan: D }, equity, rAfter, N, Ruser);
      const P = (cc.W + cc.bal + D) / (1 - s);
      sensitivity.push({
        ratePre: rPre,
        years: N,
        g: requiredGrowth(P, price, N),
        ...(periodYears ? { periodYears } : {}),
      });
    };
    if (bm.kind === 'index') {
      const rows = x.indexSensitivity?.length
        ? x.indexSensitivity
        : [{ years: bm.years, rate: bm.rate }];
      for (const r of rows) for (const N of SENSITIVITY_YEARS) cell(r.rate, r.rate, N, r.years);
    } else {
      for (const d of SENSITIVITY_DELTAS) {
        const rp = Math.max(0, ratePre + d);
        for (const N of SENSITIVITY_YEARS) cell(rp, rp * (1 - taxRate), N);
      }
    }

    t.assume('years', '보유기간', `${years}년`);
    if (bm.kind === 'index')
      t.assume(
        'benchmark',
        '비교 기준(주가지수 과거 연평균)',
        `${INDEX_SERIES_NAME[bm.series]} ${bm.years}년 연평균 ${pp(bm.rate)}${bm.mdd !== null ? ` · 같은 기간 최대 하락 ${pp(bm.mdd)}` : ''} — 과거 기록이며 앞으로의 수익을 뜻하지 않음, 세금·수수료 반영 안 함`,
      );
    else t.assume('deposit_rate', '예금 금리(세전 → 세후)', `${pp(ratePre)} → ${pp(i)}`);
    t.assume(
      'equity',
      '자기자본',
      `${man(price)} + 취득 부대비용 ${man(acq)} − 대출 ${man(loanTotal)} = ${man(equity)}`,
    );
    // P8 A-4: 자기자본 구성(보유 자산 · 따로 마련하는 부족액 · 받은 보증금 차감)을 한 줄씩
    const short = Math.min(Math.max(0, x.shortfallMan ?? 0), Math.max(0, equity));
    t.assume('equity_own', '자기자본 중 보유 자산', man(equity - short));
    if (short > 0) t.assume('equity_shortfall', '자기자본 중 따로 마련(S09 부족액)', man(short));
    if (D > 0) {
      t.assume('deposit_received', '받는 보증금', man(D));
      t.assume(
        'equity_net_of_deposit',
        '받은 보증금 차감 → 필요한 내 돈(예금 경로 시작 금액)',
        `${man(equity)} − ${man(D)} = ${man(equity - D)}`,
      );
    }
    t.assume('timing', '현금 흐름 시점', '대출 상환·보유세·임대수입은 연말에 생긴다고 봄');

    return {
      value: {
        benchmark: bm,
        i_pre: ratePre,
        i_after: i,
        equity,
        acq_cost: acq,
        loan_total: loanTotal,
        sell_cost_rate: s,
        W,
        bal_N: c.bal,
        P_N_star: Pstar,
        g,
        g_total: g === null ? null : Pstar / price - 1,
        R_star: Rstar,
        r_star_clamped: clamped,
        yearly: c.yearly,
        sensitivity,
        excluded,
      },
      formula: `(예금 경로 ${man(W)} + ${years}년 뒤 대출 잔액 ${man(c.bal)}${D > 0 ? ` + 보증금 ${man(D)}` : ''}) ÷ (1 − ${pct(s)}) = ${man(Pstar)} → ${g === null ? '0 이하라 상승률 계산 안 함' : `(${man(Pstar)} ÷ ${man(price)})^(1/${years}) − 1 = ${pp(g)}`}`,
    };
  });
}

/** 지수 이름(근거 문구용). 화면 문구는 src/lib/benchmark.ts */
export const INDEX_SERIES_NAME: Record<IndexBenchmarkSeries, string> = {
  kospi: 'KOSPI',
  sp500_krw: 'S&P500(원화 환산)',
  sp500_usd: 'S&P500(달러 기준)',
};

/**
 * 같은 보증금 기준 환산 월세 = (전세 중앙값 − 보증금) × 전환율 ÷ 12(만 원, 반올림 전).
 * 보증금이 전세 중앙값 이상이면 0.
 */
export function convertedRent(
  jeonseMedianMan: number,
  depositMan: number,
  convRate: number,
): number {
  return (Math.max(0, jeonseMedianMan - depositMan) * convRate) / 12;
}
