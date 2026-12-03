/**
 * P45 C-3 원문 쪽 이미지(D106·D107): public/data/pages/manifest.json 한 곳에서 (문서, 쪽) → 같은 출처 정적 경로.
 * manifest는 근거 창을 처음 열 때(또는 사업 카드 숫자처럼 근거 창으로 열 자리가 처음 그려질 때) 한 번 받는다 — 첫 화면 요청 0.
 * 고시 문서 머리(gosi-plain.json docs)도 같은 때 받는다(근거 창 "쉽게 말하면"·[원문 보기]·고시 번호 → 문서).
 */
import { createJsonLoader } from '../data/loadJson';
import { GOSI_PLAIN_URL, GosiPlainFileSchema, PAGES_MANIFEST_URL, PagesManifestSchema, type GosiDocMeta, type GosiPlainFile, type PagesManifestFile } from '../data/gosiPlain';
import type { EvidenceItem } from '../features/map/api/feature';

export const pagesManifestLoader = createJsonLoader(PAGES_MANIFEST_URL, PagesManifestSchema, 'pages/manifest.json');
export const gosiPlainLoader = createJsonLoader(GOSI_PLAIN_URL, GosiPlainFileSchema, 'gosi-plain.json');

/** manifest에 있으면 경로, 없으면 null */
export function pageImageUrl(m: PagesManifestFile | null | undefined, docId: string | null | undefined, page: number | null | undefined): string | null {
  if (!m || !docId || !page) return null;
  return m.pages.find((p) => p.doc_id === docId && p.page === page)?.path ?? null;
}

/** 그림 정하는 순서: 자료의 page_image(지금은 늘 null) → manifest → 없음 */
export function evidenceImage(item: Pick<EvidenceItem, 'doc_id' | 'pdf_page' | 'page_image'>, m: PagesManifestFile | null | undefined): string | null {
  return item.page_image ?? pageImageUrl(m, item.doc_id, item.pdf_page);
}

/** D106 이미지를 넣지 않는 문서(계획서·보도자료)면 그 문서 정보(원문 주소 줄용), 아니면 null */
export function excludedDoc(m: PagesManifestFile | null | undefined, docId: string | null | undefined): PagesManifestFile['excluded_docs'][number] | null {
  if (!m || !docId) return null;
  return m.excluded_docs.find((d) => d.doc_id === docId) ?? null;
}

export function docMeta(f: GosiPlainFile | null | undefined, docId: string | null | undefined): GosiDocMeta | null {
  if (!f || !docId) return null;
  return f.docs.find((d) => d.doc_id === docId) ?? null;
}

/** 고시 번호(사업 파일 출처의 gosi_no) → 문서. 띄어쓰기는 무시한다 */
export function docByGosiNo(f: GosiPlainFile | null | undefined, gosiNo: string | null | undefined): GosiDocMeta | null {
  if (!f || !gosiNo) return null;
  const norm = (s: string) => s.replace(/\s+/g, '');
  return f.docs.find((d) => d.gosi_no && norm(d.gosi_no) === norm(gosiNo)) ?? null;
}

/** 문서 한 쪽을 근거 창 한 칸으로(쪽이 없으면 문서가 가리키는 첫 쪽) */
export function evidenceItemForDoc(d: GosiDocMeta, page: number | null = d.first_page, label = ''): EvidenceItem {
  return {
    doc_id: d.doc_id,
    short_title: d.short_title,
    title: d.title,
    gosi_no: d.gosi_no,
    published_at: d.published_at,
    pdf_page: page,
    page_label: null,
    evidence: null,
    page_image: null,
    docs_url: null,
    label,
  };
}
