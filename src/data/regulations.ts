/**
 * P30 규제 지정 정보(data-src/regulations.yaml → public/data/regulations.json) zod 스키마.
 * scripts/build-regulations.ts(생성·검증)와 화면(src/lib/regulationText.ts를 거쳐 S13·S12·/sources)이 같이 쓴다.
 * 규제 이름·범위·기간 문구는 이 자료에서만 만든다(화면에 직접 쓰지 않는다).
 */
import { z } from 'zod';

const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜는 YYYY-MM-DD');

export const REGULATION_IDS = ['adjusted-area', 'overheated-district', 'land-permit-seoul-apt'] as const;
export type RegulationId = (typeof REGULATION_IDS)[number];

export const RegulationSchema = z
  .strictObject({
    id: z.enum(REGULATION_IDS),
    /** 화면 이름. 예: '조정대상지역' */
    name: z.string().min(1),
    /** P29 용어 사전 id */
    glossaryId: z.string().min(1),
    /** 한 줄 쉬운 설명(쉬운 말 규칙, 날짜 넣지 않음) */
    plain: z.string().min(1),
    scope: z.strictObject({
      /** 화면 표기 한 줄. 예: '서울 25개 구 전체' */
      label: z.string().min(1),
      detail: z.string().min(1).optional(),
      gangnamIncluded: z.boolean(),
    }),
    target: z
      .strictObject({
        includes: z.array(z.string().min(1)),
        excludes: z.array(z.string().min(1)),
      })
      .optional(),
    obligations: z.array(z.string().min(1)).optional(),
    effectiveFrom: DateStr.nullable(),
    /** 정해진 끝이 없으면 null */
    validUntil: DateStr.nullable(),
    /** 예정된 결정 */
    pending: z.string().min(1).optional(),
    sources: z
      .array(z.strictObject({ title: z.string().min(1), url: z.url(), publishedOn: DateStr.optional() }))
      .min(1),
    /** 이 내용을 확인한 날 */
    asOf: DateStr,
    /** 원문(관보·국토교통부·서울시 공고) 대조가 끝나면 true */
    verified: z.boolean(),
    verifiedOn: DateStr.optional(),
    verifiedBy: z.string().min(1).optional(),
    /** 원문 확인이 필요한 할 일만(사실을 적지 않는다) */
    notes: z.array(z.string().min(1)).optional(),
  })
  .superRefine((r, ctx) => {
    if (r.verified && (!r.verifiedOn || !r.verifiedBy))
      ctx.addIssue({ code: 'custom', message: `${r.id}: verified true면 verifiedOn·verifiedBy가 필요해요` });
    if (!r.verified && (r.verifiedOn || r.verifiedBy))
      ctx.addIssue({ code: 'custom', message: `${r.id}: verified false인데 verifiedOn·verifiedBy가 있어요` });
    if (r.effectiveFrom && r.validUntil && r.validUntil < r.effectiveFrom)
      ctx.addIssue({ code: 'custom', message: `${r.id}: validUntil이 effectiveFrom보다 앞이에요` });
    for (const n of r.notes ?? [])
      if (!n.startsWith('원문 확인 필요'))
        ctx.addIssue({ code: 'custom', message: `${r.id}: notes는 "원문 확인 필요: …" 할 일만 적어요` });
  });
export type Regulation = z.infer<typeof RegulationSchema>;

export const RegulationsListSchema = z.array(RegulationSchema).superRefine((list, ctx) => {
  for (const id of REGULATION_IDS)
    if (list.filter((r) => r.id === id).length !== 1)
      ctx.addIssue({ code: 'custom', message: `${id}: 정확히 한 번 있어야 해요` });
});

export const RegulationsFileSchema = z.strictObject({
  source: z.literal('data-src/regulations.yaml'),
  regulations: RegulationsListSchema,
});
export type RegulationsFile = z.infer<typeof RegulationsFileSchema>;

export function regulationById(file: Pick<RegulationsFile, 'regulations'> | null | undefined, id: RegulationId): Regulation | null {
  return file?.regulations.find((r) => r.id === id) ?? null;
}
