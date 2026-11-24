/**
 * P45 C-1(D106·D107) 원문 쪽 이미지 복사 계획(순수 함수). scripts/import-pages.ts가 쓰고 tests/p45-pages-import가 검사한다.
 * - 이 앱이 가리키는 쪽 = gosi.json 항목·사업 사실·기한·이력·검수 대기의 (문서, 쪽) + 지도 스냅샷·등록함 피드·미래 사업 파일 안 {doc_id, pdf_page}.
 * - 대상 문서 종류(D106): 고시·공고 원문(gongram·designation·restriction·decision). 계획서(plan)·보도자료(press)는 복사하지 않는다.
 * - 원본 파일 이름은 그대로(p###.jpg, 원본 pipeline/common.py `p{pdf_page:03d}.jpg`).
 */

/** D106 이미지를 넣는 문서 종류 */
export const PAGE_IMAGE_KINDS: readonly string[] = ['gongram', 'designation', 'restriction', 'decision'];
/** D106 이미지를 넣지 않는 문서 종류(저작물 성격 판단이 남음) */
export const PAGE_IMAGE_EXCLUDED_KINDS: readonly string[] = ['plan', 'press'];
/** D107 파일 하나 상한(넘으면 가공하지 않고 건너뜀) */
export const MAX_PAGE_BYTES = 1_000_000;
/** P45 B 멈춤 조건: 복사 합계 상한 */
export const MAX_TOTAL_BYTES = 12_000_000;

export type PageRef = { doc_id: string; page: number };
export type SkipReason = 'plan' | 'press' | 'missing_in_origin' | 'too_large' | 'unknown_doc';
export type PageEntry = { doc_id: string; page: number; path: string; bytes: number; sha256: string };
export type SkipEntry = { doc_id: string; page: number; reason: SkipReason };
export type ExcludedDoc = { doc_id: string; doc_kind: string; source_url: string | null };
export type PagesManifest = {
  source: string;
  rule: 'D106';
  pages: PageEntry[];
  skipped: SkipEntry[];
  /** 이미지를 넣지 않는 문서(계획서·보도자료)와 원문 주소 — 근거 창 "원문 주소에서 볼 수 있어요" 줄 */
  excluded_docs: ExcludedDoc[];
};

export const pageFileName = (page: number): string => `p${String(page).padStart(3, '0')}.jpg`;
export const pagePublicPath = (docId: string, page: number): string => `/data/pages/${docId}/${pageFileName(page)}`;

type GosiLike = {
  documents: { doc_id: string; doc_kind: string; source_url?: string | null }[];
  items: { doc_id: string; pdf_page: number | null }[];
  projects?: { doc_id?: string; facts?: { pdf_page?: number | null }[]; deadlines?: { pdf_page?: number | null }[]; related_history?: { pdf_page?: number | null }[] }[];
  pending_review?: { doc_id?: string; pdf_page?: number | null }[];
};

/** JSON 어디든 {doc_id: 문자열, pdf_page: 숫자}가 있으면 모은다 */
export function walkRefs(o: unknown, out: PageRef[] = []): PageRef[] {
  if (Array.isArray(o)) {
    for (const x of o) walkRefs(x, out);
  } else if (o && typeof o === 'object') {
    const r = o as Record<string, unknown>;
    if (typeof r.doc_id === 'string' && typeof r.pdf_page === 'number' && Number.isInteger(r.pdf_page) && r.pdf_page > 0)
      out.push({ doc_id: r.doc_id, page: r.pdf_page });
    for (const v of Object.values(r)) walkRefs(v, out);
  }
  return out;
}

/** 이 앱이 가리키는 (문서, 쪽) — 중복 없이 문서·쪽 순 */
export function referencedPages(gosi: GosiLike, others: readonly unknown[]): PageRef[] {
  const refs: PageRef[] = [];
  const add = (d: string | undefined, p: number | null | undefined) => {
    if (d && typeof p === 'number' && Number.isInteger(p) && p > 0) refs.push({ doc_id: d, page: p });
  };
  for (const i of gosi.items) add(i.doc_id, i.pdf_page);
  for (const p of gosi.projects ?? []) for (const k of ['facts', 'deadlines', 'related_history'] as const) for (const x of p[k] ?? []) add(p.doc_id, x.pdf_page);
  for (const x of gosi.pending_review ?? []) add(x.doc_id, x.pdf_page);
  walkRefs(gosi, refs);
  for (const o of others) walkRefs(o, refs);
  const seen = new Set<string>();
  return refs
    .filter((r) => {
      const k = `${r.doc_id}|${r.page}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => docOrder(a.doc_id, b.doc_id) || a.page - b.page);
}

/** D1 < D2 < … < D10 < DI-… */
export function docOrder(a: string, b: string): number {
  const n = (s: string) => (/^D(\d+)$/.exec(s) ? Number(/^D(\d+)$/.exec(s)![1]) : Number.POSITIVE_INFINITY);
  return n(a) - n(b) || (a < b ? -1 : a > b ? 1 : 0);
}

export type OriginFile = { bytes: number } | null;

/** 복사할 쪽과 건너뛸 쪽(원본 파일 정보는 함수로 받는다 — 테스트는 가짜) */
export function planPages(
  gosi: GosiLike,
  refs: readonly PageRef[],
  origin: (ref: PageRef) => OriginFile,
  maxFileBytes = MAX_PAGE_BYTES,
): { copy: (PageRef & { bytes: number })[]; skipped: SkipEntry[]; excluded_docs: ExcludedDoc[] } {
  const kind = new Map(gosi.documents.map((d) => [d.doc_id, d.doc_kind]));
  const copy: (PageRef & { bytes: number })[] = [];
  const skipped: SkipEntry[] = [];
  for (const r of refs) {
    const k = kind.get(r.doc_id);
    if (k === undefined) skipped.push({ ...r, reason: 'unknown_doc' });
    else if (k === 'plan' || k === 'press') skipped.push({ ...r, reason: k });
    else if (!PAGE_IMAGE_KINDS.includes(k)) skipped.push({ ...r, reason: 'unknown_doc' });
    else {
      const f = origin(r);
      if (!f) skipped.push({ ...r, reason: 'missing_in_origin' });
      else if (f.bytes > maxFileBytes) skipped.push({ ...r, reason: 'too_large' });
      else copy.push({ ...r, bytes: f.bytes });
    }
  }
  const excluded_docs = gosi.documents
    .filter((d) => PAGE_IMAGE_EXCLUDED_KINDS.includes(d.doc_kind))
    .map((d) => ({ doc_id: d.doc_id, doc_kind: d.doc_kind, source_url: d.source_url ?? null }))
    .sort((a, b) => docOrder(a.doc_id, b.doc_id));
  return { copy, skipped, excluded_docs };
}
