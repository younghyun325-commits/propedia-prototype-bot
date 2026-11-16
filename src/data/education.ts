/**
 * P17 B-2 단지별 교육 시설 거리·개수(public/data/gangnam/complex-education.json) 스키마. build:education과 앱이 같이 쓴다.
 * 거리는 단지 위치(원본 단지 대표점 → GIS 건물 중심점, S13과 같은 규칙)에서의 직선거리(정수 m)다. 걸어서 재는 거리가 아니다.
 * 통학구역 판정은 참고용(실제 배정은 교육지원청 확인). 점수·순위 필드는 없다.
 */
import { z } from 'zod';

const SchoolRef = z.strictObject({
  school_id: z.string(),
  name: z.string(),
  dist_m: z.number().int().nonnegative(),
});
export type SchoolRef = z.infer<typeof SchoolRef>;

export const ComplexEducationSchema = z.strictObject({
  /** complex_id(아파트) 또는 officetel_id */
  id: z.string(),
  asset: z.enum(['apartment', 'officetel']),
  bjd_code: z.string(),
  /** 위치 출처: 원본 지도 단지 대표점(필지 경계, 지오코더 아님) / GIS건물통합정보 건물 중심점 */
  loc_basis: z.enum(['origin_point', 'gis_centroid']),
  elem: z.strictObject({
    /** 단지 위치 점이 들어간 통학구역의 학교(구역에 학교가 여럿이면 가장 가까운 학교). 구역을 못 찾으면 null */
    zone: SchoolRef.nullable(),
    /** 가장 가까운 초등학교(조사 범위 안에 없으면 null) */
    nearest: SchoolRef.nullable(),
    zone_basis: z.enum(['school_zone', 'none']),
  }),
  middle: z.strictObject({ nearest: SchoolRef.nullable() }),
  academies: z.strictObject({
    r500: z.number().int().nonnegative(),
    r1000: z.number().int().nonnegative(),
    /** point: 원자료 좌표로 셈 / dong_count: 법정동 학원 수 */
    basis: z.enum(['point', 'dong_count']),
    /** P19 A-3 1km 안 분야별 건수(1순위 자료 분야 이름, 서울 밖 2순위 점은 하나로). 합 = r1000. 옛 파일에는 없음 */
    r1000_fields: z.record(z.string(), z.number().int().nonnegative()).optional(),
  }),
  library: z.strictObject({
    nearest: z
      .strictObject({ name: z.string(), dist_m: z.number().int().nonnegative() })
      .nullable(),
  }),
  /** 어린이집·유치원. 자료를 확보하지 못했으면 null(판정하지 않음) */
  childcare: z
    .strictObject({
      daycare_r500: z.number().int().nonnegative(),
      kindergarten_r500: z.number().int().nonnegative(),
      nearest_daycare_m: z.number().int().nonnegative().nullable(),
      nearest_kindergarten_m: z.number().int().nonnegative().nullable(),
    })
    .nullable(),
});
export type ComplexEducation = z.infer<typeof ComplexEducationSchema>;

export const EDU_SOURCE_KEYS = [
  'schools',
  'zones',
  'academies',
  'libraries',
  'daycare',
  'kindergarten',
] as const;
export type EduSourceKey = (typeof EDU_SOURCE_KEYS)[number];

const SourceSchema = z.strictObject({
  name: z.string(),
  url: z.string().nullable(),
  /** 자료 기준일(파일의 데이터기준일자·응답 기준 연월). 없으면 null */
  as_of: z.string().nullable(),
  /** 이용 조건 요지(데이터셋 페이지에서 확인한 문구) */
  terms_note: z.string(),
  status: z.enum(['ok', 'unavailable']),
  /** unavailable 사유 */
  reason: z.string().nullable(),
  /** 좌표 처리 방식 */
  coord_method: z.string().nullable(),
});
export type EduSource = z.infer<typeof SourceSchema>;

export const DongEducationSchema = z.strictObject({
  bjd_code: z.string(),
  dong_name: z.string(),
  /** 동 경계 안에 있는 시설 수(자료가 없으면 null) */
  elem_schools: z.number().int().nonnegative(),
  middle_schools: z.number().int().nonnegative(),
  academies: z.number().int().nonnegative(),
  libraries: z.number().int().nonnegative(),
  daycare: z.number().int().nonnegative().nullable(),
  kindergarten: z.number().int().nonnegative().nullable(),
});
export type DongEducation = z.infer<typeof DongEducationSchema>;

export const ComplexEducationFileSchema = z.strictObject({
  generated_at: z.string(),
  sources: z.strictObject(
    Object.fromEntries(EDU_SOURCE_KEYS.map((k) => [k, SourceSchema])) as Record<
      EduSourceKey,
      typeof SourceSchema
    >,
  ),
  counts: z.strictObject({
    schools: z.number().int(),
    elem_schools: z.number().int(),
    middle_schools: z.number().int(),
    zones: z.number().int(),
    academies: z.number().int(),
    libraries: z.number().int(),
    daycare: z.number().int().nullable(),
    kindergarten: z.number().int().nullable(),
  }),
  excluded: z.record(z.string(), z.number().int()),
  params: z.strictObject({
    /** 조사 범위: 강남구 + 경계에서 이 거리 안 */
    buffer_m: z.number(),
    academy_radii_m: z.array(z.number()),
    childcare_radius_m: z.number(),
  }),
  complexes: z.array(ComplexEducationSchema),
  /** 위치가 없어 판정하지 않은 단지 */
  no_location: z.array(
    z.strictObject({
      id: z.string(),
      asset: z.enum(['apartment', 'officetel']),
      bjd_code: z.string(),
    }),
  ),
  dong_education: z.array(DongEducationSchema),
  /** 통학구역 도형 파일(school-zones.geojson)이 있으면 그 경로(public/data 기준) */
  zones_file: z.string().nullable(),
});
export type ComplexEducationFile = z.infer<typeof ComplexEducationFileSchema>;

/** 통학구역 도형(school-zones.geojson) 속성 */
export const SchoolZoneProps = z.strictObject({
  zone_id: z.string(),
  name: z.string(),
  school_ids: z.array(z.string()),
});
export const SchoolZonesFileSchema = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(
    z.object({
      type: z.literal('Feature'),
      properties: SchoolZoneProps,
      geometry: z.object({
        type: z.enum(['Polygon', 'MultiPolygon']),
        coordinates: z.array(z.unknown()),
      }),
    }),
  ),
});
export type SchoolZonesFile = z.infer<typeof SchoolZonesFileSchema>;
