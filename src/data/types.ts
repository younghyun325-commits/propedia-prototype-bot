/**
 * 규제·비율·가정 룰의 공용 타입과 zod 스키마.
 * scripts/build-rules.ts(검증)와 앱(engine, 화면)이 같이 쓴다.
 * React·브라우저 API에 의존하지 않는다.
 */
import { z } from 'zod';

// ── value 형식 ────────────────────────────────────────────────

export interface RatioValue {
  ratio: number;
}
export interface PpValue {
  pp: number;
}
export interface PriceBand {
  /** 이 가격 "이하"까지 적용 (만 원). 마지막 구간만 null(상한 없음). */
  max_price_man: number | null;
  /** 최대 대출 한도 (만 원) */
  cap_man: number;
}
export interface BandsValue {
  bands: PriceBand[];
}
export interface BlockedValue {
  blocked: true;
  message: string;
}
export interface AssumptionValue {
  term_months: number;
  rate: number;
  repay: 'annuity';
}
export interface RegionValue {
  /** 시도 코드(행정표준코드 앞 2자리) */
  sido: string[];
  /** 시도 전체가 아닌 개별 시군구 코드(5자리) */
  sgg_extra: string[];
}

/** 비율·금액이 아닌 판정 문장(예: 주거용 오피스텔의 주택 수 포함 여부). 원문 요지를 그대로 적는다. */
export interface TextValue {
  text: string;
}

/** unit과 value 형식의 짝. unit이 value의 판별자 역할을 한다. */
export interface UnitValueMap {
  ratio: RatioValue;
  pp: PpValue;
  man_won: BandsValue;
  blocked: BlockedValue;
  assumption: AssumptionValue;
  region_codes: RegionValue;
  text: TextValue;
}
export type RuleUnit = keyof UnitValueMap;
export const RULE_UNITS = [
  'ratio',
  'pp',
  'man_won',
  'blocked',
  'assumption',
  'region_codes',
  'text',
] as const satisfies readonly RuleUnit[];

export const RULE_CATEGORIES = [
  'ltv',
  'cap',
  'dsr',
  'credit',
  'region',
  'realization',
  'assumption',
  'tax',
  'cost',
  'loan',
  'officetel',
  'stock',
] as const;
export type RuleCategory = (typeof RULE_CATEGORIES)[number];

export interface RuleBase {
  rule_key: string;
  version: number;
  category: RuleCategory;
  label: string;
  condition: Record<string, unknown>;
  /** YYYY-MM-DD */
  effective_from: string;
  /** YYYY-MM-DD 또는 null(현재까지 유효) */
  effective_to: string | null;
  source_title: string | null;
  source_url: string | null;
  /** YYYY-MM-DD, 사람이 원문과 마지막으로 대조한 날 */
  checked_on: string;
  verified: boolean;
  note: string;
}

/** unit으로 판별 가능한 Rule. value가 null이면 "원문 확인 필요" 상태다. */
export type Rule = {
  [U in RuleUnit]: RuleBase & { unit: U; value: UnitValueMap[U] | null };
}[RuleUnit];

export type RuleOf<U extends RuleUnit> = Extract<Rule, { unit: U }>;

export interface RulesFile {
  generated_at: string;
  rule_count: number;
  unverified_count: number;
  rules: Rule[];
}

// ── zod 스키마 ───────────────────────────────────────────────

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const DateStringSchema = z
  .string({ error: '문자열 날짜(YYYY-MM-DD)여야 합니다' })
  .refine(isRealDate, { message: '날짜 형식이 YYYY-MM-DD가 아니거나 없는 날짜입니다' });

const nonNegNumber = z
  .number({ error: '숫자여야 합니다' })
  .nonnegative({ error: '0 이상이어야 합니다' });

export const RatioValueSchema = z.strictObject({ ratio: nonNegNumber });
export const PpValueSchema = z.strictObject({ pp: z.number({ error: '숫자여야 합니다' }) });

export const PriceBandSchema = z.strictObject({
  max_price_man: nonNegNumber.nullable(),
  cap_man: nonNegNumber,
});

export const BandsValueSchema = z
  .strictObject({
    bands: z.array(PriceBandSchema).min(1, { error: '구간이 1개 이상 있어야 합니다' }),
  })
  .superRefine((v, ctx) => {
    const { bands } = v;
    bands.forEach((b, i) => {
      const isLast = i === bands.length - 1;
      if (isLast && b.max_price_man !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['bands', i, 'max_price_man'],
          message: '마지막 구간의 max_price_man은 null(상한 없음)이어야 합니다',
        });
      }
      if (!isLast && b.max_price_man === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['bands', i, 'max_price_man'],
          message: '마지막 구간이 아닌데 max_price_man이 null입니다',
        });
      }
      const prev = i > 0 ? bands[i - 1] : undefined;
      if (
        prev &&
        prev.max_price_man !== null &&
        b.max_price_man !== null &&
        b.max_price_man <= prev.max_price_man
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['bands', i, 'max_price_man'],
          message: `max_price_man이 오름차순이 아닙니다 (${prev.max_price_man} 다음에 ${b.max_price_man})`,
        });
      }
    });
  });

export const BlockedValueSchema = z.strictObject({
  blocked: z.literal(true, { error: 'blocked는 true여야 합니다' }),
  message: z.string().min(1, { error: '안내 문구가 비어 있습니다' }),
});

export const AssumptionValueSchema = z.strictObject({
  term_months: z
    .number()
    .int({ error: '정수(개월)여야 합니다' })
    .positive({ error: '0보다 커야 합니다' }),
  rate: nonNegNumber,
  repay: z.literal('annuity', { error: "repay는 'annuity'(원리금균등)만 지원합니다" }),
});

export const TextValueSchema = z.strictObject({
  text: z.string().min(1, { error: 'text가 비어 있습니다' }),
});

export const RegionValueSchema = z.strictObject({
  sido: z.array(z.string().regex(/^\d{2}$/, { error: '시도 코드는 2자리 숫자 문자열입니다' })),
  sgg_extra: z.array(
    z.string().regex(/^\d{5}$/, { error: '시군구 코드는 5자리 숫자 문자열입니다' }),
  ),
});

export const VALUE_SCHEMAS: { [U in RuleUnit]: z.ZodType<UnitValueMap[U]> } = {
  ratio: RatioValueSchema,
  pp: PpValueSchema,
  man_won: BandsValueSchema as z.ZodType<BandsValue>,
  blocked: BlockedValueSchema,
  assumption: AssumptionValueSchema,
  region_codes: RegionValueSchema,
  text: TextValueSchema,
};

/** unit별로 기대하는 value 모양 (오류 안내용) */
export const VALUE_SHAPE_HINT: Record<RuleUnit, string> = {
  ratio: '{ ratio: 숫자 }',
  pp: '{ pp: 숫자 }',
  man_won: '{ bands: [{ max_price_man, cap_man }, ...] }',
  blocked: '{ blocked: true, message: 문자열 }',
  assumption: "{ term_months: 정수, rate: 숫자, repay: 'annuity' }",
  region_codes: '{ sido: [..], sgg_extra: [..] }',
  text: '{ text: 문자열 }',
};

/** 한 행의 필드 형식만 검사하는 스키마(교차 검사 없음). */
export const RuleRowBaseSchema = z.strictObject({
  rule_key: z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)*$/, {
    error: 'rule_key는 소문자·숫자·밑줄을 점(.)으로 이은 형태여야 합니다',
  }),
  version: z
    .number()
    .int({ error: 'version은 정수여야 합니다' })
    .positive({ error: 'version은 1 이상이어야 합니다' }),
  category: z.enum(RULE_CATEGORIES, {
    error: `category는 ${RULE_CATEGORIES.join(', ')} 중 하나여야 합니다`,
  }),
  label: z.string().min(1, { error: 'label이 비어 있습니다' }),
  condition: z.record(z.string(), z.unknown(), {
    error: 'condition은 객체여야 합니다 (조건이 없으면 {})',
  }),
  value: z.unknown(),
  unit: z.enum(RULE_UNITS, { error: `unit은 ${RULE_UNITS.join(', ')} 중 하나여야 합니다` }),
  effective_from: DateStringSchema,
  effective_to: DateStringSchema.nullable(),
  source_title: z.string().min(1).nullable(),
  source_url: z.url({ error: 'source_url은 URL 또는 null이어야 합니다' }).nullable(),
  checked_on: DateStringSchema,
  verified: z.boolean({ error: 'verified는 true/false여야 합니다' }),
  note: z.string({ error: 'note는 문자열이어야 합니다 (없으면 빈 문자열)' }),
  /** P20 A-4 원문을 대조한 날·사람(verified: true면 필수, VERIFIED_FIELDS_EXEMPT 제외) */
  verified_on: DateStringSchema.nullable().optional(),
  verified_by: z.string().min(1).nullable().optional(),
  /** P20 A-4 원문을 찾을 때 쓸 법령·기관 이름과 찾을 말(숫자·조문 번호는 추측해 넣지 않음) */
  source_hint: z.string().min(1).nullable().optional(),
  /** P23 D4 보류 표시: 지금 어떤 화면 숫자에도 쓰이지 않는 규칙(값·verified는 그대로 둔다). /dev/status·RULE_USAGE에 "보류"로 보인다 */
  status: z.enum(['parked'], { error: "status는 'parked'만 쓸 수 있습니다(없으면 줄을 지우세요)" }).optional(),
  status_note: z.string().min(1).optional(),
});

/**
 * P20 A-4 verified: true인데 verified_on·verified_by·source_url이 없는 것을 허용하는 규칙(P20 전에 검증으로 표시된 8개).
 * 값을 지어내지 않으려고 채우지 않고 목록으로 남긴다. 새로 verified로 바꾸는 규칙은 세 필드를 모두 넣어야 build:rules가 통과한다.
 * tests/p20.test.ts가 이 목록과 실제 상태를 고정한다.
 */
export const VERIFIED_FIELDS_EXEMPT = [
  'assumption.credit.dsr_calc',
  'assumption.existing.credit',
  'assumption.existing.mortgage',
  'assumption.existing.other',
  'assumption.mortgage.default',
  'realization.apt.2026',
  'realization.house.2026',
  'realization.land.2026',
] as const;

/** verified: true인 행에서 빠진 검증 필드 */
export function missingVerifiedFields(row: Record<string, unknown>): string[] {
  if (row.verified !== true) return [];
  const miss: string[] = [];
  if (!DateStringSchema.safeParse(row.verified_on).success) miss.push('verified_on');
  if (typeof row.source_url !== 'string' || !row.source_url) miss.push('source_url');
  if (typeof row.verified_by !== 'string' || !row.verified_by.trim()) miss.push('verified_by');
  return miss;
}

export interface RowIssue {
  path: (string | number)[];
  message: string;
}

/**
 * 한 행의 교차 검사(value↔unit 형식·bands 정렬, 날짜 순서, verified+null).
 * 다른 필드에 타입 오류가 있어도 돌 수 있도록 원시 행을 받고, 검사에 필요한 필드가
 * 올바른 형식일 때만 그 검사를 한다. 형식 오류로 검사할 수 없는 항목만 건너뛴다.
 */
export function crossCheckRow(raw: unknown): RowIssue[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const row = raw as Record<string, unknown>;
  const issues: RowIssue[] = [];

  // value 형식과 unit 일치
  const unit = z.enum(RULE_UNITS).safeParse(row.unit);
  if (unit.success && row.value !== null && row.value !== undefined) {
    const parsed = VALUE_SCHEMAS[unit.data].safeParse(row.value);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const detail = first ? ` (${first.path.join('.') || 'value'}: ${first.message})` : '';
      issues.push({
        path: ['value', ...(first?.path ?? [])].map((p) => (typeof p === 'symbol' ? String(p) : p)),
        message: `value 형식이 unit '${unit.data}'와 맞지 않습니다. 기대 형식: ${VALUE_SHAPE_HINT[unit.data]}${detail}`,
      });
    }
  }

  // effective_from <= effective_to
  const from = DateStringSchema.safeParse(row.effective_from);
  const to = DateStringSchema.safeParse(row.effective_to);
  if (from.success && to.success && from.data > to.data) {
    issues.push({
      path: ['effective_to'],
      message: `effective_from(${from.data})이 effective_to(${to.data})보다 늦습니다`,
    });
  }

  // verified true인데 값이 없음
  if (row.verified === true && row.value === null) {
    issues.push({
      path: ['value'],
      message:
        'verified가 true인데 value가 null입니다. 원문을 확인했다면 값을 넣고, 아니면 verified: false로 두세요',
    });
  }

  // P20 A-4 verified true면 verified_on·source_url·verified_by 필수(P20 전 8개 예외)
  const miss = missingVerifiedFields(row);
  if (miss.length && !(VERIFIED_FIELDS_EXEMPT as readonly string[]).includes(String(row.rule_key))) {
    issues.push({
      path: [miss[0]!],
      message: `verified가 true면 ${miss.join('·')}을(를) 채워야 합니다(원문 대조한 날짜·원문 주소·확인한 사람)`,
    });
  }
  return issues;
}

/** 앱에서 rules.json을 읽을 때 쓰는 행 스키마: 형식 + 교차 검사. */
export const RuleRowSchema = RuleRowBaseSchema.superRefine((row, ctx) => {
  for (const issue of crossCheckRow(row)) {
    ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
  }
}).transform((row) => row as unknown as Rule);

export const RulesFileSchema = z.strictObject({
  generated_at: z.string(),
  rule_count: z.number().int(),
  unverified_count: z.number().int(),
  rules: z.array(RuleRowSchema),
});

// ── 금리(ECOS)·금융상품(finlife) ─────────────────────────────
// scripts/fetch-rates.ts·fetch-products.ts(생성·검증)와 앱(loadRates·loadProducts)이 같이 쓴다.

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MonthStringSchema = z
  .string()
  .regex(MONTH_RE, { error: '월 형식이 YYYY-MM이 아닙니다' });

export const DataSourceSchema = z.strictObject({
  title: z.string().min(1),
  url: z.url(),
});
export type DataSource = z.infer<typeof DataSourceSchema>;

export const RatePointSchema = z.strictObject({
  month: MonthStringSchema,
  value: z.number({ error: '금리는 숫자여야 합니다' }),
});
export type RatePoint = z.infer<typeof RatePointSchema>;

export const RateSeriesSchema = z
  .strictObject({
    key: z.string().min(1),
    label: z.string().min(1),
    stat_code: z.string().min(1),
    item_code: z.string().min(1),
    unit: z.literal('%'),
    latest: RatePointSchema,
    history: z.array(RatePointSchema).min(1, { error: '시계열이 비어 있습니다' }),
  })
  .superRefine((s, ctx) => {
    for (let i = 1; i < s.history.length; i++) {
      if (s.history[i]!.month <= s.history[i - 1]!.month) {
        ctx.addIssue({
          code: 'custom',
          path: ['history', i],
          message: `월이 오름차순이 아닙니다 (${s.history[i - 1]!.month} 다음에 ${s.history[i]!.month})`,
        });
      }
    }
    const last = s.history[s.history.length - 1];
    if (last && (last.month !== s.latest.month || last.value !== s.latest.value)) {
      ctx.addIssue({
        code: 'custom',
        path: ['latest'],
        message: 'latest가 history의 마지막 값과 다릅니다',
      });
    }
  });
export type RateSeries = z.infer<typeof RateSeriesSchema>;

/**
 * P7 예금 기준 금리(S10 비교 기준). build:deposit(또는 fetch:rates 끝)이 만든다.
 * - ecos_savings_new: 한국은행 예금은행 가중평균금리 수신금리(신규취급액) 저축성수신 최신 월(series savings.total)
 * - finlife_12m_bank: 금감원 공시 은행(권역 020000) 정기예금 12개월 상품 기본금리(우대 전) 중앙값·상위 5개 중앙값.
 *   P8 A-3에서 은행권만으로 바꿨다(저축은행 값은 계산하지 않음)
 */
export const DepositRatesSchema = z.strictObject({
  ecos_savings_new: z
    .strictObject({
      series_key: z.literal('savings.total'),
      stat_code: z.string(),
      item_code: z.string(),
      label: z.string(),
      month: z.string().regex(/^\d{4}-\d{2}$/),
      /** 연 % */
      rate: z.number().nonnegative(),
    })
    .nullable(),
  finlife_12m_bank: z
    .strictObject({
      /** 연 %, 기본금리(우대 전) */
      median: z.number().nonnegative(),
      top5_median: z.number().nonnegative(),
      n: z.number().int().positive(),
      /** 공시월(가장 많은 값) */
      disclosed_month: z.string(),
      /** products/deposit.json 수집일 YYYY-MM-DD */
      fetched_on: z.string(),
      basis: z.string(),
    })
    .nullable(),
});
export type DepositRates = z.infer<typeof DepositRatesSchema>;

export const RatesFileSchema = z
  .strictObject({
    generated_at: z.string(),
    source: DataSourceSchema,
    series: z.array(RateSeriesSchema),
    deposit: DepositRatesSchema.optional(),
  })
  .superRefine((f, ctx) => {
    const seen = new Set<string>();
    f.series.forEach((s, i) => {
      if (seen.has(s.key)) {
        ctx.addIssue({ code: 'custom', path: ['series', i, 'key'], message: `key 중복: ${s.key}` });
      }
      seen.add(s.key);
    });
  });
export type RatesFile = z.infer<typeof RatesFileSchema>;

export const PRODUCT_KINDS = ['mortgage', 'credit', 'deposit', 'savings'] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

/** 신용점수 구간(우리 기준). finlife 구간을 묶는 규칙은 scripts/finlife-map.ts·CLAUDE.md */
export const SCORE_BANDS = ['900+', '800-899', '700-799', '<700'] as const;
export type ScoreBand = (typeof SCORE_BANDS)[number];

const rate = z.number({ error: '금리는 숫자여야 합니다' }).nonnegative();
/** 원칙 5: 가입·상담 링크를 저장하지 않는다. 문자열 값에 URL이 있으면 실패한다. */
const noUrlText = z
  .string()
  .refine((v) => !/https?:\/\/|www\./i.test(v), { error: '링크(URL)를 저장하지 않습니다(원칙 5)' });

// 화면에서 쓰는 필드만 저장한다(strictObject라 다른 필드가 있으면 실패). 원본 전체는 data-src/raw/finlife/.
const ProductBase = {
  product_id: z.string().min(1),
  bank: noUrlText.min(1),
  tier: z.union([z.literal(1), z.literal(2)]),
  name: noUrlText.min(1),
  disclosed_month: MonthStringSchema,
  join_way: noUrlText,
  /** 숫자 필드가 응답에 있을 때만. 설명 문장에서 뽑지 않는다. 없으면 null("상품 설명 참고") */
  max_amount_man: z.number().nonnegative().nullable(),
};

/**
 * 신용대출 상품 유형(finlife crdt_prdt_type 정규화, scripts/finlife-map.ts).
 * card_loan(장기카드대출·카드론)은 집 구입 자금 비교 대상이 아니라 수집 단계에서 뺀다.
 */
export const CREDIT_TYPES = ['general', 'overdraft', 'card_loan', 'other'] as const;
export type CreditType = (typeof CREDIT_TYPES)[number];
/** credit.json에 저장하는 유형(card_loan 제외) */
export const STORED_CREDIT_TYPES = ['general', 'overdraft', 'other'] as const;

export const MortgageProductSchema = z.strictObject({
  ...ProductBase,
  kind: z.literal('mortgage'),
  /** 대출 한도 설명 원문(loan_lmt) */
  note: noUrlText,
  collateral: noUrlText,
  /** 'fixed'|'variable'|'mixed'|'periodic' 또는 응답 원문 */
  rate_type: noUrlText.min(1),
  repay_type: noUrlText,
  rate_min: rate.nullable(),
  rate_max: rate.nullable(),
  rate_avg: rate.nullable(),
});

export const CreditProductSchema = z.strictObject({
  ...ProductBase,
  kind: z.literal('credit'),
  /** 유형 원문(crdt_prdt_type_nm) */
  note: noUrlText,
  credit_type: z.enum(STORED_CREDIT_TYPES, {
    error: 'credit_type이 general·overdraft·other가 아닙니다',
  }),
  rate_by_score: z.strictObject({
    '900+': rate.nullable(),
    '800-899': rate.nullable(),
    '700-799': rate.nullable(),
    '<700': rate.nullable(),
  }),
  rate_avg: rate.nullable(),
});

export const DepositProductSchema = z.strictObject({
  ...ProductBase,
  kind: z.union([z.literal('deposit'), z.literal('savings')]),
  term_months: z.number().int().positive(),
  rate_base: rate.nullable(),
  rate_max: rate.nullable(),
});

export const ProductSchema = z.discriminatedUnion('kind', [
  MortgageProductSchema,
  CreditProductSchema,
  DepositProductSchema,
]);
export type MortgageProduct = z.infer<typeof MortgageProductSchema>;
export type CreditProduct = z.infer<typeof CreditProductSchema>;
export type DepositProduct = z.infer<typeof DepositProductSchema>;
export type Product = z.infer<typeof ProductSchema>;

export const PRODUCT_ITEM_SCHEMAS = {
  mortgage: MortgageProductSchema,
  credit: CreditProductSchema,
  deposit: DepositProductSchema,
  savings: DepositProductSchema,
} as const;
export type ProductOfKind<K extends ProductKind> = {
  mortgage: MortgageProduct;
  credit: CreditProduct;
  deposit: DepositProduct;
  savings: DepositProduct;
}[K];

/** public/data/products/{kind}.json 한 파일. 공통 머리(generated_at, source)를 파일마다 둔다. */
export interface ProductKindFile<K extends ProductKind = ProductKind> {
  generated_at: string;
  source: DataSource;
  kind: K;
  products: ProductOfKind<K>[];
}

export function productKindFileSchema<K extends ProductKind>(
  kind: K,
): z.ZodType<ProductKindFile<K>> {
  const item = PRODUCT_ITEM_SCHEMAS[kind];
  return z
    .strictObject({
      generated_at: z.string(),
      source: DataSourceSchema,
      kind: z.literal(kind),
      products: z.array(item),
    })
    .superRefine((f, ctx) => {
      const seen = new Set<string>();
      f.products.forEach((p, i) => {
        if (p.kind !== kind) {
          ctx.addIssue({
            code: 'custom',
            path: ['products', i, 'kind'],
            message: `${kind}.json에 ${p.kind} 상품이 섞였습니다`,
          });
        }
        if (seen.has(p.product_id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['products', i, 'product_id'],
            message: `product_id 중복: ${p.product_id}`,
          });
        }
        seen.add(p.product_id);
      });
    }) as unknown as z.ZodType<ProductKindFile<K>>;
}
