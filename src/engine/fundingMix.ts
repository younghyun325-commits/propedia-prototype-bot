/**
 * P15 자금 구성 도우미(S09 "대출을 얼마나 쓸까요?"). 순수 함수(React·fetch·Date 없음). 금액은 만 원.
 *
 * 검토 가격 하나에서 대출 합계를 0부터 최대(그 가격의 주담대 한도 + 신용대출 한도)까지 나란히 계산한다.
 * 하나를 고르지 않는다. 표시 표지는 사실만(대출 없음·최대 대출·보유 자산을 모두 쓰는 경우·지금 고른 대출),
 * 사용자가 넣은 조건(월 상환 상한·비상금)을 만족하는지만 참/거짓으로 붙인다.
 *
 * 새 공식을 만들지 않는다:
 *   - 상환 스케줄: finance.ts repaymentSchedule(원리금균등은 amortizationSchedule 그대로)
 *   - DSR: loan 엔진과 같은 방식(주담대 = 스트레스 금리·만기 원리금균등 연 상환, 신용 = assumption.credit.dsr_calc)
 *   - 필요 연 상승률: opportunity.ts opportunityCost
 *   - 대출 배정 순서: 주담대를 한도까지 먼저, 남는 액수를 신용대출(loan 엔진 fundingPlan과 같음)
 * 반올림하지 않는다(표시할 때만). 행의 대출액은 간격(1,000만 원 이상) 또는 100만 원 단위 한도 값이다.
 */
import type { Rule } from '../data/types';
import { annualPayment, ceilTo100, floorTo100, repaymentSchedule, type RepayKind } from './finance';
import {
  opportunityCost,
  type Benchmark,
  type IndexSensitivityRow,
  type OppLoan,
  type UseKind,
} from './opportunity';
import { man, pct, run, type TraceBuilder } from './trace';
import { isPending, type Result, type Tier, type Trace } from './types';

/** 행 간격 기본값(만 원)과 최대 행 수. 화면 표시 규칙이라 규제 값이 아니다 */
export const MIX_PARAMS = { STEP_MAN: 1_000, MAX_ROWS: 30, STEP_ROUND_MAN: 1_000 } as const;

export type MixPriceBasis = 'manual' | 's06' | 's09_max';

export interface MixLoanTerms {
  label: string;
  /** 실제 상환 금리(연 비율) */
  rate: number;
  termMonths: number;
  repay: RepayKind;
  /** DSR 한도를 정하는 금융권 */
  tier: Tier;
  /** P16 A-2 상품 공시 상환 방식을 어떻게 계산했는지(근거 한 줄) */
  repayNote?: string;
}

export interface MixMortgageTerms extends MixLoanTerms {
  /** DSR 계산 금리 = 기본 금리 + 스트레스 가산금리(loan 엔진 mortgageLimit의 stressRate) */
  stressRate: number;
}

export interface MixOpportunity {
  /** 예금 금리(세전, 연 비율) */
  depositRatePre: number;
  depositRateLabel: string;
  /** P16 비교 기준(없으면 예금 depositRatePre) */
  benchmark?: Benchmark;
  indexSensitivity?: readonly IndexSensitivityRow[];
  /** "KOSPI 5년 기준" / "예금 기준" */
  benchmarkName?: string;
  use: UseKind;
  /** 받을 보증금(실거주면 0). 전세·월세인데 입력이 없으면 null → 필요 상승률 null */
  depositReceivedMan: number | null;
  rentMonthlyMan: number | null;
  holdingTaxAnnualMan: number | null;
  otherCostAnnualMan: number | null;
  /** S10에서 정하지 않아 기본값(ECOS 예금 금리·보유 5년)을 쓴 항목 */
  defaultsUsed: string[];
}

export interface MixConditions {
  /** 월 상환은 n만 원까지 */
  maxMonthlyPayment?: number | null;
  /** 비상금 = 월 생활비 × 개월 */
  livingCostMonthly?: number | null;
  bufferMonths?: number | null;
}

export interface FundingMixInput {
  /** 검토 가격(만 원) */
  price: number;
  priceBasis: MixPriceBasis;
  /** 보유 자산(S02 자기자본) */
  assets: number;
  /** 세전 연소득 */
  income: number;
  /** 기존 대출 연 원리금(loan 엔진 existingAnnualDebtService.totalRaw, 반올림 전) */
  existingAnnualDebtPayment: number;
  /** S07·S08에서 고른(또는 함께 보기로 한) 대출의 조건. 없는 쪽은 쓰지 않는다 */
  products: { mortgage?: MixMortgageTerms; credit?: MixLoanTerms };
  /** 검토 가격에서의 한도(loan 엔진 fundingPlan) */
  limits: { mortgageMax: number; creditMax: number };
  holdingYears: number;
  /** null이면 필요 상승률을 계산하지 않는다 */
  opportunity: MixOpportunity | null;
  step?: number;
  conditions?: MixConditions | null;
  /** 지금 고른 대출(funding.chosen) */
  current?: { mortgage: number; credit: number } | null;
  /** 한도 계산(fundingPlan)의 trace. 경고(stress_factor_unverified 등)와 규칙을 함께 남긴다 */
  inherit?: readonly Trace[];
}

export interface GrowthNull {
  code: 'no_opportunity' | 'deposit_missing' | 'rule_not_ready' | 'break_even_nonpositive';
  message: string;
}

export interface MixRow {
  mortgage: number;
  credit: number;
  loanTotal: number;
  /** 검토 가격 × (1 + 취득 부대비용률) − 대출 합계 */
  equity: number;
  /** 보유 자산 − 자기자본(0 아래면 0) */
  cashLeft: number;
  /** 보유 자산으로 모자라는 금액(없으면 0) */
  shortfall: number;
  /** 첫 달 상환액 합계(만 원, 반올림 전) */
  monthlyPayment: number;
  /** 원금균등 대출이 있으면 보유기간 평균 월 상환액, 없으면 null */
  monthlyPaymentAvg: number | null;
  /** 첫 12개월 상환액 합계 */
  annualPayment: number;
  /** (기존 연 상환 + 새 대출 DSR 산정용 연 상환) ÷ 연소득. 소득 0이면 null */
  dsrRatio: number | null;
  /** 이 행에 적용되는 금융권 DSR 한도(신용대출이 있으면 신용 금융권, 없으면 주담대 금융권) */
  dsrCap: number;
  /** 월 상환액 × 12 ÷ 연소득(스트레스 없는 실제 상환). 소득 0이면 null */
  paymentToIncome: number | null;
  /** 보유기간 이자 합계 */
  interestOverHolding: number;
  /** 보유기간 말 대출 잔액 */
  balanceAtEnd: number;
  requiredGrowth: number | null;
  growthNull: GrowthNull | null;
  isZeroLoan: boolean;
  isMaxLoan: boolean;
  isAllAssets: boolean;
  isCurrent: boolean;
  /** 사용자 조건을 넣지 않았으면 null */
  meets: { payment: boolean | null; buffer: boolean | null } | null;
  /** 넣은 조건을 모두 만족(넣지 않았으면 null) */
  meetsAll: boolean | null;
}

export interface MixExcluded {
  key: string;
  label: string;
  reason: string;
}

/**
 * P16 A-1 조건 하나에 대해: 모든 행이 만족(all) / 일부 행만(some, 경계 행) / 만족하는 행 없음(none, 부족분이 가장 작은 행).
 * gap = 그 행이 조건에서 모자라는 만 원(월 상환은 넘는 금액, 비상금은 모자라는 금액). all·some이면 0
 */
export interface NearestRow {
  met: 'all' | 'some' | 'none';
  rowIndex: number;
  gap: number;
}

export interface FundingMixValue {
  rows: MixRow[];
  /** P16 A-1 조건을 넣었는데 모두 만족하는 행이 0개일 때만. 넣지 않은 조건은 없음 */
  nearest: { payment?: NearestRow; buffer?: NearestRow } | null;
  /** 실제 쓴 간격 */
  step: number;
  /** 요청 간격(30행을 넘어 늘렸으면 step과 다르다) */
  requestedStep: number;
  priceBasis: MixPriceBasis;
  price: number;
  acqCostRate: number;
  maxLoan: number;
  /** 보유 자산을 모두 쓰는 지점(대출 합계). 간격에 없어 따로 넣었으면 inserted */
  allAssetsPoint: { loanTotal: number; inserted: boolean } | null;
  /** 남겨 둘 비상금(조건을 넣었을 때) */
  buffer: number | null;
  excluded: MixExcluded[];
}

/** 대출 합계 목록: 0, step, 2·step, …, 마지막은 최대(간격에 안 맞아도). 30행을 넘으면 간격을 늘린다 */
export function loanSteps(maxLoan: number, step: number): { amounts: number[]; step: number } {
  const max = Math.max(0, maxLoan);
  let s = Math.max(1, step);
  const count = (x: number) => Math.floor(max / x) + 1 + (max % x === 0 ? 0 : 1);
  if (count(s) > MIX_PARAMS.MAX_ROWS) {
    const r = MIX_PARAMS.STEP_ROUND_MAN;
    s = Math.ceil(max / (MIX_PARAMS.MAX_ROWS - 1) / r) * r;
  }
  const amounts: number[] = [];
  for (let a = 0; a < max; a += s) amounts.push(a);
  amounts.push(max);
  return { amounts, step: s };
}

/** 주담대 먼저 한도까지, 남는 액수는 신용대출 */
export function splitLoan(
  total: number,
  mortgageMax: number,
): { mortgage: number; credit: number } {
  const mortgage = Math.min(Math.max(0, total), Math.max(0, mortgageMax));
  return { mortgage, credit: Math.max(0, total - mortgage) };
}

function readOrExclude(t: TraceBuilder, key: string, excluded: MixExcluded[]): number {
  const { rule, value } = t.ratioOrNull(key);
  if (value === null) {
    excluded.push({ key, label: rule.label, reason: '규칙 확인 전이라 0으로 계산' });
    return 0;
  }
  return value;
}

export function fundingMix(
  x: FundingMixInput,
  rules: readonly Rule[],
  asOf: string,
): Result<FundingMixValue> {
  return run(rules, asOf, (t) => {
    for (const tr of x.inherit ?? []) t.merge(tr);
    const excluded: MixExcluded[] = [];
    const acqRate =
      readOrExclude(t, 'tax.acquisition.rate', excluded) +
      readOrExclude(t, 'cost.purchase_brokerage.rate', excluded);
    if (excluded.length)
      t.warn(
        'acq_cost_unverified',
        `취득 부대비용(${excluded.map((e) => e.label).join('·')})은 규칙 확인 전이라 0으로 계산했어요`,
      );

    const price = Math.max(0, x.price);
    const need = price * (1 + acqRate);
    const pm = x.products.mortgage;
    const pc = x.products.credit;
    const mortgageMax = pm ? Math.max(0, x.limits.mortgageMax) : 0;
    const creditMax = pc ? Math.max(0, x.limits.creditMax) : 0;
    // 자기자본이 0보다 작은 행은 만들지 않는다
    const maxLoan = Math.min(mortgageMax + creditMax, floorTo100(need));
    const requestedStep = x.step ?? MIX_PARAMS.STEP_MAN;
    const steps = loanSteps(maxLoan, requestedStep);
    if (steps.step !== requestedStep)
      t.assume(
        'mix_step',
        '행 간격',
        `${MIX_PARAMS.MAX_ROWS}행을 넘어 ${man(requestedStep)} → ${man(steps.step)}으로 늘림`,
      );

    // 보유 자산을 모두 쓰는 지점: 대출 = 필요 금액 − 보유 자산(100만 원 단위 올림)
    const assets = Math.max(0, x.assets);
    const lStar = need - assets;
    let allAssetsPoint: FundingMixValue['allAssetsPoint'] = null;
    const amounts = [...steps.amounts];
    if (lStar >= -1e-9 && lStar <= maxLoan) {
      const at = Math.min(ceilTo100(lStar), maxLoan);
      const inserted = !amounts.includes(at);
      if (inserted) {
        amounts.push(at);
        amounts.sort((a, b) => a - b);
      }
      allAssetsPoint = { loanTotal: at, inserted };
    }

    // DSR 한도와 신용대출 DSR 계산 가정(loan 엔진과 같은 규칙)
    const capOf = (tier: Tier) => t.ratio(`dsr.cap.tier${tier}`);
    const creditDsr = pc ? t.assumption('assumption.credit.dsr_calc') : null;
    const capMortgage = capOf(pm?.tier ?? pc?.tier ?? 1);
    const capCredit = pc ? capOf(pc.tier) : capMortgage;

    const years = Math.max(1, Math.round(x.holdingYears));
    const horizon = years * 12;
    if (pc && pc.repay === 'bullet' && pc.termMonths <= horizon)
      t.warn(
        'credit_bullet_balloon',
        `만기일시 신용대출의 만기(${pc.termMonths}개월)가 보유기간(${years}년) 안이라 만기 달에 원금 전액을 갚는 것으로 계산했어요`,
      );

    const opp = x.opportunity;
    if (opp?.defaultsUsed.length)
      t.warn(
        'opportunity_defaults_used',
        `기회비용 설정 중 ${opp.defaultsUsed.join('·')}은(는) S10에서 정하지 않아 기본값으로 계산했어요`,
      );

    const c = x.conditions ?? null;
    const maxPay = c?.maxMonthlyPayment ?? null;
    const buffer =
      c?.livingCostMonthly !== undefined &&
      c?.livingCostMonthly !== null &&
      c?.bufferMonths !== undefined &&
      c?.bufferMonths !== null
        ? Math.max(0, c.livingCostMonthly) * Math.max(0, c.bufferMonths)
        : null;
    const anyCondition = maxPay !== null || buffer !== null;
    const income = Math.max(0, x.income);
    const existing = Math.max(0, x.existingAnnualDebtPayment);
    let dsrOver = false;

    const rows: MixRow[] = [];
    for (const total of amounts) {
      const { mortgage, credit } = pm
        ? splitLoan(total, mortgageMax)
        : { mortgage: 0, credit: total };
      const loans: OppLoan[] = [];
      if (pm && mortgage > 0)
        loans.push({
          kind: 'mortgage',
          label: pm.label,
          principalMan: mortgage,
          annualRate: pm.rate,
          termMonths: pm.termMonths,
          repay: pm.repay,
        });
      if (pc && credit > 0)
        loans.push({
          kind: 'credit',
          label: pc.label,
          principalMan: credit,
          annualRate: pc.rate,
          termMonths: pc.termMonths,
          repay: pc.repay,
        });

      let first = 0;
      let first12 = 0;
      let sumHolding = 0;
      let interest = 0;
      let balance = 0;
      let hasEqualPrincipal = false;
      for (const l of loans) {
        const s = repaymentSchedule(l.repay, l.principalMan, l.annualRate, l.termMonths, horizon);
        first += s[0]?.payment ?? 0;
        for (let k = 0; k < s.length; k++) {
          const p = s[k]!;
          if (k < 12) first12 += p.payment;
          sumHolding += p.payment;
          interest += p.interest;
        }
        balance += s[horizon - 1]?.balance ?? 0;
        if (l.repay === 'equal_principal') hasEqualPrincipal = true;
      }

      const dsrAnnual =
        existing +
        (pm && mortgage > 0 ? annualPayment(mortgage, pm.stressRate, pm.termMonths) : 0) +
        (creditDsr && credit > 0
          ? annualPayment(credit, creditDsr.rate, creditDsr.term_months)
          : 0);
      const dsrRatio = income > 0 ? dsrAnnual / income : null;
      const dsrCap = credit > 0 ? capCredit : capMortgage;
      if (total > 0 && dsrRatio !== null && dsrRatio > dsrCap + 1e-9) {
        dsrOver = true;
        continue;
      }

      const equity = need - total;
      const left = assets - equity;
      let requiredGrowth: number | null = null;
      let growthNull: GrowthNull | null = null;
      if (!opp) {
        growthNull = { code: 'no_opportunity', message: '기회비용 설정이 없어 계산하지 않았어요' };
      } else if (opp.use !== 'live' && opp.depositReceivedMan === null) {
        growthNull = {
          code: 'deposit_missing',
          message:
            opp.use === 'jeonse'
              ? '받을 전세 보증금(S10)을 넣으면 계산해요'
              : '월세 보증금(S10)을 넣으면 계산해요',
        };
      } else {
        const r = opportunityCost(
          {
            priceMan: price,
            loans,
            years,
            depositRatePre: opp.depositRatePre,
            ...(opp.benchmark ? { benchmark: opp.benchmark } : {}),
            ...(opp.indexSensitivity ? { indexSensitivity: opp.indexSensitivity } : {}),
            holdingTaxAnnualMan: opp.holdingTaxAnnualMan,
            otherCostAnnualMan: opp.otherCostAnnualMan,
            use: opp.use,
            depositReceivedMan: opp.depositReceivedMan ?? 0,
            rentMonthlyMan: opp.rentMonthlyMan,
            shortfallMan: Math.max(0, -left),
          },
          rules,
          asOf,
        );
        if (isPending(r)) {
          growthNull = { code: 'rule_not_ready', message: r.message };
        } else {
          // P20 A-1 행별 필요 상승률이 쓴 규칙(이자소득세율 등)을 도우미 trace에도 남긴다(숫자는 그대로)
          for (const tr of r.trace.rules) t.rule(tr.rule_key);
          requiredGrowth = r.value.g;
          if (r.value.g === null)
            growthNull = {
              code: 'break_even_nonpositive',
              message: '손익분기 매도가가 0원 이하라 계산하지 않았어요',
            };
          for (const e of r.value.excluded)
            if (!excluded.some((z) => z.key === e.key)) excluded.push(e);
        }
      }

      const cashLeft = Math.max(0, left);
      const monthly = first;
      const payOk = maxPay === null ? null : monthly <= maxPay + 1e-9;
      const bufOk = buffer === null ? null : left >= buffer - 1e-9;
      const meets = anyCondition ? { payment: payOk, buffer: bufOk } : null;
      const meetsAll = anyCondition ? payOk !== false && bufOk !== false : null;
      rows.push({
        mortgage,
        credit,
        loanTotal: total,
        equity,
        cashLeft,
        shortfall: Math.max(0, -left),
        monthlyPayment: monthly,
        monthlyPaymentAvg: hasEqualPrincipal ? sumHolding / horizon : null,
        annualPayment: first12,
        dsrRatio,
        dsrCap,
        paymentToIncome: income > 0 ? (monthly * 12) / income : null,
        interestOverHolding: interest,
        balanceAtEnd: balance,
        requiredGrowth,
        growthNull,
        isZeroLoan: total === 0,
        isMaxLoan: total === maxLoan,
        isAllAssets: allAssetsPoint?.loanTotal === total,
        isCurrent: !!x.current && x.current.mortgage === mortgage && x.current.credit === credit,
        meets,
        meetsAll,
      });
    }
    if (dsrOver)
      t.warn(
        'dsr_cap_exceeded',
        'DSR 한도를 넘는 행이 생겨 표에서 뺐어요(한도 계산을 확인해 주세요)',
      );

    t.assume('mix_price', '검토 가격', `${man(price)} (${BASIS_TEXT[x.priceBasis]})`);
    t.assume('mix_order', '대출 배정', '주택담보대출을 한도까지 먼저, 남는 액수를 신용대출로');
    t.assume('mix_years', '보유기간', `${years}년`);
    if (opp && opp.benchmark?.kind === 'index')
      t.assume(
        'mix_benchmark',
        '비교 기준(주가지수 과거 연평균)',
        `${opp.benchmarkName ?? ''} ${pct(opp.benchmark.rate)} — 과거 기록이며 앞으로의 수익을 뜻하지 않음`,
      );
    else if (opp)
      t.assume(
        'mix_deposit_rate',
        '예금 금리(세전)',
        `${opp.depositRateLabel} ${pct(opp.depositRatePre)}`,
      );
    if (pm?.repayNote) t.assume('mix_repay_mortgage', '주택담보대출 상환 방식', pm.repayNote);
    if (pc?.repayNote) t.assume('mix_repay_credit', '신용대출 상환 방식', pc.repayNote);
    const nearest = anyCondition ? nearestRows(rows, maxPay, buffer) : null;
    if (buffer !== null) t.assume('mix_buffer', '남겨 둘 비상금', man(buffer));

    return {
      value: {
        rows,
        nearest,
        step: steps.step,
        requestedStep,
        priceBasis: x.priceBasis,
        price,
        acqCostRate: acqRate,
        maxLoan,
        allAssetsPoint,
        buffer,
        excluded,
      },
      formula: `대출 0 ~ ${man(maxLoan)}(주담대 ${man(mortgageMax)} + 신용대출 ${man(creditMax)}${
        maxLoan < mortgageMax + creditMax ? `, 검토 가격 ${man(floorTo100(need))}까지` : ''
      }) · ${man(steps.step)} 간격 · 자기자본 = ${man(price)} × (1 + ${pct(acqRate)}) − 대출`,
    };
  });
}

/** P16 A-1 만족하는 행이 0개일 때 조건별 가장 가까운 행(순수). 하나라도 모두 만족하는 행이 있으면 null */
export function nearestRows(
  rows: readonly MixRow[],
  maxPay: number | null,
  buffer: number | null,
): FundingMixValue['nearest'] {
  if (!rows.length || rows.some((r) => r.meetsAll === true)) return null;
  const pick = (
    gapOf: (r: MixRow) => number,
    ok: (r: MixRow) => boolean,
    boundaryMax: boolean,
  ): NearestRow => {
    const okIdx = rows.flatMap((r, i) => (ok(r) ? [i] : []));
    if (okIdx.length === rows.length) return { met: 'all', rowIndex: 0, gap: 0 };
    if (okIdx.length) {
      // 경계: 월 상환은 만족하는 행 중 대출이 가장 큰 행, 비상금은 대출이 가장 작은 행
      const idx = okIdx.reduce((a, b) =>
        boundaryMax
          ? rows[b]!.loanTotal > rows[a]!.loanTotal
            ? b
            : a
          : rows[b]!.loanTotal < rows[a]!.loanTotal
            ? b
            : a,
      );
      return { met: 'some', rowIndex: idx, gap: 0 };
    }
    let best = 0;
    rows.forEach((r, i) => {
      if (gapOf(r) < gapOf(rows[best]!)) best = i;
    });
    return { met: 'none', rowIndex: best, gap: gapOf(rows[best]!) };
  };
  const out: NonNullable<FundingMixValue['nearest']> = {};
  if (maxPay !== null)
    out.payment = pick(
      (r) => r.monthlyPayment - maxPay,
      (r) => r.meets?.payment === true,
      true,
    );
  if (buffer !== null)
    out.buffer = pick(
      (r) => buffer - (r.cashLeft - r.shortfall),
      (r) => r.meets?.buffer === true,
      false,
    );
  return out;
}

export const BASIS_TEXT: Record<MixPriceBasis, string> = {
  manual: '직접 입력',
  s06: '주택 시세 입력값',
  s09_max: '최대 매입가',
};
