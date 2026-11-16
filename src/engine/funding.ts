/**
 * P9 B-3 받는 보증금(전세·월세)을 반영한 자금 계획. 순수 함수(React·fetch·Date 없음). 금액은 만 원.
 *
 * 원칙(CLAUDE.md 1-1 P9):
 *   - 받는 보증금은 매입에 쓸 수 있는 돈이지만 돌려줘야 하는 돈이다(화면에서 함께 말한다).
 *   - 전세를 놓은 상태의 담보대출 조건(loan.with_tenant_deposit)은 확인 전이라 기본 대출 0.
 *     사용자가 직접 넣은 추가 대출만 더하고 warning loan_rule_unverified.
 *   - 취득 부대비용 비율(tax.acquisition.rate 등)이 null이면 0으로 두고 excluded에 남긴다.
 *   - 기존 fundingModel(S09 실거주 최대 매입가)은 바꾸지 않는다. 여기 값은 보조 표시용.
 *
 * 식:
 *   maxPrice × (1 + acqCostRate) = equity + depositReceived + extraLoan
 *   → maxPrice = (equity + depositReceived + extraLoan) ÷ (1 + acqCostRate)
 *   필요한 내 돈 = price × (1 + acqCostRate) − depositReceived − extraLoan (음수면 0, deposit_exceeds_price)
 *
 * 손계산 검산: equity 100,000 / 보증금 50,000 / 취득비용 0 → maxPrice 150,000,
 *              fundsNeeded(150,000) = 150,000 − 50,000 = 100,000 (= equity)
 */
import { noteRuleUse } from './ruleSpy';
import type { Rule } from '../data/types';
import type { RentCompareRow } from '../data/rentCompare';
import { adjustedJeonse, adjustedJeonseRange, type JeonseRowLike } from './rentAdjust';
import { getRule } from './rules';
import { man } from './trace';
import type { Calc, Trace, TraceWarning } from './types';

export interface FundingExcluded {
  key: string;
  label: string;
  reason: string;
}

export interface DepositFundingInput {
  equity: number;
  /** 취득 부대비용 비율(0.01 = 1%). null이면 규칙 미확인 → 0으로 두고 excluded */
  acqCostRate: number | null;
  depositReceived: number;
  /** 사용자가 직접 넣은 추가 대출(규칙 미확인). 0이면 대출 없이 */
  extraLoanMan: number;
}

export interface MaxPriceWithDeposit {
  maxPrice: number;
  breakdown: { equity: number; deposit: number; extraLoan: number; acqCost: number };
  excluded: FundingExcluded[];
  warnings: TraceWarning[];
}

export interface FundsNeeded {
  fundsNeeded: number;
  breakdown: { price: number; acqCost: number; deposit: number; extraLoan: number };
  excluded: FundingExcluded[];
  warnings: TraceWarning[];
}

const ACQ_EXCLUDED: FundingExcluded = {
  key: 'acq_cost',
  label: '취득 부대비용(규칙 확인 전)',
  reason: '취득세·매수 중개보수 규칙 값이 확인 전이라 0으로 계산',
};
const LOAN_WARN: TraceWarning = {
  code: 'loan_rule_unverified',
  message:
    '전세·월세를 놓은 상태의 대출 조건(loan.with_tenant_deposit)은 확인하지 못했어요. 직접 넣은 추가 대출을 그대로 더했어요',
  source: 'loan.with_tenant_deposit',
};

function prep(x: { acqCostRate: number | null; extraLoanMan: number }) {
  const excluded: FundingExcluded[] = [];
  const warnings: TraceWarning[] = [];
  const rate = x.acqCostRate === null ? 0 : Math.max(0, x.acqCostRate);
  if (x.acqCostRate === null) excluded.push(ACQ_EXCLUDED);
  const extra = Math.max(0, x.extraLoanMan);
  if (extra > 0) warnings.push(LOAN_WARN);
  return { rate, extra, excluded, warnings };
}

const tr = (formula: string, warnings: TraceWarning[], excluded: FundingExcluded[]): Trace => ({
  formula,
  rules: [],
  assumptions: excluded.map((e) => ({ key: e.key, label: e.label, value: e.reason })),
  warnings,
});

export function maxPriceWithDeposit(x: DepositFundingInput): Calc<MaxPriceWithDeposit> {
  const { rate, extra, excluded, warnings } = prep(x);
  const equity = Math.max(0, x.equity);
  const deposit = Math.max(0, x.depositReceived);
  const maxPrice = (equity + deposit + extra) / (1 + rate);
  return {
    value: {
      maxPrice,
      breakdown: { equity, deposit, extraLoan: extra, acqCost: maxPrice * rate },
      excluded,
      warnings,
    },
    trace: tr(
      `(보유 자산 ${man(equity)} + 받을 보증금 ${man(deposit)}${extra > 0 ? ` + 추가 대출 ${man(extra)}` : ''}) ÷ (1 + 취득 부대비용 ${(rate * 100).toFixed(2)}%) = ${man(maxPrice)}`,
      warnings,
      excluded,
    ),
  };
}

export function fundsNeeded(x: {
  price: number;
  acqCostRate: number | null;
  depositReceived: number;
  extraLoanMan: number;
}): Calc<FundsNeeded> {
  const { rate, extra, excluded, warnings } = prep(x);
  const price = Math.max(0, x.price);
  const deposit = Math.max(0, x.depositReceived);
  const acq = price * rate;
  const raw = price + acq - deposit - extra;
  if (raw < 0)
    warnings.push({
      code: 'deposit_exceeds_price',
      message: `받을 보증금${extra > 0 ? '과 추가 대출' : ''}이 매입가와 취득비용보다 커서 필요한 내 돈을 0으로 두었어요`,
    });
  const value = Math.max(0, raw);
  return {
    value: {
      fundsNeeded: value,
      breakdown: { price, acqCost: acq, deposit, extraLoan: extra },
      excluded,
      warnings,
    },
    trace: tr(
      `매입가 ${man(price)} + 취득비용 ${rate === 0 && x.acqCostRate === null ? '반영 안 됨' : man(acq)} − 받을 보증금 ${man(deposit)}${extra > 0 ? ` − 추가 대출 ${man(extra)}` : ''} = ${man(value)}`,
      warnings,
      excluded,
    ),
  };
}

export type DepositMode = 'live' | 'jeonse' | 'wolse';
export type DepositBasis = 'row_jeonse' | 'user_input' | 'row_wolse' | 'none';

/**
 * 단지×평형대 행의 받을 보증금 D.
 *   jeonse: 행의 신규 전세. targetAreaM2를 주면 P10 A-2 면적 보정값(㎡당 시점 보정 중앙값 × 대상 면적,
 *           없으면 보정 전 중앙값), 주지 않으면 보정 전 중앙값(없으면 null)
 *   wolse: 사용자가 넣은 보증금 → 행의 신규 월세 보증금 중앙값 → null
 *   live: 0
 */
export function depositForRow(
  row:
    | (Pick<RentCompareRow, 'jeonse_median_man' | 'wolse_deposit_median_man'> &
        Partial<JeonseRowLike>)
    | null
    | undefined,
  mode: DepositMode,
  userDeposit?: number | null,
  targetAreaM2?: number | null,
): { deposit: number | null; deposit_basis: DepositBasis } {
  if (mode === 'live') return { deposit: 0, deposit_basis: 'none' };
  if (mode === 'jeonse') {
    const v =
      targetAreaM2 !== undefined && targetAreaM2 !== null && row
        ? adjustedJeonse(fullJeonse(row), targetAreaM2).value_man
        : (row?.jeonse_median_man ?? null);
    return v === null
      ? { deposit: null, deposit_basis: 'none' }
      : { deposit: v, deposit_basis: 'row_jeonse' };
  }
  if (userDeposit !== undefined && userDeposit !== null)
    return { deposit: userDeposit, deposit_basis: 'user_input' };
  const w = row?.wolse_deposit_median_man ?? null;
  return w === null
    ? { deposit: null, deposit_basis: 'none' }
    : { deposit: w, deposit_basis: 'row_wolse' };
}

const fullJeonse = (row: Partial<JeonseRowLike> & Pick<RentCompareRow, 'jeonse_median_man'>) => ({
  jeonse_median_man: row.jeonse_median_man,
  jeonse_area_median_m2: row.jeonse_area_median_m2 ?? null,
  jeonse_p25_man: row.jeonse_p25_man ?? null,
  jeonse_p75_man: row.jeonse_p75_man ?? null,
  jeonse_per_m2_median: row.jeonse_per_m2_median ?? null,
  jeonse_per_m2_p25: row.jeonse_per_m2_p25 ?? null,
  jeonse_per_m2_p75: row.jeonse_per_m2_p75 ?? null,
});

export interface Range3 {
  low: number;
  mid: number;
  high: number;
}

/**
 * P10 A-3 받을 보증금 범위. 전세: ㎡당 25·75% 분위 × 대상 면적(면적 보정), 월세·직접 입력: 하한 = 상한 = 중심.
 */
export function depositRangeForRow(
  row: Parameters<typeof depositForRow>[0],
  mode: DepositMode,
  userDeposit: number | null | undefined,
  targetAreaM2: number,
): Range3 | null {
  if (mode === 'jeonse') {
    const r = row ? adjustedJeonseRange(fullJeonse(row), targetAreaM2) : null;
    return r ? { low: r.low, mid: r.mid, high: r.high } : null;
  }
  const d = depositForRow(row, mode, userDeposit, targetAreaM2).deposit;
  return d === null ? null : { low: d, mid: d, high: d };
}

/**
 * P10 A-3 필요한 내 돈 범위(대출 0):
 *   하한 = 추정 하한 × (1 + 취득비용) − 보증금 상한, 중심 = 추정 중심 × (1 + 취득비용) − 보증금 중심,
 *   상한 = 추정 상한 × (1 + 취득비용) − 보증금 하한. 0보다 작으면 0으로 자른다.
 */
export function fundsNeededRange(
  price: Range3,
  deposit: Range3,
  acqCostRate: number | null,
): Range3 {
  const f = (p: number, d: number) =>
    fundsNeeded({ price: p, acqCostRate, depositReceived: d, extraLoanMan: 0 }).value.fundsNeeded;
  return {
    low: f(price.low, deposit.high),
    mid: f(price.mid, deposit.mid),
    high: f(price.high, deposit.low),
  };
}

export const DEPOSIT_BASIS_TEXT: Record<DepositBasis, string> = {
  row_jeonse: '이 단지·평형대 신규 전세 중앙값',
  user_input: '직접 입력한 보증금',
  row_wolse: '이 단지·평형대 신규 월세 보증금 중앙값',
  none: '보증금 없음',
};

/**
 * 취득 부대비용 비율: tax.acquisition.rate + cost.purchase_brokerage.rate. 하나라도 null이면 null(지어내지 않음).
 */
export function acqCostRateFromRules(rules: readonly Rule[], asOf: string): number | null {
  let sum = 0;
  for (const k of ['tax.acquisition.rate', 'cost.purchase_brokerage.rate']) {
    const r = getRule(rules, k, asOf);
    if (r) noteRuleUse(r);
    if (!r || r.unit !== 'ratio' || r.value === null) return null;
    sum += r.value.ratio;
  }
  return sum;
}

/** B-1·B-6 '반영 안 된 항목'에 더하는 규칙 키 */
export const DEPOSIT_UNREFLECTED_RULES = [
  'loan.with_tenant_deposit',
  'cost.jeonse_guarantee',
  'tax.rental_income',
] as const;
