/**
 * DS5-4 A 정비사업(개발 계획) 자료 형식 — data-src/derived/redev-projects.json(build:redev, 커밋)과 지도 파일 public/data/gangnam/redev/projects.geojson(켤 때만 받음).
 * 원자료 사실만(이름·종류·단계·그 단계 날짜·거리). 사업 영향·완공 시점·평가 문장은 만들지 않는다(D493).
 */
import { z } from 'zod';

export { REDEV_GEOJSON_PATH } from '../domain/redevelopmentStages';

export { isOfficialUrl, OFFICIAL_HOST_SUFFIXES } from '../domain/officialUrl';

export const RedevProjectSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['재건축', '재개발', '정비사업']),
  type_source: z.string(),
  stage_source: z.string(),
  stage_code: z.string().nullable(),
  /** 지금 단계 날짜(그 단계 최초 날짜, YYYY-MM-DD) */
  stage_date: z.string().nullable(),
  /** 단계 이름과 날짜가 모두 있어야 true — 아니면 화면은 '단계 확인 불가 ?' */
  stage_known: z.boolean(),
  jibun_text: z.string(),
  pnus: z.array(z.string()),
  point: z.strictObject({ lng: z.number(), lat: z.number() }).nullable(),
  point_basis: z.enum(['zone', 'gis_center', 'complex_point']).nullable(),
  /** 구역 경계(미래 사업 자료의 고시 구역 도형) id — 있으면 거리는 경계까지 */
  zone_id: z.string().nullable(),
  official_url: z.string().nullable(),
});
export type RedevProject = z.infer<typeof RedevProjectSchema>;

export const RedevFileSchema = z.strictObject({
  _note: z.string(),
  source: z.strictObject({
    title: z.string(),
    dataset_id: z.string(),
    page_url: z.string(),
    file: z.string(),
    sha256: z.string(),
    fetched_on: z.string(),
    as_of: z.string().nullable(),
    license: z.string(),
  }),
  rule: z.string(),
  counts: z.strictObject({ projects: z.number().int(), stage_unknown: z.number().int(), with_point: z.number().int(), self_linked: z.number().int(), near_linked: z.number().int() }),
  projects: z.array(RedevProjectSchema),
  self: z.record(z.string(), z.string()),
  near: z.record(z.string(), z.array(z.strictObject({ id: z.string(), m: z.number().int() }))),
  ambiguous: z.array(z.strictObject({ cx_id: z.string(), projects: z.array(z.string()) })),
});
export type RedevFile = z.infer<typeof RedevFileSchema>;

/** 사실 값 모양(redev.self · redev.near[]) — 화면은 읽기만 */
export interface RedevFactSelf {
  id: string;
  name: string;
  kind: string;
  stage_code: string | null;
  stage: string | null;
  bar: number | null;
  date: string | null;
  url: string | null;
}
export interface RedevFactNear {
  id: string;
  name: string;
  kind: string;
  stage: string | null;
  m: number;
  /** DS10 S6(D534) 공식 자료 주소(허용 도메인만, 없으면 null — 옛 사실 파일에는 칸이 없음) */
  url?: string | null;
}
