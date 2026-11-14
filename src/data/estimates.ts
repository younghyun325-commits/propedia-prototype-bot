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

const DongChangeSchema = z.strictObject({
  bjd_code: BjdCodeSchema,
  dong_name: z.string().min(1),
  /** 첫 달 → 기준월 변동률(%). 그 동 거래가 DONG_MIN_N건 미만이면 null */
  change_pct: z.number().nullable(),
  n: z.number().int().nonnegative(),
});

const IndexMethodSchema = z.strictObject({
  model: z.string().min(1),
  cell: z.string().min(1),
  min_cell_trades: z.number().int(),
  provisional_min_n: z.number().int(),
  smoothing: z.string().min(1),
  iterations: z.number().int(),
  converged: z.boolean(),
  trades_used: z.number().int(),
  cells_used: z.number().int(),
});

/**
 * P10 A-1 전세 지수(아파트 신규 전세, 월세 0원). 매매 지수와 같은 모형·같은 기준월, 층 효과 없음.
 * 거래 30건 미만 달은 provisional.
 */
export const JeonseIndexSchema = z.strictObject({
  base_month: MonthStr,
  method: IndexMethodSchema,
  months: z.array(IndexMonthSchema).min(1),
  dong_change_3y: z.array(DongChangeSchema),
});
export type JeonseIndex = z.infer<typeof JeonseIndexSchema>;

/**
 * P10 B-3 오피스텔 시점 지수 선택. 셀(2건 이상) 100개 미만이거나 거래 1,500건 미만이면 아파트 지수를 쓴다.
 * 판단 근거(셀 수·거래 수·문턱)를 남긴다. 자체 지수를 쓰면 months가 있다.
 */
export const OfficetelIndexSchema = z.strictObject({
  index_basis: z.enum(['officetel', 'apartment']),
  cells_used: z.number().int().nonnegative(),
  trades_used: z.number().int().nonnegative(),
  thresholds: z.strictObject({ min_cells: z.number().int(), min_trades: z.number().int() }),
  base_month: MonthStr,
  months: z.array(IndexMonthSchema).nullable(),
  reason: z.string().min(1),
});
export type OfficetelIndex = z.infer<typeof OfficetelIndexSchema>;

export const IndexFileSchema = z.strictObject({
  ...Header,
  base_month: MonthStr,
  method: IndexMethodSchema,
  months: z.array(IndexMonthSchema).min(1),
  /** P6.1 층 구간 고정효과(로그, F4 = 0). 층 보정을 끈 설정이면 used false·모두 0 */
  floor_effects: z.strictObject({
    used: z.boolean(),
    bands: z.array(
      z.strictObject({
        band: z.enum(['F1', 'F2', 'F3', 'F4', 'F5']),
        /** 층 구간을 넣어 푼 계수(진단). 층 보정을 끈 설정이어도 남긴다 */
        effect: z.number(),
        /** 실제 적용한 계수(층 보정을 끄면 0) */
        applied: z.number(),
        n: z.number().int().nonnegative(),
      }),
    ),
    /** 최고층을 몰라 층 구간을 못 정한 거래 수(층 효과 추정에는 별도 구간으로 넣음) */
    unknown_n: z.number().int().nonnegative(),
  }),
  dong_change_3y: z.array(DongChangeSchema),
  /** P10 A-1 전세 지수(build:estimates) */
  jeonse: JeonseIndexSchema.optional(),
  /** P10 B-3 오피스텔 지수 선택(build:officetel-estimates가 덧붙이고 build:estimates는 그대로 둔다) */
  officetel: OfficetelIndexSchema.optional(),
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

export const FloorBandSchema = z.enum(['F1', 'F2', 'F3', 'F4', 'F5']);
export type FloorBand = z.infer<typeof FloorBandSchema>;
export type FloorEffects = Record<FloorBand, number>;
/** 배수법 사례 범위: band 같은 평형대 / complex 같은 단지 전체 평형대(등급 최대 B) / dong_all_bands 같은 동 전체 평형대(최대 C) */
export const RScopeSchema = z.enum(['band', 'complex', 'dong_all_bands']);
export type RScope = z.infer<typeof RScopeSchema>;

const CalGrade = z
  .strictObject({
    /** 오차 e = log(실제 ÷ 추정 중심)의 10%·90% 분위 */
    q10: z.number(),
    q90: z.number(),
    /** 쓴 오차 건수(합친 경우 합친 건수) */
    n: z.number().int().nonnegative(),
    /** 이 등급 자신의 건수 */
    n_own: z.number().int().nonnegative(),
    /** 40건 미만이라 합친 등급 */
    merged_with: z.enum(['A', 'B', 'C']).nullable(),
  })
  .nullable();
export const RangeCalibrationSchema = z.strictObject({
  window: z.strictObject({ from: MonthStr, to: MonthStr }),
  by_grade: z.strictObject({ A: CalGrade, B: CalGrade, C: CalGrade }),
});
export type RangeCalibration = z.infer<typeof RangeCalibrationSchema>;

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
    /**
     * calibrated = 검증 구간 실제 오차의 10%·90% 분위(약 80% 구간, P6.1),
     * quartile = 사례 25%·75% 분위(보정값이 없을 때), fixed_pm15 = M2만 있어 ±15%
     */
    range_basis: z.enum(['calibrated', 'quartile', 'fixed_pm15']).nullable(),
    /** 사례 분산 = (사례 75% 분위 − 25% 분위) ÷ 중심(신뢰도 기준). M2·추정 없음은 null */
    dispersion: z.number().nonnegative().nullable(),
    /** 배수법 사례 범위(배수법일 때만) */
    r_scope: RScopeSchema.nullable(),
    /** 층 보정용 단지 최고층과 출처(kapt = K-apt 최고층, trades = 36개월 거래 최대 층, none = 모름) */
    top_floor: z.number().int().positive().nullable(),
    floor_basis: z.enum(['kapt', 'trades', 'none']),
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

const FloorCautionCell = z
  .strictObject({ mape: z.number().nonnegative(), n: z.number().int().positive() })
  .nullable();
export const FloorCautionSchema = z.strictObject({
  F1: FloorCautionCell,
  F2: FloorCautionCell,
  F3: FloorCautionCell,
  F4: FloorCautionCell,
  F5: FloorCautionCell,
});
export type FloorCautionFile = z.infer<typeof FloorCautionSchema>;

export const EstimatesFileSchema = z.strictObject({
  ...Header,
  base_month: MonthStr,
  official_status: z.enum(['confirmed', 'unconfirmed']),
  official_base_year: z.number().int().nullable(),
  /** M2에 쓴 현실화율 규칙(공시가격 확정 시) */
  realization: RealizationRefSchema.nullable(),
  params: z.record(z.string(), z.number()),
  /** P6.1 검증 구간에서 고른 설정(층 보정·최근 가중 반감기) */
  config: z
    .strictObject({
      floor: z.boolean(),
      half_life: z.number().int().positive().nullable(),
      selected_on: z.strictObject({ from: MonthStr, to: MonthStr }).nullable(),
    })
    .optional(),
  /** 단위 추정 층 보정 계수(로그, F4 = 0). 층 보정을 끈 설정이면 모두 0 */
  floor_effects: z
    .strictObject({
      F1: z.number(),
      F2: z.number(),
      F3: z.number(),
      F4: z.number(),
      F5: z.number(),
    })
    .nullable()
    .optional(),
  /** 범위 보정(검증 구간 오차). 없으면 사례 25~75% 분위 */
  range_calibration: RangeCalibrationSchema.nullable().optional(),
  /**
   * P8 A-2: 고른 설정의 검증 구간(최종 평가 구간이 아님) rolling 층 구간별 중앙 절대오차율.
   * 층 구간을 모르는 거래는 빼고, 건수가 0인 구간은 null
   */
  floor_caution: FloorCautionSchema.nullable().optional(),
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
