/**
 * P45 고시 "쉽게 말하면"(gosi-plain.json)·원문 쪽 이미지 목록(pages/manifest.json) 형식. 앱 로더와 scripts/build-gosi-plain.ts가 같이 쓴다.
 */
import { z } from 'zod';

export const GOSI_PLAIN_URL = '/data/gangnam/gosi-plain.json';
export const PAGES_MANIFEST_URL = '/data/pages/manifest.json';

export const GosiDocMetaSchema = z.object({
  doc_id: z.string(),
  doc_kind: z.string(),
  short_title: z.string(),
  title: z.string(),
  gosi_no: z.string().nullable(),
  issuer: z.string().nullable(),
  published_at: z.string().nullable(),
  source_url: z.string().nullable(),
  /** 이 앱이 가리키는 가장 앞 쪽(없으면 null) — [원문 보기]가 근거 창을 이 쪽으로 연다 */
  first_page: z.number().int().positive().nullable(),
});
export type GosiDocMeta = z.infer<typeof GosiDocMetaSchema>;

export const GosiPlainBasisSchema = z.strictObject({
  item_keys: z.array(z.string()).optional(),
  projects: z.array(z.string()).optional(),
  doc: z.boolean().optional(),
});
export type GosiPlainBasis = z.infer<typeof GosiPlainBasisSchema>;

export const GosiPlainEntrySchema = z.object({
  doc_id: z.string(),
  lines: z.array(z.object({ text: z.string(), basis: GosiPlainBasisSchema })).min(1).max(2),
  review_status: z.enum(['draft', 'reviewed']),
  reviewed_by: z.string().nullable(),
  reviewed_on: z.string().nullable(),
});
export type GosiPlainEntry = z.infer<typeof GosiPlainEntrySchema>;

export const GosiPlainFileSchema = z.object({
  rule: z.literal('D108'),
  source: z.string(),
  /** gosi.json 문서 13건(근거 창 머리·[원문 보기]·고시 번호 → 문서) */
  docs: z.array(GosiDocMetaSchema),
  /** 건별 원고 10건(D109 대상) */
  plain: z.array(GosiPlainEntrySchema),
});
export type GosiPlainFile = z.infer<typeof GosiPlainFileSchema>;

export const PagesManifestSchema = z.object({
  source: z.string(),
  rule: z.literal('D106'),
  pages: z.array(z.object({ doc_id: z.string(), page: z.number().int().positive(), path: z.string(), bytes: z.number().int(), sha256: z.string() })),
  skipped: z.array(z.object({ doc_id: z.string(), page: z.number().int(), reason: z.string() })),
  excluded_docs: z.array(z.object({ doc_id: z.string(), doc_kind: z.string(), source_url: z.string().nullable() })),
});
export type PagesManifestFile = z.infer<typeof PagesManifestSchema>;
