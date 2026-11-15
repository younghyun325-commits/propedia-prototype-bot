/**
 * P13 S13 동네 지도가 앱 쪽에서 읽는 지도 스냅샷 파일(public/data/map/, npm run map:export).
 * - 원본 아파트 단지(apartments.geojson): joinComplexes에 필요한 속성만 검증한다(좌표 = 필지 경계 대표점, 지오코더 아님)
 * - SNAPSHOT.json: 원본 커밋·추출 시각·기준일(사이드바 데이터 기준일)
 * 지도 화면 안쪽(src/features/map)은 따로 api/map.ts getJson으로 읽는다.
 */
import { z } from 'zod';
import { createJsonLoader } from './loadJson';

const OriginAptSchema = z.object({
  id: z.string(),
  apt_seq: z.string().nullable(),
  pnus: z.array(z.string()),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  bjd_code: z.string().nullable(),
});
export const OriginApartmentsSchema = z.object({
  features: z.array(z.object({ properties: OriginAptSchema })),
});

export const MapSnapshotSchema = z.object({
  origin: z.object({ repo: z.string(), commit: z.string(), commit_short: z.string() }),
  extracted_at: z.string(),
  as_of: z.string(),
  db_as_of: z.string().nullable(),
});
export type MapSnapshot = z.infer<typeof MapSnapshotSchema>;

export const mapLoaders = {
  originApartments: createJsonLoader(
    '/data/map/layers/apartments.geojson',
    OriginApartmentsSchema,
    'map/layers/apartments.geojson',
  ),
  snapshot: createJsonLoader('/data/map/SNAPSHOT.json', MapSnapshotSchema, 'map/SNAPSHOT.json'),
};

export function resetMapCache(): void {
  for (const l of Object.values(mapLoaders)) l.reset();
}
