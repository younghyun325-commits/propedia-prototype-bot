/**
 * P44 public/data/gangnam/complex-areas.json 형식(D98). build:areas(scripts/build-areas.ts)가 쓰고 단지 카드 '평형 정보'가 읽는다.
 * 가격·층·거래 방식은 넣지 않는다(시세·실거래는 기존 섹션 몫). 실행 시각(generated_at)이 없다(두 번 만들어도 같은 바이트).
 */
import { z } from 'zod';

const Month = z.string().regex(/^\d{4}-\d{2}$/);

export const AreaRowSchema = z.strictObject({
  /** 전용면적(㎡, 원자료를 소수 둘째 자리로 반올림한 값, D99) */
  m2: z.number().positive(),
  /** 평형대(areaBand(m2)) */
  band: z.enum(['10', '20', '30', '40+']),
  sale: z.number().int().nonnegative(),
  rent: z.number().int().nonnegative(),
  last_sale: Month.nullable(),
  last_rent: Month.nullable(),
});
export type AreaRow = z.infer<typeof AreaRowSchema>;

export const KaptAreasSchema = z.strictObject({
  le60: z.number().int().nonnegative(),
  le85: z.number().int().nonnegative(),
  le135: z.number().int().nonnegative(),
  gt135: z.number().int().nonnegative(),
  /** 단지 세대수(kaptdaCnt) */
  households: z.number().int().nonnegative(),
  /** 네 칸 합 ≠ 세대수(값은 그대로) */
  sum_mismatch: z.boolean(),
  /** P44R D104 네 칸이 거래된 전용면적과 맞는지(값은 그대로, 보여 주는 방식만 바뀜) */
  check: z.enum(['match', 'mismatch', 'unchecked', 'empty']),
  /** check가 mismatch일 때만: zero_bucket(거래된 면적이 0세대 칸에) · largest_bucket_untraded(가장 많은 칸에 거래 없음) */
  reason: z.enum(['zero_bucket', 'largest_bucket_untraded']).optional(),
});
export type KaptAreas = z.infer<typeof KaptAreasSchema>;

export const ComplexAreasEntrySchema = z.strictObject({
  areas: z.array(AreaRowSchema),
  kapt: KaptAreasSchema.optional(),
});
export type ComplexAreasEntry = z.infer<typeof ComplexAreasEntrySchema>;

const SourceSchema = z.strictObject({ title: z.string(), url: z.string(), fetched_at: z.string() });

export const ComplexAreasFileSchema = z.strictObject({
  basis: z.literal('exclusive_area'),
  period: z.strictObject({ from: Month, to: Month }),
  sources: z.array(SourceSchema),
  supply: z.strictObject({ status: z.enum(['available', 'unavailable']), reason: z.string().nullable() }),
  kapt_buckets: z.array(z.strictObject({ key: z.string(), field: z.string() })),
  complexes: z.record(z.string(), ComplexAreasEntrySchema),
  stats: z.strictObject({
    complexes_with_areas: z.number().int(),
    complexes_with_kapt: z.number().int(),
    kapt_sum_mismatch: z.number().int(),
    kapt_all_zero: z.number().int(),
    kapt_check: z.strictObject({
      match: z.number().int(),
      mismatch: z.number().int(),
      unchecked: z.number().int(),
      empty: z.number().int(),
    }),
    rows: z.number().int(),
    cancelled_excluded: z.strictObject({ sale: z.number().int(), rent: z.number().int() }),
  }),
});
export type ComplexAreasFile = z.infer<typeof ComplexAreasFileSchema>;

/** 앱이 받는 주소(같은 출처 정적 파일) */
export const COMPLEX_AREAS_URL = '/data/gangnam/complex-areas.json';
