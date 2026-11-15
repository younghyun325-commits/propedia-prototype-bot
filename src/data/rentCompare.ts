/**
 * P7 B-4 전월세 비교 데이터(public/data/gangnam/rent-compare.json) zod 스키마.
 * scripts/build-rents.ts(생성·검증)와 S10·S11이 같이 쓴다.
 * 단지 × 평형대(전용면적 기준, estimates와 같은 키), 최근 12개월 아파트 전월세 실거래.
 * 기존 rents.json(build:gangnam, /dev/complexes 요약)과 다른 파일이다.
 */
import { z } from 'zod';
import { AreaBandSchema, BjdCodeSchema, GangnamSourceSchema } from './gangnam';
import { REGION_FLAGS } from '../engine/regionFlags';
import { OFFICETEL_BANDS } from '../engine/areaBand';

const MonthStr = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const WolseTradeSchema = z.strictObject({
  contract_date: DateStr,
  deposit_man: z.number().nonnegative(),
  monthly_man: z.number().positive(),
  floor: z.number().int(),
  area_m2: z.number().positive(),
});
export type WolseTrade = z.infer<typeof WolseTradeSchema>;

export const ConvScopeSchema = z.enum(['complex', 'dong']);
export type ConvScope = z.infer<typeof ConvScopeSchema>;

const rowShape = {
  complex_id: z.string().min(1),
  area_band: AreaBandSchema,
  bjd_code: BjdCodeSchema,
  /** 신규 전세 보증금 중앙값(만 원, 시점·면적 보정 전). 전세 거래가 없으면 null */
  jeonse_median_man: z.number().positive().nullable(),
  /**
   * P10 A-2 시점 보정 전세 ㎡당 중앙값·25·75% 분위(만 원/㎡, 소수 한 자리).
   * 시점 보정 = 보증금 × τ_jeonse(계약월)(아파트 전세 지수). 오피스텔은 시점 보정 없음(file.adjust 참고)
   */
  jeonse_per_m2_median: z.number().positive().nullable(),
  jeonse_per_m2_p25: z.number().positive().nullable(),
  jeonse_per_m2_p75: z.number().positive().nullable(),
  /** P10 A-2 신규 월세 보증금 ÷ 전용면적 중앙값(시점 보정 없음, 3건 이상일 때만) */
  wolse_deposit_per_m2_median: z.number().nonnegative().nullable(),
  jeonse_n: z.number().int().nonnegative(),
  /** P9 B-2 신규 전세 보증금 25·75% 분위(3건 이상일 때만) */
  jeonse_p25_man: z.number().positive().nullable(),
  jeonse_p75_man: z.number().positive().nullable(),
  /** P9 B-2 신규 월세 거래 보증금 중앙값(3건 이상일 때만) */
  wolse_deposit_median_man: z.number().nonnegative().nullable(),
  /** P9 A-2 신규 전세 거래 전용면적 중앙값 / 같은 키 매매 거래(36개월, 해제 제외) 전용면적 중앙값 */
  jeonse_area_median_m2: z.number().positive().nullable(),
  sale_area_median_m2: z.number().positive().nullable(),
  /** P9 B-2 같은 키 갱신 전세 건수(참고용, 계산에 안 씀) */
  jeonse_renewal_n: z.number().int().nonnegative(),
  /** 최근 신규 월세 5건(최근순, 파일이 크면 3건) */
  wolse_recent: z.array(WolseTradeSchema).max(5),
  wolse_n: z.number().int().nonnegative(),
  /** 같은 키 갱신 계약 수(비교에 쓰지 않고 세기만) */
  renewal_n: z.number().int().nonnegative(),
  /** 전월세 전환율(연, 비율) = 중앙값((월세×12) ÷ (전세 중앙값 − 보증금)) */
  conv_rate: z.number().positive().nullable(),
  /** complex = 이 단지·평형대, dong = 같은 법정동·평형대로 넓힘, null = 계산 안 함 */
  conv_scope: ConvScopeSchema.nullable(),
  conv_n: z.number().int().nonnegative(),
  /**
   * P11 A-1 면적 보정 전세 ÷ 같은 키 추정 중심(소수 넷째 자리). 전세나 추정이 없으면 null.
   * 1.0 이상이면 flags에 deposit_ge_estimate. 화면은 활용 방식(월세 보증금 등)에 맞춰 다시 판정한다
   */
  deposit_ratio: z.number().nonnegative().nullable().optional(),
  /** P9 A-2·B-2 표시용 사유(thin_data·area_mismatch·conv_rate_odd·concentrated·deposit_ge_estimate). 값은 고치지 않는다 */
  flags: z.array(z.enum(REGION_FLAGS)),
};
export const RentCompareRowSchema = z.strictObject(rowShape);
export type RentCompareRow = z.infer<typeof RentCompareRowSchema>;

/** P10 B-5 오피스텔 전월세 행: 키는 officetel_id(complex_id 자리) × 오피스텔 면적 구간(O1~O4) */
export const OfficetelRentRowSchema = z.strictObject({
  ...rowShape,
  area_band: z.enum(OFFICETEL_BANDS),
});
export type OfficetelRentRow = z.infer<typeof OfficetelRentRowSchema>;

/** P10 A-2 보정 방식 기록(값마다 무엇을 보정했는지) */
export const RentAdjustSchema = z.strictObject({
  /** time_adjusted = 전세 지수로 시점 보정, not_time_adjusted = 시점 보정 없음 */
  jeonse_per_m2: z.enum(['time_adjusted', 'not_time_adjusted']),
  /** 시점 보정에 쓴 전세 지수 기준월(보정 없으면 null) */
  jeonse_index_base_month: MonthStr.nullable(),
  /** 지수 값이 없어 ㎡당 계산에서 뺀 전세 거래 수 */
  jeonse_no_index: z.number().int().nonnegative(),
  wolse_deposit_per_m2: z.literal('not_time_adjusted'),
  notes: z.array(z.string()),
});
export type RentAdjust = z.infer<typeof RentAdjustSchema>;

const fileShape = {
  generated_at: z.string().min(1),
  sources: z.array(GangnamSourceSchema).min(1),
  basis: z.literal('exclusive_area'),
  period: z.strictObject({ from: MonthStr, to: MonthStr }),
  /** 계약구분(신규/갱신) 필드가 있어 신규만 썼는지 */
  renewal_split: z.boolean(),
  params: z.strictObject({
    min_jeonse: z.number().int(),
    min_wolse: z.number().int(),
    max_deposit_ratio: z.number(),
    recent_months: z.number().int(),
    wolse_recent_max: z.number().int(),
  }),
  counts: z.strictObject({
    rows: z.number().int(),
    conv_complex: z.number().int(),
    conv_dong: z.number().int(),
    conv_null: z.number().int(),
    used_new: z.number().int(),
    renewal: z.number().int(),
    kind_unknown: z.number().int(),
    concentrated_rows: z.number().int(),
  }),
  adjust: RentAdjustSchema,
  rows: z.array(RentCompareRowSchema),
};
export const RentCompareFileSchema = z.strictObject(fileShape);
export type RentCompareFile = z.infer<typeof RentCompareFileSchema>;

export const OfficetelRentFileSchema = z.strictObject({
  ...fileShape,
  property_type: z.literal('officetel'),
  rows: z.array(OfficetelRentRowSchema),
});
export type OfficetelRentFile = z.infer<typeof OfficetelRentFileSchema>;
