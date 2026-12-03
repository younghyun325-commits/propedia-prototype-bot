/**
 * P50 A(D146) 단지 대표점 파일 public/data/gangnam/complex-points.json 형식(앱·MCP·build:station 공용).
 * 점 = S13 지도와 같은 joinComplexes 결과(원본 지도 단지 대표점 → GIS 건물 중심점) — 새 규칙 없음. 위치가 없는 단지는 no_location.
 */
import { z } from 'zod';

export const COMPLEX_POINTS_PATH = '/data/gangnam/complex-points.json';

export const ComplexPointSchema = z.strictObject({
  lng: z.number(),
  lat: z.number(),
  // DS8(D521): area_center = 위치 점이 없던 단지에 채운 연속지적도 필지 도형 중심(DS5-4 D490 — 전에는 새 흐름 전용 파일에만 있었음)
  source: z.enum(['map_origin', 'gis_center', 'area_center']),
});
export type ComplexPoint = z.infer<typeof ComplexPointSchema>;

export const ComplexPointsFileSchema = z.strictObject({
  basis: z.literal('join_complexes'),
  sources: z.array(z.strictObject({ title: z.string(), file: z.string() })),
  counts: z.strictObject({ map_origin: z.number().int(), gis_center: z.number().int(), area_center: z.number().int(), none: z.number().int() }),
  points: z.record(z.string(), ComplexPointSchema),
  no_location: z.array(z.string()),
});
export type ComplexPointsFile = z.infer<typeof ComplexPointsFileSchema>;

/** 단지 id → [경도, 위도] 또는 null */
export const pointOfComplex = (f: ComplexPointsFile | null | undefined, id: string): readonly [number, number] | null => {
  const p = f?.points[id];
  return p ? ([p.lng, p.lat] as const) : null;
};
