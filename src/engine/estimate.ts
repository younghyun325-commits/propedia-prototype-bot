/**
 * P6 아파트 추정 시세 — 빌드 스크립트(scripts/estimate/)와 화면이 같이 쓰는 순수 함수.
 *   - 분위수·월 계산, 공시가격 층 조회(B_j), 방법 선택(M1b-same → M1a-same → M1b-dong → M1a-ext → M2),
 *     범위·신뢰도, 단위 추정(estimateUnit, Calc 형식).
 * React·fetch·Date에 의존하지 않는다. 반올림은 finance.ts(roundTo100)에서 마지막 표시값에만 한다.
 * 결과는 "추정 시세 범위"와 "신뢰도"다. 감정·평가 결과가 아니다.
 */
import type {
  Comp,
  EstimateRow,
  EstimatesFile,
  Grade,
  Method,
  OfficialSummaryRow,
  Triple,
} from '../data/estimates';
import { formatManWon } from '../data/format';
import { areaBand } from './areaBand';
import { roundTo100 } from './finance';
import type { Calc, Trace, TraceAssumption, TraceRule, TraceWarning } from './types';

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
  /** 방법별 최소 사례 수 */
  MIN_SAME: 3,
  MIN_DONG: 5,
  /** M1b-dong: 건축연도 차이 */
  DONG_BUILD_YEAR_WINDOW: 5,
  /** M2만 있을 때 범위 ±15% */
  M2_RANGE: 0.15,
  /** 신뢰도 */
  GRADE_A_MIN_N: 5,
  GRADE_A_MAX_SPREAD: 0.1,
  GRADE_B_MIN_N: 3,
  GRADE_B_MAX_SPREAD: 0.2,
  /** 교차검증 차이율 절댓값이 이보다 크면 한 등급 내림 */
  CROSS_CHECK_DOWNGRADE: 0.3,
} as const;

// ── 통계·월 ──────────────────────────────────────────────────

export function median(xs: readonly number[]): number {
  return quantile(xs, 0.5);
}

/** 선형 보간 분위수(R type 7). 빈 배열이면 NaN */
export function quantile(xs: readonly number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (!n) return NaN;
  const h = (n - 1) * q;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return s[lo]! + (h - lo) * (s[hi]! - s[lo]!);
}

/** 가중 중앙값(가중치 합의 절반을 처음 넘는 값). 빈 배열이면 NaN */
export function weightedMedian(items: readonly { value: number; weight: number }[]): number {
  const s = [...items].filter((i) => i.weight > 0).sort((a, b) => a.value - b.value);
  const total = s.reduce((a, b) => a + b.weight, 0);
  if (!total) return NaN;
  let acc = 0;
  for (let i = 0; i < s.length; i++) {
    acc += s[i]!.weight;
    if (acc * 2 > total) return s[i]!.value;
    if (acc * 2 === total) return (s[i]!.value + s[i + 1]!.value) / 2;
  }
  return s[s.length - 1]!.value;
}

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

/** 방법 선택에 쓰는 사례(이미 직거래·해제·분양권·이상치를 뺀 시점 보정 사례) */
export interface PreparedComp {
  trade_id: string;
  complex_id: string;
  contract_date: string;
  month: string;
  area_m2: number;
  floor: number;
  price_man: number;
  /** 시점 보정가(반올림 전) */
  adj_price_man: number;
  adj_per_m2: number;
  r: number | null;
}

export interface MethodInput {
  officialConfirmed: boolean;
  /** 대상 기준가격(단지·평형대 공시가격 중앙값) */
  bTarget: number | null;
  targetArea: number;
  /** 현실화율(공시가격 기준연도). 규칙이 없거나 null이면 null */
  realization: number | null;
  /** 같은 단지·평형대, 최근 12개월 */
  same12: readonly PreparedComp[];
  /** 같은 단지(모든 평형대), 최근 12개월, r 있는 사례 */
  sameComplexR12: readonly PreparedComp[];
  /** 같은 법정동·건축연도 ±5년 단지, 최근 12개월, r 있는 사례 */
  dongR12: readonly PreparedComp[];
  /** 같은 단지·평형대, 최근 36개월 */
  same36: readonly PreparedComp[];
}

export interface MethodResult {
  method: Method;
  /** 반올림 전 */
  low: number;
  mid: number;
  high: number;
  rangeBasis: 'quartile' | 'fixed_pm15';
  /** 쓴 사례(M2는 빈 배열) */
  comps: readonly PreparedComp[];
  /** 배수(배수법·M2) */
  r: Triple | null;
}

function byMultiple(method: Method, b: number, comps: readonly PreparedComp[]): MethodResult {
  const rs = comps.map((c) => c.r!);
  const r = { low: quantile(rs, 0.25), mid: median(rs), high: quantile(rs, 0.75) };
  return {
    method,
    low: b * r.low,
    mid: b * r.mid,
    high: b * r.high,
    rangeBasis: 'quartile',
    comps,
    r,
  };
}

function byDirect(method: Method, area: number, comps: readonly PreparedComp[]): MethodResult {
  const pm = comps.map((c) => c.adj_per_m2);
  return {
    method,
    low: area * quantile(pm, 0.25),
    mid: area * median(pm),
    high: area * quantile(pm, 0.75),
    rangeBasis: 'quartile',
    comps,
    r: null,
  };
}

/** M2 현실화율 역산: B_target ÷ 현실화율 */
export function m2Value(bTarget: number, realization: number): number {
  return bTarget / realization;
}

/** 위에서부터 조건을 만족하는 첫 방법. 모두 안 되면 null */
export function selectMethod(x: MethodInput): MethodResult | null {
  const off = x.officialConfirmed && x.bTarget !== null;
  if (off && x.sameComplexR12.length >= PARAMS.MIN_SAME) {
    return byMultiple('M1b-same', x.bTarget!, x.sameComplexR12);
  }
  if (x.same12.length >= PARAMS.MIN_SAME) return byDirect('M1a-same', x.targetArea, x.same12);
  if (off && x.dongR12.length >= PARAMS.MIN_DONG) {
    return byMultiple('M1b-dong', x.bTarget!, x.dongR12);
  }
  if (x.same36.length >= PARAMS.MIN_SAME) return byDirect('M1a-ext', x.targetArea, x.same36);
  if (off && x.realization !== null) {
    const mid = m2Value(x.bTarget!, x.realization);
    const k = 1 / x.realization;
    return {
      method: 'M2',
      low: mid * (1 - PARAMS.M2_RANGE),
      mid,
      high: mid * (1 + PARAMS.M2_RANGE),
      rangeBasis: 'fixed_pm15',
      comps: [],
      r: { low: k * (1 - PARAMS.M2_RANGE), mid: k, high: k * (1 + PARAMS.M2_RANGE) },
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

/** 신뢰도(교차검증 하향 전) */
export function baseGrade(
  method: Method,
  n: number,
  low: number,
  mid: number,
  high: number,
): Grade {
  const spread = (high - low) / mid;
  if (
    (method === 'M1b-same' || method === 'M1a-same') &&
    n >= PARAMS.GRADE_A_MIN_N &&
    spread <= PARAMS.GRADE_A_MAX_SPREAD
  )
    return 'A';
  if (
    (method === 'M1b-same' || method === 'M1a-same' || method === 'M1b-dong') &&
    n >= PARAMS.GRADE_B_MIN_N &&
    spread <= PARAMS.GRADE_B_MAX_SPREAD
  )
    return 'B';
  return 'C';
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

/**
 * 단지·면적·층 하나의 추정 시세.
 *   공시가격이 확정되고 그 면적·층의 B가 있으며 행에 배수가 있으면 B × 배수 중앙값(범위는 배수 25%·75%),
 *   아니면 행의 ㎡당 중심값 × 면적(범위는 ㎡당 25%·75%).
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
  let low: number, mid: number, high: number, formula: string;
  let basis: UnitEstimate['basis'];
  if (b && row.r) {
    basis = 'official_multiple';
    low = b.b * row.r.low;
    mid = b.b * row.r.mid;
    high = b.b * row.r.high;
    formula = `공시가격 ${man(b.b)}(${b.basis === 'floor' ? '같은 층' : '±2층'} 중앙값) × 배수 ${fmtR(row.r.mid)}`;
    assumptions.push({
      key: 'b_basis',
      label: '기준가격',
      value: b.basis === 'floor' ? '같은 층 중앙값' : '±2층 중앙값',
    });
  } else {
    basis = 'per_m2';
    low = row.per_m2.low * input.areaM2;
    mid = row.per_m2.mid * input.areaM2;
    high = row.per_m2.high * input.areaM2;
    formula = `㎡당 ${man(row.per_m2.mid)} × 전용 ${input.areaM2}㎡`;
  }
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
      row,
    },
    trace,
  };
}
