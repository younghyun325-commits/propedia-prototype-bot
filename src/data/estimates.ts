/**
 * P6 아파트 가격 추정 결과물(public/data/gangnam/index.json·estimates.json·official-summary.json)의 zod 스키마.
 * scripts/estimate/*(생성·검증)와 앱(S06·Ctrl K 검색·/dev/estimates)이 같이 쓴다.
 *
 * 말 조심(CLAUDE.md 1-1 P6): 결과는 "추정 시세 범위"와 "신뢰도 A/B/C"다. 감정·평가 결과가 아니다.
 * 공시가격은 단지 × 면적 묶음 × 층 중앙값 요약만 내보낸다(동·호 단위 원자료 없음).
 */
import { z } from 'zod';
import { AreaBandSchema, BjdCodeSchema, GangnamSourceSchema } from './gangnam';

const MonthStr = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: '월 형식이 YYYY-MM이 아닙니다' });
const DateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: '날짜 형식이 YYYY-MM-DD가 아닙니다' });
const Header = {
  generated_at: z.string().min(1),
  sources: z.array(GangnamSourceSchema).min(1, { error: '출처가 비어 있습니다' }),
};

// ── 시점 보정 지수 ───────────────────────────────────────────

export const IndexMonthSchema = z.strictObject({
  month: MonthStr,
  /** 기준월 = 100. 그 달에 쓸 거래가 없으면 null */
  raw: z.number().positive().nullable(),
  /** 3개월 중앙 이동평균(보정에 쓰는 값) */
  smoothed: z.number().positive().nullable(),
  /** 지수에 쓴 거래 수(셀 안 거래 2건 이상인 셀만) */
  n: z.number().int().nonnegative(),
  /** 거래가 PROVISIONAL_MIN_N건 미만(신고 지연으로 덜 모인 달) */
  provisional: z.boolean(),
});
export type IndexMonth = z.infer<typeof IndexMonthSchema>;

export const IndexFileSchema = z.strictObject({
  ...Header,
  base_month: MonthStr,
  method: z.strictObject({
    model: z.string().min(1),
    cell: z.string().min(1),
    min_cell_trades: z.number().int(),
    provisional_min_n: z.number().int(),
    smoothing: z.string().min(1),
    iterations: z.number().int(),
    converged: z.boolean(),
    trades_used: z.number().int(),
    cells_used: z.number().int(),
  }),
  months: z.array(IndexMonthSchema).min(1),
  dong_change_3y: z.array(
    z.strictObject({
      bjd_code: BjdCodeSchema,
      dong_name: z.string().min(1),
      /** 첫 달 → 기준월 변동률(%). 그 동 거래가 DONG_MIN_N건 미만이면 null */
      change_pct: z.number().nullable(),
      n: z.number().int().nonnegative(),
    }),
  ),
});
export type IndexFile = z.infer<typeof IndexFileSchema>;

// ── 단지 × 평형대 추정 ───────────────────────────────────────

export const METHODS = ['M1b-same', 'M1a-same', 'M1b-dong', 'M1a-ext', 'M2'] as const;
export const MethodSchema = z.enum(METHODS);
export type Method = z.infer<typeof MethodSchema>;
export const GRADES = ['A', 'B', 'C'] as const;
export const GradeSchema = z.enum(GRADES);
export type Grade = z.infer<typeof GradeSchema>;

const Triple = z.strictObject({
  low: z.number().positive(),
  mid: z.number().positive(),
  high: z.number().positive(),
});
export type Triple = z.infer<typeof Triple>;

export const CompSchema = z.strictObject({
  contract_date: DateStr,
  area_m2: z.number().positive(),
  floor: z.number().int(),
  /** 신고 가격(시점 보정 전) */
  price_man: z.number().positive(),
  /** 시점 보정가(100만 원 단위 반올림) */
  adj_price_man: z.number().positive(),
  /** 시점 보정가 ÷ 같은 층 공시가격(공시가격 확정 시) */
  r: z.number().positive().nullable(),
  /** 다른 단지 사례(M1b-dong)면 그 단지 id */
  complex_id: z.string().optional(),
});
export type Comp = z.infer<typeof CompSchema>;

export const EstimateRowSchema = z
  .strictObject({
    complex_id: z.string().min(1),
    area_band: AreaBandSchema,
    target_area_m2: z.number().positive(),
    B_target_man: z.number().positive().nullable(),
    low_man: z.number().positive().nullable(),
    mid_man: z.number().positive().nullable(),
    high_man: z.number().positive().nullable(),
    grade: GradeSchema.nullable(),
    primary_method: MethodSchema.nullable(),
    /** quartile = 사례 25%·75% 분위, fixed_pm15 = M2만 있어 ±15% */
    range_basis: z.enum(['quartile', 'fixed_pm15']).nullable(),
    /** ㎡당 추정 시세(만 원, 소수 한 자리). 단위 추정(estimateUnit)에 쓴다 */
    per_m2: Triple.nullable(),
    /** 공시가격 배수(배수법·M2일 때) */
    r: Triple.nullable(),
    cross_check: z.strictObject({ m2_man: z.number().positive(), diff_pct: z.number() }).nullable(),
    n_comps: z.number().int().nonnegative(),
    comps: z.array(CompSchema).max(10),
    excluded: z.strictObject({
      direct_deal: z.number().int().nonnegative(),
      outlier: z.number().int().nonnegative(),
    }),
    nearby_presale_per_m2: z.number().positive().nullable(),
    reasons: z.array(z.string()),
  })
  .refine((r) => (r.mid_man === null) === (r.primary_method === null), {
    error: '추정값과 주 방법은 함께 있거나 함께 없어야 합니다',
  })
  .refine((r) => r.mid_man === null || (r.low_man! <= r.mid_man && r.mid_man <= r.high_man!), {
    error: '하한 ≤ 중심 ≤ 상한이어야 합니다',
  });
export type EstimateRow = z.infer<typeof EstimateRowSchema>;

export const RealizationRefSchema = z.strictObject({
  rule_key: z.string(),
  version: z.number().int(),
  label: z.string(),
  verified: z.boolean(),
  source_title: z.string(),
  checked_on: z.string(),
  ratio: z.number().positive().nullable(),
});

export const EstimatesFileSchema = z.strictObject({
  ...Header,
  base_month: MonthStr,
  official_status: z.enum(['confirmed', 'unconfirmed']),
  official_base_year: z.number().int().nullable(),
  /** M2에 쓴 현실화율 규칙(공시가격 확정 시) */
  realization: RealizationRefSchema.nullable(),
  params: z.record(z.string(), z.number()),
  rows: z.array(EstimateRowSchema),
});
export type EstimatesFile = z.infer<typeof EstimatesFileSchema>;

// ── 공시가격 요약(확정 시에만) ────────────────────────────────

export const OfficialSummaryRowSchema = z.strictObject({
  complex_id: z.string().min(1),
  /** 전용면적 ±1.5㎡ 묶음 가운데 값 */
  area_bucket_m2: z.number().positive(),
  floor: z.number().int().nullable(),
  units: z.number().int().positive(),
  median_price_man: z.number().positive(),
});
export type OfficialSummaryRow = z.infer<typeof OfficialSummaryRowSchema>;

export const OfficialSummaryPublicSchema = z.strictObject({
  ...Header,
  base_year: z.number().int(),
  rows: z.array(OfficialSummaryRowSchema),
});
export type OfficialSummaryPublic = z.infer<typeof OfficialSummaryPublicSchema>;
