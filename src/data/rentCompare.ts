/**
 * P7 B-4 전월세 비교 데이터(public/data/gangnam/rent-compare.json) zod 스키마.
 * scripts/build-rents.ts(생성·검증)와 S10·S11이 같이 쓴다.
 * 단지 × 평형대(전용면적 기준, estimates와 같은 키), 최근 12개월 아파트 전월세 실거래.
 * 기존 rents.json(build:gangnam, /dev/complexes 요약)과 다른 파일이다.
 */
import { z } from 'zod';
import { AreaBandSchema, BjdCodeSchema, GangnamSourceSchema } from './gangnam';
import { REGION_FLAGS } from '../engine/regionFlags';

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

export const RentCompareRowSchema = z.strictObject({
  complex_id: z.string().min(1),
  area_band: AreaBandSchema,
  bjd_code: BjdCodeSchema,
  /** 신규 전세 보증금 중앙값(만 원). 전세 거래가 없으면 null */
  jeonse_median_man: z.number().positive().nullable(),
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
  /** P9 A-2·B-2 표시용 사유(thin_data·area_mismatch·conv_rate_odd·concentrated). 값은 고치지 않는다 */
  flags: z.array(z.enum(REGION_FLAGS)),
});
export type RentCompareRow = z.infer<typeof RentCompareRowSchema>;

export const RentCompareFileSchema = z.strictObject({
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
  rows: z.array(RentCompareRowSchema),
});
export type RentCompareFile = z.infer<typeof RentCompareFileSchema>;
