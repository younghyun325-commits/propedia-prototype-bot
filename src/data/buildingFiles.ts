/**
 * P35 B-1 동별 건물 파일(public/data/gangnam/buildings/, git·배포 dist 제외 — H-54·D25)의 목록 파일과 건물 속성 형식.
 * scripts/buildings/build.ts가 쓰고 지도(3D 건물)가 읽는다. 파일이 없으면 지도는 3D 버튼을 숨긴다.
 */
import { z } from 'zod';

/** 높이 근거(정하는 순서대로). none = 높이 자료 없음(3D에서는 높이 0 바닥 면만, 높이를 지어내지 않음) */
export const HEIGHT_BASES = ['register', 'gis', 'floors', 'none'] as const;
export type HeightBasis = (typeof HEIGHT_BASES)[number];

/** 같은 출처 정적 파일 주소(한 곳) */
export const BUILDINGS_BASE_URL = '/data/gangnam/buildings';
export const BUILDINGS_MANIFEST_URL = `${BUILDINGS_BASE_URL}/manifest.json`;
export const buildingFileUrl = (file: string): string => `${BUILDINGS_BASE_URL}/${file}`;

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const BuildingsManifestDongSchema = z.object({
  file: z.string().regex(/^\d{10}\.geojson$/),
  buildings: z.number().int().nonnegative(),
  /** gzip -9 크기(KB, 소수 한 자리) */
  gzip_kb: z.number().nonnegative(),
  /** 철거 전 건물로 보여 stale 표시한 수(3D에서 그리지 않음) */
  stale: z.number().int().nonnegative(),
  as_of: IsoDate,
});

export const BuildingsManifestSchema = z.object({
  generated_at: z.string(),
  as_of: IsoDate,
  source: z.object({ title: z.string(), url: z.string() }),
  height_bases: z.array(z.enum(HEIGHT_BASES)),
  dongs: z.record(z.string().regex(/^\d{10}$/), BuildingsManifestDongSchema),
});
export type BuildingsManifest = z.infer<typeof BuildingsManifestSchema>;

/** 건물 한 개의 속성(파일에 있는 그대로) */
export interface BuildingFeatureProps {
  id: string;
  h?: number;
  floors?: number;
  height_basis: HeightBasis;
  complex_id?: string;
  pnu: string;
  approved_year?: number;
  stale?: true;
}
