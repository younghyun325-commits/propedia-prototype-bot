/**
 * P16 주가지수 비교 기준: public/data/indices.json 스키마와 로더(스크립트와 앱이 같이 쓴다).
 * 월별 원자료는 넣지 않는다(KOSPI는 화면에서 쓰지 않고, S&P500은 재배포 조건을 확인하지 못함).
 * 넣는 것은 계산한 통계(연평균 상승률·최대 하락폭·이동 5년 연평균 범위)와 출처 표기뿐이다.
 */
import { z } from 'zod';

export const INDEX_SERIES_KEYS = ['kospi', 'sp500_krw', 'sp500_usd'] as const;
export type IndexSeriesKey = (typeof INDEX_SERIES_KEYS)[number];
export const INDEX_YEARS = [3, 5, 10] as const;
export type IndexYears = (typeof INDEX_YEARS)[number];

const Month = z.string().regex(/^\d{4}-\d{2}$/);
const Period = z.strictObject({ value: z.number(), start: Month, end: Month });
const ByYears = z.strictObject({
  '3': z.number().nullable(),
  '5': z.number().nullable(),
  '10': z.number().nullable(),
});

const IndexSourceSchema = z.strictObject({
  title: z.string(),
  url: z.string(),
  stat_code: z.string().nullable(),
  item_code: z.string().nullable(),
  fetched_at: z.string(),
});

export const IndexSeriesOkSchema = z.strictObject({
  status: z.literal('ok'),
  label: z.string(),
  source: IndexSourceSchema,
  /** 이용 조건 판단 요지(data-src/index-sources.md) */
  source_terms: z.string(),
  unit: z.string(),
  /** 'month_end_close'(월 표 종가) | 'last_trading_day'(일 표 마지막 거래일) */
  monthly_basis: z.enum(['month_end_close', 'last_trading_day']),
  base_month: Month,
  first_month: Month,
  months_count: z.number().int(),
  /** 연평균 상승률(비율, 0.05 = 5%). 기간 자료가 없으면 null */
  cagr: ByYears,
  /** 같은 n년 구간 월말 값 기준 최대 하락폭(비율, 양수) */
  mdd: ByYears,
  /** 자료 전체 기간 이동 5년 연평균 */
  rolling5: z
    .strictObject({ count: z.number().int(), min: Period, median: z.number(), max: Period })
    .nullable(),
  negative_share5: z.number().nullable(),
  /** 재배포가 확인된 출처일 때만(지금은 없음) */
  monthly: z.array(z.strictObject({ month: Month, value: z.number() })).optional(),
});
export const IndexSeriesUnavailableSchema = z.strictObject({
  status: z.literal('unavailable'),
  label: z.string(),
  reason: z.string(),
  source_terms: z.string(),
});
export const IndexSeriesSchema = z.discriminatedUnion('status', [
  IndexSeriesOkSchema,
  IndexSeriesUnavailableSchema,
]);
export type IndexSeriesOk = z.infer<typeof IndexSeriesOkSchema>;
export type IndexSeries = z.infer<typeof IndexSeriesSchema>;

export const IndicesFileSchema = z.strictObject({
  generated_at: z.string(),
  base_month: Month.nullable(),
  series: z.strictObject({
    kospi: IndexSeriesSchema,
    sp500_usd: IndexSeriesSchema,
    sp500_krw: IndexSeriesSchema,
  }),
  fx: z.strictObject({
    source: z.string(),
    basis: z.string(),
    status: z.enum(['used', 'not_used']),
    note: z.string(),
  }),
  notes: z.array(z.string()),
});
export type IndicesFile = z.infer<typeof IndicesFileSchema>;
