/**
 * P17 B-2 직선거리(하버사인) 공용 함수. 지도 반경 보기(features/map/infra/radius.ts)와 같은 식·같은 지구 반지름을 쓴다(재사용).
 * 걸어서 재는 거리가 아니다. 반경 판정은 경계 포함(거리 ≤ 반경, 1mm 오차 허용).
 * 순수 함수(React·fetch·Date 없음).
 */
import { haversine } from '../features/map/infra/radius';

/** 두 점(경도·위도) 사이 직선거리(m, 소수 그대로) */
export function haversineM(lon1: number, lat1: number, lon2: number, lat2: number): number {
  return haversine(lon1, lat1, lon2, lat2);
}

/** 표시·저장용 정수 m(반올림) */
export const distanceMInt = (lon1: number, lat1: number, lon2: number, lat2: number): number =>
  Math.round(haversineM(lon1, lat1, lon2, lat2));

/** 경계 포함 반경 판정(정확히 500m는 500m 안) */
export const withinM = (d: number, radiusM: number): boolean => d <= radiusM + 1e-3;

export interface GeoPoint {
  lon: number;
  lat: number;
}

/** 가장 가까운 점(거리 같으면 앞의 것). 목록이 비면 null */
export function nearestOf<T extends GeoPoint>(
  from: GeoPoint,
  list: readonly T[],
): { item: T; dist_m: number } | null {
  let best: { item: T; d: number } | null = null;
  for (const it of list) {
    const d = haversineM(from.lon, from.lat, it.lon, it.lat);
    if (!best || d < best.d) best = { item: it, d };
  }
  return best ? { item: best.item, dist_m: Math.round(best.d) } : null;
}

/** 반경 안 개수(경계 포함) */
export function countWithin(from: GeoPoint, list: readonly GeoPoint[], radiusM: number): number {
  let n = 0;
  for (const it of list) if (withinM(haversineM(from.lon, from.lat, it.lon, it.lat), radiusM)) n++;
  return n;
}
