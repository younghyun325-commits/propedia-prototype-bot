/**
 * P50 C 단지 영역 도형(순수 함수) — 건물 윤곽 모으기(C-1)와 필지 경계 검사(C-2, D148).
 * 도형을 새로 만들지 않는다: 건물끼리·필지끼리 합치지 않고 원래 고리를 그대로 모은다(볼록 껍질 같은 감싸는 외곽선 계산 없음).
 * 단순화는 표시용(경위도 → 가까운 평면 미터로 옮겨 P34 simplifyRing, 원래 꼭짓점의 부분집합)이고 규칙 숫자가 아니다.
 */
import { simplifyRing } from '../buildings/compute';
import { areaM2, overlapRatio, type Poly, type Pos } from '../future/geo';

/** 표시용 도형 상수(규칙 숫자 아님). 검사 상수는 결과에 맞춰 고치지 않는다(문제 단지는 data-src/manual/parcel-exclude.yaml) */
export const AREA_GEOM = {
  /** 단순화 허용 오차(m). P50 조사 B-5 — 동별 건물 파일이 이미 1m 단순화라 더 줄이지 않는다 */
  SIMPLIFY_M: 0,
  /** 좌표 소수 자릿수 */
  DECIMALS: 6,
  /** D148-1 건물 면적 중 필지 합 안에 든 비율 하한 */
  PARCEL_MIN_BUILDING_INSIDE: 0.95,
  /** D148-2 필지 합 면적 ÷ 건물 윤곽 합 면적 상한 */
  PARCEL_MAX_AREA_RATIO: 20,
  /** 건물 안쪽 비율을 재는 표본 격자(n×n) */
  INSIDE_SAMPLES: 16,
} as const;

const roundTo = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

/** 경위도 고리를 tolM(m) 안에서 줄인다(위도 기준 국소 평면). 0이면 그대로 */
export function simplifyLonLatRing(ring: readonly Pos[], tolM: number): Pos[] {
  if (tolM <= 0 || ring.length <= 5) return ring.map((p) => [p[0], p[1]] as Pos);
  const lat0 = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const ky = 110_540;
  const flat = ring.map((p) => [p[0] * kx, p[1] * ky] as [number, number]);
  return simplifyRing(flat, tolM).map((q) => [q[0] / kx, q[1] / ky] as Pos);
}

export function prepPolys(polys: readonly Poly[], tolM: number = AREA_GEOM.SIMPLIFY_M, decimals: number = AREA_GEOM.DECIMALS): Poly[] {
  return polys.map((p) => p.map((r) => simplifyLonLatRing(r, tolM).map(([x, y]) => [roundTo(x, decimals), roundTo(y, decimals)] as Pos)));
}

/** GeoJSON Polygon·MultiPolygon → 다각형 목록 */
export function polysOfGeom(g: { type: string; coordinates: unknown } | null | undefined): Poly[] {
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates as Poly];
  if (g.type === 'MultiPolygon') return g.coordinates as Poly[];
  return [];
}

export interface BuildingIn {
  id: string;
  complexId: string;
  stale?: boolean;
  geometry: { type: string; coordinates: unknown };
}
export interface ComplexKind {
  complexId: string;
  assetType: 'apartment' | 'officetel';
}

export interface FootprintFeature {
  type: 'Feature';
  properties: { id: string; kind: 'apt' | 'officetel'; buildings: number };
  geometry: { type: 'MultiPolygon'; coordinates: Poly[] };
}

/** 단지별 건물 윤곽 모음(철거 전 건물 stale 제외, 건물 id 순으로 — 멱등) */
export function footprintFeatures(buildings: readonly BuildingIn[], kinds: readonly ComplexKind[], tolM: number = AREA_GEOM.SIMPLIFY_M, decimals: number = AREA_GEOM.DECIMALS): FootprintFeature[] {
  const kindOf = new Map(kinds.map((k) => [k.complexId, k.assetType]));
  const by = new Map<string, BuildingIn[]>();
  for (const b of buildings) {
    if (b.stale || !kindOf.has(b.complexId)) continue;
    by.set(b.complexId, [...(by.get(b.complexId) ?? []), b]);
  }
  return [...by.keys()].sort().map((id) => {
    const bs = by.get(id)!.sort((a, b) => a.id.localeCompare(b.id));
    return {
      type: 'Feature',
      properties: { id, kind: kindOf.get(id) === 'officetel' ? 'officetel' : 'apt', buildings: bs.length },
      geometry: { type: 'MultiPolygon', coordinates: bs.flatMap((b) => prepPolys(polysOfGeom(b.geometry), tolM, decimals)) },
    };
  });
}

export type ParcelCheck = 'ok' | 'outside_buildings' | 'too_large' | 'shared';

export interface ParcelComplexIn {
  complexId: string;
  pnus: string[];
  /** 받은 필지 다각형(PNU별) */
  parcels: { pnu: string; polys: Poly[] }[];
  /** 그 단지 건물 윤곽(없으면 []) */
  buildings: Poly[][];
}

export interface ParcelCheckResult {
  check: ParcelCheck;
  /** 건물 면적 중 필지 합 안 비율(건물 없으면 null) */
  insideRatio: number | null;
  /** 필지 합 ÷ 건물 합 면적(건물 없으면 null) */
  areaRatio: number | null;
}

/**
 * D148 단지 하나 검사: ③ 같은 필지가 다른 단지에도 있음(shared, 먼저) → ① 건물 면적 95% 이상이 필지 합 안(아니면 outside_buildings)
 * → ② 필지 합 면적 ≤ 건물 합 × 20(아니면 too_large). 건물 윤곽이 없으면 ①②는 잴 수 없어 건너뛴다.
 */
export function checkParcels(c: ParcelComplexIn, sharedPnus: ReadonlySet<string>): ParcelCheckResult {
  if (c.pnus.some((p) => sharedPnus.has(p))) return { check: 'shared', insideRatio: null, areaRatio: null };
  const parcelPolys = c.parcels.flatMap((p) => p.polys);
  if (!c.buildings.length) return { check: 'ok', insideRatio: null, areaRatio: null };
  let bArea = 0;
  let inArea = 0;
  for (const b of c.buildings) {
    const a = areaM2(b);
    bArea += a;
    inArea += a * overlapRatio(b, parcelPolys, AREA_GEOM.INSIDE_SAMPLES);
  }
  const insideRatio = bArea > 0 ? inArea / bArea : 0;
  const areaRatio = bArea > 0 ? areaM2(parcelPolys) / bArea : Infinity;
  if (insideRatio < AREA_GEOM.PARCEL_MIN_BUILDING_INSIDE) return { check: 'outside_buildings', insideRatio, areaRatio };
  if (areaRatio > AREA_GEOM.PARCEL_MAX_AREA_RATIO) return { check: 'too_large', insideRatio, areaRatio };
  return { check: 'ok', insideRatio, areaRatio };
}

/** 두 단지 이상에 들어간 PNU */
export function sharedPnusOf(list: readonly { pnus: readonly string[] }[]): Set<string> {
  const n = new Map<string, number>();
  for (const x of list) for (const p of new Set(x.pnus)) n.set(p, (n.get(p) ?? 0) + 1);
  return new Set([...n].filter(([, v]) => v > 1).map(([k]) => k));
}

export interface ParcelFeature {
  type: 'Feature';
  properties: { id: string; pnus: string[]; check: ParcelCheck };
  geometry: { type: 'MultiPolygon'; coordinates: Poly[] };
}
