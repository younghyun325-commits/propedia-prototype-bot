/**
 * P16 주가지수 월별 값 → 통계(indices.json). 순수 함수(네트워크·파일·Date 없음). 테스트가 픽스처로 부른다.
 *
 *   cagr[n]   = (기준월 값 ÷ n년 전 같은 달 값)^(1/n) − 1
 *   mdd[n]    = 같은 n년 구간(n년 전 같은 달 ~ 기준월) 월말 값 기준 max_t (1 − 값_t ÷ 그때까지 최고값)
 *   rolling5  = 자료 전체 기간에서 끝나는 달을 한 달씩 옮긴 5년 연평균의 최소·중앙값·최대(+구간)
 *   negative_share5 = 이동 5년 연평균 중 0 미만 비율
 * 기준월은 자료가 있는 마지막 완결 달(이번 달은 빼고). 계산 중간에 반올림하지 않는다(저장할 때 소수 여섯째 자리).
 */
import type { IndexSeriesOk, IndicesFile } from '../src/data/indices';
import { ecosMonth, type ConfirmedSeries, type EcosRow } from './ecos';

export interface MonthPoint {
  month: string;
  value: number;
}

// ── 월 계산 ──────────────────────────────────────────────────

export function addMonths(month: string, k: number): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1 + k;
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, '0')}`;
}

export function monthsBetween(a: string, b: string): number {
  return (
    (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 +
    Number(b.slice(5, 7)) -
    Number(a.slice(5, 7))
  );
}

// ── ECOS 응답 → 월 값 ────────────────────────────────────────

export type IndexSeriesConfig = ConfirmedSeries & {
  item_code2?: string;
  ecos_item_name2?: string;
};

/** 응답 행이 설정의 코드·항목명과 맞는지(두 번째 항목 포함). 다르면 코드 선택이 틀린 것 */
export function checkIndexRows(cfg: IndexSeriesConfig, rows: readonly EcosRow[]): string[] {
  if (rows.length === 0) return [`${cfg.key}: 받은 값이 없어요`];
  for (const r of rows) {
    if (r.STAT_CODE !== cfg.stat_code || r.ITEM_CODE1 !== cfg.item_code)
      return [`${cfg.key}: 응답 코드(${r.STAT_CODE}/${r.ITEM_CODE1})가 설정과 달라요`];
    if (r.ITEM_NAME1 !== cfg.ecos_item_name)
      return [
        `${cfg.key}: ECOS 항목명이 설정과 달라요(응답 "${r.ITEM_NAME1}" / 설정 "${cfg.ecos_item_name}")`,
      ];
    if (cfg.item_code2) {
      const c2 = (r as Record<string, unknown>).ITEM_CODE2;
      const n2 = (r as Record<string, unknown>).ITEM_NAME2;
      if (c2 !== cfg.item_code2 || n2 !== cfg.ecos_item_name2)
        return [`${cfg.key}: 두 번째 항목(${String(c2)} ${String(n2)})이 설정과 달라요`];
    }
  }
  return [];
}

/** 월 표 행 → 월 값(빈 값은 뺀다, 숫자가 아니면 오류) */
export function monthlyFromRows(key: string, rows: readonly EcosRow[]): MonthPoint[] {
  return rows
    .filter((r) => r.DATA_VALUE.trim() !== '')
    .map((r) => {
      const value = Number(r.DATA_VALUE);
      if (!Number.isFinite(value))
        throw new Error(`${key} ${r.TIME}: 숫자가 아닌 값 "${r.DATA_VALUE}"`);
      return { month: ecosMonth(r.TIME), value };
    })
    .sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0));
}

/** 일 값(TIME YYYYMMDD) → 각 달 마지막 거래일 값. 월 표가 없을 때만 쓴다 */
export function monthlyFromDaily(
  rows: readonly { TIME: string; DATA_VALUE: string }[],
): (MonthPoint & { last_day: string })[] {
  const byMonth = new Map<string, { day: string; value: number }>();
  for (const r of rows) {
    if (!/^\d{8}$/.test(r.TIME)) throw new Error(`일 형식이 YYYYMMDD가 아닙니다: ${r.TIME}`);
    if (r.DATA_VALUE.trim() === '') continue;
    const value = Number(r.DATA_VALUE);
    if (!Number.isFinite(value)) throw new Error(`${r.TIME}: 숫자가 아닌 값 "${r.DATA_VALUE}"`);
    const m = `${r.TIME.slice(0, 4)}-${r.TIME.slice(4, 6)}`;
    const cur = byMonth.get(m);
    if (!cur || r.TIME > cur.day) byMonth.set(m, { day: r.TIME, value });
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, v]) => ({ month, value: v.value, last_day: v.day }));
}

/** 결측 월(첫 달~마지막 달 사이 빠진 달)·중복 월·0 이하 값 검사 */
export function checkMonthly(key: string, points: readonly MonthPoint[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const p of points) {
    if (seen.has(p.month)) errors.push(`${key}: ${p.month}이 두 번 있어요`);
    seen.add(p.month);
    if (!(p.value > 0)) errors.push(`${key}: ${p.month} 값이 0 이하예요(${p.value})`);
  }
  const sorted = [...seen].sort();
  if (sorted.length) {
    const first = sorted[0]!;
    const last = sorted[sorted.length - 1]!;
    for (let m = first; m <= last; m = addMonths(m, 1))
      if (!seen.has(m)) errors.push(`${key}: ${m} 값이 빠졌어요`);
  }
  return errors;
}

/** 이번 달(currentMonth, 'YYYY-MM')과 그 뒤는 끝나지 않은 달이라 뺀다 */
export function completeMonths<T extends MonthPoint>(
  points: readonly T[],
  currentMonth: string,
): T[] {
  return points.filter((p) => p.month < currentMonth);
}

/** 같은 달끼리 곱한다(S&P500 × 원/달러 = 원화 환산). 한쪽이 없는 달은 뺀다 */
export function multiplySeries(a: readonly MonthPoint[], b: readonly MonthPoint[]): MonthPoint[] {
  const bm = new Map(b.map((p) => [p.month, p.value]));
  return a.flatMap((p) => {
    const v = bm.get(p.month);
    return v === undefined ? [] : [{ month: p.month, value: p.value * v }];
  });
}

// ── 통계 ─────────────────────────────────────────────────────

const mapOf = (points: readonly MonthPoint[]) => new Map(points.map((p) => [p.month, p.value]));

/** (기준월 값 ÷ n년 전 같은 달 값)^(1/n) − 1. 둘 중 하나가 없으면 null */
export function cagr(points: readonly MonthPoint[], base: string, years: number): number | null {
  const m = mapOf(points);
  const end = m.get(base);
  const start = m.get(addMonths(base, -12 * years));
  if (end === undefined || start === undefined || !(start > 0)) return null;
  return Math.pow(end / start, 1 / years) - 1;
}

/** n년 전 같은 달 ~ 기준월 구간 최대 하락폭(시작 달 값이 없으면 null) */
export function mdd(points: readonly MonthPoint[], base: string, years: number): number | null {
  const from = addMonths(base, -12 * years);
  const m = mapOf(points);
  if (!m.has(from) || !m.has(base)) return null;
  let peak = -Infinity;
  let worst = 0;
  for (const p of points) {
    if (p.month < from || p.month > base) continue;
    peak = Math.max(peak, p.value);
    worst = Math.max(worst, 1 - p.value / peak);
  }
  return worst;
}

export interface RollingStats {
  count: number;
  min: { value: number; start: string; end: string };
  median: number;
  max: { value: number; start: string; end: string };
  negativeShare: number;
}

/** 끝나는 달을 한 달씩 옮긴 years년 연평균(기준월까지). 하나도 없으면 null */
export function rollingCagr(
  points: readonly MonthPoint[],
  base: string,
  years = 5,
): RollingStats | null {
  const m = mapOf(points);
  const vals: { value: number; start: string; end: string }[] = [];
  for (const p of points) {
    if (p.month > base) continue;
    const start = addMonths(p.month, -12 * years);
    const s = m.get(start);
    if (s === undefined || !(s > 0)) continue;
    vals.push({ value: Math.pow(p.value / s, 1 / years) - 1, start, end: p.month });
  }
  if (!vals.length) return null;
  let min = vals[0]!;
  let max = vals[0]!;
  for (const v of vals) {
    if (v.value < min.value) min = v;
    if (v.value > max.value) max = v;
  }
  const sorted = vals.map((v) => v.value).sort((a, b) => a - b);
  const mid = sorted.length / 2;
  const median =
    sorted.length % 2 ? sorted[Math.floor(mid)]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return {
    count: vals.length,
    min,
    median,
    max,
    negativeShare: vals.filter((v) => v.value < 0).length / vals.length,
  };
}

const r6 = (x: number | null) => (x === null ? null : Math.round(x * 1e6) / 1e6);

export interface SeriesMeta {
  label: string;
  source: IndexSeriesOk['source'];
  source_terms: string;
  unit: string;
  monthly_basis: IndexSeriesOk['monthly_basis'];
  /** 원자료를 public에 둘 수 있는 출처인지(재배포 조건 확인됨) */
  publicOk: boolean;
}

/** 한 시리즈의 통계. 기준월 값이 없으면 오류 */
export function seriesStats(
  points: readonly MonthPoint[],
  base: string,
  meta: SeriesMeta,
): IndexSeriesOk {
  const inRange = points.filter((p) => p.month <= base);
  if (!inRange.some((p) => p.month === base))
    throw new Error(`${meta.label}: 기준월 ${base} 값이 없어요`);
  const roll = rollingCagr(inRange, base, 5);
  const by = (f: (n: number) => number | null) => ({
    '3': r6(f(3)),
    '5': r6(f(5)),
    '10': r6(f(10)),
  });
  const out: IndexSeriesOk = {
    status: 'ok',
    label: meta.label,
    source: meta.source,
    source_terms: meta.source_terms,
    unit: meta.unit,
    monthly_basis: meta.monthly_basis,
    base_month: base,
    first_month: inRange[0]!.month,
    months_count: inRange.length,
    cagr: by((n) => cagr(inRange, base, n)),
    mdd: by((n) => mdd(inRange, base, n)),
    rolling5: roll
      ? {
          count: roll.count,
          min: { ...roll.min, value: r6(roll.min.value)! },
          median: r6(roll.median)!,
          max: { ...roll.max, value: r6(roll.max.value)! },
        }
      : null,
    negative_share5: roll ? r6(roll.negativeShare) : null,
  };
  if (meta.publicOk) out.monthly = inRange.map((p) => ({ month: p.month, value: p.value }));
  return out;
}

export const SP500_UNAVAILABLE_REASON = '자료 출처 확인 중';

export interface BuildIndicesInput {
  generatedAt: string;
  /** 이번 달('YYYY-MM'). 이 달과 그 뒤는 끝나지 않은 달이라 뺀다 */
  currentMonth: string;
  kospi: { points: readonly MonthPoint[]; meta: SeriesMeta };
  /** 쓸 수 있는 출처가 없으면 null(비활성) */
  sp500: { points: readonly MonthPoint[]; meta: SeriesMeta } | null;
  sp500Terms: string;
  fx: { points: readonly MonthPoint[]; source: string; basis: string } | null;
  notes: string[];
}

/** 기준월 = 쓰는 시리즈 모두에 값이 있는 마지막 완결 달 */
export function buildIndicesFile(x: BuildIndicesInput): IndicesFile {
  const k = completeMonths(x.kospi.points, x.currentMonth);
  const sp = x.sp500 && x.fx ? completeMonths(x.sp500.points, x.currentMonth) : null;
  const fx = x.fx ? completeMonths(x.fx.points, x.currentMonth) : null;
  const krw = sp && fx ? multiplySeries(sp, fx) : null;
  const lasts = [k, sp, krw]
    .filter((s): s is MonthPoint[] => !!s)
    .map((s) => s[s.length - 1]?.month);
  if (lasts.some((m) => m === undefined)) throw new Error('완결 달 값이 없는 시리즈가 있어요');
  const base = (lasts as string[]).sort()[0]!;
  const unavailable = (label: string) => ({
    status: 'unavailable' as const,
    label,
    reason: SP500_UNAVAILABLE_REASON,
    source_terms: x.sp500Terms,
  });
  return {
    generated_at: x.generatedAt,
    base_month: base,
    series: {
      kospi: seriesStats(k, base, x.kospi.meta),
      sp500_usd:
        sp && x.sp500 ? seriesStats(sp, base, x.sp500.meta) : unavailable('S&P500(달러 기준)'),
      sp500_krw:
        krw && x.sp500
          ? seriesStats(krw, base, {
              ...x.sp500.meta,
              label: 'S&P500(원화 환산)',
              unit: '지수 × 원/달러',
            })
          : unavailable('S&P500(원화 환산)'),
    },
    fx: x.fx
      ? {
          source: x.fx.source,
          basis: x.fx.basis,
          status: krw ? 'used' : 'not_used',
          note: krw
            ? '지수 월말 값 × 같은 달 원/달러 말일 매매기준율'
            : 'S&P500을 쓰지 않아 원화 환산에 쓰지 않았어요(받아 두기만 함)',
        }
      : { source: '없음', basis: '없음', status: 'not_used', note: '환율을 받지 않았어요' },
    notes: x.notes,
  };
}
