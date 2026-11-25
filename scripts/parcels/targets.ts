/**
 * P50 C-2 받을 필지 목록(방법 ① — 저장소 안 단지 ↔ 필지 목록).
 * 단지마다 P34 건축물대장 대상과 같은 PNU 목록(scripts/register/targets.ts: 아파트 = 대표 PNU(사람 결정 반영) + complex-index.json 단지 PNU 목록,
 * 오피스텔 = 대표 PNU). 동별 건물 파일의 단지 건물 PNU는 모두 이 목록 안이다(P50 조사 B-2: 목록 밖 0).
 */
import type { RegisterTarget } from '../register/targets';

export interface ParcelTarget {
  complexId: string;
  assetType: 'apartment' | 'officetel';
  pnus: string[];
}

export function parcelTargets(t: readonly RegisterTarget[]): ParcelTarget[] {
  return t.map((x) => ({ complexId: x.complexId, assetType: x.assetType, pnus: [...x.pnus].sort() }));
}

export const uniquePnus = (t: readonly ParcelTarget[]): string[] => [...new Set(t.flatMap((x) => x.pnus))].sort();

/** 단지별 필지 수 분포 {필지 수: 단지 수} */
export function pnuCountDistribution(t: readonly ParcelTarget[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of t) out[String(x.pnus.length)] = (out[String(x.pnus.length)] ?? 0) + 1;
  return out;
}
