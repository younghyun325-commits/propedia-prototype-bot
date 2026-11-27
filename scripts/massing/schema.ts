/**
 * P60 계획 모형 기록 data-src/manual/massing/<사업 id>.yaml의 형식(zod, 스크립트 전용 — 앱은 src/data/massing.ts 타입만).
 * 형식이 맞아도 서로 맞는지(구역 안·겹침·층수 상한·오차·확인 기록)는 core.ts checkMassing이 본다.
 */
import { z } from 'zod';
import { FLOORS_SOURCES, MASSING_PARTS, MASSING_SOURCE_KINDS, PLAN_STAGES } from '../../src/data/massing';

const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜는 YYYY-MM-DD');
const Px = z.tuple([z.number().finite(), z.number().finite()]);
const LngLat = z.tuple([z.number().min(124).max(132), z.number().min(33).max(39)]);

export const MassingSourceSchema = z.strictObject({
  id: z.string().regex(/^s[a-z0-9-]*$/, '출처 id는 s로 시작(s1, s-notice …)'),
  kind: z.enum(MASSING_SOURCE_KINDS),
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.string().regex(/^https:\/\//, '주소는 https://').nullable(),
  date: DateStr.nullable(),
  /** _sources/<사업 id>/… (git 제외, 없어도 됨). 원본 그림은 저장소·운영에 올리지 않는다 */
  local_file: z.string().nullable().optional(),
  /** 고시 번호·쪽 등(고시 출처) */
  ref: z.string().nullable().optional(),
  /** 사람이 읽는 메모(예: 배치도 버전 차이) */
  note: z.string().nullable().optional(),
  /** P60-2 1-4: 배치도가 고시보다 앞선 안일 수 있음(세대수가 고시와 다름) — 카드 출처 줄에 한 줄 */
  pre_notice: z.boolean().optional(),
});

export const ControlPointSchema = z.strictObject({
  px: Px,
  lnglat: LngLat,
  note: z.string().optional(),
});

export const MassingBuildingSchema = z.strictObject({
  id: z.string().min(1),
  /** P61-1 화면 이름("101" → "101동", 시설은 "어린이집"). 없으면 "동 번호 확인 전"·"부대시설"(임시 id는 화면에 안 씀) */
  label: z.string().min(1).max(20).optional(),
  part: z.enum(MASSING_PARTS),
  /** 그림 픽셀 좌표 4~16점(시계 방향, 닫지 않음 — 첫 점을 끝에 다시 쓰지 않는다) */
  footprint_px: z.array(Px).min(4, '바닥 점은 4개 이상').max(16, '바닥 점은 16개 이하'),
  floors: z.number().int().min(1),
  floors_source: z.enum(FLOORS_SOURCES),
  base_floors: z.number().int().min(0).default(0),
  /** 조감도로 어림한 근거 등 한 줄(사람이 읽는 메모, 화면에 안 씀) */
  note: z.string().optional(),
  /** P60-2 층수 어림 근거(조감도 대비 비율 등) */
  floors_note: z.string().optional(),
});

export const MassingYamlSchema = z.strictObject({
  project: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  status: z.enum(['draft', 'confirmed']),
  /** H-61 뒤 영현만 true */
  confirmed: z.boolean(),
  lod: z.union([z.literal(0), z.literal(1), z.literal(1.5)]),
  /** P61-1 D234 계획 단계(필수) */
  plan_stage: z.enum(PLAN_STAGES, { error: 'plan_stage는 concept | notice | approved | unknown 중 하나여야 해요' }),
  traced_by: z.string().min(1),
  traced_on: DateStr,
  /** H-61 확인 기록(confirmed: true일 때) */
  checked_on: DateStr.nullable().optional(),
  checked_by: z.string().nullable().optional(),
  sources: z.array(MassingSourceSchema).min(1),
  georef: z.strictObject({
    source: z.string(),
    method: z.enum(['zone_boundary_fit', 'control_points']),
    transform: z.enum(['similarity', 'affine']),
    control_points: z.array(ControlPointSchema).min(4, '맞춘 점은 4개 이상'),
    /** 사람이 적지 않는다(변환 스크립트가 결과 메타에 쓴다) */
    rms_m: z.number().nullable().optional(),
  }),
  /** 층 높이(m). 고시에 최고 높이·최고 층수가 둘 다 있으면 쓰지 않고 높이 ÷ 층수로 정한다(D231). 둘 중 하나라도 없으면 이 값, 없으면 3.0 */
  floor_height_m: z.number().positive().optional(),
  notice: z.strictObject({
    max_floors: z.number().int().positive().nullable(),
    /** P60-2 D231 고시 최고 높이(m) */
    max_height_m: z.number().positive().nullable().optional(),
    building_count: z.number().int().positive().nullable(),
    /** P60-2 D232 고시 건폐율 상한(0~1, 기준 면적 = 획지·대지) */
    coverage_ratio: z.number().gt(0).max(1).nullable().optional(),
    /** P60-2 D232 획지(대지) 면적(㎡, 고시 획지 표) — 있으면 건폐율 검사를 이 면적으로 */
    lot_area_m2: z.number().positive().nullable().optional(),
    /** 기록만(화면에 쓰지 않음) */
    households: z.number().int().positive().nullable().optional(),
    source: z.string().nullable(),
  }),
  buildings: z.array(MassingBuildingSchema).min(1, '동이 하나 이상 있어야 해요'),
});
export type MassingYaml = z.infer<typeof MassingYamlSchema>;
