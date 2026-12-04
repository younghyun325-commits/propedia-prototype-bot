/**
 * DS12-B B2(D590) 단지 줄(MasterRow) → 카드 평수 글. 단지 안 평형 범위(조건으로 고른 평형만이 아님).
 * 공급면적은 지금 자료에 없어(건축물대장 미수신 — H-54 메모) 거래된 전용면적(complex.area_types_m2)으로 "전용 n~m평".
 * 오피스텔은 area_types_m2가 없어 최근 매매 요약(trade_recent·trade_last)의 전용면적을 쓴다(새 계산 없이 마스터 값만).
 */
import type { MasterRow } from '../../../data/complexMaster';
import { pyeongText, PYEONG_UNKNOWN } from '../../../engine/shared/pyeong';

/** 단지의 전용면적들(㎡) — 없으면 빈 목록 */
export function rowExclusiveM2(row: MasterRow | undefined): number[] {
  if (!row) return [];
  if (row.area_types_m2?.length) return row.area_types_m2;
  return [...Object.values(row.summary.trade_recent ?? {}), ...Object.values(row.summary.trade_last ?? {})].map((t) => t.m2).filter((m) => m > 0);
}

export function rowPyeongText(row: MasterRow | undefined): string {
  return row ? pyeongText(null, rowExclusiveM2(row)) : PYEONG_UNKNOWN;
}
