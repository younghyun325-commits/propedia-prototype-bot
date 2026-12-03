/**
 * P19 B store 상태 스키마(zod). 검토용 프리셋(src/dev/presets.ts)과 테스트가 "프리셋 값이 store 형식에 맞는지" 검사할 때 쓴다.
 * 앱 화면은 이 스키마를 쓰지 않는다(persist migrate·sanitize가 따로 정리). 섹션은 strictObject라 키 오타가 있으면 실패한다.
 */
import { z } from 'zod';
import { SCORE_BANDS } from '../data/types';
import { AREA_BANDS, OFFICETEL_BANDS } from '../engine/areaBand';
import { REGION_SORT_KEYS } from '../engine/regions';
import { EDU_KEYS } from '../config/education';
import { SPEAK_KEYS } from './contacts';

const man = z.number().finite().nullable().optional();
const band = z.enum([...AREA_BANDS, ...OFFICETEL_BANDS]);
const SCREEN_IDS = Array.from({ length: 17 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`) as [string, ...string[]];
const depositSource = z.enum(['ecos', 'finlife_median_bank', 'finlife_top5_bank', 'manual']);

export const SectionsSchema = z.strictObject({
  conditions: z.strictObject({
    sizeMode: z.enum(['size', 'rooms']).optional(),
    sizeBand: z.enum(AREA_BANDS).optional(),
    rooms: z.enum(['1', '2', '3', '4+']).optional(),
    regions: z.array(z.string().regex(/^\d{5}$/)).optional(),
    preferences: z.array(z.string()).optional(),
    dongs: z.array(z.string().regex(/^\d{10}$/)).optional(),
    moveIn: z.enum(['within_3m', 'within_6m', 'within_1y', 'after_1y']).optional(),
  }),
  listing: z.strictObject({
    assetTypes: z.array(z.enum(['apartment', 'officetel'])).min(1).optional(),
    use: z.enum(['live', 'jeonse', 'wolse']).optional(),
  }),
  preferences: z.strictObject({
    education: z
      .array(z.strictObject({ key: z.enum(EDU_KEYS), threshold: z.number().positive() }))
      .optional(),
    academyExclude: z.boolean().optional(),
    levels: z.record(z.string(), z.literal('nice')).optional(),
    // P47 '역 가까움' 기준(m)·옛 역 조건 옮김 안내
    stationM: z.number().positive().optional(),
    stationMigrated: z.boolean().optional(),
  }),
  funding: z.strictObject({
    totalAssetsMan: man,
    cashMan: man,
    disposableAssetsMan: man,
    returningDepositMan: man,
    loanChoice: z.enum(['use', 'none']).optional(),
    loanTypes: z.array(z.enum(['mortgage', 'credit', 'unknown'])).optional(),
    // P46 "대출 더해 보기"
    loanEstimate: z.strictObject({ mode: z.enum(['auto', 'fixed']), fixedMan: man }).nullable().optional(),
    mix: z
      .strictObject({
        priceMan: man,
        maxMonthlyPayment: man,
        livingCostMonthly: man,
        bufferMonths: man,
        collapsed: z.boolean().optional(),
      })
      .optional(),
    chosen: z
      .strictObject({
        mortgage: z.number(),
        credit: z.number(),
        priceBasis: z.enum(['manual', 's06', 's09_max']),
        price: z.number(),
        chosenAt: z.string(),
      })
      .nullable()
      .optional(),
  }),
  loanCommon: z.strictObject({
    annualIncomeMan: man,
    creditScoreBand: z.enum(SCORE_BANDS).optional(),
    existingMortgageMan: man,
    existingCreditLimitMan: man,
    existingOtherMan: man,
    monthlyOverrideOn: z.boolean().optional(),
    monthlyPaymentMan: man,
  }),
  credit: z.strictObject({
    job: z.enum(['employee_large', 'employee_general', 'self_employed', 'no_income']).optional(),
    tenure: z.enum(['lt3m', '3to6m', '6to12m', 'gte1y']).optional(),
  }),
  mortgage: z.strictObject({
    priceMan: man,
    region: z.enum(['regulated', 'capital_nonregulated', 'non_capital']).optional(),
    homes: z.enum(['none_or_disposal', 'first_buyer', 'keep_one_or_more']).optional(),
    youthUnder34: z.boolean().optional(),
    selectedComplex: z
      .strictObject({
        complexId: z.string(),
        name: z.string(),
        band,
        assetType: z.enum(['apartment', 'officetel']).optional(),
      })
      .nullable()
      .optional(),
    priceSource: z
      .union([
        z.strictObject({
          kind: z.literal('estimate'),
          grade: z.enum(['A', 'B', 'C']),
          baseMonth: z.string(),
          lowMan: z.number(),
          highMan: z.number(),
          floor: z.number().nullable().optional(),
        }),
        z.strictObject({ kind: z.literal('trade'), contractDate: z.string() }),
        z.strictObject({ kind: z.literal('manual') }),
        z.strictObject({ kind: z.literal('no_estimate') }),
      ])
      .nullable()
      .optional(),
    unitFloor: man,
  }),
  selectedProducts: z.strictObject({
    credit: z.string().nullable().optional(),
    mortgage: z.string().nullable().optional(),
    creditTier: z.union([z.literal(1), z.literal(2)]).optional(),
    mortgageTier: z.union([z.literal(1), z.literal(2)]).optional(),
    includeOverdraft: z.boolean().optional(),
  }),
  opportunity: z.strictObject({
    compareWith: z.array(z.enum(['deposit', 'savings', 'bluechip'])).optional(),
    holdYears: man,
    benchmark: z
      .union([
        z.strictObject({ kind: z.literal('deposit'), source: depositSource }),
        z.strictObject({
          kind: z.literal('index'),
          series: z.enum(['kospi', 'sp500_krw', 'sp500_usd']),
          years: z.union([z.literal(3), z.literal(5), z.literal(10)]),
          basis: z.literal('rolling5_median').optional(),
        }),
      ])
      .optional(),
    depositSource: depositSource.optional(),
    manualRatePct: man,
    jeonseDepositMan: man,
    wolseDepositMan: man,
    wolseRentMan: man,
    holdingTaxMan: man,
    otherCostMan: man,
    priceBasis: z.enum(['entered', 'max']).optional(),
  }),
  assumptions: z.strictObject({ mortgageRatePct: man, mortgageTermMonths: man }),
  regions: z.strictObject({
    band: z.enum(AREA_BANDS).optional(),
    bands: z.array(z.enum(AREA_BANDS)).optional(),
    officetelBands: z.array(z.enum(OFFICETEL_BANDS)).optional(),
    limitOverrideMan: man,
    sortKey: z.enum(REGION_SORT_KEYS).optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
    gosiOnly: z.boolean().optional(),
    matchesOnly: z.boolean().optional(),
    gradeABOnly: z.boolean().optional(),
    officetelBand: z.enum(OFFICETEL_BANDS).optional(),
    combinedGrade: z.enum(['A', 'B', 'C', 'all']).optional(),
    combinedBjd: z.string().optional(),
    columns: z.array(z.string()).optional(),
    eduColumns: z.array(z.string()).optional(),
  }),
  map: z.strictObject({ bjd: z.string().regex(/^\d{10}$/).optional() }),
});

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}T/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const FavoriteSchema = z.strictObject({
  key: z.string().regex(/^(complex|officetel|parcel):.+/),
  kind: z.enum(['complex', 'officetel', 'parcel']),
  id: z.string().min(1),
  bjd_code: z.string().regex(/^\d{10}$/),
  area_band: z.string().optional(),
  added_at: iso,
  memo: z.string().max(200).optional(),
  order: z.number().int().nonnegative(),
});

export const ContactPlanItemSchema = z.strictObject({
  complexKey: z.string().min(1),
  brokerId: z.string().min(1),
  addedAt: iso,
});

const speakToggles = z.strictObject(
  Object.fromEntries(SPEAK_KEYS.map((k) => [k, z.boolean()])) as Record<(typeof SPEAK_KEYS)[number], z.ZodBoolean>,
);
export const CallPrepEntrySchema = z.strictObject({
  speakToggles,
  moveInWhen: z.string(),
  budgetText: z.string(),
  questions: z.array(
    z.strictObject({ id: z.string(), text: z.string(), checked: z.boolean(), custom: z.boolean() }),
  ),
  updatedAt: iso,
});

export const CallLogSchema = z.strictObject({
  id: z.string().min(1),
  brokerId: z.string().min(1),
  complexKey: z.string().min(1),
  callDate: day,
  listing: z.enum(['yes', 'no', 'unknown']).nullable(),
  askingMan: z.number().nullable(),
  unitDong: z.string(),
  unitFloor: z.string(),
  unitFacing: z.string(),
  areaM2: z.number().nullable(),
  moveIn: z.string(),
  maintenanceMan: z.number().nullable(),
  tenant: z.enum(['none', 'yes']).nullable(),
  tenantDepositMan: z.number().nullable(),
  tenantRentMan: z.number().nullable(),
  tenantEnd: z.string(),
  lien: z.enum(['none', 'yes', 'unknown']).nullable(),
  memo: z.string().max(1000),
  nextContactDate: day.nullable(),
  createdAt: iso,
});

/** 프리셋이 채우는 store 상태 전체(섹션 + 즐겨찾기 + 담은 사무소 + 통화 준비 + 통화 기록) */
export const StoreStateSchema = z.strictObject({
  sections: SectionsSchema,
  favorites: z.array(FavoriteSchema).max(30),
  contactPlan: z.array(ContactPlanItemSchema),
  callPrep: z.record(z.string(), CallPrepEntrySchema),
  callLogs: z.array(CallLogSchema).max(300),
});
export type StoreStateValue = z.infer<typeof StoreStateSchema>;

export const ScreenIdSchema = z.enum(SCREEN_IDS);
