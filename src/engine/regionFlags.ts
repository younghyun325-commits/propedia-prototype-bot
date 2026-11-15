/**
 * P9 A-2 전세가율·전환율 이상치 표시(flags). 순수 함수.
 * build-rents(rent-compare 행 flags)와 regions(동별 flags)가 같이 쓴다.
 * 경계값은 규제 값이 아니라 표시 규칙 상수다(FLAG_PARAMS). 값을 고치지 않고 "이런 사유가 있다"만 붙인다.
 * 판단 문구 없이 숫자와 사유만 적는다.
 */

export const FLAG_PARAMS = {
  /** 전세가율 < 25%면 jeonse_ratio_low */
  jeonse_low: 0.25,
  /** 전세가율 > 75%면 jeonse_ratio_high */
  jeonse_high: 0.75,
  /** 전환율 < 3% 또는 > 8%면 conv_rate_odd */
  conv_low: 0.03,
  conv_high: 0.08,
  /** 계산에 쓴 행(또는 거래) 수 < 3이면 thin_data */
  min_n: 3,
  /** 전세·매매 전용면적 중앙값 차이 > 3㎡면 area_mismatch */
  area_diff_m2: 3,
  /** 같은 동·평형대 전세 거래가 상위 1개 단지에 70% 넘게 몰리면 concentrated */
  concentrated_share: 0.7,
  /** P11 A-1 받을 보증금 ÷ 추정 중심 ≥ 1.0이면 deposit_ge_estimate(조건 맞음에서 빼고 따로 센다) */
  deposit_ge: 1.0,
  /** P11 A-1 0.8 ≤ 비율 < 1.0이면 목록에 두되 "보증금이 추정 시세의 n%예요" */
  deposit_near: 0.8,
} as const;

export const REGION_FLAGS = [
  'jeonse_ratio_low',
  'jeonse_ratio_high',
  'conv_rate_odd',
  'thin_data',
  'area_mismatch',
  'concentrated',
  'deposit_ge_estimate',
] as const;
export type RegionFlag = (typeof REGION_FLAGS)[number];

export interface FlagNote {
  flag: RegionFlag;
  /** 사유(숫자와 사실만) */
  reason: string;
  /** 판정에 쓴 건수 */
  n: number;
}

const p1 = (r: number) => `${(r * 100).toFixed(1)}%`;

export function isAreaMismatch(jeonseAreaM2: number | null, saleAreaM2: number | null): boolean {
  if (jeonseAreaM2 === null || saleAreaM2 === null) return false;
  return Math.abs(jeonseAreaM2 - saleAreaM2) > FLAG_PARAMS.area_diff_m2;
}

/** 전세가율 flag. areaMismatchN = 계산에 쓴 행 중 면적 차이 > 3㎡인 행 수 */
export function jeonseRatioFlags(
  value: number | null,
  n: number,
  areaMismatchN = 0,
  concentratedN = 0,
): FlagNote[] {
  if (value === null) return [];
  const out: FlagNote[] = [];
  if (value < FLAG_PARAMS.jeonse_low)
    out.push({
      flag: 'jeonse_ratio_low',
      reason: `전세가율 ${p1(value)}로 ${p1(FLAG_PARAMS.jeonse_low)}보다 낮아요(${n}개 행의 중앙값).`,
      n,
    });
  if (value > FLAG_PARAMS.jeonse_high)
    out.push({
      flag: 'jeonse_ratio_high',
      reason: `전세가율 ${p1(value)}로 ${p1(FLAG_PARAMS.jeonse_high)}보다 높아요(${n}개 행의 중앙값).`,
      n,
    });
  if (n < FLAG_PARAMS.min_n)
    out.push({
      flag: 'thin_data',
      reason: `계산에 쓴 단지×평형대가 ${n}개뿐이에요(${FLAG_PARAMS.min_n}개 미만).`,
      n,
    });
  if (areaMismatchN > 0)
    out.push({
      flag: 'area_mismatch',
      reason: `${n}개 행 중 ${areaMismatchN}개는 전세와 매매의 전용면적 중앙값이 ${FLAG_PARAMS.area_diff_m2}㎡ 넘게 달라요(같은 평형대 안 다른 면적).`,
      n: areaMismatchN,
    });
  if (concentratedN > 0)
    out.push({
      flag: 'concentrated',
      reason: `이 평형대 전세 거래가 한 단지에 ${p1(FLAG_PARAMS.concentrated_share)} 넘게 몰려 있어요.`,
      n: concentratedN,
    });
  return out;
}

/** 전환율 flag */
export function convRateFlags(value: number | null, n: number): FlagNote[] {
  if (value === null) return [];
  const out: FlagNote[] = [];
  if (value < FLAG_PARAMS.conv_low || value > FLAG_PARAMS.conv_high)
    out.push({
      flag: 'conv_rate_odd',
      reason: `전환율 ${p1(value)}가 ${p1(FLAG_PARAMS.conv_low)}~${p1(FLAG_PARAMS.conv_high)} 밖이에요(${n}개 행의 중앙값).`,
      n,
    });
  if (n < FLAG_PARAMS.min_n)
    out.push({
      flag: 'thin_data',
      reason: `계산에 쓴 행이 ${n}개뿐이에요(${FLAG_PARAMS.min_n}개 미만).`,
      n,
    });
  return out;
}

/** 재건축·정비 관련 사업·고시 항목을 찾는 말(사업 이름·유형, 항목 제목) */
export const REBUILD_PATTERN = /재건축|재개발|정비|모아타운|rebuild|redevelop/;

/**
 * jeonse_ratio_low에 붙이는 한 줄(그 동에 재건축·정비 관련 사업·고시가 있을 때만). 없으면 null
 */
export function rebuildNote(count: number): string | null {
  if (count <= 0) return null;
  return `이 동에는 재건축·정비 관련 고시 ${count}건이 있어요. 사업을 앞둔 단지는 전세가가 낮게 형성되는 경우가 있어요.`;
}

export const FLAG_SHORT: Record<RegionFlag, string> = {
  jeonse_ratio_low: '낮음',
  jeonse_ratio_high: '높음',
  conv_rate_odd: '범위 밖',
  thin_data: '자료 적음',
  area_mismatch: '면적 차이',
  concentrated: '한 단지 집중',
  deposit_ge_estimate: '보증금 ≥ 추정 시세',
};

/** P11 A-1 받을 보증금 ÷ 추정 중심. 둘 중 하나라도 없거나 중심이 0 이하면 null. 반올림하지 않는다 */
export function depositRatio(deposit: number | null, mid: number | null): number | null {
  if (deposit === null || mid === null || !(mid > 0)) return null;
  return deposit / mid;
}

/** 비율 ≥ 1.0(경계 포함) */
export function isDepositGe(ratio: number | null): boolean {
  return ratio !== null && ratio >= FLAG_PARAMS.deposit_ge;
}

/** 0.8 ≤ 비율 < 1.0(0.8 포함) */
export function isDepositNear(ratio: number | null): boolean {
  return ratio !== null && ratio >= FLAG_PARAMS.deposit_near && ratio < FLAG_PARAMS.deposit_ge;
}
