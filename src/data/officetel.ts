/**
 * P10 B 오피스텔 결과물 zod 스키마(scripts/build-officetels.ts·scripts/estimate/build-officetels.ts가 만들고 앱이 읽는다).
 *   - officetels-complexes.json: 실거래로만 묶은 오피스텔 단지(법정동 + 정규화 이름). K-apt·건축물대장 없음.
 *   - officetel-estimates.json: officetel_id × 오피스텔 면적 구간(O1~O4) 추정. 행 키 이름은 아파트 estimates.json과 같다
 *     (complex_id 자리에 officetel_id). 공시가격 관련 키는 null. 신뢰도 최고 B(공시가격이 없어 교차검증을 못 함).
 * 오피스텔은 아파트와 세금·대출·주택 수 산정이 달라 숫자를 합치지 않는다.
 */
import { z } from 'zod';
import { OFFICETEL_BANDS } from '../engine/areaBand';
import { BjdCodeSchema, GangnamSourceSchema } from './gangnam';
import { CompSchema, RangeCalibrationSchema } from './estimates';

const MonthStr = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const Header = {
  generated_at: z.string().min(1),
  sources: z.array(GangnamSourceSchema).min(1),
};

export const OfficetelBandSchema = z.enum(OFFICETEL_BANDS);

/** OF-{법정동 10자리}-{정규화 이름 sha1 앞 8자리}. 아파트 complex_id(kapt:·aptseq:)와 겹치지 않는다 */
export const OFFICETEL_ID_RE = /^OF-\d{10}-[0-9a-f]{8}$/;

export const OfficetelComplexSchema = z.strictObject({
  officetel_id: z.string().regex(OFFICETEL_ID_RE),
  name: z.string().min(1),
  name_norm: z.string().min(1),
  /** 실거래에 나온 이름 변형(합친 이름 포함) */
  name_variants: z.array(z.string()),
  bjd_code: BjdCodeSchema,
  dong_name: z.string().min(1),
  /** 실거래 건축연도 최빈값 */
  build_year: z.number().int().nullable(),
  /** 36개월 매매(중개거래, 해제 제외) / 전월세 / 직거래(사례에서 뺌, 건수만) */
  trade_count_36m: z.number().int().nonnegative(),
  rent_count_36m: z.number().int().nonnegative(),
  direct_deal_36m: z.number().int().nonnegative(),
  area_m2: z.strictObject({ min: z.number(), max: z.number(), median: z.number() }),
  floor: z.strictObject({ min: z.number().int(), max: z.number().int() }).nullable(),
  area_bands: z.array(OfficetelBandSchema),
  /** P11 B-3 대표 PNU(묶음 실거래 PNU 최빈값, 지도 대시보드에 넘길 지번 주소). 없으면 null */
  pnu: z
    .string()
    .regex(/^\d{19}$/)
    .nullable()
    .optional(),
  /** 묶음 실거래에 나온 서로 다른 PNU 수(2 이상이면 대표 필지를 최빈값으로 골랐다) */
  pnu_distinct: z.number().int().nonnegative().optional(),
});
export type OfficetelComplex = z.infer<typeof OfficetelComplexSchema>;

/** P11 A-2 합침 근거(이름별) */
export const MergeEvidenceSchema = z.strictObject({
  name: z.string(),
  build_year_mode: z.number().int().nullable(),
  records: z.number().int().nonnegative(),
  area_m2: z.strictObject({ min: z.number(), max: z.number() }).nullable(),
  jibun_mode: z.string().nullable(),
});

export const OfficetelComplexesFileSchema = z.strictObject({
  ...Header,
  basis: z.literal('exclusive_area'),
  period: z.strictObject({ from: MonthStr, to: MonthStr }),
  counts: z.strictObject({
    complexes: z.number().int(),
    trades: z.number().int(),
    rents: z.number().int(),
    direct_deal_excluded: z.number().int(),
    /** 수집 단계에서 뺀 해제 거래(파일 머리 cancelled_excluded) */
    cancelled_excluded: z.number().int(),
    merged_groups: z.number().int(),
  }),
  /** 같은 법정동에서 정규화 이름 포함 관계로 합친 이름들 */
  merges: z.array(
    z.strictObject({
      bjd_code: BjdCodeSchema,
      officetel_id: z.string().regex(OFFICETEL_ID_RE),
      into: z.string(),
      names: z.array(z.string()).min(2),
      /** P11 A-2 auto = 자동 규칙, override = officetel-overrides.yaml decision merge */
      decided_by: z.enum(['auto', 'override']).optional(),
      evidence: z.array(MergeEvidenceSchema).optional(),
    }),
  ),
  /** P11 A-2 사람이 split으로 정해 나눈 쌍(자동 규칙이면 합쳤을 것) */
  splits: z
    .array(
      z.strictObject({
        bjd_code: BjdCodeSchema,
        names: z.array(z.string()).min(2),
        evidence: z.array(MergeEvidenceSchema),
      }),
    )
    .optional(),
  /** 평형대 구간별 매매 거래 분포(B-2 확인용) */
  band_distribution: z.array(
    z.strictObject({ band: OfficetelBandSchema, n: z.number().int(), share: z.number() }),
  ),
  complexes: z.array(OfficetelComplexSchema),
});
export type OfficetelComplexesFile = z.infer<typeof OfficetelComplexesFileSchema>;

export const OFFICETEL_METHODS = ['O-M1a-same', 'O-M1a-dong', 'O-M1a-ext'] as const;
export type OfficetelMethod = (typeof OFFICETEL_METHODS)[number];

const Triple = z.strictObject({
  low: z.number().positive(),
  mid: z.number().positive(),
  high: z.number().positive(),
});

export const OfficetelEstimateRowSchema = z
  .strictObject({
    /** officetel_id(아파트 estimates와 같은 키 이름) */
    complex_id: z.string().regex(OFFICETEL_ID_RE),
    area_band: OfficetelBandSchema,
    target_area_m2: z.number().positive(),
    B_target_man: z.null(),
    low_man: z.number().positive().nullable(),
    mid_man: z.number().positive().nullable(),
    high_man: z.number().positive().nullable(),
    /** 최고 B. A는 주지 않는다 */
    grade: z.enum(['B', 'C']).nullable(),
    primary_method: z.enum(OFFICETEL_METHODS).nullable(),
    /** calibrated = 검증 구간 오차 분위, comps_quartile = 오차 40건 미만이라 사례 25~75% 분위 */
    range_basis: z.enum(['calibrated', 'comps_quartile']).nullable(),
    dispersion: z.number().nonnegative().nullable(),
    r_scope: z.null(),
    top_floor: z.null(),
    floor_basis: z.literal('none'),
    per_m2: Triple.nullable(),
    r: z.null(),
    cross_check: z.null(),
    n_comps: z.number().int().nonnegative(),
    comps: z.array(CompSchema).max(10),
    excluded: z.strictObject({
      direct_deal: z.number().int().nonnegative(),
      outlier: z.number().int().nonnegative(),
    }),
    nearby_presale_per_m2: z.null(),
    reasons: z.array(z.string()),
  })
  .refine((r) => (r.mid_man === null) === (r.primary_method === null), {
    error: '추정값과 주 방법은 함께 있거나 함께 없어야 합니다',
  })
  .refine((r) => r.mid_man === null || (r.low_man! <= r.mid_man && r.mid_man <= r.high_man!), {
    error: '하한 ≤ 중심 ≤ 상한이어야 합니다',
  });
export type OfficetelEstimateRow = z.infer<typeof OfficetelEstimateRowSchema>;

const Rate = z.number().nullable();
export const OfficetelBacktestSchema = z.strictObject({
  window: z.strictObject({ from: MonthStr, to: MonthStr }),
  n: z.number().int().nonnegative(),
  no_estimate: z.number().int().nonnegative(),
  median_abs_error: Rate,
  mean_error: Rate,
  within_5: Rate,
  within_10: Rate,
  in_range: Rate,
  /** 같은 방식(rolling)의 아파트 최종 평가 중앙 절대오차율(evals/price_backtest.json, 없으면 null) */
  apartment_median_abs_error: Rate,
});
export type OfficetelBacktest = z.infer<typeof OfficetelBacktestSchema>;

export const OfficetelEstimatesFileSchema = z.strictObject({
  ...Header,
  base_month: MonthStr,
  /** officetel = 오피스텔 자체 지수, apartment = 거래가 적어 아파트 지수로 시점 보정 */
  index_basis: z.enum(['officetel', 'apartment']),
  range_calibration: RangeCalibrationSchema.nullable(),
  grade_cap: z.literal('B'),
  /** 최근 거래 가중 반감기(개월, 아파트에서 고른 설정) */
  half_life: z.number().int().positive().nullable(),
  params: z.record(z.string(), z.number()),
  backtest: OfficetelBacktestSchema.nullable(),
  rows: z.array(OfficetelEstimateRowSchema),
});
export type OfficetelEstimatesFile = z.infer<typeof OfficetelEstimatesFileSchema>;
