/**
 * A03b F-4 관리비 사실(순수 함수) — K-apt 공동주택관리비(공용관리비·개별사용료·장기수선충당금) 월별 값 → `fee.*` 사실.
 * 사실 묶음 한 곳(build.ts buildComplexFacts)이 부른다(D283). 단지 공개 자료라 사용자 개인 돈 값이 아니다(D290, fact-ids money: complex_public).
 *
 * 규칙(지시 F-4):
 * - 값이 있는 달 0개 → 모든 관리비 사실 unknown(reason no_data, 또는 입력 missingReason). 1~5개월 → latest만, avg12는 unknown(too_few_months).
 *   6~11개월 → avg12는 partial(fee.months에 개월 수). 12개월 → ok.
 * - fee.as_of가 today보다 4개월 넘게 이전이면 값이 있는 관리비 사실은 모두 stale.
 * - 파생(㎡당·세대당)은 unitMode 'complex_total'일 때만 나눈다(원/㎡ 정수, 원/세대 100원 단위 반올림). 'per_m2'·'per_household'면 그 단위 그대로 해당 id에,
 *   'unknown'이면 파생값을 만들지 않는다(unit_unconfirmed). 나누는 값이 null·0이면 no_area·no_households.
 * - ㎡당이 0 이하이거나 강남구 중앙값(입력)의 5배를 넘으면 값은 그대로 두고 flags ['outlier'].
 * - 항목 값이 음수면 그 달 그 항목만 null(그 달은 개월 수에서 빼지 않음).
 */
import type { Fact, FactStatus, FactValue } from './types';

/** 공용관리비 항목 코드(17) — 사실 id 자리(fee.common.item.<코드>.avg12). 한국어 항목 이름·오퍼레이션은 scripts/complexes/kaptFeeOps.ts·docs/data/KAPT_FEE_API.md */
export const FEE_COMMON_ITEMS = ['labor', 'taxdue', 'vehicle', 'etc', 'office', 'clothing', 'training', 'cleaning', 'guard', 'disinfection', 'elevator', 'homenet', 'repairs', 'facility', 'safety', 'disaster', 'consign'] as const;
/** 개별사용료 항목 코드(10) */
export const FEE_INDIVIDUAL_ITEMS = ['heating', 'hot_water', 'gas', 'electricity', 'water', 'waste', 'rep_meeting', 'insurance', 'election', 'septic'] as const;

export type FeeUnitMode = 'complex_total' | 'per_m2' | 'per_household' | 'unknown';

export interface FeeMonth {
  /** YYYYMM */
  ym: string;
  common?: Record<string, number | null>;
  individual?: Record<string, number | null>;
  ltrf?: { accrual?: number | null; balance?: number | null; rate?: number | null };
}

export interface FeeFactsInput {
  months: FeeMonth[];
  householdCount: number | null;
  feeAreaM2: number | null;
  unitMode: FeeUnitMode;
  /** YYYY-MM-DD(빌드는 입력 자료 기준일 — 같은 입력이면 같은 결과) */
  today: string;
  /** 자료가 아예 없을 때 까닭(기본 no_data — 예: not_fetched·not_kapt) */
  missingReason?: string;
  /** 강남구 ㎡당 중앙값(이상치 표시용, 없으면 표시 안 함) */
  perM2Median?: number | null;
  source?: string;
}

export const FEE_SOURCE = 'K-apt 공동주택관리비(국토교통부 공용관리비·개별사용료·장기수선충당금)';
const STALE_MONTHS = 4;
/** 이상치 배수(강남구 중앙값의 몇 배를 넘으면 표시) — 표시 규칙 상수 */
export const FEE_OUTLIER_MULTIPLE = 5;

const clean = (v: number | null | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const sumOf = (r: Record<string, number | null> | undefined): number | null => {
  if (!r) return null;
  const xs = Object.values(r).map(clean).filter((x): x is number => x !== null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) : null;
};
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const ymLabel = (ym: string) => `${ym.slice(0, 4)}-${ym.slice(4, 6)}`;
const monthIndex = (y: number, m: number) => y * 12 + (m - 1);

/** today(YYYY-MM-DD)와 기준 월(YYYYMM) 사이 개월 수 */
export function monthsBetween(ym: string, today: string): number {
  return monthIndex(Number(today.slice(0, 4)), Number(today.slice(5, 7))) - monthIndex(Number(ym.slice(0, 4)), Number(ym.slice(4, 6)));
}

/** 평균 개월 수 → 상태(까닭) */
function avgStatus(n: number): { status: FactStatus; reason?: string } {
  if (n === 0) return { status: 'unknown', reason: 'no_data' };
  if (n < 6) return { status: 'unknown', reason: 'too_few_months' };
  if (n < 12) return { status: 'partial' };
  return { status: 'ok' };
}

export function buildFeeFacts(input: FeeFactsInput): Fact[] {
  const source = input.source ?? FEE_SOURCE;
  // 최근 12개월만(최근 월부터)
  const months = [...input.months].sort((a, b) => b.ym.localeCompare(a.ym)).slice(0, 12);
  const hasCommon = (m: FeeMonth) => sumOf(m.common) !== null;
  const hasIndiv = (m: FeeMonth) => sumOf(m.individual) !== null;
  const hasLtrf = (m: FeeMonth) => !!m.ltrf && [m.ltrf.accrual, m.ltrf.balance, m.ltrf.rate].some((x) => clean(x) !== null);
  const valued = months.filter((m) => hasCommon(m) || hasIndiv(m) || hasLtrf(m));
  const latest = valued[0] ?? null;
  const asOf = latest ? ymLabel(latest.ym) : null;
  const stale = latest !== null && monthsBetween(latest.ym, input.today) > STALE_MONTHS;
  const unitWon = input.unitMode === 'complex_total' ? '원/월(단지 합계)' : input.unitMode === 'unknown' ? '원/월(단위 확인 전)' : input.unitMode === 'per_m2' ? '원/㎡·월' : '원/세대·월';

  const out: Fact[] = [];
  const push = (id: string, value: FactValue, unit: string, st: { status: FactStatus; reason?: string }, flags?: string[]) => {
    const has = value !== null;
    const status: FactStatus = !has ? 'unknown' : stale && (st.status === 'ok' || st.status === 'partial') ? 'stale' : st.status;
    const reason = !has ? (st.reason ?? (latest ? 'no_data' : (input.missingReason ?? 'no_data'))) : status === 'partial' ? undefined : undefined;
    out.push({ id, value: has ? value : null, unit, source, as_of: has ? asOf : null, status, ...(reason ? { reason } : {}), ...(flags?.length ? { flags } : {}) });
  };
  const none = { status: 'unknown' as FactStatus, reason: latest ? 'no_data' : (input.missingReason ?? 'no_data') };

  // 기준 월·개월 수
  push('fee.as_of', asOf, 'YYYY-MM', latest ? { status: 'ok' } : none);
  push('fee.months', latest ? valued.length : null, '개월', latest ? { status: 'ok' } : none);

  // 공용관리비
  const cMonths = months.filter(hasCommon);
  const cLatest = latest && hasCommon(latest) ? sumOf(latest.common) : null;
  push('fee.common.latest', cLatest, unitWon, cLatest !== null ? { status: 'ok' } : none);
  const cAvgSt = avgStatus(cMonths.length);
  const cAvg = cAvgSt.status === 'unknown' ? null : Math.round(mean(cMonths.map((m) => sumOf(m.common)!)));
  push('fee.common.avg12', cAvg, unitWon, cAvg !== null ? cAvgSt : latest ? cAvgSt : none);
  if (latest) {
    for (const code of FEE_COMMON_ITEMS) {
      const xs = cMonths.map((m) => clean(m.common?.[code])).filter((x): x is number => x !== null);
      const st = avgStatus(xs.length);
      push(`fee.common.item.${code}.avg12`, st.status === 'unknown' ? null : Math.round(mean(xs)), unitWon, st);
    }
  }

  // 개별사용료
  const iMonths = months.filter(hasIndiv);
  const iLatest = latest && hasIndiv(latest) ? sumOf(latest.individual) : null;
  push('fee.individual.latest', iLatest, unitWon, iLatest !== null ? { status: 'ok' } : none);
  const iAvgSt = avgStatus(iMonths.length);
  push('fee.individual.avg12', iAvgSt.status === 'unknown' ? null : Math.round(mean(iMonths.map((m) => sumOf(m.individual)!))), unitWon, latest ? iAvgSt : none);
  if (latest) {
    for (const code of FEE_INDIVIDUAL_ITEMS) {
      const xs = iMonths.map((m) => clean(m.individual?.[code])).filter((x): x is number => x !== null);
      const st = avgStatus(xs.length);
      push(`fee.individual.item.${code}.avg12`, st.status === 'unknown' ? null : Math.round(mean(xs)), unitWon, st);
    }
  }

  // 장기수선충당금(가장 최근 값이 있는 달)
  const lMonth = months.find(hasLtrf) ?? null;
  const lv = (k: 'accrual' | 'balance' | 'rate') => (lMonth ? clean(lMonth.ltrf?.[k]) : null);
  push('fee.ltrf.monthly_accrual', lv('accrual'), unitWon, latest ? { status: 'ok', reason: 'no_data' } : none);
  push('fee.ltrf.balance', lv('balance'), input.unitMode === 'complex_total' ? '원(단지 합계)' : '원(단위 확인 전)', latest ? { status: 'ok', reason: 'no_data' } : none);
  push('fee.ltrf.rate', lv('rate'), '%', latest ? { status: 'ok', reason: 'no_data' } : none);

  // 파생: ㎡당·세대당(공용관리비 평균 기준)
  const derived = (kind: 'per_m2' | 'per_household'): { v: number | null; st: { status: FactStatus; reason?: string } } => {
    if (!latest) return { v: null, st: none };
    if (input.unitMode === 'unknown') return { v: null, st: { status: 'unknown', reason: 'unit_unconfirmed' } };
    if (cAvg === null) return { v: null, st: cAvgSt };
    if (input.unitMode === kind) return { v: cAvg, st: cAvgSt };
    if (input.unitMode !== 'complex_total') return { v: null, st: { status: 'unknown', reason: 'unit_other' } };
    if (kind === 'per_m2') {
      if (!input.feeAreaM2) return { v: null, st: { status: 'unknown', reason: 'no_area' } };
      return { v: Math.round(cAvg / input.feeAreaM2), st: cAvgSt };
    }
    if (!input.householdCount) return { v: null, st: { status: 'unknown', reason: 'no_households' } };
    return { v: Math.round(cAvg / input.householdCount / 100) * 100, st: cAvgSt };
  };
  const pm = derived('per_m2');
  const med = input.perM2Median ?? null;
  const outlier = pm.v !== null && (pm.v <= 0 || (med !== null && med > 0 && pm.v > med * FEE_OUTLIER_MULTIPLE));
  push('fee.per_m2', pm.v, '원/㎡·월', pm.st, outlier ? ['outlier'] : undefined);
  const ph = derived('per_household');
  push('fee.per_household', ph.v, '원/세대·월', ph.st);
  return out;
}
