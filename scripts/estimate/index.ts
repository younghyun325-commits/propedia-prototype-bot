/**
 * P6 B-1 시점 보정 지수. 순수 함수.
 *
 * 모형: log(㎡당 가격) = 셀 고정효과 + 월 효과 + 오차.
 *   셀 = complex_id × 전용면적 묶음(±1.5㎡). 셀 안 거래가 MIN_CELL_TRADES(2)건 이상인 셀만 쓴다.
 *   고정효과를 번갈아 평균 제거하는 반복법(alternating projections)으로 푼다.
 *   P6.1: 층 보정을 켜면 층 구간 고정효과(강남구 전체 공통, F4 = 0)를 하나 더 넣는다.
 *   log(㎡당 가격) = 셀 효과 + 월 효과 + 층 효과. 끄면 층 효과는 모두 0(같은 함수).
 * 지수: 기준월(거래 PROVISIONAL_MIN_N건 이상인 가장 최근 달) = 100. 그보다 적은 달은 provisional.
 * smoothed: 3개월 중앙 이동평균. 창에는 그 달 자신과, 앞뒤 달 중 provisional이 아닌 달만 넣는다
 *   (덜 모인 달이 확정월 값을 흔들지 않도록). 보정 계수 τ(t) = smoothed(기준월) ÷ smoothed(t).
 */
import {
  FLOOR_BANDS,
  PARAMS,
  ZERO_FLOOR_EFFECTS,
  addMonths,
  areaBucket,
  monthRange,
} from '../../src/engine/estimate';
import type { FloorBand, FloorEffects, IndexMonth } from '../../src/data/estimates';

export interface IndexTrade {
  complex_id: string;
  area_m2: number;
  price_man: number;
  /** YYYY-MM */
  month: string;
  /** P6.1 층 구간(층 보정 켬일 때만). undefined면 F4, null이면 최고층을 몰라 'X' */
  floor_band?: FloorBand | null;
}

export interface IndexResult {
  base_month: string;
  months: IndexMonth[];
  iterations: number;
  converged: boolean;
  trades_used: number;
  cells_used: number;
  /** 층 효과(로그, F4 = 0). 층 보정을 끈 설정이면 모두 0 */
  floor_effects: FloorEffects;
  floor_n: Record<FloorBand, number>;
  floor_unknown_n: number;
}

export const cellOf = (t: Pick<IndexTrade, 'complex_id' | 'area_m2'>) =>
  `${t.complex_id}|${areaBucket(t.area_m2)}`;

/** 층 효과 추정에 쓰는 구간: F1~F5, 최고층을 몰라 못 정한 거래는 'X'(따로 추정, 보고하지 않음) */
export type FloorLevel = FloorBand | 'X';

export interface FitObs {
  cell: string;
  month: string;
  y: number;
  /** 없으면 F4(기준, 효과 0)로 본다 — 층 보정을 끈 설정 */
  floor?: FloorLevel;
}

/**
 * 고정효과(셀·월·층 구간)를 번갈아 평균 제거. 월 효과는 첫 달 = 0, 층 효과는 F4 = 0으로 맞춘다.
 * 층 보정을 끄면 모든 관측이 F4라 층 효과는 0이고 셀·월 두 방향과 같다(코드 경로는 하나).
 */
export function fitFixedEffects(
  obs: readonly FitObs[],
  opts: { tol?: number; maxIter?: number } = {},
): {
  effects: Map<string, number>;
  floor: Map<FloorLevel, number>;
  iterations: number;
  converged: boolean;
} {
  const tol = opts.tol ?? PARAMS.INDEX_TOL;
  const maxIter = opts.maxIter ?? PARAMS.INDEX_MAX_ITER;
  const cells = [...new Set(obs.map((o) => o.cell))];
  const months = [...new Set(obs.map((o) => o.month))].sort();
  const levels = [...new Set(obs.map((o) => o.floor ?? 'F4'))].sort() as FloorLevel[];
  const ci = new Map(cells.map((c, i) => [c, i]));
  const mi = new Map(months.map((m, i) => [m, i]));
  const li = new Map(levels.map((l, i) => [l, i]));
  const oc = obs.map((o) => ci.get(o.cell)!);
  const om = obs.map((o) => mi.get(o.month)!);
  const ol = obs.map((o) => li.get(o.floor ?? 'F4')!);
  const a = new Float64Array(cells.length);
  const b = new Float64Array(months.length);
  const f = new Float64Array(levels.length);
  const cellN = new Float64Array(cells.length);
  const monthN = new Float64Array(months.length);
  const levelN = new Float64Array(levels.length);
  for (let i = 0; i < obs.length; i++) {
    cellN[oc[i]!]!++;
    monthN[om[i]!]!++;
    levelN[ol[i]!]!++;
  }
  const f4 = li.get('F4');
  let iterations = 0;
  let converged = false;
  while (iterations < maxIter) {
    iterations++;
    // 셀 효과 = mean(y − 월 효과 − 층 효과)
    const sa = new Float64Array(cells.length);
    for (let i = 0; i < obs.length; i++) sa[oc[i]!]! += obs[i]!.y - b[om[i]!]! - f[ol[i]!]!;
    for (let c = 0; c < cells.length; c++) a[c] = sa[c]! / cellN[c]!;
    // 월 효과 = mean(y − 셀 효과 − 층 효과), 첫 달 = 0
    const sb = new Float64Array(months.length);
    for (let i = 0; i < obs.length; i++) sb[om[i]!]! += obs[i]!.y - a[oc[i]!]! - f[ol[i]!]!;
    let delta = 0;
    const shift = months.length ? sb[0]! / monthN[0]! : 0;
    for (let m = 0; m < months.length; m++) {
      const v = sb[m]! / monthN[m]! - shift;
      delta = Math.max(delta, Math.abs(v - b[m]!));
      b[m] = v;
    }
    // 층 효과 = mean(y − 셀 효과 − 월 효과), F4 = 0
    const sf = new Float64Array(levels.length);
    for (let i = 0; i < obs.length; i++) sf[ol[i]!]! += obs[i]!.y - a[oc[i]!]! - b[om[i]!]!;
    const fshift = f4 !== undefined ? sf[f4]! / levelN[f4]! : 0;
    for (let l = 0; l < levels.length; l++) {
      const v = sf[l]! / levelN[l]! - fshift;
      delta = Math.max(delta, Math.abs(v - f[l]!));
      f[l] = v;
    }
    if (delta < tol) {
      converged = true;
      break;
    }
  }
  return {
    effects: new Map(months.map((m, i) => [m, b[i]!])),
    floor: new Map(levels.map((l, i) => [l, f[i]!])),
    iterations,
    converged,
  };
}

/** 두 방향 고정효과(셀·월). fitFixedEffects에 층 구간 없이 넘긴 것과 같다 */
export function fitTwoWay(
  obs: readonly { cell: string; month: string; y: number }[],
  opts: { tol?: number; maxIter?: number } = {},
): { effects: Map<string, number>; iterations: number; converged: boolean } {
  const r = fitFixedEffects(obs, opts);
  return { effects: r.effects, iterations: r.iterations, converged: r.converged };
}

/** 3개월 중앙 이동평균. 창: 자신 + 앞뒤 달 중 provisional이 아니고 값이 있는 달 */
export function smooth(
  months: readonly { month: string; raw: number | null; provisional: boolean }[],
): (number | null)[] {
  return months.map((m, i) => {
    if (m.raw === null) return null;
    const win = [months[i - 1], m, months[i + 1]].filter(
      (x): x is (typeof months)[number] => !!x && x.raw !== null && (x === m || !x.provisional),
    );
    return win.reduce((s, x) => s + x.raw!, 0) / win.length;
  });
}

/**
 * 거래 → 지수. period를 주면 그 기간의 달을 모두 만든다(거래가 없는 달은 raw null, n 0).
 * baseMonth를 주면 그 달을 기준월로 쓴다(법정동 지수를 구 전체 기준월에 맞출 때). 그 달 값이 없으면 null.
 */
export function computeIndex(
  trades: readonly IndexTrade[],
  opts: { period?: { from: string; to: string }; baseMonth?: string } = {},
): IndexResult | null {
  const byCell = new Map<string, IndexTrade[]>();
  for (const t of trades) {
    if (!(t.area_m2 > 0 && t.price_man > 0)) continue;
    const k = cellOf(t);
    byCell.set(k, [...(byCell.get(k) ?? []), t]);
  }
  const obs: FitObs[] = [];
  let cellsUsed = 0;
  for (const [cell, list] of byCell) {
    if (list.length < PARAMS.MIN_CELL_TRADES) continue;
    cellsUsed++;
    for (const t of list)
      obs.push({
        cell,
        month: t.month,
        y: Math.log(t.price_man / t.area_m2),
        ...(t.floor_band !== undefined ? { floor: t.floor_band ?? 'X' } : {}),
      });
  }
  if (!obs.length) return null;
  const fit = fitFixedEffects(obs);
  const floor_effects: FloorEffects = { ...ZERO_FLOOR_EFFECTS };
  const floor_n = { F1: 0, F2: 0, F3: 0, F4: 0, F5: 0 } as Record<FloorBand, number>;
  let floor_unknown_n = 0;
  for (const o of obs) {
    const l = o.floor ?? 'F4';
    if (l === 'X') floor_unknown_n++;
    else floor_n[l]++;
  }
  for (const band of FLOOR_BANDS) floor_effects[band] = fit.floor.get(band) ?? 0;
  const allMonths = obs.map((o) => o.month).sort();
  const from = opts.period?.from ?? allMonths[0]!;
  const to = opts.period?.to ?? allMonths[allMonths.length - 1]!;
  const nOf = new Map<string, number>();
  for (const o of obs) nOf.set(o.month, (nOf.get(o.month) ?? 0) + 1);
  const list = monthRange(from, to).map((month) => ({
    month,
    e: fit.effects.get(month) ?? null,
    n: nOf.get(month) ?? 0,
  }));
  const base =
    opts.baseMonth ??
    [...list].reverse().find((m) => m.n >= PARAMS.PROVISIONAL_MIN_N && m.e !== null)?.month;
  const baseE = list.find((m) => m.month === base)?.e ?? null;
  if (!base || baseE === null) return null;
  const withRaw = list.map((m) => ({
    month: m.month,
    raw: m.e === null ? null : 100 * Math.exp(m.e - baseE),
    n: m.n,
    provisional: m.n < PARAMS.PROVISIONAL_MIN_N,
  }));
  const sm = smooth(withRaw);
  return {
    base_month: base,
    months: withRaw.map((m, i) => ({ ...m, smoothed: sm[i]! })),
    iterations: fit.iterations,
    converged: fit.converged,
    trades_used: obs.length,
    cells_used: cellsUsed,
    floor_effects,
    floor_n,
    floor_unknown_n,
  };
}

/** 보정 계수 τ(t) = smoothed(기준월) ÷ smoothed(t). 그 달 값이 없으면 null */
export function makeTau(
  index: Pick<IndexResult, 'base_month' | 'months'>,
): (month: string) => number | null {
  const sm = new Map(index.months.map((m) => [m.month, m.smoothed]));
  const base = sm.get(index.base_month) ?? null;
  return (month) => {
    const v = sm.get(month) ?? null;
    return base === null || v === null ? null : base / v;
  };
}

/** 첫 달(값 있는 가장 이른 달) → 기준월 변동률(비율). 값이 없으면 null */
export function changeOverPeriod(index: Pick<IndexResult, 'base_month' | 'months'>): number | null {
  const first = index.months.find((m) => m.smoothed !== null && m.month <= index.base_month);
  const base = index.months.find((m) => m.month === index.base_month)?.smoothed ?? null;
  if (!first || base === null) return null;
  return base / first.smoothed! - 1;
}

/** 법정동별 3년 변동률. 그 동 지수에 쓴 거래가 DONG_MIN_N건 미만이면 null */
export function dongChanges(
  trades: readonly (IndexTrade & { bjd_code: string })[],
  dongNames: ReadonlyMap<string, string>,
  baseMonth: string,
  period: { from: string; to: string },
): { bjd_code: string; dong_name: string; change_pct: number | null; n: number }[] {
  const codes = [...new Set(trades.map((t) => t.bjd_code))].sort();
  return codes.map((code) => {
    const mine = trades.filter((t) => t.bjd_code === code);
    const idx = computeIndex(mine, { period, baseMonth });
    const n = idx?.trades_used ?? 0;
    const ch = idx && n >= PARAMS.DONG_MIN_N ? changeOverPeriod(idx) : null;
    return {
      bjd_code: code,
      dong_name: dongNames.get(code) ?? code,
      change_pct: ch === null ? null : Math.round(ch * 1000) / 10,
      n,
    };
  });
}

/** 36개월 창: 마지막 달에서 35개월 전부터 */
export function periodEndingAt(
  to: string,
  months = PARAMS.EXT_MONTHS,
): { from: string; to: string } {
  return { from: addMonths(to, -(months - 1)), to };
}

// ── P10 A-1 전세 지수 ─────────────────────────────────────────

/** 아파트 전월세 거래(rents-matched.json 행에서 쓰는 필드) */
export interface JeonseRecord {
  complex_id: string | null;
  bjd_code: string;
  area_m2: number;
  deposit_man: number;
  monthly_man: number;
  contract_date: string;
  /** 신규·갱신 원문, 빈 값 null */
  contract_kind?: string | null;
}

/**
 * 전세 지수에 넣을 거래: 전세(월세 0원·보증금 > 0)만, 신규 계약만(갱신·빈 값 제외), 기간 안,
 * complexIds가 있으면 그 단지만. 보증금을 price_man 자리에 넣어 매매 지수와 같은 함수(computeIndex)로 푼다.
 */
export function jeonseIndexTrades(
  records: readonly JeonseRecord[],
  period: { from: string; to: string },
  complexIds: ReadonlySet<string> | null = null,
): (IndexTrade & { bjd_code: string })[] {
  const out: (IndexTrade & { bjd_code: string })[] = [];
  for (const r of records) {
    if (!r.complex_id || (complexIds && !complexIds.has(r.complex_id))) continue;
    if (r.monthly_man !== 0 || !(r.deposit_man > 0)) continue;
    if (r.contract_kind !== '신규') continue;
    const month = r.contract_date.slice(0, 7);
    if (month < period.from || month > period.to) continue;
    out.push({
      complex_id: r.complex_id,
      bjd_code: r.bjd_code,
      area_m2: r.area_m2,
      price_man: r.deposit_man,
      month,
    });
  }
  return out;
}

export interface JeonseIndexResult {
  index: IndexResult;
  dong_change_3y: ReturnType<typeof dongChanges>;
}

/**
 * 전세 지수: log(㎡당 보증금) = 셀 고정효과 + 월 효과(층 효과 없음). 기준월은 매매 지수 기준월을 그대로 쓴다.
 * 전세 거래가 PROVISIONAL_MIN_N(30)건 미만인 달은 provisional. 법정동 3년 변동률은 같은 방식(150건 미만 null).
 * 매매 거래를 받지 않는다(매매 지수와 독립). 기준월에 전세 값이 없으면 null.
 */
export function computeJeonseIndex(
  records: readonly JeonseRecord[],
  opts: {
    baseMonth: string;
    period: { from: string; to: string };
    dongNames: ReadonlyMap<string, string>;
    complexIds?: ReadonlySet<string> | null;
  },
): JeonseIndexResult | null {
  const trades = jeonseIndexTrades(records, opts.period, opts.complexIds ?? null);
  const index = computeIndex(trades, { period: opts.period, baseMonth: opts.baseMonth });
  if (!index) return null;
  return {
    index,
    dong_change_3y: dongChanges(trades, opts.dongNames, opts.baseMonth, opts.period),
  };
}
