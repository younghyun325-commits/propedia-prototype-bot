/**
 * P60 계획 모형 기록 data-src/manual/massing/<사업 id>.yaml의 형식(zod, 스크립트 전용 — 앱은 src/data/massing.ts 타입만).
 * 형식이 맞아도 서로 맞는지(구역 안·겹침·층수 상한·오차·확인 기록)는 core.ts checkMassing이 본다.
 */
import { z } from 'zod';
import { FLOORS_SOURCES, MASSING_PARTS, MASSING_SOURCE_KINDS } from '../../src/data/massing';

const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜는 YYYY-MM-DD');
const Px = z.tuple([z.number().finite(), z.number().finite()]);
const LngLat = z.tuple([z.number().min(124).max(132), z.number().min(33).max(39)]);

export const MassingSourceSchema = z.strictObject({
  id: z.string().regex(/^s\d+$/, '출처 id는 s1, s2 …'),
  kind: z.enum(MASSING_SOURCE_KINDS),
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.string().regex(/^https:\/\//, '주소는 https://').nullable(),
  date: DateStr.nullable(),
  /** _sources/<사업 id>/… (git 제외, 없어도 됨). 원본 그림은 저장소·운영에 올리지 않는다 */
  local_file: z.string().nullable().optional(),
});

export const ControlPointSchema = z.strictObject({
  px: Px,
  lnglat: LngLat,
  note: z.string().optional(),
});

export const MassingBuildingSchema = z.strictObject({
  id: z.string().min(1),
  part: z.enum(MASSING_PARTS),
  /** 그림 픽셀 좌표 4~16점(시계 방향, 닫지 않음 — 첫 점을 끝에 다시 쓰지 않는다) */
  footprint_px: z.array(Px).min(4, '바닥 점은 4개 이상').max(16, '바닥 점은 16개 이하'),
  floors: z.number().int().min(1),
  floors_source: z.enum(FLOORS_SOURCES),
  base_floors: z.number().int().min(0).default(0),
  /** 조감도로 어림한 근거 등 한 줄(사람이 읽는 메모, 화면에 안 씀) */
  note: z.string().optional(),
});

export const MassingYamlSchema = z.strictObject({
  project: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  status: z.enum(['draft', 'confirmed']),
  /** H-61 뒤 영현만 true */
  confirmed: z.boolean(),
  lod: z.union([z.literal(0), z.literal(1), z.literal(1.5)]),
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
  floor_height_m: z.number().positive(),
  notice: z.strictObject({
    max_floors: z.number().int().positive().nullable(),
    building_count: z.number().int().positive().nullable(),
    /** 고시 건폐율 상한(%) — 있으면 바닥 면적 비율과 비교 */
    coverage_max_pct: z.number().positive().nullable().optional(),
    source: z.string().nullable(),
  }),
  buildings: z.array(MassingBuildingSchema).min(1, '동이 하나 이상 있어야 해요'),
});
export type MassingYaml = z.infer<typeof MassingYamlSchema>;
