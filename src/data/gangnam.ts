/**
 * 강남구 단지·실거래 화면용 결과물(public/data/gangnam/*.json)의 공용 타입과 zod 스키마.
 * scripts/build-gangnam.ts(생성·검증)와 앱(/dev/complexes)이 같이 쓴다.
 *
 * 개인 추정 방지(E): 동(棟) 정보는 화면용 결과물에 넣지 않는다.
 * 금액 단위는 만 원, 면적은 전용면적(㎡).
 */
import { z } from 'zod';
import { AREA_BANDS } from '../engine/areaBand';

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const DateStr = z.string().regex(DATE_RE, { error: '날짜 형식이 YYYY-MM-DD가 아닙니다' });
const MonthStr = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: '월 형식이 YYYY-MM이 아닙니다' });

export const GangnamSourceSchema = z.strictObject({
  title: z.string().min(1),
  url: z.url(),
  fetched_at: z.string().min(1),
});
export type GangnamSource = z.infer<typeof GangnamSourceSchema>;

const Header = {
  generated_at: z.string().min(1),
  sources: z.array(GangnamSourceSchema).min(1, { error: '출처가 비어 있습니다' }),
};

const Period = z.strictObject({ from: MonthStr, to: MonthStr });
export type Period = z.infer<typeof Period>;

export const AreaBandSchema = z.enum(AREA_BANDS);
export const BjdCodeSchema = z.string().regex(/^\d{10}$/, { error: '법정동 코드는 10자리입니다' });
export const PnuSchema = z.string().regex(/^\d{19}$/, { error: 'PNU는 19자리입니다' });
export const MatchMethodSchema = z.enum(['pnu_name', 'pnu_only', 'bjd_name']);
export type MatchMethod = z.infer<typeof MatchMethodSchema>;

const Lat = z.number().min(-90).max(90).nullable();
const Lon = z.number().min(-180).max(180).nullable();
const Man = z.number().positive({ error: '금액은 0보다 커야 합니다' });
const Area = z
  .number()
  .min(10, { error: '면적이 10㎡보다 작습니다' })
  .max(400, { error: '면적이 400㎡보다 큽니다' });
const Floor = z
  .number()
  .int()
  .min(-5, { error: '층이 -5보다 낮습니다' })
  .max(80, { error: '층이 80보다 높습니다' });

// ── 단지(아파트) ─────────────────────────────────────────────

export const ComplexSchema = z.strictObject({
  complex_id: z.string().regex(/^kapt:/),
  name: z.string().min(1),
  kapt_code: z.string().min(1),
  /** K-apt 단지 분류 원문(아파트·주상복합 등) */
  kapt_type: z.string(),
  bjd_code: BjdCodeSchema,
  dong_name: z.string().min(1),
  road_address: z.string(),
  jibun_address: z.string(),
  pnu: PnuSchema.nullable(),
  households: z.number().int().nonnegative().nullable(),
  buildings: z.number().int().nonnegative().nullable(),
  approved_on: DateStr.nullable(),
  build_year: z.number().int().nullable(),
  lat: Lat,
  lon: Lon,
  trade_count_36m: z.number().int().nonnegative(),
  area_bands: z.array(AreaBandSchema),
  /** 실거래 aptSeq와 묶인 방법(거래가 없으면 빈 배열) */
  match_methods: z.array(MatchMethodSchema),
  apt_seqs: z.array(z.string()),
});
export type Complex = z.infer<typeof ComplexSchema>;

export const ComplexesFileSchema = z.strictObject({
  ...Header,
  basis: z.literal('exclusive_area'),
  period: Period,
  complexes: z.array(ComplexSchema),
});
export type ComplexesFile = z.infer<typeof ComplexesFileSchema>;

// ── 오피스텔 건물 ────────────────────────────────────────────

export const OfficetelSchema = z.strictObject({
  building_id: z.string().regex(/^offi:\d{19}(:.+)?$/),
  name: z.string().min(1),
  /** 실거래에 나온 이름 변형 */
  name_variants: z.array(z.string()),
  bjd_code: BjdCodeSchema,
  dong_name: z.string().min(1),
  jibun_address: z.string().min(1),
  pnu: PnuSchema,
  build_year: z.number().int().nullable(),
  lat: Lat,
  lon: Lon,
  trade_count_36m: z.number().int().nonnegative(),
  area_bands: z.array(AreaBandSchema),
});
export type Officetel = z.infer<typeof OfficetelSchema>;

export const OfficetelsFileSchema = z.strictObject({
  ...Header,
  basis: z.literal('exclusive_area'),
  period: Period,
  buildings: z.array(OfficetelSchema),
});
export type OfficetelsFile = z.infer<typeof OfficetelsFileSchema>;

// ── 매매 거래(단지·건물 × 평형대, 최근 12개월, 최대 30건, 최신순) ─────

export const SaleRowSchema = z.strictObject({
  contract_date: DateStr,
  area_m2: Area,
  floor: Floor,
  price_man: Man,
  /** 중개거래·직거래 원문 */
  deal_type: z.string(),
});
export type SaleRow = z.infer<typeof SaleRowSchema>;

export const SaleGroupSchema = z.strictObject({
  id: z.string().min(1),
  band: AreaBandSchema,
  /** 12개월 전체 건수(목록은 최대 30건) */
  count_12m: z.number().int().nonnegative(),
  trades: z.array(SaleRowSchema).max(30),
});
export type SaleGroup = z.infer<typeof SaleGroupSchema>;

export const SalesFileSchema = z.strictObject({
  ...Header,
  basis: z.literal('exclusive_area'),
  property_type: z.enum(['apt', 'officetel']),
  trade_kind: z.literal('sale'),
  period: Period,
  /** 해제 거래는 빼고 건수만 남긴다 */
  cancelled_excluded_12m: z.number().int().nonnegative(),
  groups: z.array(SaleGroupSchema),
});
export type SalesFile = z.infer<typeof SalesFileSchema>;

// ── 전월세 요약 ──────────────────────────────────────────────

export const RentGroupSchema = z.strictObject({
  id: z.string().min(1),
  band: AreaBandSchema,
  jeonse: z
    .strictObject({
      count: z.number().int().positive(),
      deposit_median: Man,
      deposit_p25: Man,
      deposit_p75: Man,
    })
    .nullable(),
  monthly: z
    .strictObject({
      count: z.number().int().positive(),
      deposit_median: z.number().nonnegative(),
      rent_median: Man,
    })
    .nullable(),
});
export type RentGroup = z.infer<typeof RentGroupSchema>;

export const RentsFileSchema = z.strictObject({
  ...Header,
  basis: z.literal('exclusive_area'),
  property_type: z.enum(['apt', 'officetel']),
  period: Period,
  groups: z.array(RentGroupSchema),
});
export type RentsFile = z.infer<typeof RentsFileSchema>;

// ── 분양권·입주권 ────────────────────────────────────────────

export const PresaleTradeKindSchema = z.enum(['presale_right', 'occupancy_right']);

export const PresaleComplexSchema = z.strictObject({
  /** K-apt에 연결되면 kapt:{코드}, 아니면 presale:{bjd_code}:{정규화 이름} */
  id: z.string().regex(/^(kapt:|presale:\d{10}:)/),
  name: z.string().min(1),
  linked: z.boolean(),
  bjd_code: BjdCodeSchema,
  dong_name: z.string().min(1),
  trade_count_36m: z.number().int().nonnegative(),
});

export const PresaleRowSchema = z.strictObject({
  contract_date: DateStr,
  area_m2: Area,
  floor: Floor,
  price_man: Man,
  trade_kind: PresaleTradeKindSchema,
});

export const PresaleFileSchema = z.strictObject({
  ...Header,
  basis: z.literal('exclusive_area'),
  period: Period,
  cancelled_excluded_12m: z.number().int().nonnegative(),
  complexes: z.array(PresaleComplexSchema),
  groups: z.array(
    z.strictObject({
      id: z.string().min(1),
      band: AreaBandSchema,
      count_12m: z.number().int().nonnegative(),
      trades: z.array(PresaleRowSchema).max(30),
    }),
  ),
});
export type PresaleFile = z.infer<typeof PresaleFileSchema>;

// ── 확인 화면용 통계(/dev/complexes) ─────────────────────────

const MonthCount = z.strictObject({
  month: MonthStr,
  count: z.number().int().nonnegative(),
  cancelled: z.number().int().nonnegative(),
});

export const GangnamStatsSchema = z.strictObject({
  ...Header,
  period_36m: Period,
  monthly: z.record(z.string(), z.array(MonthCount)),
  complexes: z.strictObject({
    kapt_total: z.number().int(),
    kapt_apartment: z.number().int(),
    apt_seq_total: z.number().int(),
    apt_seq_matched: z.number().int(),
    published: z.number().int(),
    trade_weighted_rate: z.number().min(0).max(1),
    complex_rate: z.number().min(0).max(1),
    by_method: z.record(z.string(), z.number().int()),
    unmatched_top: z.array(
      z.strictObject({
        apt_seq: z.string(),
        apt_name: z.string(),
        bjd_code: z.string(),
        jibun: z.string(),
        trade_count: z.number().int(),
        candidates: z.array(z.string()),
      }),
    ),
  }),
  geocode: z.strictObject({
    complexes_ok: z.number().int(),
    complexes_total: z.number().int(),
    officetels_ok: z.number().int(),
    officetels_total: z.number().int(),
    suspects: z.array(
      z.strictObject({
        id: z.string(),
        name: z.string(),
        address: z.string(),
        lat: z.number().nullable(),
        lon: z.number().nullable(),
        reason: z.string(),
      }),
    ),
  }),
  officetels: z.strictObject({ buildings: z.number().int() }),
  presale: z.strictObject({
    complexes: z.number().int(),
    linked: z.number().int(),
    unlinked: z.number().int(),
    trade_kind_field: z.boolean(),
  }),
  official_prices: z.strictObject({
    status: z.enum(['collected', 'not_collected']),
    method: z.string(),
    units: z.number().int(),
    complexes_with_price: z.number().int(),
    note: z.string(),
  }),
  sanity_warnings: z.array(z.string()),
});
export type GangnamStats = z.infer<typeof GangnamStatsSchema>;
