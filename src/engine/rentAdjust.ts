/**
 * P10 A-2 전세 보증금 면적 보정. 순수 함수(React·fetch·Date 없음).
 *
 * rent-compare 행의 전세 ㎡당 중앙값(시점 보정 = 보증금 × τ_jeonse(계약월), build:rents)을 추정 대상 면적에 곱한다.
 *   - jeonse_per_m2_median이 있으면 value = ㎡당 × 대상 면적, basis 'per_m2'
 *   - 없고 jeonse_median_man(보정 전)만 있으면 그 값, basis 'median_fallback'
 *   - 둘 다 없으면 basis 'none'
 *   - area_gap_m2 = 대상 면적 − 전세 거래 면적 중앙값. |gap| > 10㎡면 warning area_gap_large(보정은 한다)
 * 전세가율을 쓰는 모든 곳(regions.ts, S12, /dev)이 jeonseRatio를 쓴다. 보정 전 값으로 전세가율을 만들지 않는다.
 * 반올림은 표시할 때만 한다.
 */
import type { RentCompareRow } from '../data/rentCompare';
import { FLAG_PARAMS } from './regionFlags';

export const RENT_ADJUST_PARAMS = {
  /** 대상 면적과 전세 거래 면적 중앙값 차이가 이보다 크면 area_gap_large(표시 규칙, 규제 값 아님) */
  area_gap_large_m2: 10,
} as const;

export type JeonseBasis = 'per_m2' | 'median_fallback' | 'none';
export type JeonseWarning = 'area_gap_large';

export type JeonseRowLike = Pick<
  RentCompareRow,
  'jeonse_median_man' | 'jeonse_area_median_m2' | 'jeonse_p25_man' | 'jeonse_p75_man'
> &
  Partial<Pick<RentCompareRow, 'jeonse_per_m2_median' | 'jeonse_per_m2_p25' | 'jeonse_per_m2_p75'>>;

export interface AdjustedJeonse {
  value_man: number | null;
  basis: JeonseBasis;
  /** 대상 면적 − 전세 거래 면적 중앙값(㎡). 전세 면적이 없으면 null */
  area_gap_m2: number | null;
  warnings: JeonseWarning[];
}

export function adjustedJeonse(
  row: JeonseRowLike | null | undefined,
  targetAreaM2: number,
): AdjustedJeonse {
  if (!row) return { value_man: null, basis: 'none', area_gap_m2: null, warnings: [] };
  const gap = row.jeonse_area_median_m2 === null ? null : targetAreaM2 - row.jeonse_area_median_m2;
  const warnings: JeonseWarning[] =
    gap !== null && Math.abs(gap) > RENT_ADJUST_PARAMS.area_gap_large_m2 ? ['area_gap_large'] : [];
  const pm = row.jeonse_per_m2_median ?? null;
  if (pm !== null)
    return { value_man: pm * targetAreaM2, basis: 'per_m2', area_gap_m2: gap, warnings };
  if (row.jeonse_median_man !== null)
    return {
      value_man: row.jeonse_median_man,
      basis: 'median_fallback',
      area_gap_m2: gap,
      warnings,
    };
  return { value_man: null, basis: 'none', area_gap_m2: gap, warnings: [] };
}

/**
 * P10 A-3 보증금 범위: ㎡당 25·75% 분위 × 대상 면적(basis per_m2), 보정 전이면 행의 25·75% 분위.
 * 분위가 없으면(3건 미만) 하한·상한 = 중심.
 */
export function adjustedJeonseRange(
  row: JeonseRowLike | null | undefined,
  targetAreaM2: number,
): { low: number; mid: number; high: number; basis: JeonseBasis } | null {
  const a = adjustedJeonse(row, targetAreaM2);
  if (a.value_man === null || !row) return null;
  const mid = a.value_man;
  if (a.basis === 'per_m2') {
    const p25 = row.jeonse_per_m2_p25 ?? null;
    const p75 = row.jeonse_per_m2_p75 ?? null;
    return {
      low: p25 === null ? mid : Math.min(mid, p25 * targetAreaM2),
      mid,
      high: p75 === null ? mid : Math.max(mid, p75 * targetAreaM2),
      basis: a.basis,
    };
  }
  return {
    low: row.jeonse_p25_man === null ? mid : Math.min(mid, row.jeonse_p25_man),
    mid,
    high: row.jeonse_p75_man === null ? mid : Math.max(mid, row.jeonse_p75_man),
    basis: a.basis,
  };
}

export interface JeonseRatio {
  /** 보정 전세 ÷ 추정 중심. 둘 중 하나가 없으면 null */
  value: number | null;
  basis: JeonseBasis;
  warnings: JeonseWarning[];
  area_gap_m2: number | null;
  /** 보정 후 전세(만 원)와 보정 전 전세 중앙값(근거 펼침용) */
  adjusted_man: number | null;
  unadjusted_man: number | null;
  per_m2: number | null;
  jeonse_area_m2: number | null;
  target_area_m2: number;
}

export function jeonseRatio(
  estimateMid: number | null,
  row: JeonseRowLike | null | undefined,
  targetAreaM2: number,
): JeonseRatio {
  const a = adjustedJeonse(row, targetAreaM2);
  return {
    value: a.value_man !== null && estimateMid ? a.value_man / estimateMid : null,
    basis: a.basis,
    warnings: a.warnings,
    area_gap_m2: a.area_gap_m2,
    adjusted_man: a.value_man,
    unadjusted_man: row?.jeonse_median_man ?? null,
    per_m2: row?.jeonse_per_m2_median ?? null,
    jeonse_area_m2: row?.jeonse_area_median_m2 ?? null,
    target_area_m2: targetAreaM2,
  };
}

/**
 * P10 A-2 area_mismatch를 붙일지: 면적 보정(per_m2)을 했으면 보정 뒤에도 area_gap_large가 남을 때만,
 * 보정 전 값(median_fallback)이면 P9 규칙(전세·매매 면적 중앙값 차이 > 3㎡)을 그대로 쓴다.
 */
export function areaMismatchAfterAdjust(
  row: (JeonseRowLike & Pick<RentCompareRow, 'sale_area_median_m2'>) | null | undefined,
  targetAreaM2: number | null,
): boolean {
  if (!row || targetAreaM2 === null) return false;
  const a = adjustedJeonse(row, targetAreaM2);
  if (a.basis === 'per_m2') return a.warnings.includes('area_gap_large');
  if (a.basis === 'median_fallback') {
    const j = row.jeonse_area_median_m2;
    const s = row.sale_area_median_m2;
    return j !== null && s !== null && Math.abs(j - s) > FLAG_PARAMS.area_diff_m2;
  }
  return false;
}

export const JEONSE_BASIS_TEXT: Record<JeonseBasis, string> = {
  per_m2: '면적 보정',
  median_fallback: '보정 전(면적 자료 없음)',
  none: '전세 자료 없음',
};

/** P10 A-5 지수 기준월 대비 k개월 전 변동(smoothed 기준, 비율). 값이 없으면 null */
export function indexChangeOver(
  index: { base_month: string; months: readonly { month: string; smoothed: number | null }[] },
  k: number,
): number | null {
  const i = index.months.findIndex((m) => m.month === index.base_month);
  if (i < 0 || i - k < 0) return null;
  const base = index.months[i]!.smoothed;
  const past = index.months[i - k]!.smoothed;
  return base === null || past === null ? null : base / past - 1;
}
