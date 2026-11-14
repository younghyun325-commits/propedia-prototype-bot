/**
 * P6·P6.1 아파트 추정 시세 — 빌드 스크립트(scripts/estimate/)와 화면이 같이 쓰는 순수 함수.
 *   - 월 계산, 층 구간(F1~F5), 공시가격 층 조회(B_j), 방법 선택(M1b-same → M1a-same → M1b-dong → M1a-ext → M2),
 *     사례 분산·신뢰도, 범위 보정(검증 구간 오차 10%·90% 분위), 단위 추정(estimateUnit, Calc 형식).
 * React·fetch·Date에 의존하지 않는다. 반올림은 finance.ts(roundTo100)에서 마지막 표시값에만 한다.
 * 결과는 "추정 시세 범위"와 "신뢰도"다. 감정·평가 결과가 아니다.
 */
import type {
  Comp,
  EstimateRow,
  EstimatesFile,
  FloorBand,
  FloorEffects,
  Grade,
  Method,
  OfficialSummaryRow,
  RangeCalibration,
  RScope,
  Triple,
} from '../data/estimates';
import { formatManWon } from '../data/format';
import { areaBand, type AreaBand } from './areaBand';
import { roundTo100 } from './finance';
import { halfLifeWeight, monthsBetween, quantile, weightedMedian, weightedQuantile } from './stats';
import type { Calc, Trace, TraceAssumption, TraceRule, TraceWarning } from './types';

export { median, quantile, weightedMedian, weightedQuantile } from './stats';

/** 방법 매개변수(규제 값이 아니라 추정 방법의 설정). 결과 파일 params에도 그대로 남긴다 */
export const PARAMS = {
  /** 지수: 셀 안 거래가 이 수 이상인 셀만 */
  MIN_CELL_TRADES: 2,
  /** 지수: 이 건수 미만인 달은 provisional, 기준월은 이 건수 이상인 가장 최근 달 */
  PROVISIONAL_MIN_N: 30,
  /** 지수 반복법 수렴 기준(로그 효과 최대 변화)과 최대 반복 수 */
  INDEX_TOL: 1e-9,
  INDEX_MAX_ITER: 2000,
  /** 법정동 3년 변동률: 그 동 거래가 이 수 미만이면 null */
  DONG_MIN_N: 150,
  /** 이상치: 셀 중앙값 대비 ±35% 밖 */
  OUTLIER_BAND: 0.35,
  /** B_j: 같은 층이 없으면 ±2층 */
  FLOOR_WINDOW: 2,
  /** 최근 기간(개월) */
  RECENT_MONTHS: 12,
  EXT_MONTHS: 36,
  /** 방법별 최소 사례 수(실제 건수로 판단, 가중과 무관) */
  MIN_SAME: 3,
  MIN_DONG: 5,
  /** M1b-dong: 건축연도 차이 */
  DONG_BUILD_YEAR_WINDOW: 5,
  /** M2만 있을 때 범위 ±15% */
  M2_RANGE: 0.15,
  /** 신뢰도: 사례 분산 = (사례 75% 분위 − 25% 분위) ÷ 중심 */
  GRADE_A_MIN_N: 5,
  GRADE_A_MAX_DISPERSION: 0.1,
  GRADE_B_MIN_N: 3,
  GRADE_B_MAX_DISPERSION: 0.2,
  /** 교차검증 차이율 절댓값이 이보다 크면 한 등급 내림 */
  CROSS_CHECK_DOWNGRADE: 0.3,
  /** P6.1 층: 상대층 경계(F3 < 0.4 ≤ F4 < 0.8 ≤ F5) */
  FLOOR_REL_LOW: 0.4,
  FLOOR_REL_HIGH: 0.8,
  /** P6.1 층: K-apt 최고층이 없을 때 단지 거래 최대 층을 쓰려면 이 건수 이상 */
  FLOOR_MIN_TRADES: 5,
  /** P6.1 범위 보정: 검증 오차 분위(약 80% 구간), 등급별 최소 건수(미만이면 아래 등급과 합침) */
  RANGE_Q_LOW: 0.1,
  RANGE_Q_HIGH: 0.9,
  RANGE_CAL_MIN_N: 40,
  /** P6.1 설정 선택: 검증 중앙 절대오차율 차이가 이 안이면 더 단순한 설정 */
  SELECT_TIE: 0.002,
  /** P6.1 구간: 최종 평가·검증 개월 수(확정월 기준으로 자동으로 밀린다) */
  EVAL_MONTHS: 3,
  VALID_MONTHS: 3,
} as const;

/** P6.1 후보 설정(층 보정 × 최근 가중 반감기). 검증 구간 성적으로 하나를 고른다 */
export interface EstimateConfig {
  floor: boolean;
  /** 최근 거래 가중 반감기(개월). null = 가중 없음 */
  halfLife: number | null;
}

/** 단순한 순서(앞일수록 단순): 층 보정 끔 > 켬, 가중 없음 > 12개월 > 6개월 */
export const CONFIG_CANDIDATES: readonly EstimateConfig[] = [
  { floor: false, halfLife: null },
  { floor: false, halfLife: 12 },
  { floor: false, halfLife: 6 },
  { floor: true, halfLife: null },
  { floor: true, halfLife: 12 },
  { floor: true, halfLife: 6 },
];

export const DEFAULT_CONFIG: EstimateConfig = { floor: false, halfLife: null };

export function configLabel(c: EstimateConfig): string {
  return `층 보정 ${c.floor ? '켬' : '끔'} · ${c.halfLife === null ? '가중 없음' : `반감기 ${c.halfLife}개월`}`;
}

/**
 * 검증 성적으로 설정 고르기: 중앙 절대오차율이 가장 낮은 값에서 SELECT_TIE 안이면 더 단순한 쪽.
 * scores는 CONFIG_CANDIDATES와 같은 순서(단순한 순). null(평가 불가)은 건너뛴다.
 */
export function chooseConfig(scores: readonly (number | null)[]): number {
  const valid = scores
    .map((s, i) => ({ s, i }))
    .filter((x): x is { s: number; i: number } => x.s !== null);
  if (!valid.length) return 0;
  const best = Math.min(...valid.map((x) => x.s));
  return valid.find((x) => x.s - best <= PARAMS.SELECT_TIE + 1e-12)!.i;
}

// ── 월 ───────────────────────────────────────────────────────

/** 'YYYY-MM' + k개월 */
export function addMonths(month: string, k: number): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1 + k;
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, '0')}`;
}

/** from부터 to까지 달 목록(포함) */
export function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** 전용면적 ±1.5㎡ 묶음(3㎡ 폭 구간의 가운데 값). 공시가격 요약과 같은 함수 */
export function areaBucket(area: number): number {
  return Math.round(area / 3) * 3;
}

/** 2026-10 → "2026년 10월" */
export function monthLabel(month: string): string {
  return `${month.slice(0, 4)}년 ${Number(month.slice(5, 7))}월`;
}

/**
 * P6.1 구간: 확정월(L) 기준 최종 평가 = L−2~L, 검증 = L−5~L−3, 학습 = ~L−6.
 * 확정월이 바뀌면 함께 밀린다.
 */
export function backtestPeriods(lastConfirmed: string): {
  trainEnd: string;
  validation: string[];
  evaluation: string[];
} {
  const evalFrom = addMonths(lastConfirmed, -(PARAMS.EVAL_MONTHS - 1));
  const validTo = addMonths(evalFrom, -1);
  const validFrom = addMonths(validTo, -(PARAMS.VALID_MONTHS - 1));
  return {
    trainEnd: addMonths(validFrom, -1),
    validation: monthRange(validFrom, validTo),
    evaluation: monthRange(evalFrom, lastConfirmed),
  };
}

// ── 층 구간(P6.1) ─────────────────────────────────────────────

export const FLOOR_BANDS = ['F1', 'F2', 'F3', 'F4', 'F5'] as const;

export const FLOOR_BAND_LABEL: Record<FloorBand, string> = {
  F1: '1층',
  F2: '2~3층',
  F3: '4층 이상·상대층 0.4 미만',
  F4: '중간층(상대층 0.4~0.8, 기준)',
  F5: '상대층 0.8 이상',
};

export type FloorBasis = 'kapt' | 'trades' | 'none';

/**
 * 단지 최고층: K-apt 최고층(양수)이 있으면 그것, 없으면 단지 거래가 FLOOR_MIN_TRADES건 이상일 때 거래 최대 층.
 * 둘 다 없으면 null(basis 'none').
 */
export function topFloorOf(
  kaptTop: number | null | undefined,
  tradeFloors: readonly number[],
): { top: number | null; basis: FloorBasis } {
  if (kaptTop !== null && kaptTop !== undefined && kaptTop > 0)
    return { top: kaptTop, basis: 'kapt' };
  if (tradeFloors.length >= PARAMS.FLOOR_MIN_TRADES) {
    const m = Math.max(...tradeFloors);
    if (m > 0) return { top: m, basis: 'trades' };
  }
  return { top: null, basis: 'none' };
}

/**
 * 층 구간. 1층 이하 F1, 2~3층 F2, 4층 이상은 상대층(층 ÷ 최고층)으로 F3·F4·F5.
 * 4층 이상인데 최고층을 모르면 null(층 보정 없음).
 */
export function floorBand(floor: number, top: number | null): FloorBand | null {
  if (floor <= 1) return 'F1';
  if (floor <= 3) return 'F2';
  if (top === null || !(top > 0)) return null;
  const rel = floor / top;
  if (rel < PARAMS.FLOOR_REL_LOW) return 'F3';
  if (rel < PARAMS.FLOOR_REL_HIGH) return 'F4';
  return 'F5';
}

export const ZERO_FLOOR_EFFECTS: FloorEffects = { F1: 0, F2: 0, F3: 0, F4: 0, F5: 0 };

/** 층 효과(로그). 구간을 모르면 0(F4 기준과 같게 본다) */
export function floorEffectOf(effects: FloorEffects | null, band: FloorBand | null): number {
  return effects && band ? effects[band] : 0;
}

// ── 공시가격 층 조회(B_j) ────────────────────────────────────

export type BBasis = 'floor' | 'floor_pm2';

export interface OfficialLookup {
  /** 같은 단지·같은 면적 묶음·같은 층 → 없으면 ±2층 → 없으면 null */
  unit: (complexId: string, areaM2: number, floor: number) => { b: number; basis: BBasis } | null;
}

export function makeOfficialLookup(rows: readonly OfficialSummaryRow[]): OfficialLookup {
  const g = new Map<string, OfficialSummaryRow[]>();
  for (const r of rows) {
    const k = `${r.complex_id}|${r.area_bucket_m2}`;
    g.set(k, [...(g.get(k) ?? []), r]);
  }
  return {
    unit: (cid, area, floor) => {
      const list = g.get(`${cid}|${areaBucket(area)}`);
      if (!list) return null;
      const same = list.find((r) => r.floor === floor);
      if (same) return { b: same.median_price_man, basis: 'floor' };
      const near = list.filter(
        (r) => r.floor !== null && Math.abs(r.floor - floor) <= PARAMS.FLOOR_WINDOW,
      );
      if (!near.length) return null;
      return {
        b: weightedMedian(near.map((r) => ({ value: r.median_price_man, weight: r.units }))),
        basis: 'floor_pm2',
      };
    },
  };
}

// ── 방법 선택·범위·신뢰도 ────────────────────────────────────

/** 방법 선택에 쓰는 사례(이미 직거래·해제·분양권·이상치를 뺀 시점·층 보정 사례) */
export interface PreparedComp {
  trade_id: string;
  complex_id: string;
  contract_date: string;
  month: string;
  area_m2: number;
  floor: number;
  price_man: number;
  /** F4(중간층) 기준 시점 보정가(반올림 전) = 가격 × τ(계약월) × exp(−층효과) */
  adj_price_man: number;
  adj_per_m2: number;
  r: number | null;
  /** 평형대(r_scope 판단). 없으면 대상과 같은 평형대로 본다 */
  band?: AreaBand;
}

export interface MethodInput {
  officialConfirmed: boolean;
  /** 대상 기준가격(단지·평형대 공시가격 중앙값) */
  bTarget: number | null;
  targetArea: number;
  /** 대상 평형대(r_scope 판단). 없으면 사례를 모두 같은 평형대로 본다 */
  targetBand?: AreaBand;
  /** 현실화율(공시가격 기준연도). 규칙이 없거나 null이면 null */
  realization: number | null;
  /** 같은 단지·평형대, 최근 12개월 */
  same12: readonly PreparedComp[];
  /** 같은 단지(모든 평형대), 최근 12개월, r 있는 사례 */
  sameComplexR12: readonly PreparedComp[];
  /** 같은 법정동·건축연도 ±5년 단지(모든 평형대), 최근 12개월, r 있는 사례 */
  dongR12: readonly PreparedComp[];
  /** 같은 단지·평형대, 최근 36개월 */
  same36: readonly PreparedComp[];
  /** 최근 가중 기준월과 반감기(없으면 가중 없음) */
  baseMonth?: string;
  halfLife?: number | null;
}

export interface MethodResult {
  method: Method;
  /** 반올림 전. low·high는 사례 (가중) 25%·75% 분위(M2는 ±15%) */
  low: number;
  mid: number;
  high: number;
  rangeBasis: 'quartile' | 'fixed_pm15';
  /** 사례 분산 = (75% 분위 − 25% 분위) ÷ 중심. M2는 null */
  dispersion: number | null;
  /** 쓴 사례(M2는 빈 배열) */
  comps: readonly PreparedComp[];
  /** 배수(배수법·M2) */
  r: Triple | null;
  /** 배수법 사례 범위: band 같은 평형대 / complex 같은 단지 전체 평형대 / dong_all_bands 같은 동 전체 평형대 */
  rScope: RScope | null;
}

function weightsOf(comps: readonly PreparedComp[], x: Pick<MethodInput, 'baseMonth' | 'halfLife'>) {
  return comps.map((c) =>
    x.baseMonth ? halfLifeWeight(monthsBetween(c.month, x.baseMonth), x.halfLife ?? null) : 1,
  );
}

function triple(values: readonly number[], weights: readonly number[]): Triple {
  const items = values.map((value, i) => ({ value, weight: weights[i]! }));
  return {
    low: weightedQuantile(items, 0.25),
    mid: weightedQuantile(items, 0.5),
    high: weightedQuantile(items, 0.75),
  };
}

function byMultiple(
  method: Method,
  b: number,
  comps: readonly PreparedComp[],
  scope: RScope,
  x: MethodInput,
): MethodResult {
  const r = triple(
    comps.map((c) => c.r!),
    weightsOf(comps, x),
  );
  return {
    method,
    low: b * r.low,
    mid: b * r.mid,
    high: b * r.high,
    rangeBasis: 'quartile',
    dispersion: (r.high - r.low) / r.mid,
    comps,
    r,
    rScope: scope,
  };
}

function byDirect(method: Method, comps: readonly PreparedComp[], x: MethodInput): MethodResult {
  const pm = triple(
    comps.map((c) => c.adj_per_m2),
    weightsOf(comps, x),
  );
  return {
    method,
    low: x.targetArea * pm.low,
    mid: x.targetArea * pm.mid,
    high: x.targetArea * pm.high,
    rangeBasis: 'quartile',
    dispersion: (pm.high - pm.low) / pm.mid,
    comps,
    r: null,
    rScope: null,
  };
}

/** M2 현실화율 역산: B_target ÷ 현실화율 */
export function m2Value(bTarget: number, realization: number): number {
  return bTarget / realization;
}

const sameBand = (x: MethodInput) => (c: PreparedComp) =>
  x.targetBand === undefined || c.band === undefined || c.band === x.targetBand;

/**
 * 위에서부터 조건을 만족하는 첫 방법. 모두 안 되면 null.
 *   M1b-same: 같은 단지·같은 평형대 r 3건 이상이면 그것만(band), 아니면 같은 단지 전체 평형대 3건 이상(complex, 등급 최대 B)
 *   M1b-dong: 같은 동 같은 평형대 r 5건 이상(band), 아니면 전체 평형대 5건 이상(dong_all_bands, 등급 최대 C)
 */
export function selectMethod(x: MethodInput): MethodResult | null {
  const off = x.officialConfirmed && x.bTarget !== null;
  if (off) {
    const band = x.sameComplexR12.filter(sameBand(x));
    if (band.length >= PARAMS.MIN_SAME) return byMultiple('M1b-same', x.bTarget!, band, 'band', x);
    if (x.sameComplexR12.length >= PARAMS.MIN_SAME)
      return byMultiple('M1b-same', x.bTarget!, x.sameComplexR12, 'complex', x);
  }
  if (x.same12.length >= PARAMS.MIN_SAME) return byDirect('M1a-same', x.same12, x);
  if (off) {
    const band = x.dongR12.filter(sameBand(x));
    if (band.length >= PARAMS.MIN_DONG) return byMultiple('M1b-dong', x.bTarget!, band, 'band', x);
    if (x.dongR12.length >= PARAMS.MIN_DONG)
      return byMultiple('M1b-dong', x.bTarget!, x.dongR12, 'dong_all_bands', x);
  }
  if (x.same36.length >= PARAMS.MIN_SAME) return byDirect('M1a-ext', x.same36, x);
  if (off && x.realization !== null) {
    const mid = m2Value(x.bTarget!, x.realization);
    const k = 1 / x.realization;
    return {
      method: 'M2',
      low: mid * (1 - PARAMS.M2_RANGE),
      mid,
      high: mid * (1 + PARAMS.M2_RANGE),
      rangeBasis: 'fixed_pm15',
      dispersion: null,
      comps: [],
      r: { low: k * (1 - PARAMS.M2_RANGE), mid: k, high: k * (1 + PARAMS.M2_RANGE) },
      rScope: null,
    };
  }
  return null;
}

/** 추정 없음 이유(사람이 읽는 문장) */
export function noEstimateReason(x: MethodInput): string {
  const parts = [
    `같은 단지·평형대 최근 ${PARAMS.EXT_MONTHS}개월 보정 거래 ${x.same36.length}건(${PARAMS.MIN_SAME}건 필요)`,
  ];
  if (!x.officialConfirmed) parts.push('공시가격 미확정이라 배수법·현실화율 역산을 쓰지 않음');
  else if (x.bTarget === null) parts.push('이 평형대 공시가격 없음');
  else if (x.realization === null) parts.push('현실화율 규칙 없음');
  return parts.join(', ');
}

const DOWN: Record<Grade, Grade> = { A: 'B', B: 'C', C: 'C' };
const RANK: Record<Grade, number> = { A: 0, B: 1, C: 2 };

/** 신뢰도(교차검증 하향 전). 범위 폭이 아니라 사례 분산(dispersion)으로 매긴다 */
export function baseGrade(method: Method, n: number, dispersion: number | null): Grade {
  if (dispersion === null) return 'C';
  if (
    (method === 'M1b-same' || method === 'M1a-same') &&
    n >= PARAMS.GRADE_A_MIN_N &&
    dispersion <= PARAMS.GRADE_A_MAX_DISPERSION
  )
    return 'A';
  if (
    (method === 'M1b-same' || method === 'M1a-same' || method === 'M1b-dong') &&
    n >= PARAMS.GRADE_B_MIN_N &&
    dispersion <= PARAMS.GRADE_B_MAX_DISPERSION
  )
    return 'B';
  return 'C';
}

/** r_scope 확장 시 등급 상한: complex → 최대 B, dong_all_bands → 최대 C */
export function capGrade(grade: Grade, scope: RScope | null): Grade {
  const cap: Grade | null = scope === 'complex' ? 'B' : scope === 'dong_all_bands' ? 'C' : null;
  return cap && RANK[grade] < RANK[cap] ? cap : grade;
}

/** 교차검증 차이율(비율, 반올림 전)로 등급을 한 번 내린다. C는 그대로 */
export function applyCrossCheck(
  grade: Grade,
  diff: number | null,
): { grade: Grade; downgraded: boolean } {
  if (diff === null || Math.abs(diff) <= PARAMS.CROSS_CHECK_DOWNGRADE)
    return { grade, downgraded: false };
  return { grade: DOWN[grade], downgraded: grade !== 'C' };
}

/** 범위 폭 (상한 − 하한) ÷ 중심 */
export const spreadOf = (t: { low: number; mid: number; high: number }) => (t.high - t.low) / t.mid;

// ── 범위 보정(P6.1 A-4) ──────────────────────────────────────

/**
 * 검증 구간 오차 e = log(실제 ÷ 추정 중심)를 등급별로 모아 10%·90% 분위.
 * 어떤 등급이 RANGE_CAL_MIN_N건 미만이면 바로 아래 등급과 합친다(A+B, B+C, C는 B와 합침).
 */
export function calibrateRanges(
  errs: readonly { grade: Grade; e: number }[],
  window: { from: string; to: string },
): RangeCalibration {
  const by: Record<Grade, number[]> = { A: [], B: [], C: [] };
  for (const x of errs) by[x.grade].push(x.e);
  const pool = (g: Grade): { es: number[]; merged: Grade[] } => {
    if (by[g].length >= PARAMS.RANGE_CAL_MIN_N) return { es: by[g], merged: [g] };
    const other: Grade = g === 'A' ? 'B' : g === 'B' ? 'C' : 'B';
    return { es: [...by[g], ...by[other]], merged: [g, other] };
  };
  const out = {} as RangeCalibration['by_grade'];
  for (const g of ['A', 'B', 'C'] as const) {
    const { es, merged } = pool(g);
    out[g] = es.length
      ? {
          q10: Math.round(quantile(es, PARAMS.RANGE_Q_LOW) * 10000) / 10000,
          q90: Math.round(quantile(es, PARAMS.RANGE_Q_HIGH) * 10000) / 10000,
          n: es.length,
          n_own: by[g].length,
          merged_with: merged.length > 1 ? merged[1]! : null,
        }
      : null;
  }
  return { window, by_grade: out };
}

/**
 * 보정 범위: 중심 × exp(q10) ~ 중심 × exp(q90). 그 등급 보정값이 없으면 null.
 * 범위가 중심을 품도록 q10은 0 이하, q90은 0 이상으로 자른다(치우침이 커도 하한 ≤ 중심 ≤ 상한).
 */
export function calibratedRange(
  mid: number,
  grade: Grade,
  cal: RangeCalibration | null,
): { low: number; high: number } | null {
  const g = cal?.by_grade[grade];
  if (!g) return null;
  return { low: mid * Math.exp(Math.min(0, g.q10)), high: mid * Math.exp(Math.max(0, g.q90)) };
}

/** 표시용 사례(최근순 상위 limit건) */
export function toDisplayComps(
  comps: readonly PreparedComp[],
  limit: number,
  ownComplexId: string,
): Comp[] {
  return [...comps]
    .sort((a, b) =>
      a.contract_date === b.contract_date
        ? a.trade_id < b.trade_id
          ? -1
          : 1
        : a.contract_date < b.contract_date
          ? 1
          : -1,
    )
    .slice(0, limit)
    .map((c) => ({
      contract_date: c.contract_date,
      area_m2: c.area_m2,
      floor: c.floor,
      price_man: c.price_man,
      adj_price_man: roundTo100(c.adj_price_man),
      r: c.r === null ? null : Math.round(c.r * 10000) / 10000,
      ...(c.complex_id !== ownComplexId ? { complex_id: c.complex_id } : {}),
    }));
}

// ── 단위 추정(화면) ──────────────────────────────────────────

export const METHOD_LABEL: Record<Method, string> = {
  'M1b-same': '같은 단지 배수법',
  'M1a-same': '같은 단지 직접 비교',
  'M1b-dong': '같은 동 배수법',
  'M1a-ext': '같은 단지 기간 확장',
  M2: '현실화율 역산',
};

export interface UnitInput {
  complexId: string;
  areaM2: number;
  floor: number | null;
}

export interface UnitEstimate {
  /** 100만 원 단위 반올림한 표시값 */
  low: number;
  mid: number;
  high: number;
  grade: Grade;
  method: Method;
  basis: 'official_multiple' | 'per_m2';
  baseMonth: string;
  /** 층 반영: 'mid_floor' 중간층 기준(층 미입력·층 보정 끔), 'floor' n층 반영, 'unknown_top' 최고층을 몰라 반영 못 함 */
  floorApplied: 'mid_floor' | 'floor' | 'unknown_top';
  floorBand: FloorBand | null;
  row: EstimateRow;
}

export interface NoEstimate {
  status: 'no_estimate';
  reason: string;
  row: EstimateRow | null;
}

export type UnitResult = Calc<UnitEstimate> | NoEstimate;

export function isNoEstimate(r: UnitResult): r is NoEstimate {
  return 'status' in r && r.status === 'no_estimate';
}

export interface UnitData {
  estimates: EstimatesFile;
  /** 공시가격 확정 시에만 */
  official: readonly OfficialSummaryRow[] | null;
  /** 같은 데이터로 여러 번 부를 때 미리 만든 조회(없으면 official로 만든다) */
  lookup?: OfficialLookup | null;
  rowIndex?: ReadonlyMap<string, EstimateRow>;
}

export const rowKey = (complexId: string, band: string) => `${complexId}|${band}`;

export function indexRows(rows: readonly EstimateRow[]): Map<string, EstimateRow> {
  return new Map(rows.map((r) => [rowKey(r.complex_id, r.area_band), r]));
}

const man = (n: number) => formatManWon(Math.round(n));
const fmtR = (r: number) => (Math.round(r * 1000) / 1000).toString();
const pctLog = (e: number) =>
  `${e >= 0 ? '+' : '−'}${Math.abs((Math.exp(e) - 1) * 100).toFixed(1)}%`;

/**
 * 단지·면적·층 하나의 추정 시세.
 *   공시가격이 확정되고 그 면적·층의 B가 있으며 행에 배수가 있으면 B × 배수(층은 B에 이미 반영),
 *   아니면 행의 ㎡당 값(F4 중간층 기준) × 면적. 층이 주어지고 층 보정을 쓰면 × exp(층효과).
 *   범위: 행의 범위 근거(보정 범위·±15%)를 같은 비율로 쓴다.
 */
export function estimateUnit(input: UnitInput, data: UnitData): UnitResult {
  const band = areaBand(input.areaM2);
  const rows = data.rowIndex ?? indexRows(data.estimates.rows);
  const row = rows.get(rowKey(input.complexId, band)) ?? null;
  if (!row)
    return { status: 'no_estimate', reason: '이 단지·평형대는 추정 대상이 아니에요', row: null };
  if (
    row.mid_man === null ||
    row.per_m2 === null ||
    row.primary_method === null ||
    row.grade === null
  ) {
    return { status: 'no_estimate', reason: row.reasons[0] ?? '추정할 거래가 부족해요', row };
  }
  const assumptions: TraceAssumption[] = [
    { key: 'base_month', label: '기준월', value: monthLabel(data.estimates.base_month) },
    { key: 'method', label: '주 방법', value: METHOD_LABEL[row.primary_method] },
    { key: 'n_comps', label: '비교 사례', value: `${row.n_comps}건` },
    { key: 'grade', label: '신뢰도', value: row.grade },
  ];
  const cfg = data.estimates.config ?? null;
  if (cfg)
    assumptions.push({
      key: 'half_life',
      label: '최근 거래 가중',
      value: cfg.half_life === null ? '가중 없음' : `반감기 ${cfg.half_life}개월`,
    });
  const warnings: TraceWarning[] = [];
  if (row.grade === 'C')
    warnings.push({ code: 'grade_c', message: '비교 사례가 적어 범위가 넓어요' });
  if (data.estimates.official_status !== 'confirmed') {
    warnings.push({
      code: 'official_unconfirmed',
      message: '공시가격 열 배치 확인 전이라 배수법·현실화율 역산을 쓰지 않았어요',
    });
  }
  const rules: TraceRule[] = [];
  const real = data.estimates.realization;
  if (real && (row.primary_method === 'M2' || row.cross_check)) {
    const { ratio: _ratio, ...rest } = real;
    void _ratio;
    rules.push(rest);
  }

  const official =
    data.estimates.official_status === 'confirmed'
      ? (data.lookup ?? (data.official ? makeOfficialLookup(data.official) : null))
      : null;
  const b =
    official && row.r && input.floor !== null
      ? official.unit(input.complexId, input.areaM2, input.floor)
      : null;
  // 범위 비율(행의 하한·상한 ÷ 중심)
  const lowK = row.low_man! / row.mid_man;
  const highK = row.high_man! / row.mid_man;
  let mid: number, formula: string;
  let basis: UnitEstimate['basis'];
  let floorApplied: UnitEstimate['floorApplied'] = 'mid_floor';
  let fb: FloorBand | null = null;
  if (b && row.r) {
    basis = 'official_multiple';
    mid = b.b * row.r.mid;
    formula = `공시가격 ${man(b.b)}(${b.basis === 'floor' ? '같은 층' : '±2층'} 중앙값) × 배수 ${fmtR(row.r.mid)}`;
    floorApplied = 'floor';
    assumptions.push({
      key: 'b_basis',
      label: '기준가격',
      value: b.basis === 'floor' ? '같은 층 중앙값' : '±2층 중앙값',
    });
  } else {
    basis = 'per_m2';
    mid = row.per_m2.mid * input.areaM2;
    formula = `㎡당 ${man(row.per_m2.mid)} × 전용 ${input.areaM2}㎡`;
    const effects = data.estimates.floor_effects ?? null;
    if (input.floor !== null && effects && cfg?.floor) {
      fb = floorBand(input.floor, row.top_floor ?? null);
      if (fb) {
        const e = effects[fb];
        mid *= Math.exp(e);
        floorApplied = 'floor';
        formula += ` × 층 보정 exp(${e.toFixed(4)})`;
        assumptions.push({
          key: 'floor',
          label: '층 보정',
          value: `${input.floor}층 → ${FLOOR_BAND_LABEL[fb]}, ${pctLog(e)}(최고층 ${row.top_floor}층)`,
        });
      } else {
        floorApplied = 'unknown_top';
        warnings.push({
          code: 'floor_top_unknown',
          message: '이 단지 최고층을 몰라 층 보정 없이 중간층 기준으로 계산했어요',
        });
      }
    }
  }
  const low = mid * lowK;
  const high = mid * highK;
  const trace: Trace = { formula, rules, assumptions, warnings };
  return {
    value: {
      low: roundTo100(low),
      mid: roundTo100(mid),
      high: roundTo100(high),
      grade: row.grade,
      method: row.primary_method,
      basis,
      baseMonth: data.estimates.base_month,
      floorApplied,
      floorBand: fb,
      row,
    },
    trace,
  };
}
