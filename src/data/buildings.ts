/**
 * P34 단지 건물(건축물대장·GIS건물통합정보) 결과물 스키마 — scripts/register/build.ts와 앱이 같이 쓴다.
 * - complex-buildings.json: 단지 대표 사용승인일·동별 높이·층수·세대수(건물 나이·3D 미리보기)
 * - complex-units.json: 평형대별 전용·공급면적과 호 수(건축물대장 전유공용면적에서만, P38 평형 정보)
 * 대표 사용승인일 근거 순서: 건축물대장(register) → GIS건물통합정보(gis_building) → 공동주택 단지 정보(kapt) → 실거래 건축연도(build_year) → 없음.
 * 원자료 값은 고치지 않는다(D8과 같은 방식). 규칙 숫자는 여기 없다(연한·층고는 rules.json).
 */
import { z } from 'zod';
import { GangnamSourceSchema } from './gangnam';

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const DATE_BASES = ['register', 'gis_building', 'kapt', 'build_year', 'none'] as const;
export type DateBasis = (typeof DATE_BASES)[number];

/** 화면에 쓰는 근거 이름(출처) */
export const DATE_BASIS_LABEL: Record<DateBasis, string> = {
  register: '건축물대장',
  gis_building: 'GIS건물통합정보(건축물대장 연계)',
  kapt: '공동주택 단지 정보',
  build_year: '실거래 신고 건축연도',
  none: '자료 없음',
};

export const BuildingRowSchema = z.object({
  dongName: z.string(),
  pnu: z.string().regex(/^\d{19}$/),
  approvedDate: IsoDate.nullable(),
  heightM: z.number().nullable(),
  groundFloors: z.number().int().nullable(),
  householdCount: z.number().int().nullable(),
});
export type BuildingRow = z.infer<typeof BuildingRowSchema>;

export const ComplexBuildingsSchema = z.object({
  complexId: z.string(),
  assetType: z.enum(['apartment', 'officetel']),
  /** 대표 사용승인일(세대수가 가장 많은 날짜, 같으면 이른 날짜. 세대수가 없는 자료는 동 수) */
  approvedDate: IsoDate.nullable(),
  /** 대표 연도(날짜가 없고 연도만 있으면 그 연도) */
  approvedYear: z.number().int().nullable(),
  /** 동마다 날짜가 다르면 가장 이른·늦은 날짜 */
  approvedRange: z.tuple([IsoDate, IsoDate]).nullable(),
  dateBasis: z.enum(DATE_BASES),
  /** 공동주택 단지 정보 날짜와 1년 넘게 다르면 그 날짜(바꾸지 않고 안내만) */
  otherDate: z.object({ basis: z.enum(DATE_BASES), date: IsoDate }).nullable(),
  buildings: z.array(BuildingRowSchema),
  source: z.object({ asOf: IsoDate, operation: z.array(z.string()) }),
});
export type ComplexBuildings = z.infer<typeof ComplexBuildingsSchema>;

export const RegisterStatusSchema = z.object({
  status: z.enum(['ok', 'partial', 'unavailable']),
  /** 받지 못한 까닭(키 미등록 등). 키 값은 넣지 않는다 */
  reason: z.string().nullable(),
  targetPnus: z.number().int(),
  fetchedPnus: z.number().int(),
});

export const ComplexBuildingsFileSchema = z.object({
  generated_at: z.string(),
  sources: z.array(GangnamSourceSchema).min(1),
  /** 나이 계산 기준일(자료 기준일, 오늘 날짜가 아님) */
  as_of: IsoDate,
  register: RegisterStatusSchema,
  counts: z.record(z.string(), z.number()),
  complexes: z.array(ComplexBuildingsSchema),
});
export type ComplexBuildingsFile = z.infer<typeof ComplexBuildingsFileSchema>;

export const UnitBandSchema = z.object({
  /** 지금 평형대 정의(engine/areaBand.ts)로 묶은 값 */
  band: z.string(),
  exclusiveM2: z.tuple([z.number(), z.number()]),
  /** 전용 + 주거 공용(같은 호). 계산할 수 없으면 null */
  supplyM2: z.tuple([z.number(), z.number()]).nullable(),
  units: z.number().int(),
});
export type UnitBand = z.infer<typeof UnitBandSchema>;

export const ComplexUnitsSchema = z.object({
  complexId: z.string(),
  bands: z.array(UnitBandSchema),
  source: z.object({ asOf: IsoDate }),
});
export type ComplexUnits = z.infer<typeof ComplexUnitsSchema>;

export const ComplexUnitsFileSchema = z.object({
  generated_at: z.string(),
  sources: z.array(GangnamSourceSchema).min(1),
  register: RegisterStatusSchema,
  /** 공급면적 계산 방식(문서 docs/plan/P34-register-fields.md와 같은 문장) */
  supply_method: z.string(),
  complexes: z.array(ComplexUnitsSchema),
});
export type ComplexUnitsFile = z.infer<typeof ComplexUnitsFileSchema>;
