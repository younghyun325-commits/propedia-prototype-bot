/**
 * DS5-4 P0-1(D490) 위치 점이 없던 단지에 채운 점 — public/data/gangnam/complex-points-filled.json(`npm run build:points-filled`).
 * 점 = 이미 저장소에 있는 연속지적도 필지 도형(complex-parcels.json, P50 — 저장 허용)의 중심. 지오코더를 부르지 않는다.
 * DS8(D521)부터 build:points가 이 점을 complex-points.json에 합친다(출처 area_center) — MCP·신호등·새 화면이 한 파일을 읽는다.
 * `withFilledPoints`는 이미 합쳐진 파일에 다시 써도 같은 결과(옛 빌드 스크립트 호환).
 */
import { z } from 'zod';
import type { ComplexPointsFile } from './complexPoints';

export const FILL_REJECT_REASONS = ['no_parcel', 'outside_gu', 'far_from_other_source', 'overlaps_other_complex'] as const;
export type FillRejectReason = (typeof FILL_REJECT_REASONS)[number];

export const ComplexPointsFilledSchema = z.strictObject({
  _note: z.string(),
  basis: z.literal('parcel_center'),
  source: z.strictObject({ title: z.string(), file: z.string(), fetched_on: z.string() }),
  rule: z.string(),
  counts: z.strictObject({ targets: z.number().int(), filled: z.number().int(), rejected: z.number().int() }),
  points: z.record(z.string(), z.strictObject({ lng: z.number(), lat: z.number(), source: z.literal('area_center'), how: z.enum(['centroid', 'inside_grid']) })),
  rejected: z.array(z.strictObject({ id: z.string(), reason: z.enum(FILL_REJECT_REASONS), detail: z.string() })),
});
export type ComplexPointsFilled = z.infer<typeof ComplexPointsFilledSchema>;

/**
 * 새 흐름 빌드가 읽는 점(기존 점 + 채운 점). 기존 파일 형식(ComplexPointsFile — MCP 묶음에 든 형식)은 넓히지 않고 따로 둔다(MCP 묶음 불변).
 */
export type PointsWithFilled = Omit<ComplexPointsFile, 'points'> & {
  points: Record<string, { lng: number; lat: number; source: ComplexPointsFile['points'][string]['source'] | 'area_center' }>;
};

/** 기존 점 + 채운 점(기존 점이 있으면 기존 점이 이긴다). 새 흐름 빌드(사실·생활·역 목록)에서만 쓴다 */
export function withFilledPoints(base: ComplexPointsFile, filled: ComplexPointsFilled | null): PointsWithFilled {
  if (!filled) return base;
  const points: PointsWithFilled['points'] = { ...base.points };
  for (const [id, p] of Object.entries(filled.points)) if (!points[id]) points[id] = { lng: p.lng, lat: p.lat, source: 'area_center' };
  return { ...base, points, no_location: base.no_location.filter((id) => !points[id]) };
}
