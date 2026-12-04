/**
 * DS12-B B2(D590) 단지 줄(MasterRow) → 카드 평수 글. 단지 안 평형 범위(조건으로 고른 평형만이 아님).
 * 공급면적은 지금 자료에 없어(건축물대장 미수신 — H-54 메모) 거래된 전용면적(complex.area_types_m2)을 쓴다.
 * 오피스텔은 area_types_m2가 없어 최근 매매 요약(trade_recent·trade_last)의 전용면적을 쓴다(새 계산 없이 마스터 값만).
 * DS12-C C0-1(D596) 카드에는 "전용" 글자를 붙이지 않는다(모두 전용이라 화면 위 한 줄로 알림). 공급·전용이 섞인 화면이면 `mixed`로 다시 붙인다.
 */
import type { MasterRow } from '../../../data/complexMaster';
import { pyeongCardText, PYEONG_UNKNOWN } from '../../../engine/shared/pyeong';

/** 단지의 전용면적들(㎡) — 없으면 빈 목록 */
export function rowExclusiveM2(row: MasterRow | undefined): number[] {
  if (!row) return [];
  if (row.area_types_m2?.length) return row.area_types_m2;
  return [...Object.values(row.summary.trade_recent ?? {}), ...Object.values(row.summary.trade_last ?? {})].map((t) => t.m2).filter((m) => m > 0);
}

/** 단지의 공급면적들(㎡) — 지금 자료에 없음(공급면적 자료가 생기면 여기서 읽음) */
export function rowSupplyM2(row: MasterRow | undefined): number[] {
  void row;
  return [];
}

/** 한 화면의 단지들이 공급·전용 섞였는지(섞였으면 전용 카드에 "전용") */
export function pyeongMixed(rows: Iterable<MasterRow | undefined>): boolean {
  let supply = false;
  let excl = false;
  for (const r of rows) {
    if (rowSupplyM2(r).length) supply = true;
    else if (rowExclusiveM2(r).length) excl = true;
  }
  return supply && excl;
}

export function rowPyeongText(row: MasterRow | undefined, mixed = false): string {
  return row ? pyeongCardText(rowSupplyM2(row), rowExclusiveM2(row), mixed) : PYEONG_UNKNOWN;
}
