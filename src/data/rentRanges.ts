/**
 * P12 B-1 동네 전월세 범위(public/data/gangnam/rent-ranges.json) zod 스키마.
 * scripts/build-rent-ranges.ts(생성·검증)와 화면(S01 전월세 기준치 상자, S12 행 펼침, Ctrl K 법정동)이 같이 쓴다.
 * 자치구 × 법정동 × 유형 × 평형대(아파트 areaBand, 오피스텔 O1~O4) + 자치구 합계 행(bjd_code null).
 * 최근 12개월 신규 계약 실거래 그대로(시점 보정 없음). 5건 미만 칸은 값 null, 건수만.
 */
import { z } from 'zod';
import { AREA_BANDS, OFFICETEL_BANDS } from '../engine/areaBand';
import { BjdCodeSchema, GangnamSourceSchema } from './gangnam';

const MonthStr = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

/** 월세 보증금 구간(만 원, 아래 경계 포함·위 경계 미포함) */
export const DEPOSIT_BINS = [
  { id: 'lt1000', from: 0, to: 1000, label: '1천만 원 미만' },
  { id: '1000_5000', from: 1000, to: 5000, label: '1천만~5천만 원' },
  { id: '5000_10000', from: 5000, to: 10000, label: '5천만~1억 원' },
  { id: '10000_30000', from: 10000, to: 30000, label: '1억~3억 원' },
  { id: 'gte30000', from: 30000, to: null, label: '3억 원 이상' },
] as const;
export type DepositBinId = (typeof DEPOSIT_BINS)[number]['id'];
const BIN_IDS = DEPOSIT_BINS.map((b) => b.id) as [DepositBinId, ...DepositBinId[]];

const Money = z.number().nonnegative().nullable();
export const QuartilesSchema = z.strictObject({ p25: Money, median: Money, p75: Money });
export type Quartiles = z.infer<typeof QuartilesSchema>;

export const RentRangeRowSchema = z.strictObject({
  sgg_code: z.string().regex(/^\d{5}$/),
  sgg_name: z.string().min(1),
  /** null = 자치구 합계 행 */
  bjd_code: BjdCodeSchema.nullable(),
  dong_name: z.string().nullable(),
  asset_type: z.enum(['apartment', 'officetel']),
  band: z.enum([...AREA_BANDS, ...OFFICETEL_BANDS]),
  /** 전세(월세 0원): 보증금 분위(만 원) */
  jeonse: z.strictObject({ n: z.number().int().nonnegative(), deposit: QuartilesSchema }),
  /** 월세(월세 > 0): 보증금·월세 분위(만 원) */
  wolse: z.strictObject({
    n: z.number().int().nonnegative(),
    deposit: QuartilesSchema,
    rent: QuartilesSchema,
    /** 보증금 구간별 월세 중앙값 */
    by_deposit: z.array(
      z.strictObject({
        bin: z.enum(BIN_IDS),
        n: z.number().int().nonnegative(),
        rent_median: Money,
      }),
    ),
  }),
});
export type RentRangeRow = z.infer<typeof RentRangeRowSchema>;

export const RentRangesFileSchema = z.strictObject({
  generated_at: z.string(),
  sources: z.array(GangnamSourceSchema).min(1),
  basis: z.literal('exclusive_area'),
  /** 시점 보정을 하지 않았다(최근 12개월 실거래 그대로) */
  time_adjusted: z.literal(false),
  period: z.strictObject({ from: MonthStr, to: MonthStr }),
  /** 데이터 기준일(가장 늦은 계약일) */
  base_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  params: z.strictObject({
    recent_months: z.number().int().positive(),
    min_n: z.number().int().positive(),
    contract_kind: z.literal('신규'),
    deposit_bins: z.array(
      z.strictObject({ id: z.enum(BIN_IDS), from: z.number(), to: z.number().nullable() }),
    ),
  }),
  counts: z.strictObject({
    used: z.number().int().nonnegative(),
    renewal_excluded: z.number().int().nonnegative(),
    kind_unknown_excluded: z.number().int().nonnegative(),
    outside_sgg: z.number().int().nonnegative(),
  }),
  notes: z.array(z.string()),
  rows: z.array(RentRangeRowSchema),
});
export type RentRangesFile = z.infer<typeof RentRangesFileSchema>;
