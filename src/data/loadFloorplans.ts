/**
 * P57 평면도 결과(/data/gangnam/complex-floorplans.json) 한 번 받기. 단지 카드 '평형 정보'를 펼칠 때만(첫 화면·지도 진입에서는 안 받음).
 * 같은 출처 정적 파일 로더(createJsonLoader) — 세션 동안 메모리. 형식은 src/domain/media.ts FloorplansFile(만드는 쪽 scripts/media/floorplans.ts).
 */
import { z } from 'zod';
import { createJsonLoader } from './loadJson';

export const FLOORPLANS_URL = '/data/gangnam/complex-floorplans.json';

const FloorplanOutSchema = z.object({
  exclusive_m2: z.number(),
  source_org: z.string(),
  source_title: z.string(),
  source_date: z.string().nullable(),
  source_url: z.string(),
  rights: z.enum(['link_only', 'kogl_1', 'permission']),
  image: z.string().nullable(),
  confirmed: z.boolean(),
});
export const FloorplansFileSchema = z.object({
  source: z.literal('data-src/manual/floorplans.yaml'),
  version: z.literal(1),
  complexes: z.record(z.string(), z.array(FloorplanOutSchema)),
});

export const floorplansLoader = createJsonLoader(FLOORPLANS_URL, FloorplansFileSchema, 'complex-floorplans.json');
