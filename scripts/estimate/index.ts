/**
 * P6 B-1 시점 보정 지수. 순수 함수.
 *
 * 모형: log(㎡당 가격) = 셀 고정효과 + 월 효과 + 오차.
 *   셀 = complex_id × 전용면적 묶음(±1.5㎡). 셀 안 거래가 MIN_CELL_TRADES(2)건 이상인 셀만 쓴다.
 *   두 방향 고정효과를 번갈아 평균 제거하는 반복법(alternating projections)으로 푼다.
 *   층 효과는 넣지 않는다(셀 안에서 상쇄된다고 본다).
 * 지수: 기준월(거래 PROVISIONAL_MIN_N건 이상인 가장 최근 달) = 100. 그보다 적은 달은 provisional.
 * smoothed: 3개월 중앙 이동평균. 창에는 그 달 자신과, 앞뒤 달 중 provisional이 아닌 달만 넣는다
 *   (덜 모인 달이 확정월 값을 흔들지 않도록). 보정 계수 τ(t) = smoothed(기준월) ÷ smoothed(t).
 */
import { PARAMS, addMonths, areaBucket, monthRange } from '../../src/engine/estimate';
import type { IndexMonth } from '../../src/data/estimates';

export interface IndexTrade {
  complex_id: string;
  area_m2: number;
  price_man: number;
  /** YYYY-MM */
  month: string;
}

export interface IndexResult {
  base_month: string;
  months: IndexMonth[];
  iterations: number;
  converged: boolean;
  trades_used: number;
  cells_used: number;
}

export const cellOf = (t: Pick<IndexTrade, 'complex_id' | 'area_m2'>) =>
  `${t.complex_id}|${areaBucket(t.area_m2)}`;

/**
 * 두 방향 고정효과(셀·월)를 번갈아 평균 제거. 월 효과는 첫 달 = 0으로 맞춘다.
 * 반환: 월 → 로그 효과(관측이 없는 달은 없음)
 */
export function fitTwoWay(
  obs: readonly { cell: string; month: string; y: number }[],
  opts: { tol?: number; maxIter?: number } = {},
): { effects: Map<string, number>; iterations: number; converged: boolean } {
  const tol = opts.tol ?? PARAMS.INDEX_TOL;
  const maxIter = opts.maxIter ?? PARAMS.INDEX_MAX_ITER;
  const cells = [...new Set(obs.map((o) => o.cell))];
  const months = [...new Set(obs.map((o) => o.month))].sort();
  const ci = new Map(cells.map((c, i) => [c, i]));
  const mi = new Map(months.map((m, i) => [m, i]));
  const oc = obs.map((o) => ci.get(o.cell)!);
  const om = obs.map((o) => mi.get(o.month)!);
  const a = new Float64Array(cells.length);
  const b = new Float64Array(months.length);
  const sum = (n: number) => new Float64Array(n);
  const cnt = (n: number) => new Float64Array(n);
  const cellN = cnt(cells.length);
  const monthN = cnt(months.length);
  for (let i = 0; i < obs.length; i++) {
    cellN[oc[i]!]!++;
    monthN[om[i]!]!++;
  }
  let iterations = 0;
  let converged = false;
  while (iterations < maxIter) {
    iterations++;
    // 셀 효과 = mean(y − 월 효과)
    const sa = sum(cells.length);
    for (let i = 0; i < obs.length; i++) sa[oc[i]!]! += obs[i]!.y - b[om[i]!]!;
    for (let c = 0; c < cells.length; c++) a[c] = sa[c]! / cellN[c]!;
    // 월 효과 = mean(y − 셀 효과)
    const sb = sum(months.length);
    for (let i = 0; i < obs.length; i++) sb[om[i]!]! += obs[i]!.y - a[oc[i]!]!;
    let delta = 0;
    const shift = months.length ? sb[0]! / monthN[0]! : 0;
    for (let m = 0; m < months.length; m++) {
      const v = sb[m]! / monthN[m]! - shift;
      delta = Math.max(delta, Math.abs(v - b[m]!));
      b[m] = v;
    }
    if (delta < tol) {
      converged = true;
      break;
    }
  }
  return {
    effects: new Map(months.map((m, i) => [m, b[i]!])),
    iterations,
    converged,
  };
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
  const obs: { cell: string; month: string; y: number }[] = [];
  let cellsUsed = 0;
  for (const [cell, list] of byCell) {
    if (list.length < PARAMS.MIN_CELL_TRADES) continue;
    cellsUsed++;
    for (const t of list) obs.push({ cell, month: t.month, y: Math.log(t.price_man / t.area_m2) });
  }
  if (!obs.length) return null;
  const fit = fitTwoWay(obs);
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
