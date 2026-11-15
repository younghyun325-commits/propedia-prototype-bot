/**
 * P10 B-3·B-4 오피스텔 시세 추정
 *   npm run build:officetel-estimates   (build:estimates·build:officetels 뒤)
 *
 * 입력: public/data/gangnam/officetels-complexes.json, data-src/derived/officetel-trades.json(매매 36개월),
 *       data-src/derived/trades-matched.json + public/data/gangnam/complexes.json(아파트 지수로 대신할 때),
 *       public/data/gangnam/estimates.json(아파트에서 고른 최근 가중 반감기), evals/price_backtest.json(아파트 rolling 결과)
 * 결과: public/data/gangnam/officetel-estimates.json, public/data/gangnam/index.json의 officetel 블록(판단 근거)
 *
 * 지수(B-3): 오피스텔 매매로 아파트와 같은 방식(셀 = officetel_id × ±1.5㎡, 2건 이상 셀만, 층 효과 없음).
 *   셀이 100개 미만이거나 거래가 1,500건 미만이면 아파트 지수로 시점 보정(index_basis 'apartment').
 * 방법(B-4, 위에서부터): O-M1a-same(같은 단지·구간 12개월 3건) → O-M1a-dong(같은 법정동·구간·건축연도 ±5년 12개월 5건)
 *   → O-M1a-ext(같은 단지·구간 36개월 3건) → 추정 없음. 값 = 대상 면적 × 가중 중앙값(㎡당 시점 보정가). 층 보정 없음.
 * 등급: B = O-M1a-same·사례 5건 이상·사례 분산 ≤ 20%, 그 밖 C. A는 주지 않는다(공시가격이 없어 교차검증을 못 함).
 * 범위: 검증 구간 rolling 오차(log(실제 ÷ 중심))의 등급별 10%·90% 분위(40건 미만 등급은 합침).
 *   전체 오차가 40건 미만이면 사례 25~75% 분위(range_basis 'comps_quartile').
 * 계산은 buildOfficetelEstimates(순수 함수). 백테스트(backtest.ts --asset=officetel)가 같은 함수를 부른다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import {
  PARAMS,
  addMonths,
  areaBucket,
  backtestPeriods,
  calibrateRanges,
  calibratedRange,
  median,
  toDisplayComps,
  type PreparedComp,
} from '../../src/engine/estimate';
import { roundTo100 } from '../../src/engine/finance';
import { halfLifeWeight, monthsBetween, weightedQuantile } from '../../src/engine/stats';
import { OFFICETEL_BANDS, officetelBand, type OfficetelBand } from '../../src/engine/areaBand';
import type { Complex, GangnamSource } from '../../src/data/gangnam';
import type { IndexFile, RangeCalibration } from '../../src/data/estimates';
import {
  OfficetelEstimatesFileSchema,
  type OfficetelBacktest,
  type OfficetelComplex,
  type OfficetelComplexesFile,
  type OfficetelEstimateRow,
  type OfficetelEstimatesFile,
  type OfficetelMethod,
} from '../../src/data/officetel';
import { IndexFileSchema } from '../../src/data/estimates';
import { scanDescriptionFields } from '../../src/lib/wording';
import { commitOutputs } from '../lib/atomic';
import { readNameRules } from '../gangnam/common';
import { groupOfficetels, type OffiRentRecord, type OffiTradeRecord } from '../officetel/group';
import { readOfficetelOverrides } from '../officetel/overrides';
import { computeIndex, makeTau, periodEndingAt, type IndexResult, type IndexTrade } from './index';
import type { SaleTrade } from './comps';

/** 오피스텔 방법 매개변수(규제 값 아님). 결과 params에 남긴다 */
export const OFFICETEL_PARAMS = {
  /** 자체 지수를 쓰는 문턱: 2건 이상 셀 수·지수 거래 수 */
  INDEX_MIN_CELLS: 100,
  INDEX_MIN_TRADES: 1500,
  MIN_SAME: 3,
  MIN_DONG: 5,
  DONG_BUILD_YEAR_WINDOW: 5,
  GRADE_B_MIN_N: 5,
  GRADE_B_MAX_DISPERSION: 0.2,
  /** 기본 반감기(estimates.json config가 없을 때) */
  DEFAULT_HALF_LIFE: 6,
} as const;

export const NO_GRADE_A_REASON = '공시가격이 없어 교차검증을 못 함(신뢰도 최고 B)';
export const OFFICETEL_INDEX_FALLBACK_NOTE = '거래가 적어 아파트 지수로 시점을 보정했어요';

export interface OffiSale {
  trade_id: string;
  officetel_id: string;
  bjd_code: string;
  area_m2: number;
  floor: number;
  price_man: number;
  contract_date: string;
  direct: boolean;
}

export interface OfficetelBuildInput {
  complexes: readonly Pick<OfficetelComplex, 'officetel_id' | 'bjd_code' | 'build_year'>[];
  trades: readonly OffiSale[];
  /** 아파트 지수 거래(직거래·해제 제외, 단지 있음). 오피스텔 거래가 적을 때 시점 보정에 쓴다 */
  aptIndexTrades: readonly IndexTrade[];
  halfLife: number | null;
  cutoffMonth?: string;
  calibration?: RangeCalibration | null;
  compsLimit?: number;
}

export interface OfficetelIndexChoice {
  basis: 'officetel' | 'apartment';
  own: IndexResult | null;
  used: IndexResult;
  cells: number;
  trades: number;
}

export interface OfficetelBuildResult {
  index: OfficetelIndexChoice;
  base_month: string;
  rows: OfficetelEstimateRow[];
  calibration: RangeCalibration | null;
}

/** 지수 선택: 자체 지수의 셀 수·거래 수가 문턱 이상이면 자체, 아니면 아파트 */
export function chooseOfficetelIndex(cells: number, trades: number): 'officetel' | 'apartment' {
  return cells >= OFFICETEL_PARAMS.INDEX_MIN_CELLS && trades >= OFFICETEL_PARAMS.INDEX_MIN_TRADES
    ? 'officetel'
    : 'apartment';
}

/** 등급: B는 O-M1a-same·5건 이상·분산 ≤ 20%. A는 없다 */
export function officetelGrade(method: OfficetelMethod, n: number, dispersion: number): 'B' | 'C' {
  return method === 'O-M1a-same' &&
    n >= OFFICETEL_PARAMS.GRADE_B_MIN_N &&
    dispersion <= OFFICETEL_PARAMS.GRADE_B_MAX_DISPERSION
    ? 'B'
    : 'C';
}

type Comp = Omit<PreparedComp, 'band'> & { band: OfficetelBand; bjd: string };
const asPrepared = (xs: readonly Comp[]) => xs as unknown as PreparedComp[];

export interface MethodPick {
  method: OfficetelMethod;
  comps: Comp[];
}

/** 위에서부터 첫 조건을 만족하는 방법. 없으면 null */
export function pickOfficetelMethod(x: {
  same12: readonly Comp[];
  dong12: readonly Comp[];
  same36: readonly Comp[];
}): MethodPick | null {
  if (x.same12.length >= OFFICETEL_PARAMS.MIN_SAME)
    return { method: 'O-M1a-same', comps: [...x.same12] };
  if (x.dong12.length >= OFFICETEL_PARAMS.MIN_DONG)
    return { method: 'O-M1a-dong', comps: [...x.dong12] };
  if (x.same36.length >= OFFICETEL_PARAMS.MIN_SAME)
    return { method: 'O-M1a-ext', comps: [...x.same36] };
  return null;
}

const METHOD_TEXT: Record<OfficetelMethod, string> = {
  'O-M1a-same': '같은 단지·면적 구간 최근 12개월 직접 비교',
  'O-M1a-dong': '같은 법정동·면적 구간·건축연도 ±5년 최근 12개월 직접 비교',
  'O-M1a-ext': '같은 단지·면적 구간 36개월로 넓힌 직접 비교',
};

const round1 = (x: number) => Math.round(x * 10) / 10;
const round4 = (x: number) => Math.round(x * 10000) / 10000;

export function buildOfficetelEstimates(input: OfficetelBuildInput): OfficetelBuildResult | null {
  const cut = input.cutoffMonth;
  const inWin = (d: string) => !cut || d.slice(0, 7) <= cut;
  const trades = input.trades.filter((t) => inWin(t.contract_date));
  const brokered = trades.filter((t) => !t.direct);
  const last = brokered
    .map((t) => t.contract_date.slice(0, 7))
    .sort()
    .at(-1);
  if (!last) return null;
  const period = periodEndingAt(last);
  const own = computeIndex(
    brokered
      .filter((t) => t.contract_date.slice(0, 7) >= period.from)
      .map((t) => ({
        complex_id: t.officetel_id,
        area_m2: t.area_m2,
        price_man: t.price_man,
        month: t.contract_date.slice(0, 7),
      })),
    { period },
  );
  const cells = own?.cells_used ?? 0;
  const tradesUsed = own?.trades_used ?? 0;
  let basis = chooseOfficetelIndex(cells, tradesUsed);
  let used: IndexResult | null = basis === 'officetel' ? own : null;
  if (!used) {
    const apt = input.aptIndexTrades.filter((t) => !cut || t.month <= cut);
    const aLast = apt
      .map((t) => t.month)
      .sort()
      .at(-1);
    used = aLast ? computeIndex(apt, { period: periodEndingAt(aLast) }) : null;
    basis = 'apartment';
  }
  if (!used) return null;
  const base = used.base_month;
  const tau = makeTau(used);

  const info = new Map(input.complexes.map((c) => [c.officetel_id, c]));
  const in36 = trades.filter(
    (t) => t.contract_date.slice(0, 7) >= addMonths(base, -(PARAMS.EXT_MONTHS - 1)),
  );
  // 사례: 직거래 제외, 시점 보정, 셀 중앙값 ±35% 밖 제외
  const staged: Comp[] = [];
  const directBy = new Map<string, number>();
  for (const t of in36) {
    const band = officetelBand(t.area_m2);
    const key = `${t.officetel_id}|${band}`;
    if (t.direct) {
      directBy.set(key, (directBy.get(key) ?? 0) + 1);
      continue;
    }
    const month = t.contract_date.slice(0, 7);
    const k = tau(month);
    if (k === null) continue;
    const adj = t.price_man * k;
    staged.push({
      trade_id: t.trade_id,
      complex_id: t.officetel_id,
      contract_date: t.contract_date,
      month,
      area_m2: t.area_m2,
      floor: t.floor,
      price_man: t.price_man,
      adj_price_man: adj,
      adj_per_m2: adj / t.area_m2,
      r: null,
      band,
      bjd: t.bjd_code,
    });
  }
  const byCell = new Map<string, Comp[]>();
  for (const c of staged) {
    const k = `${c.complex_id}|${areaBucket(c.area_m2)}`;
    byCell.set(k, [...(byCell.get(k) ?? []), c]);
  }
  const comps: Comp[] = [];
  const outlierBy = new Map<string, number>();
  for (const list of byCell.values()) {
    const med = median(list.map((c) => c.adj_per_m2));
    for (const c of list) {
      if (Math.abs(c.adj_per_m2 / med - 1) > PARAMS.OUTLIER_BAND) {
        const key = `${c.complex_id}|${c.band}`;
        outlierBy.set(key, (outlierBy.get(key) ?? 0) + 1);
      } else comps.push(c);
    }
  }
  const from12 = addMonths(base, -(PARAMS.RECENT_MONTHS - 1));
  const keyOf = (c: { complex_id: string; band: string }) => `${c.complex_id}|${c.band}`;
  const byKey = new Map<string, Comp[]>();
  for (const c of comps) byKey.set(keyOf(c), [...(byKey.get(keyOf(c)) ?? []), c]);
  const areasBy = new Map<string, number[]>();
  for (const t of in36) {
    const k = `${t.officetel_id}|${officetelBand(t.area_m2)}`;
    areasBy.set(k, [...(areasBy.get(k) ?? []), t.area_m2]);
  }
  const weight = (c: Comp) => halfLifeWeight(monthsBetween(c.month, base), input.halfLife);
  const cal = input.calibration ?? null;
  const rows: OfficetelEstimateRow[] = [];
  for (const cx of input.complexes) {
    for (const band of OFFICETEL_BANDS) {
      const k = `${cx.officetel_id}|${band}`;
      const areas = areasBy.get(k);
      if (!areas?.length) continue;
      const same36 = byKey.get(k) ?? [];
      const same12 = same36.filter((c) => c.month >= from12);
      const by = cx.build_year;
      const dong12 = comps.filter((c) => {
        if (c.band !== band || c.month < from12 || c.bjd !== cx.bjd_code) return false;
        const y = info.get(c.complex_id)?.build_year ?? null;
        return (
          by !== null && y !== null && Math.abs(y - by) <= OFFICETEL_PARAMS.DONG_BUILD_YEAR_WINDOW
        );
      });
      // 대상 면적 = 그 단지·구간 매매 거래 전용면적 중앙값
      const target = median(areas);
      const excl = { direct_deal: directBy.get(k) ?? 0, outlier: outlierBy.get(k) ?? 0 };
      const reasons: string[] = [NO_GRADE_A_REASON];
      if (basis === 'apartment') reasons.push(OFFICETEL_INDEX_FALLBACK_NOTE);
      const pick = pickOfficetelMethod({ same12, dong12, same36 });
      const common = {
        complex_id: cx.officetel_id,
        area_band: band,
        target_area_m2: Math.round(target * 100) / 100,
        B_target_man: null,
        r_scope: null,
        top_floor: null,
        floor_basis: 'none' as const,
        r: null,
        cross_check: null,
        excluded: excl,
        nearby_presale_per_m2: null,
      };
      if (!pick) {
        rows.push({
          ...common,
          low_man: null,
          mid_man: null,
          high_man: null,
          grade: null,
          primary_method: null,
          range_basis: null,
          dispersion: null,
          per_m2: null,
          n_comps: 0,
          comps: toDisplayComps(asPrepared(same36), input.compsLimit ?? 10, cx.officetel_id),
          reasons: [
            `추정 없음: 같은 단지·구간 최근 12개월 ${same12.length}건·36개월 ${same36.length}건(3건 필요), 같은 법정동·구간 최근 12개월 ${dong12.length}건(5건 필요)`,
            ...reasons,
          ],
        });
        continue;
      }
      const items = pick.comps.map((c) => ({ value: c.adj_per_m2, weight: weight(c) }));
      const pm = {
        low: weightedQuantile(items, 0.25),
        mid: weightedQuantile(items, 0.5),
        high: weightedQuantile(items, 0.75),
      };
      const dispersion = (pm.high - pm.low) / pm.mid;
      const grade = officetelGrade(pick.method, pick.comps.length, dispersion);
      const mid = target * pm.mid;
      const c = cal ? calibratedRange(mid, grade, cal) : null;
      const range = c ?? { low: target * pm.low, high: target * pm.high };
      reasons.unshift(
        `주 방법: ${METHOD_TEXT[pick.method]}(사례 ${pick.comps.length}건, 사례 분산 ${(dispersion * 100).toFixed(1)}%)`,
      );
      if (input.halfLife !== null)
        reasons.push(`최근 거래 가중(반감기 ${input.halfLife}개월), 층 보정 없음`);
      if (excl.direct_deal) reasons.push(`직거래 ${excl.direct_deal}건은 사례에서 뺌(건수만 기록)`);
      if (excl.outlier) reasons.push(`이상치 ${excl.outlier}건 제외(셀 중앙값 대비 ±35% 밖)`);
      if (!c) reasons.push('검증 오차가 40건 미만이라 사례 25~75% 분위를 범위로 씀');
      rows.push({
        ...common,
        low_man: roundTo100(Math.min(range.low, mid)),
        mid_man: roundTo100(mid),
        high_man: roundTo100(Math.max(range.high, mid)),
        grade,
        primary_method: pick.method,
        range_basis: c ? 'calibrated' : 'comps_quartile',
        dispersion: round4(dispersion),
        per_m2: {
          low: round1(Math.min(range.low, mid) / target),
          mid: round1(pm.mid),
          high: round1(Math.max(range.high, mid) / target),
        },
        n_comps: pick.comps.length,
        comps: toDisplayComps(asPrepared(pick.comps), input.compsLimit ?? 10, cx.officetel_id),
        reasons,
      });
    }
  }
  return {
    index: { basis, own, used, cells, trades: tradesUsed },
    base_month: base,
    rows,
    calibration: cal,
  };
}

// ── rolling 평가·범위 보정·백테스트 ──────────────────────────────

export interface OffiErr {
  month: string;
  e: number;
  elog: number;
  inRange: boolean;
  grade: 'B' | 'C';
}

/** 행 하나로 한 거래 추정: ㎡당 중심 × 거래 면적, 범위는 행의 하한·상한 ÷ 중심 비율 */
export function officetelUnit(row: OfficetelEstimateRow, areaM2: number) {
  if (row.mid_man === null || row.per_m2 === null || row.grade === null) return null;
  const mid = row.per_m2.mid * areaM2;
  return {
    mid: roundTo100(mid),
    low: roundTo100((mid * row.low_man!) / row.mid_man),
    high: roundTo100((mid * row.high_man!) / row.mid_man),
    grade: row.grade,
  };
}

export function officetelRolling(
  input: OfficetelBuildInput,
  months: readonly string[],
  calibration: RangeCalibration | null,
): { errs: OffiErr[]; evalTrades: number; noEstimate: number } {
  const errs: OffiErr[] = [];
  let evalTrades = 0;
  let noEstimate = 0;
  for (const m of months) {
    const r = buildOfficetelEstimates({ ...input, calibration, cutoffMonth: addMonths(m, -1) });
    const rows = new Map((r?.rows ?? []).map((x) => [`${x.complex_id}|${x.area_band}`, x]));
    for (const t of input.trades) {
      if (t.direct || t.contract_date.slice(0, 7) !== m) continue;
      evalTrades++;
      const row = rows.get(`${t.officetel_id}|${officetelBand(t.area_m2)}`);
      const u = row ? officetelUnit(row, t.area_m2) : null;
      if (!u) {
        noEstimate++;
        continue;
      }
      errs.push({
        month: m,
        e: u.mid / t.price_man - 1,
        elog: Math.log(t.price_man / u.mid),
        inRange: u.low <= t.price_man && t.price_man <= u.high,
        grade: u.grade,
      });
    }
  }
  return { errs, evalTrades, noEstimate };
}

/** 검증 오차로 범위 보정. 전체 40건 미만이면 null(사례 분위). A는 늘 null */
export function calibrateOfficetel(
  errs: readonly OffiErr[],
  window: { from: string; to: string },
): RangeCalibration | null {
  if (errs.length < PARAMS.RANGE_CAL_MIN_N) return null;
  const c = calibrateRanges(
    errs.map((x) => ({ grade: x.grade, e: x.elog })),
    window,
  );
  return { ...c, by_grade: { ...c.by_grade, A: null } };
}

const r4 = (x: number) => Math.round(x * 10000) / 10000;

export function backtestMetrics(errs: readonly OffiErr[]) {
  const n = errs.length;
  if (!n)
    return {
      n,
      median_abs_error: null,
      mean_error: null,
      within_5: null,
      within_10: null,
      in_range: null,
    };
  const abs = errs.map((x) => Math.abs(x.e));
  return {
    n,
    median_abs_error: r4(median(abs)),
    mean_error: r4(errs.reduce((a, x) => a + x.e, 0) / n),
    within_5: r4(abs.filter((a) => a <= 0.05).length / n),
    within_10: r4(abs.filter((a) => a <= 0.1).length / n),
    in_range: r4(errs.filter((x) => x.inRange).length / n),
  };
}

export interface OfficetelRun {
  result: OfficetelBuildResult;
  periods: ReturnType<typeof backtestPeriods>;
  validation: ReturnType<typeof officetelRolling>;
  evaluation: ReturnType<typeof officetelRolling>;
  calibration: RangeCalibration | null;
}

/** 전체 흐름: 기준월 → 검증 구간 rolling(보정 없이) → 범위 보정 → 최종 평가 rolling 한 번 → 최종 추정 */
export function runOfficetel(input: OfficetelBuildInput): OfficetelRun {
  const first = buildOfficetelEstimates(input);
  if (!first) throw new Error('오피스텔 매매 거래가 없어요');
  const periods = backtestPeriods(first.base_month);
  const validation = officetelRolling(input, periods.validation, null);
  const calibration = calibrateOfficetel(validation.errs, {
    from: periods.validation[0]!,
    to: periods.validation.at(-1)!,
  });
  const evaluation = officetelRolling(input, periods.evaluation, calibration);
  const result = buildOfficetelEstimates({ ...input, calibration })!;
  return { result, periods, validation, evaluation, calibration };
}

// ── 파일 ─────────────────────────────────────────────────────

const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public', 'data', 'gangnam');
const DERIVED = path.join(ROOT, 'data-src', 'derived');
export const OFFICETEL_ESTIMATES_PATH = path.join(PUB, 'officetel-estimates.json');
export const OFFICETEL_GZIP_MAX = 100 * 1024;
const INDEX_PATH = path.join(PUB, 'index.json');
const APT_BACKTEST = path.join(ROOT, 'evals', 'price_backtest.json');
export const OFFICETEL_BACKTEST_FILES = {
  json: path.join(ROOT, 'evals', 'officetel_backtest.json'),
  md: path.join(ROOT, 'evals', 'officetel_backtest.md'),
};

const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;
const readIf = <T>(f: string): T | null => (fs.existsSync(f) ? readJson<T>(f) : null);

export interface LoadedOfficetel {
  input: OfficetelBuildInput;
  complexes: OfficetelComplexesFile;
  sources: GangnamSource[];
  aptRolling: number | null;
}

/** 오피스텔 거래 → officetel_id(build:officetels와 같은 묶기 함수) */
export function officetelSales(
  trades: readonly (OffiTradeRecord & { trade_id: string })[],
  rents: readonly OffiRentRecord[],
): OffiSale[] {
  const g = groupOfficetels(trades, rents, readNameRules(), readOfficetelOverrides());
  return trades.flatMap((t) => {
    if (t.cancelled) return [];
    const id = g.idOf(t.bjd_code, t.building_name);
    return id
      ? [
          {
            trade_id: t.trade_id,
            officetel_id: id,
            bjd_code: t.bjd_code,
            area_m2: t.area_m2,
            floor: t.floor,
            price_man: t.price_man,
            contract_date: t.contract_date,
            direct: t.deal_type.trim() === '직거래',
          },
        ]
      : [];
  });
}

export function loadOfficetel(): LoadedOfficetel {
  const complexes = readJson<OfficetelComplexesFile>(path.join(PUB, 'officetels-complexes.json'));
  const tr = readJson<{
    sources: GangnamSource[];
    records: (OffiTradeRecord & { trade_id: string })[];
  }>(path.join(DERIVED, 'officetel-trades.json'));
  const rn = readJson<{ records: OffiRentRecord[] }>(path.join(DERIVED, 'officetel-rents.json'));
  const aptCx = readJson<{ complexes: Complex[] }>(path.join(PUB, 'complexes.json')).complexes;
  const ids = new Set(aptCx.map((c) => c.complex_id));
  const apt = readJson<{ records: SaleTrade[] }>(path.join(DERIVED, 'trades-matched.json')).records;
  const aptIndexTrades: IndexTrade[] = apt
    .filter(
      (t) =>
        !t.cancelled &&
        t.deal_type.trim() !== '직거래' &&
        t.complex_id &&
        ids.has(t.complex_id) &&
        (t.trade_kind ?? 'sale') === 'sale',
    )
    .map((t) => ({
      complex_id: t.complex_id!,
      area_m2: t.area_m2,
      price_man: t.price_man,
      month: t.contract_date.slice(0, 7),
    }));
  const est = readIf<{ config?: { half_life: number | null } }>(path.join(PUB, 'estimates.json'));
  const bt = readIf<{
    by_official?: { off?: { rolling?: { overall?: { median_abs_error: number | null } } | null } };
  }>(APT_BACKTEST);
  return {
    input: {
      complexes: complexes.complexes,
      trades: officetelSales(tr.records, rn.records),
      aptIndexTrades,
      halfLife:
        est?.config !== undefined ? est.config.half_life : OFFICETEL_PARAMS.DEFAULT_HALF_LIFE,
    },
    complexes,
    sources: tr.sources,
    aptRolling: bt?.by_official?.off?.rolling?.overall?.median_abs_error ?? null,
  };
}

export function toOfficetelFile(
  run: OfficetelRun,
  loaded: LoadedOfficetel,
  now: string,
): OfficetelEstimatesFile {
  const m = backtestMetrics(run.evaluation.errs);
  const backtest: OfficetelBacktest = {
    window: { from: run.periods.evaluation[0]!, to: run.periods.evaluation.at(-1)! },
    n: m.n,
    no_estimate: run.evaluation.noEstimate,
    median_abs_error: m.median_abs_error,
    mean_error: m.mean_error,
    within_5: m.within_5,
    within_10: m.within_10,
    in_range: m.in_range,
    apartment_median_abs_error: loaded.aptRolling,
  };
  return {
    generated_at: now,
    sources: loaded.sources,
    base_month: run.result.base_month,
    index_basis: run.result.index.basis,
    range_calibration: run.calibration,
    grade_cap: 'B',
    half_life: loaded.input.halfLife,
    params: {
      ...OFFICETEL_PARAMS,
      OUTLIER_BAND: PARAMS.OUTLIER_BAND,
      RECENT_MONTHS: PARAMS.RECENT_MONTHS,
      EXT_MONTHS: PARAMS.EXT_MONTHS,
      RANGE_CAL_MIN_N: PARAMS.RANGE_CAL_MIN_N,
    },
    backtest,
    rows: run.result.rows,
  };
}

export function officetelIndexBlock(run: OfficetelRun): NonNullable<IndexFile['officetel']> {
  const ix = run.result.index;
  const t = OFFICETEL_PARAMS;
  return {
    index_basis: ix.basis,
    cells_used: ix.cells,
    trades_used: ix.trades,
    thresholds: { min_cells: t.INDEX_MIN_CELLS, min_trades: t.INDEX_MIN_TRADES },
    base_month: run.result.base_month,
    months:
      ix.basis === 'officetel' && ix.own
        ? ix.own.months.map((m) => ({
            ...m,
            raw: m.raw === null ? null : Math.round(m.raw * 100) / 100,
            smoothed: m.smoothed === null ? null : Math.round(m.smoothed * 100) / 100,
          }))
        : null,
    reason:
      ix.basis === 'officetel'
        ? `셀 ${ix.cells}개(≥${t.INDEX_MIN_CELLS}), 거래 ${ix.trades}건(≥${t.INDEX_MIN_TRADES})이라 오피스텔 자체 지수`
        : `셀 ${ix.cells}개(기준 ${t.INDEX_MIN_CELLS}), 거래 ${ix.trades}건(기준 ${t.INDEX_MIN_TRADES}) 중 문턱 미달이 있어 아파트 지수로 시점 보정`,
  };
}

const pct = (x: number | null) => (x === null ? '—' : `${(x * 100).toFixed(1)}%`);

export function officetelBacktestMd(file: OfficetelEstimatesFile, run: OfficetelRun): string {
  const b = file.backtest!;
  const v = backtestMetrics(run.validation.errs);
  return [
    '# 오피스텔 추정 시세 백테스트(P10, rolling)',
    '',
    `만든 때: ${file.generated_at} (npm run backtest:estimates -- --asset=officetel)`,
    '',
    `기준월 ${file.base_month} · 지수 ${file.index_basis === 'officetel' ? '오피스텔 자체' : '아파트 지수로 대신'} · 반감기 ${file.half_life ?? '없음'} · 검증 ${run.periods.validation.join('·')} · 최종 평가 ${run.periods.evaluation.join('·')}`,
    '',
    '목표를 따로 두지 않는다. 결과를 그대로 적고 아파트(rolling, 공시가격 미사용) 결과와 나란히 둔다.',
    '',
    '| 구분 | 건수 | 중앙 절대오차율 | 평균 오차 | ±5% 이내 | ±10% 이내 | 범위 안 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    `| 오피스텔 검증(범위 보정 전) | ${v.n} | ${pct(v.median_abs_error)} | ${pct(v.mean_error)} | ${pct(v.within_5)} | ${pct(v.within_10)} | — |`,
    `| 오피스텔 최종 평가 | ${b.n} | ${pct(b.median_abs_error)} | ${pct(b.mean_error)} | ${pct(b.within_5)} | ${pct(b.within_10)} | ${pct(b.in_range)} |`,
    `| 아파트 최종 평가(참고) | — | ${pct(b.apartment_median_abs_error)} | — | — | — | — |`,
    '',
    `최종 평가 추정 없음 ${b.no_estimate}건. 범위 보정: ${file.range_calibration ? '검증 구간 오차 분위' : '검증 오차 40건 미만이라 사례 25~75% 분위'}.`,
    '',
  ].join('\n');
}

function main() {
  const loaded = loadOfficetel();
  const run = runOfficetel(loaded.input);
  const now = new Date().toISOString();
  const file = toOfficetelFile(run, loaded, now);
  const content = JSON.stringify(file) + '\n';
  const idx = readJson<IndexFile>(INDEX_PATH);
  const nextIndex: IndexFile = { ...idx, officetel: officetelIndexBlock(run) };
  const indexContent = JSON.stringify(nextIndex) + '\n';
  commitOutputs(
    [
      { file: OFFICETEL_ESTIMATES_PATH, content },
      { file: INDEX_PATH, content: indexContent },
    ],
    () => {
      const errs: string[] = [];
      const p = OfficetelEstimatesFileSchema.safeParse(file);
      if (!p.success)
        errs.push(...p.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`));
      const q = IndexFileSchema.safeParse(nextIndex);
      if (!q.success)
        errs.push(
          ...q.error.issues.slice(0, 5).map((i) => `index ${i.path.join('.')}: ${i.message}`),
        );
      if (file.rows.some((r) => (r.grade as string | null) === 'A'))
        errs.push('오피스텔에 A등급이 있어요');
      errs.push(...scanDescriptionFields(file).map((h) => `쓰면 안 되는 말 ${h}`));
      const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
      if (gz > OFFICETEL_GZIP_MAX) errs.push(`gzip ${(gz / 1024).toFixed(1)}KB > 100KB`);
      return errs;
    },
  );
  const count = (f: (r: OfficetelEstimateRow) => string) =>
    file.rows.reduce<Record<string, number>>((a, r) => ((a[f(r)] = (a[f(r)] ?? 0) + 1), a), {});
  const ib = nextIndex.officetel!;
  console.log(`기준월 ${file.base_month}, 지수 ${ib.index_basis}: ${ib.reason}`);
  console.log(
    `행 ${file.rows.length}개: 등급 ${JSON.stringify(count((r) => r.grade ?? '추정 없음'))}`,
  );
  console.log(`방법 ${JSON.stringify(count((r) => r.primary_method ?? '추정 없음'))}`);
  const cal = file.range_calibration;
  console.log(
    `범위: ${cal ? `검증 오차 보정(B ${JSON.stringify(cal.by_grade.B)}, C ${JSON.stringify(cal.by_grade.C)})` : '사례 25~75% 분위(검증 오차 40건 미만)'}`,
  );
  const b = file.backtest!;
  console.log(
    `최종 평가 rolling ${b.window.from}~${b.window.to}: ${b.n}건, 중앙 절대오차율 ${pct(b.median_abs_error)}, ±5% ${pct(b.within_5)}, ±10% ${pct(b.within_10)}, 범위 안 ${pct(b.in_range)}, 평균 오차 ${pct(b.mean_error)} (아파트 ${pct(b.apartment_median_abs_error)})`,
  );
  const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
  console.log(
    `→ ${path.relative(ROOT, OFFICETEL_ESTIMATES_PATH)}: ${(content.length / 1024).toFixed(1)}KB, gzip ${(gz / 1024).toFixed(1)}KB`,
  );
}

/** backtest.ts --asset=officetel */
export function officetelBacktestMain(): void {
  const loaded = loadOfficetel();
  const run = runOfficetel(loaded.input);
  const file = toOfficetelFile(run, loaded, new Date().toISOString());
  fs.mkdirSync(path.dirname(OFFICETEL_BACKTEST_FILES.json), { recursive: true });
  const v = backtestMetrics(run.validation.errs);
  fs.writeFileSync(
    OFFICETEL_BACKTEST_FILES.json,
    JSON.stringify(
      {
        generated_at: file.generated_at,
        base_month: file.base_month,
        index_basis: file.index_basis,
        periods: run.periods,
        validation: v,
        evaluation: file.backtest,
      },
      null,
      1,
    ) + '\n',
  );
  fs.writeFileSync(OFFICETEL_BACKTEST_FILES.md, officetelBacktestMd(file, run));
  const b = file.backtest!;
  console.log(
    `[officetel rolling] 평가 ${b.window.from}~${b.window.to} ${b.n}건(추정 없음 ${b.no_estimate}): 중앙 절대오차율 ${pct(b.median_abs_error)}, ±5% ${pct(b.within_5)}, ±10% ${pct(b.within_10)}, 범위 안 ${pct(b.in_range)}, 평균 오차 ${pct(b.mean_error)}`,
  );
  console.log(`  아파트 rolling 중앙 절대오차율 ${pct(b.apartment_median_abs_error)}`);
  console.log(`→ ${path.relative(ROOT, OFFICETEL_BACKTEST_FILES.md)}`);
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
