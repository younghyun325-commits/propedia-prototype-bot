/**
 * P58 공시지가 추이 자료 형식(앱·스크립트·MCP 공용). 원자료: 서울 열린데이터광장 OA-1180 '서울시 개별공시지가 정보' 연도별 파일(D207).
 * - data-src/land-price/SOURCE.json: 받은 기록(데이터셋·원문 주소·받은 시각·연도·행 수·sha256·이용 조건·확인 상태 H-60)
 * - data-src/land-price/parcels.json: 이 앱 단지 필지(PNU)로 거른 값만(fetch:land-price가 씀, 서울 원본은 커밋하지 않음)
 * - public/data/gangnam/complex-land-price.json: 단지 → 필지 → 연도별 값(build:land-price, 네트워크 없음)
 * 값은 원/㎡만(D208 — 평 환산 없음). 자료 없는 필지는 빈 배열이 아니라 parcels에 키가 없다("자료 없음"). 0으로 채우지 않는다.
 */
import { z } from 'zod';

export const LAND_PRICE_URL = '/data/gangnam/complex-land-price.json';

/** 원문 데이터셋(서울 열린데이터광장, 화면 출처 줄·MCP land_price 공용) */
export const LAND_PRICE_DATASET = {
  id: 'OA-1180',
  title: '서울시 개별공시지가 정보',
  publisher: '서울특별시(서울 열린데이터광장)',
  page_url: 'https://data.seoul.go.kr/dataList/OA-1180/S/1/datasetView.do',
} as const;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const LandPricePointSchema = z.strictObject({
  year: z.number().int(),
  price_per_m2: z.number().int().positive(),
  /** 원자료 '기준년월' 그대로(보통 YYYY-01-01) */
  base_date: z.string().regex(ISO_DAY),
});
export type LandPricePoint = z.infer<typeof LandPricePointSchema>;

/** 받은 파일 한 해 기록 */
export const LandPriceFileRecordSchema = z.strictObject({
  year: z.number().int(),
  file_name: z.string(),
  bytes: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  rows_raw: z.number().int().nonnegative(),
  rows_kept: z.number().int().nonnegative(),
});

export const LandPriceSourceSchema = z.strictObject({
  dataset_id: z.literal('OA-1180'),
  title: z.string(),
  publisher: z.string(),
  page_url: z.string().url(),
  /** 원문 페이지에서 확인한 그대로 */
  license: z.string().min(1),
  fetched_at: z.string().min(10),
  year_from: z.number().int(),
  year_to: z.number().int(),
  rows_raw_total: z.number().int().nonnegative(),
  rows_filtered: z.number().int().nonnegative(),
  /** 같은 필지·같은 연도가 두 줄이면 1월 1일 기준 줄 하나만 남기고 뺀 수 */
  rows_duplicate_dropped: z.number().int().nonnegative(),
  target_pnus: z.number().int().nonnegative(),
  files: z.array(LandPriceFileRecordSchema),
  /** H-60 영현 확인(원칙 5 예외 범위·이용 조건 표기·표본 3단지 원문 대조) */
  verified: z.boolean(),
  checked_on: z.string().regex(ISO_DAY).nullable(),
  checked_by: z.string().nullable(),
});
export type LandPriceSource = z.infer<typeof LandPriceSourceSchema>;

export const LandPriceParcelsSchema = z.strictObject({
  dataset_id: z.literal('OA-1180'),
  fetched_at: z.string(),
  parcels: z.record(z.string().regex(/^\d{19}$/), z.array(LandPricePointSchema)),
});
export type LandPriceParcels = z.infer<typeof LandPriceParcelsSchema>;

/** 화면용 결과 파일 */
export const LandPriceFileSchema = z.strictObject({
  version: z.literal(1),
  unit: z.literal('원/㎡'),
  source: z.strictObject({
    dataset_id: z.literal('OA-1180'),
    title: z.string(),
    publisher: z.string(),
    page_url: z.string(),
    license: z.string(),
    fetched_on: z.string().regex(ISO_DAY),
    year_from: z.number().int(),
    year_to: z.number().int(),
    verified: z.boolean(),
  }),
  counts: z.strictObject({
    complexes: z.number().int(),
    with_data: z.number().int(),
    no_rep_pnu: z.number().int(),
    rep_no_data: z.number().int(),
    multi_parcel: z.number().int(),
  }),
  /** 단지 id(아파트 complex_id · 오피스텔 officetel_id) → 대표 필지 + 이 앱이 아는 단지 필지 */
  complexes: z.record(z.string(), z.strictObject({ rep_pnu: z.string().nullable(), pnus: z.array(z.string()) })),
  /** 필지 PNU → 연도별 값(연도 오름차순). 자료 없는 필지는 키가 없다 */
  parcels: z.record(z.string(), z.array(LandPricePointSchema)),
});
export type LandPriceFile = z.infer<typeof LandPriceFileSchema>;
