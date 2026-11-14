/**
 * P6.1 A-1·A-4·A-5 공용: 롤링/앞으로 평가, 검증 구간 설정 선택, 범위 보정. 순수 함수.
 * build:estimates(최종 설정·범위 보정)와 backtest:estimates(보고)가 같은 함수를 부른다.
 *
 * - rolling: 평가 달 m마다 계약월 < m 거래만으로 지수·층효과·추정을 다시 만들어 m의 거래를 맞힌다(서비스 방식).
 * - ahead: 학습 끝 달 하나로 만든 추정으로 그 뒤 여러 달을 맞힌다(P6 방식, 참고).
 * - 설정 선택: 검증 구간 rolling 중앙 절대오차율이 가장 낮은 설정, 0.2%p 안이면 더 단순한 쪽.
 *   최종 평가 구간은 고른 설정으로 한 번만 돈다(여기서 고르지 않는다).
 * - 범위 보정: 고른 설정의 검증 구간 오차 e = log(실제 ÷ 추정 중심)를 등급별로 모은 10%·90% 분위.
 */
import {
  CONFIG_CANDIDATES,
  FLOOR_BANDS,
  PARAMS,
  addMonths,
  configLabel,
  backtestPeriods,
  calibrateRanges,
  chooseConfig,
  estimateUnit,
  floorBand,
  indexRows,
  isNoEstimate,
  makeOfficialLookup,
  median,
  type EstimateConfig,
} from '../../src/engine/estimate';
import type { EstimatesFile, FloorBand, RangeCalibration } from '../../src/data/estimates';
import { buildEstimates, type BuildInput, type BuildResult } from './build';
import { baseExclusion } from './comps';

export type BaseInput = Omit<BuildInput, 'cutoffMonth' | 'config' | 'calibration' | 'compsLimit'>;

export interface EvalErr {
  trade_id: string;
  month: string;
  /** 추정 중심(100만 원 반올림) */
  mid: number;
  /** 추정 중심 ÷ 실제 − 1 */
  e: number;
  /** log(실제 ÷ 추정 중심) — 범위 보정용 */
  elog: number;
  inRange: boolean;
  grade: 'A' | 'B' | 'C';
  method: string;
  /** F1~F5, 최고층을 몰라 못 정하면 'unknown' */
  floorBand: string;
}

export interface EvalRun {
  errs: EvalErr[];
  /** 평가 거래(중개거래·해제 아님·단지 있음) */
  evalTrades: number;
  noEstimate: number;
  /** 각 달 추정의 학습 끝 달(누수 확인용) */
  cutoffs: { month: string; cutoff: string; base_month: string | null }[];
}

export function asEstimatesFile(r: BuildResult, input: BaseInput): EstimatesFile {
  return {
    generated_at: '',
    sources: [],
    base_month: r.index.base_month,
    official_status: r.official_status,
    official_base_year: input.official?.base_year ?? null,
    realization: null,
    params: {},
    config: { floor: r.config.floor, half_life: r.config.halfLife, selected_on: null },
    floor_effects: r.index.floor_effects,
    range_calibration: r.calibration,
    rows: r.rows,
  };
}

/** 한 번 만든 추정(r)으로 months의 거래를 맞힌다 */
function scoreMonths(
  r: BuildResult | null,
  input: BaseInput,
  months: readonly string[],
  out: EvalRun,
): void {
  const evalTrades = input.trades.filter(
    (t) => months.includes(t.contract_date.slice(0, 7)) && baseExclusion(t) === null,
  );
  out.evalTrades += evalTrades.length;
  if (!r) {
    out.noEstimate += evalTrades.length;
    return;
  }
  const data = {
    estimates: asEstimatesFile(r, input),
    official: input.official?.by_bucket ?? null,
    lookup: input.official ? makeOfficialLookup(input.official.by_bucket) : null,
    rowIndex: indexRows(r.rows),
  };
  for (const t of evalTrades) {
    const u = estimateUnit({ complexId: t.complex_id!, areaM2: t.area_m2, floor: t.floor }, data);
    if (isNoEstimate(u)) {
      out.noEstimate++;
      continue;
    }
    const fb = floorBand(t.floor, u.value.row.top_floor);
    out.errs.push({
      trade_id: t.trade_id,
      month: t.contract_date.slice(0, 7),
      mid: u.value.mid,
      e: u.value.mid / t.price_man - 1,
      elog: Math.log(t.price_man / u.value.mid),
      inRange: u.value.low <= t.price_man && t.price_man <= u.value.high,
      grade: u.value.grade,
      method: u.value.method,
      floorBand: fb ?? 'unknown',
    });
  }
}

/** rolling: 달 m마다 계약월 < m(= cutoff m−1) 거래로 다시 만들어 m을 맞힌다 */
export function rollingEval(
  input: BaseInput,
  config: EstimateConfig,
  months: readonly string[],
  calibration: RangeCalibration | null,
): EvalRun {
  const out: EvalRun = { errs: [], evalTrades: 0, noEstimate: 0, cutoffs: [] };
  for (const m of months) {
    const cutoff = addMonths(m, -1);
    const r = buildEstimates({ ...input, config, calibration, cutoffMonth: cutoff });
    out.cutoffs.push({ month: m, cutoff, base_month: r?.index.base_month ?? null });
    scoreMonths(r, input, [m], out);
  }
  return out;
}

/** ahead: trainEnd까지로 한 번 만들어 months를 모두 맞힌다 */
export function aheadEval(
  input: BaseInput,
  config: EstimateConfig,
  trainEnd: string,
  months: readonly string[],
  calibration: RangeCalibration | null,
): EvalRun & { train: BuildResult | null } {
  const out: EvalRun = { errs: [], evalTrades: 0, noEstimate: 0, cutoffs: [] };
  const r = buildEstimates({ ...input, config, calibration, cutoffMonth: trainEnd });
  for (const m of months)
    out.cutoffs.push({ month: m, cutoff: trainEnd, base_month: r?.index.base_month ?? null });
  scoreMonths(r, input, months, out);
  return { ...out, train: r };
}

export interface ValidationRow {
  config: EstimateConfig;
  n: number;
  no_estimate: number;
  median_abs_error: number | null;
}

export interface Selection {
  last_confirmed_month: string;
  periods: ReturnType<typeof backtestPeriods>;
  validation: ValidationRow[];
  chosen_index: number;
  chosen: EstimateConfig;
  calibration: RangeCalibration;
  /** P8 A-2: 고른 설정의 검증 구간 rolling 층 구간별 중앙 절대오차율(최종 평가 구간은 쓰지 않는다) */
  floor_caution: FloorCaution;
}

/** 층 구간별 검증 오차. 그 구간 건수가 0이면 null */
export type FloorCaution = Record<FloorBand, { mape: number; n: number } | null>;

/** 검증 구간 오차(errs)를 층 구간별로 묶은 중앙 절대오차율. 층 구간을 모르는 거래('unknown')는 뺀다 */
export function floorCautionFrom(errs: readonly Pick<EvalErr, 'e' | 'floorBand'>[]): FloorCaution {
  const out = {} as FloorCaution;
  for (const b of FLOOR_BANDS) {
    const xs = errs.filter((x) => x.floorBand === b).map((x) => Math.abs(x.e));
    out[b] = xs.length ? { mape: r4(median(xs)), n: xs.length } : null;
  }
  return out;
}

// ── P8 A-1 선택 기록(evals/estimate_selection_log.json) ─────────

export interface SelectionLogEntry {
  run_at: string;
  base_month: string;
  windows: { train_end: string; validation: string[]; evaluation: string[] };
  /** 6가지 설정의 검증 구간 rolling 중앙 절대오차율(키 = configLabel) */
  scores: Record<string, number | null>;
  chosen: string;
  reason: string;
}

/** 고른 이유 문장: 가장 낮은 설정과 고른 설정이 다르면 0.2%p 규칙 */
export function selectionReason(validation: readonly ValidationRow[], chosenIndex: number): string {
  const scored = validation
    .map((v, i) => ({ i, s: v.median_abs_error }))
    .filter((x): x is { i: number; s: number } => x.s !== null);
  if (!scored.length) return '검증 구간에 평가할 거래가 없어 가장 단순한 설정을 썼어요';
  const best = scored.reduce((a, b) => (b.s < a.s ? b : a));
  const chosen = validation[chosenIndex]!;
  const pctS = (x: number) => `${(x * 100).toFixed(2)}%`;
  if (best.i === chosenIndex)
    return `검증 구간 rolling 중앙 절대오차율이 가장 낮음(${pctS(best.s)})`;
  return (
    `가장 낮은 ${configLabel(validation[best.i]!.config)}(${pctS(best.s)})와 ` +
    `${pctS(chosen.median_abs_error!)}로 ${(PARAMS.SELECT_TIE * 100).toFixed(1)}%p 안이라 더 단순한 설정`
  );
}

export function selectionLogEntry(sel: Selection, runAt: string): SelectionLogEntry {
  return {
    run_at: runAt,
    base_month: sel.last_confirmed_month,
    windows: {
      train_end: sel.periods.trainEnd,
      validation: sel.periods.validation,
      evaluation: sel.periods.evaluation,
    },
    scores: Object.fromEntries(
      sel.validation.map((v) => [configLabel(v.config), v.median_abs_error]),
    ),
    chosen: configLabel(sel.chosen),
    reason: selectionReason(sel.validation, sel.chosen_index),
  };
}

/** 기록에 덧붙인다. 마지막 항목과 base_month가 같으면 덧붙이지 않고 마지막 항목을 바꾼다 */
export function appendSelectionLog(
  log: readonly SelectionLogEntry[],
  entry: SelectionLogEntry,
): SelectionLogEntry[] {
  const last = log.at(-1);
  if (last && last.base_month === entry.base_month) return [...log.slice(0, -1), entry];
  return [...log, entry];
}

const r4 = (x: number) => Math.round(x * 10000) / 10000;

/** 마지막 확정월(전체 데이터 지수의 기준월) */
export function lastConfirmedMonth(input: BaseInput): string {
  const full = buildEstimates(input);
  if (!full) throw new Error('추정할 거래가 없어요');
  return full.index.base_month;
}

/** A-1 설정 선택 + A-4 범위 보정(검증 구간만 본다) */
export function selectAndCalibrate(input: BaseInput, last = lastConfirmedMonth(input)): Selection {
  const periods = backtestPeriods(last);
  const runs = CONFIG_CANDIDATES.map((config) => ({
    config,
    run: rollingEval(input, config, periods.validation, null),
  }));
  const validation: ValidationRow[] = runs.map(({ config, run }) => ({
    config,
    n: run.errs.length,
    no_estimate: run.noEstimate,
    median_abs_error: run.errs.length ? r4(median(run.errs.map((x) => Math.abs(x.e)))) : null,
  }));
  const i = chooseConfig(validation.map((v) => v.median_abs_error));
  const chosenRun = runs[i]!.run;
  const calibration = calibrateRanges(
    chosenRun.errs.map((x) => ({ grade: x.grade, e: x.elog })),
    { from: periods.validation[0]!, to: periods.validation.at(-1)! },
  );
  return {
    last_confirmed_month: last,
    periods,
    validation,
    chosen_index: i,
    chosen: CONFIG_CANDIDATES[i]!,
    calibration,
    floor_caution: floorCautionFrom(chosenRun.errs),
  };
}
