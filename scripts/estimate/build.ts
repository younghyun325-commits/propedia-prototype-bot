/**
 * P6 B-3 단지 × 평형대 추정 시세
 *   npm run build:estimates
 *
 * 입력: public/data/gangnam/complexes.json, data-src/derived/trades-matched.json, presale-matched.json,
 *       (공시가격 확정 시) data-src/derived/official-apt-summary.json, public/data/rules.json(현실화율)
 * 결과: public/data/gangnam/index.json(시점 지수), estimates.json(추정), official-summary.json(공시가격 확정 시에만)
 *
 * 방법(위에서부터 조건을 만족하는 첫 방법): M1b-same → M1a-same → M1b-dong → M1a-ext → M2 → 추정 없음.
 * 공시가격 열 배치가 확정되지 않았으면(official-apt-layout.yaml confirmed: false) M1b·M2를 쓰지 않는다.
 * 계산은 buildEstimates(순수 함수). 백테스트(backtest.ts)가 같은 함수를 학습 구간 데이터로 부른다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { z } from 'zod';
import {
  DEFAULT_CONFIG,
  PARAMS,
  addMonths,
  applyCrossCheck,
  baseGrade,
  calibratedRange,
  capGrade,
  floorBand,
  m2Value,
  topFloorOf,
  makeOfficialLookup,
  median,
  noEstimateReason,
  selectMethod,
  toDisplayComps,
  configLabel,
  METHOD_LABEL,
  type EstimateConfig,
  type FloorBasis,
  type MethodInput,
} from '../../src/engine/estimate';
import { roundTo100 } from '../../src/engine/finance';
import { AREA_BANDS, areaBand, type AreaBand } from '../../src/engine/areaBand';
import { getRule } from '../../src/engine/rules';
import type { Rule } from '../../src/data/types';
import type { Complex, GangnamSource } from '../../src/data/gangnam';
import {
  EstimatesFileSchema,
  IndexFileSchema,
  OfficialSummaryPublicSchema,
  type EstimateRow,
  type EstimatesFile,
  type IndexFile,
  type OfficialSummaryPublic,
  type OfficialSummaryRow,
  type RangeCalibration,
} from '../../src/data/estimates';
import {
  computeIndex,
  computeJeonseIndex,
  dongChanges,
  makeTau,
  periodEndingAt,
  type IndexResult,
  type JeonseIndexResult,
  type JeonseRecord,
} from './index';
import { scanDescriptionFields } from '../../src/lib/wording';
import { prepareComps, type PreparedCompX, type SaleTrade } from './comps';

// ── 입력 ─────────────────────────────────────────────────────

export interface PresaleInput {
  bjd_code: string;
  area_m2: number;
  price_man: number;
  contract_date: string;
  cancelled: boolean;
}

export interface OfficialInput {
  base_year: number;
  by_bucket: readonly OfficialSummaryRow[];
  by_band: readonly {
    complex_id: string;
    area_band: AreaBand;
    units: number;
    median_price_man: number;
    median_area_m2: number;
  }[];
}

export interface BuildInput {
  complexes: readonly (Pick<
    Complex,
    'complex_id' | 'bjd_code' | 'dong_name' | 'build_year' | 'approved_on'
  > & { top_floor?: number | null })[];
  trades: readonly SaleTrade[];
  presale: readonly PresaleInput[];
  /** 공시가격(확정 시에만 넘긴다. null이면 official_status 'unconfirmed') */
  official: OfficialInput | null;
  /** 현실화율 비율(공시가격 기준연도). 없으면 null */
  realization: number | null;
  /** 학습 구간 끝(YYYY-MM, 포함). 백테스트용. 이 달 뒤 거래는 아무 계산에도 쓰지 않는다 */
  cutoffMonth?: string;
  /** comps 표시 건수(기본 10) */
  compsLimit?: number;
  /** P6.1 설정(층 보정·최근 가중). 기본은 둘 다 끔 */
  config?: EstimateConfig;
  /** P6.1 범위 보정(검증 구간 오차). 없으면 사례 25~75% 분위 */
  calibration?: RangeCalibration | null;
}

export interface BuildResult {
  index: IndexResult;
  /** 층 효과 진단: 층 구간을 넣어 푼 계수(층 보정을 끈 설정이어도 보고용으로 구한다, 적용은 하지 않음) */
  floorDiag: Pick<IndexResult, 'floor_effects' | 'floor_n' | 'floor_unknown_n'>;
  period: { from: string; to: string };
  dong_change_3y: IndexFile['dong_change_3y'];
  rows: EstimateRow[];
  official_status: 'confirmed' | 'unconfirmed';
  config: EstimateConfig;
  calibration: RangeCalibration | null;
}

const round1 = (x: number) => Math.round(x * 10) / 10;
const round4 = (x: number) => Math.round(x * 10000) / 10000;

export function buildYearOf(c: Pick<Complex, 'build_year' | 'approved_on'>): number | null {
  return c.build_year ?? (c.approved_on ? Number(c.approved_on.slice(0, 4)) : null);
}

/** 순수 함수: 입력 → 지수 + 추정 행 */
export function buildEstimates(input: BuildInput): BuildResult | null {
  const cutoff = input.cutoffMonth;
  const inWindow = (date: string) => !cutoff || date.slice(0, 7) <= cutoff;
  const trades = input.trades.filter((t) => inWindow(t.contract_date));
  const presale = input.presale.filter((t) => inWindow(t.contract_date));
  if (!trades.length) return null;
  const config = input.config ?? DEFAULT_CONFIG;
  const calibration = input.calibration ?? null;

  // B-1 지수: 아파트 매매(직거래·해제 제외)
  const indexTrades = trades
    .filter(
      (t) =>
        !t.cancelled &&
        t.deal_type.trim() !== '직거래' &&
        t.complex_id &&
        (t.trade_kind ?? 'sale') === 'sale',
    )
    .map((t) => ({
      complex_id: t.complex_id!,
      bjd_code: t.bjd_code,
      area_m2: t.area_m2,
      price_man: t.price_man,
      floor: t.floor,
      month: t.contract_date.slice(0, 7),
    }));
  const lastMonth = indexTrades
    .map((t) => t.month)
    .sort()
    .at(-1);
  if (!lastMonth) return null;
  const period = periodEndingAt(lastMonth);
  // P6.1 단지 최고층: K-apt 최고층, 없으면 36개월 거래(해제 제외, 학습 구간 안) 최대 층(5건 이상)
  const floorsByComplex = new Map<string, number[]>();
  for (const t of trades) {
    if (t.cancelled || !t.complex_id || t.contract_date.slice(0, 7) < period.from) continue;
    if ((t.trade_kind ?? 'sale') !== 'sale') continue;
    floorsByComplex.set(t.complex_id, [...(floorsByComplex.get(t.complex_id) ?? []), t.floor]);
  }
  const topOf = new Map<string, { top: number | null; basis: FloorBasis }>(
    input.complexes.map((c) => [
      c.complex_id,
      topFloorOf(c.top_floor ?? null, floorsByComplex.get(c.complex_id) ?? []),
    ]),
  );
  const bandOf = (cid: string, floor: number) => floorBand(floor, topOf.get(cid)?.top ?? null);
  const inPeriod = indexTrades.filter((t) => t.month >= period.from);
  const withBands = inPeriod.map(({ floor, ...t }) => ({
    ...t,
    floor_band: bandOf(t.complex_id, floor),
  }));
  const windowed = config.floor ? withBands : inPeriod.map(({ floor: _f, ...t }) => (void _f, t));
  const index = computeIndex(windowed, { period });
  const floorDiag = config.floor
    ? index
    : computeIndex(withBands, { period, baseMonth: index?.base_month });
  if (!index) return null;
  const base = index.base_month;
  const dongNames = new Map(input.complexes.map((c) => [c.bjd_code, c.dong_name]));
  const dong_change_3y = dongChanges(windowed, dongNames, base, period);

  // B-2 사례
  const tau = makeTau(index);
  const off = input.official;
  const lookup = off ? makeOfficialLookup(off.by_bucket) : null;
  const tradesIn36 = trades.filter((t) => t.contract_date.slice(0, 7) >= period.from);
  const { comps, excluded } = prepareComps(
    tradesIn36,
    tau,
    lookup,
    config.floor ? { effects: index.floor_effects, bandOf } : null,
  );

  const from12 = addMonths(base, -(PARAMS.RECENT_MONTHS - 1));
  const byComplex = new Map<string, PreparedCompX[]>();
  for (const c of comps) byComplex.set(c.complex_id, [...(byComplex.get(c.complex_id) ?? []), c]);
  const exclByKey = new Map<string, { direct_deal: number; outlier: number }>();
  for (const e of excluded) {
    if (!e.complex_id || (e.reason !== 'direct_deal' && e.reason !== 'outlier')) continue;
    const k = `${e.complex_id}|${e.band}`;
    const v = exclByKey.get(k) ?? { direct_deal: 0, outlier: 0 };
    v[e.reason]++;
    exclByKey.set(k, v);
  }
  // 평형대 목록: 거래(해제 제외, 직거래 포함)가 있었거나 공시가격 호가 있는 평형대
  const bandsOf = new Map<string, Set<AreaBand>>();
  const tradeAreas = new Map<string, number[]>();
  for (const t of tradesIn36) {
    if (t.cancelled || !t.complex_id || (t.trade_kind ?? 'sale') !== 'sale') continue;
    const b = areaBand(t.area_m2);
    bandsOf.set(t.complex_id, (bandsOf.get(t.complex_id) ?? new Set()).add(b));
    const k = `${t.complex_id}|${b}`;
    tradeAreas.set(k, [...(tradeAreas.get(k) ?? []), t.area_m2]);
  }
  const offBand = new Map((off?.by_band ?? []).map((r) => [`${r.complex_id}|${r.area_band}`, r]));
  for (const r of off?.by_band ?? []) {
    bandsOf.set(r.complex_id, (bandsOf.get(r.complex_id) ?? new Set()).add(r.area_band));
  }
  // 신축 참고: 법정동별 최근 12개월 분양권·입주권 ㎡당 중앙값
  const presaleByDong = new Map<string, number[]>();
  for (const p of presale) {
    if (p.cancelled || p.contract_date.slice(0, 7) < from12) continue;
    presaleByDong.set(p.bjd_code, [
      ...(presaleByDong.get(p.bjd_code) ?? []),
      p.price_man / p.area_m2,
    ]);
  }
  const info = new Map(input.complexes.map((c) => [c.complex_id, c]));

  const rows: EstimateRow[] = [];
  for (const c of input.complexes) {
    const bands = bandsOf.get(c.complex_id);
    if (!bands) continue;
    const mine = byComplex.get(c.complex_id) ?? [];
    const by = buildYearOf(c);
    for (const band of AREA_BANDS.filter((b) => bands.has(b))) {
      const k = `${c.complex_id}|${band}`;
      const same36 = mine.filter((x) => x.band === band);
      const same12 = same36.filter((x) => x.month >= from12);
      const ob = offBand.get(k) ?? null;
      const bTarget = off && ob ? ob.median_price_man : null;
      const areas = tradeAreas.get(k) ?? [];
      const targetArea = ob
        ? ob.median_area_m2
        : median(same36.length ? same36.map((x) => x.area_m2) : areas);
      const dongR12 =
        off && by !== null
          ? comps.filter((x) => {
              if (x.r === null || x.month < from12) return false;
              const ci = info.get(x.complex_id);
              if (!ci || ci.bjd_code !== c.bjd_code) return false;
              const y = buildYearOf(ci);
              return y !== null && Math.abs(y - by) <= PARAMS.DONG_BUILD_YEAR_WINDOW;
            })
          : [];
      const mi: MethodInput = {
        officialConfirmed: !!off,
        bTarget,
        targetArea,
        targetBand: band,
        baseMonth: base,
        halfLife: config.halfLife,
        realization: input.realization,
        same12,
        sameComplexR12: mine.filter((x) => x.r !== null && x.month >= from12),
        dongR12,
        same36,
      };
      const res = selectMethod(mi);
      const tf = topOf.get(c.complex_id) ?? { top: null, basis: 'none' as const };
      const excl = exclByKey.get(k) ?? { direct_deal: 0, outlier: 0 };
      const reasons: string[] = [];
      const presaleList = presaleByDong.get(c.bjd_code);
      const nearby = presaleList?.length ? Math.round(median(presaleList)) : null;
      if (!off)
        reasons.push('공시가격 열 배치 확인 전이라 배수법(M1b)·현실화율 역산(M2)을 쓰지 않음');
      if (!res) {
        rows.push({
          complex_id: c.complex_id,
          area_band: band,
          target_area_m2: Math.round(targetArea * 100) / 100,
          B_target_man: bTarget,
          low_man: null,
          mid_man: null,
          high_man: null,
          grade: null,
          primary_method: null,
          range_basis: null,
          dispersion: null,
          r_scope: null,
          top_floor: tf.top,
          floor_basis: tf.basis,
          per_m2: null,
          r: null,
          cross_check: null,
          n_comps: 0,
          comps: toDisplayComps(same36, input.compsLimit ?? 10, c.complex_id),
          excluded: excl,
          nearby_presale_per_m2: nearby,
          reasons: [`추정 없음: ${noEstimateReason(mi)}`, ...reasons],
        });
        continue;
      }
      const n = res.comps.length;
      let grade = capGrade(baseGrade(res.method, n, res.dispersion), res.rScope);
      if (res.rScope === 'complex')
        reasons.push(
          '같은 평형대 배수 사례가 3건 미만이라 같은 단지 전체 평형대로 넓힘(신뢰도 최대 B)',
        );
      if (res.rScope === 'dong_all_bands')
        reasons.push(
          '같은 평형대 배수 사례가 5건 미만이라 같은 동 전체 평형대로 넓힘(신뢰도 최대 C)',
        );
      let cross: EstimateRow['cross_check'] = null;
      if (res.method !== 'M2' && off && bTarget !== null && input.realization !== null) {
        const m2 = m2Value(bTarget, input.realization);
        const diff = res.mid / m2 - 1;
        cross = { m2_man: roundTo100(m2), diff_pct: round1(diff * 100) };
        const cc = applyCrossCheck(grade, diff);
        if (cc.downgraded) {
          reasons.push(
            `교차검증(현실화율 역산) 차이 ${cross.diff_pct > 0 ? '+' : ''}${cross.diff_pct}%로 신뢰도 ${grade}→${cc.grade}`,
          );
        }
        grade = cc.grade;
      }
      // P6.1 범위: 검증 구간 오차로 정한 약 80% 구간(등급별). 보정값이 없으면 사례 25~75% 분위
      const cal = res.method === 'M2' ? null : calibratedRange(res.mid, grade, calibration);
      const range = cal ?? { low: res.low, high: res.high };
      const rangeBasis = res.method === 'M2' ? 'fixed_pm15' : cal ? 'calibrated' : 'quartile';
      reasons.unshift(
        res.method === 'M2'
          ? `주 방법: ${METHOD_LABEL.M2}(공시가격 ÷ 현실화율), 범위 ±${PARAMS.M2_RANGE * 100}%`
          : `주 방법: ${METHOD_LABEL[res.method]}(사례 ${n}건, 사례 분산 ${(res.dispersion! * 100).toFixed(1)}%)`,
      );
      if (config.floor) reasons.push('중간층(상대층 0.4~0.8) 기준으로 층 보정한 값');
      if (config.halfLife !== null) reasons.push(`최근 거래 가중(반감기 ${config.halfLife}개월)`);
      if (excl.direct_deal) reasons.push(`직거래 ${excl.direct_deal}건은 사례에서 뺌(건수만 기록)`);
      if (excl.outlier)
        reasons.push(
          `이상치 ${excl.outlier}건 제외(셀 중앙값 대비 ±${PARAMS.OUTLIER_BAND * 100}% 밖)`,
        );
      const area = targetArea;
      rows.push({
        complex_id: c.complex_id,
        area_band: band,
        target_area_m2: Math.round(area * 100) / 100,
        B_target_man: bTarget,
        low_man: roundTo100(range.low),
        mid_man: roundTo100(res.mid),
        high_man: roundTo100(range.high),
        grade,
        primary_method: res.method,
        range_basis: rangeBasis,
        dispersion: res.dispersion === null ? null : round4(res.dispersion),
        r_scope: res.rScope,
        top_floor: tf.top,
        floor_basis: tf.basis,
        per_m2: {
          low: round1(range.low / area),
          mid: round1(res.mid / area),
          high: round1(range.high / area),
        },
        r: res.r
          ? { low: round4(res.r.low), mid: round4(res.r.mid), high: round4(res.r.high) }
          : null,
        cross_check: cross,
        n_comps: n,
        comps: toDisplayComps(res.comps, input.compsLimit ?? 10, c.complex_id),
        excluded: excl,
        nearby_presale_per_m2: nearby,
        reasons,
      });
    }
  }
  return {
    index,
    floorDiag: {
      floor_effects: floorDiag?.floor_effects ?? index.floor_effects,
      floor_n: floorDiag?.floor_n ?? index.floor_n,
      floor_unknown_n: floorDiag?.floor_unknown_n ?? index.floor_unknown_n,
    },
    period,
    dong_change_3y,
    rows,
    official_status: off ? 'confirmed' : 'unconfirmed',
    config,
    calibration,
  };
}

// ── 파일 ─────────────────────────────────────────────────────

const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public', 'data', 'gangnam');
const DERIVED = path.join(ROOT, 'data-src', 'derived');
export const ESTIMATE_FILES = {
  index: path.join(PUB, 'index.json'),
  estimates: path.join(PUB, 'estimates.json'),
  officialSummary: path.join(PUB, 'official-summary.json'),
};
export const GZIP_TARGET = 300 * 1024;
/** P8 A-1 설정 선택 기록 */
export const SELECTION_LOG = path.join(process.cwd(), 'evals', 'estimate_selection_log.json');
/** 쓰면 안 되는 말 목록은 src/lib/wording.ts 한 곳(설명 필드만 검사, 고유명사 필드는 허용) */
export { FORBIDDEN_WORDS } from '../../src/lib/wording';

const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;
const readIf = <T>(f: string): T | null => (fs.existsSync(f) ? readJson<T>(f) : null);

interface Derived<T> {
  generated_at: string;
  sources: GangnamSource[];
  records: T[];
}

export interface LoadedInputs {
  input: Omit<BuildInput, 'cutoffMonth'>;
  sources: GangnamSource[];
  officialSources: GangnamSource[];
  realizationRule: Rule | null;
  officialReason: string;
}

/** 공시가격 상태: 열 배치 confirmed + 요약 파일이 있어야 confirmed */
export function readOfficial(): {
  official: OfficialInput | null;
  sources: GangnamSource[];
  reason: string;
} {
  const layoutFile = path.join(ROOT, 'data-src', 'official-apt-layout.yaml');
  const confirmed =
    fs.existsSync(layoutFile) && /^confirmed:\s*true\b/m.test(fs.readFileSync(layoutFile, 'utf8'));
  if (!confirmed)
    return {
      official: null,
      sources: [],
      reason: '열 배치 확인 전(official-apt-layout.yaml confirmed: false)',
    };
  const summary = readIf<{
    base_year: number;
    sources: GangnamSource[];
    by_bucket: OfficialSummaryRow[];
    by_band: OfficialInput['by_band'];
  }>(path.join(DERIVED, 'official-apt-summary.json'));
  if (!summary)
    return {
      official: null,
      sources: [],
      reason: '열 배치는 확정됐지만 load:official 결과(official-apt-summary.json)가 없음',
    };
  if (summary.by_band.some((r) => typeof r.median_area_m2 !== 'number')) {
    return {
      official: null,
      sources: [],
      reason:
        'official-apt-summary.json이 P6 이전 형식(면적 중앙값 없음). load:official을 다시 실행',
    };
  }
  return {
    official: {
      base_year: summary.base_year,
      by_bucket: summary.by_bucket.map((r) => ({ ...r })),
      by_band: summary.by_band,
    },
    sources: summary.sources,
    reason: `${summary.base_year}.1.1 기준 공시가격`,
  };
}

export function loadInputs(): LoadedInputs {
  const complexesFile = readJson<{ sources: GangnamSource[]; complexes: Complex[] }>(
    path.join(PUB, 'complexes.json'),
  );
  const trades = readJson<Derived<SaleTrade>>(path.join(DERIVED, 'trades-matched.json'));
  const presale = readIf<Derived<PresaleInput & { trade_kind: string }>>(
    path.join(DERIVED, 'presale-matched.json'),
  );
  const rules = readJson<{ rules: Rule[] }>(path.join(ROOT, 'public', 'data', 'rules.json')).rules;
  const off = readOfficial();
  let realization: number | null = null;
  let realizationRule: Rule | null = null;
  if (off.official) {
    const y = off.official.base_year;
    realizationRule = getRule(rules, `realization.apt.${y}`, `${y}-01-01`) ?? null;
    realization =
      realizationRule && realizationRule.unit === 'ratio' && realizationRule.value !== null
        ? realizationRule.value.ratio
        : null;
  }
  const complexIds = new Set(complexesFile.complexes.map((c) => c.complex_id));
  return {
    input: {
      complexes: complexesFile.complexes,
      // complexes.json에 없는 단지(분류 '기타' 등)는 사례·지수에서 뺀다
      trades: trades.records.map((t) => ({
        ...t,
        complex_id: t.complex_id && complexIds.has(t.complex_id) ? t.complex_id : null,
      })),
      presale: presale?.records ?? [],
      official: off.official,
      realization,
    },
    sources: [
      ...trades.sources.filter((s) => /매매/.test(s.title)),
      ...complexesFile.sources.filter((s) => /단지/.test(s.title)),
      ...(presale?.sources ?? []),
    ],
    officialSources: off.sources,
    realizationRule,
    officialReason: off.reason,
  };
}

const uniqSources = (xs: readonly GangnamSource[]) => [
  ...new Map(xs.map((s) => [s.url, s])).values(),
];

export function toFiles(
  r: BuildResult,
  loaded: LoadedInputs,
  now: string,
  selectedOn: { from: string; to: string } | null = null,
  floorCaution: EstimatesFile['floor_caution'] = null,
  extra: { jeonse?: JeonseIndexResult | null; officetel?: IndexFile['officetel'] } = {},
): { index: IndexFile; estimates: EstimatesFile; officialSummary: OfficialSummaryPublic | null } {
  const sources = uniqSources(loaded.sources);
  const index: IndexFile = {
    generated_at: now,
    sources,
    base_month: r.index.base_month,
    method: {
      model: r.config.floor
        ? 'log(㎡당 가격) = 셀 고정효과 + 월 효과 + 층 구간 효과(F4 = 0) (고정효과 번갈아 평균 제거)'
        : 'log(㎡당 가격) = 셀 고정효과 + 월 효과 (두 방향 고정효과 번갈아 평균 제거)',
      cell: 'complex_id × 전용면적 ±1.5㎡ 묶음',
      min_cell_trades: PARAMS.MIN_CELL_TRADES,
      provisional_min_n: PARAMS.PROVISIONAL_MIN_N,
      smoothing: '3개월 중앙 이동평균(앞뒤 provisional 달은 창에서 뺌)',
      iterations: r.index.iterations,
      converged: r.index.converged,
      trades_used: r.index.trades_used,
      cells_used: r.index.cells_used,
    },
    months: r.index.months.map((m) => ({
      ...m,
      raw: m.raw === null ? null : Math.round(m.raw * 100) / 100,
      smoothed: m.smoothed === null ? null : Math.round(m.smoothed * 100) / 100,
    })),
    floor_effects: {
      used: r.config.floor,
      bands: (['F1', 'F2', 'F3', 'F4', 'F5'] as const).map((band) => ({
        band,
        effect: round4(r.floorDiag.floor_effects[band]),
        applied: round4(r.index.floor_effects[band]),
        n: r.floorDiag.floor_n[band],
      })),
      unknown_n: r.floorDiag.floor_unknown_n,
    },
    dong_change_3y: r.dong_change_3y,
    ...(extra.jeonse ? { jeonse: jeonseBlock(extra.jeonse) } : {}),
    ...(extra.officetel ? { officetel: extra.officetel } : {}),
  };
  const rr = loaded.realizationRule;
  const estimates: EstimatesFile = {
    generated_at: now,
    sources: uniqSources([...sources, ...loaded.officialSources]),
    base_month: r.index.base_month,
    official_status: r.official_status,
    official_base_year: loaded.input.official?.base_year ?? null,
    realization: rr
      ? {
          rule_key: rr.rule_key,
          version: rr.version,
          label: rr.label,
          verified: rr.verified,
          source_title: rr.source_title ?? '출처 원문 확인 필요',
          checked_on: rr.checked_on,
          ratio: loaded.input.realization,
        }
      : null,
    params: Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, v])),
    config: { floor: r.config.floor, half_life: r.config.halfLife, selected_on: selectedOn },
    floor_effects: {
      F1: round4(r.index.floor_effects.F1),
      F2: round4(r.index.floor_effects.F2),
      F3: round4(r.index.floor_effects.F3),
      F4: round4(r.index.floor_effects.F4),
      F5: round4(r.index.floor_effects.F5),
    },
    range_calibration: r.calibration,
    floor_caution: floorCaution,
    rows: r.rows,
  };
  const off = loaded.input.official;
  const officialSummary: OfficialSummaryPublic | null = off
    ? {
        generated_at: now,
        sources: uniqSources(loaded.officialSources),
        base_year: off.base_year,
        rows: off.by_bucket.map((b) => ({
          complex_id: b.complex_id,
          area_bucket_m2: b.area_bucket_m2,
          floor: b.floor,
          units: b.units,
          median_price_man: b.median_price_man,
        })),
      }
    : null;
  return { index, estimates, officialSummary };
}

const round2 = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);

/** P10 A-1 index.json jeonse 블록(매매 지수와 같은 키 이름) */
export function jeonseBlock(j: JeonseIndexResult): NonNullable<IndexFile['jeonse']> {
  return {
    base_month: j.index.base_month,
    method: {
      model:
        'log(㎡당 전세 보증금) = 셀 고정효과 + 월 효과 (층 효과 없음, 두 방향 고정효과 번갈아 평균 제거)',
      cell: 'complex_id × 전용면적 ±1.5㎡ 묶음 (신규 전세만, 월세 0원)',
      min_cell_trades: PARAMS.MIN_CELL_TRADES,
      provisional_min_n: PARAMS.PROVISIONAL_MIN_N,
      smoothing: '3개월 중앙 이동평균(앞뒤 provisional 달은 창에서 뺌)',
      iterations: j.index.iterations,
      converged: j.index.converged,
      trades_used: j.index.trades_used,
      cells_used: j.index.cells_used,
    },
    months: j.index.months.map((m) => ({ ...m, raw: round2(m.raw), smoothed: round2(m.smoothed) })),
    dong_change_3y: j.dong_change_3y,
  };
}

/** P10 A-1 아파트 전월세(rents-matched.json) → 전세 지수. 기준월·기간은 매매 지수와 같게 */
export function jeonseFromRents(
  records: readonly JeonseRecord[],
  r: BuildResult,
  complexes: readonly Pick<Complex, 'complex_id' | 'bjd_code' | 'dong_name'>[],
): JeonseIndexResult | null {
  return computeJeonseIndex(records, {
    baseMonth: r.index.base_month,
    period: r.period,
    dongNames: new Map(complexes.map((c) => [c.bjd_code, c.dong_name])),
    complexIds: new Set(complexes.map((c) => c.complex_id)),
  });
}

/** 결과물 검사(zod + 금지어 + 동·호 원자료 없음) */
export function checkOutputs(files: ReturnType<typeof toFiles>): string[] {
  const errs: string[] = [];
  const zerr = (name: string, s: z.ZodType, v: unknown) => {
    const p = s.safeParse(v);
    if (!p.success)
      errs.push(
        ...p.error.issues.slice(0, 5).map((i) => `${name} ${i.path.join('.')}: ${i.message}`),
      );
  };
  zerr('index.json', IndexFileSchema, files.index);
  zerr('estimates.json', EstimatesFileSchema, files.estimates);
  if (files.officialSummary)
    zerr('official-summary.json', OfficialSummaryPublicSchema, files.officialSummary);
  const text = JSON.stringify(files);
  for (const hit of scanDescriptionFields(files)) errs.push(`결과물에 쓰면 안 되는 말 ${hit}`);
  if (/"(ho|dong)"\s*:/.test(text)) errs.push('결과물에 동·호 필드가 있어요');
  return errs;
}

function writeAtomic(outputs: { file: string; content: string }[]): void {
  const tmps = outputs.map((o) => ({ ...o, tmp: `${o.file}.tmp-${process.pid}` }));
  try {
    for (const t of tmps) fs.writeFileSync(t.tmp, t.content);
    for (const t of tmps) JSON.parse(fs.readFileSync(t.tmp, 'utf8'));
    for (const t of tmps) fs.renameSync(t.tmp, t.file);
  } finally {
    for (const t of tmps) if (fs.existsSync(t.tmp)) fs.rmSync(t.tmp);
  }
}

const kb = (n: number) => `${(n / 1024).toFixed(1)}KB`;

async function main() {
  const loaded = loadInputs();
  const now = new Date().toISOString();
  // P6.1: 검증 구간 rolling 성적으로 설정을 고르고, 그 오차로 범위를 보정한다(최종 평가 구간은 보지 않는다)
  const { selectAndCalibrate, selectionLogEntry, appendSelectionLog } = await import('./select');
  const sel = selectAndCalibrate(loaded.input);
  const selectedOn = { from: sel.periods.validation[0]!, to: sel.periods.validation.at(-1)! };
  // P10 A-1 전세 지수(아파트 신규 전세). B-3 오피스텔 지수 선택 블록은 build:officetel-estimates가 쓰므로 그대로 둔다
  const rentsFile = path.join(DERIVED, 'rents-matched.json');
  const rentRecords = readIf<Derived<JeonseRecord>>(rentsFile)?.records ?? [];
  const prevIndex = readIf<IndexFile>(ESTIMATE_FILES.index);
  let limit = 10;
  let files: ReturnType<typeof toFiles>;
  let jeonse: JeonseIndexResult | null;
  let contents: { file: string; content: string }[];
  for (;;) {
    const r = buildEstimates({
      ...loaded.input,
      compsLimit: limit,
      config: sel.chosen,
      calibration: sel.calibration,
    });
    if (!r) throw new Error('추정할 거래가 없어요(trades-matched.json 확인)');
    jeonse = jeonseFromRents(rentRecords, r, loaded.input.complexes);
    files = toFiles(r, loaded, now, selectedOn, sel.floor_caution, {
      jeonse,
      officetel: prevIndex?.officetel,
    });
    const errs = checkOutputs(files);
    if (errs.length) {
      console.error('검사 실패 — 기존 파일을 바꾸지 않았어요:\n  ' + errs.join('\n  '));
      process.exit(1);
    }
    contents = [
      { file: ESTIMATE_FILES.index, content: JSON.stringify(files.index) + '\n' },
      { file: ESTIMATE_FILES.estimates, content: JSON.stringify(files.estimates) + '\n' },
      ...(files.officialSummary
        ? [
            {
              file: ESTIMATE_FILES.officialSummary,
              content: JSON.stringify(files.officialSummary) + '\n',
            },
          ]
        : []),
    ];
    const gz = gzipSync(Buffer.from(contents[1]!.content), { level: 9 }).length;
    if (gz > GZIP_TARGET && limit > 5) {
      console.warn(`estimates.json gzip ${kb(gz)} > 300KB → comps를 5건으로 줄여 다시 만들어요`);
      limit = 5;
      continue;
    }
    break;
  }
  // P8 A-1: 선택 기록. 같은 base_month면 마지막 항목을 바꾼다
  const prevLog = fs.existsSync(SELECTION_LOG)
    ? (JSON.parse(fs.readFileSync(SELECTION_LOG, 'utf8')) as Parameters<
        typeof appendSelectionLog
      >[0])
    : [];
  const log = appendSelectionLog(prevLog, selectionLogEntry(sel, now));
  writeAtomic([...contents, { file: SELECTION_LOG, content: JSON.stringify(log, null, 2) + '\n' }]);
  // 공시가격 확정 전이면 화면용 공시가격 요약을 남겨 두지 않는다
  if (!files.officialSummary && fs.existsSync(ESTIMATE_FILES.officialSummary))
    fs.rmSync(ESTIMATE_FILES.officialSummary);

  const e = files.estimates;
  const count = (f: (r: EstimateRow) => string) =>
    e.rows.reduce<Record<string, number>>((a, r) => ((a[f(r)] = (a[f(r)] ?? 0) + 1), a), {});
  console.log(`기준월 ${e.base_month}, 공시가격 ${e.official_status}(${loaded.officialReason})`);
  console.log(
    `설정(검증 ${selectedOn.from}~${selectedOn.to} rolling): ${configLabel(sel.chosen)} — ` +
      sel.validation
        .map(
          (v) =>
            `${configLabel(v.config)} ${v.median_abs_error === null ? '—' : (v.median_abs_error * 100).toFixed(2) + '%'}`,
        )
        .join(' / '),
  );
  console.log(
    `  선택 이유: ${log.at(-1)!.reason} (기록 ${log.length}개 → evals/estimate_selection_log.json)`,
  );
  console.log(
    `  층 구간 검증 오차: ${Object.entries(sel.floor_caution)
      .map(([b, c]) => `${b} ${c ? `${(c.mape * 100).toFixed(1)}%(${c.n})` : '—'}`)
      .join(' · ')}`,
  );
  for (const g of ['A', 'B', 'C'] as const) {
    const c = sel.calibration.by_grade[g];
    if (c)
      console.log(
        `  범위 보정 ${g}: q10 ${c.q10}, q90 ${c.q90}, n ${c.n}${c.merged_with ? `(+${c.merged_with})` : ''}`,
      );
  }
  console.log(
    `단지×평형대 ${e.rows.length}행: 등급 ${JSON.stringify(count((r) => r.grade ?? '추정 없음'))}`,
  );
  console.log(`주 방법 ${JSON.stringify(count((r) => r.primary_method ?? '추정 없음'))}`);
  const jb = files.index.jeonse;
  if (jb) {
    console.log(
      `전세 지수: 기준월 ${jb.base_month}, 거래 ${jb.method.trades_used}건·셀 ${jb.method.cells_used}개, 반복 ${jb.method.iterations}번(${jb.method.converged ? '수렴' : '미수렴'})`,
    );
    for (const m of jb.months.slice(-12))
      console.log(
        `  ${m.month} raw ${m.raw ?? '—'} smoothed ${m.smoothed ?? '—'} n ${m.n}${m.provisional ? ' (provisional)' : ''}`,
      );
    console.log(
      '  동별 전세 3년 변동률: ' +
        jb.dong_change_3y
          .map(
            (d) => `${d.dong_name} ${d.change_pct === null ? 'null' : d.change_pct + '%'}(${d.n})`,
          )
          .join(' · '),
    );
  } else console.log('전세 지수: 기준월에 전세 값이 없어 만들지 않았어요');
  for (const c of contents) {
    const b = fs.readFileSync(c.file);
    console.log(
      `  ${path.relative(ROOT, c.file)}: ${kb(b.length)}, gzip ${kb(gzipSync(b, { level: 9 }).length)}`,
    );
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
