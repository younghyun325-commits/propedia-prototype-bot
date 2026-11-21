/**
 * P36 D-3 등록함 고시를 지금 고시 자료 형식으로도 내보내기(순수, tests/p36-gosi-feed). D38 잠정.
 *  1) public/data/gangnam/gosi.json documents[]에 덧붙임(doc_id `DI-<등록함 id>`, origin 'inbox', project_ids).
 *     기존 문서(프로토타입에서 옮긴 10건)는 한 글자도 바꾸지 않는다. 이전에 덧붙인 등록함 문서는 지우고 다시 넣는다(여러 번 돌려도 같음).
 *     import:gosi(프로토타입에서 다시 옮길 때)도 끝에 같은 함수를 부른다.
 *  2) 지도 고시 피드(public/data/map/feed.json, 원본 지도 스냅샷 — 고치지 않음) 옆에 public/data/gangnam/gosi-feed-inbox.json을 두고
 *     지도 피드(useFeed)가 두 파일을 합쳐 보인다.
 *  - 고시 번호(공백 무시)로 중복을 없앤다: 이미 gosi.json·지도 피드에 있는 번호, 등록함 안에서 두 번째 이후는 넣지 않고 센다.
 *  - 단지 연결(complex_links·link_basis)은 만들지 않는다 — 미래 사업 도형으로 단지를 잇는 일은 P37에서 정한다(새 link_basis 값 없음).
 */
import type { GosiDocument, GosiFile } from '../../src/data/gosi';
import type { FutureNumberNote } from '../../src/data/future';
import type { FeedItem } from '../../src/features/map/api/map';
import type { InboxEntry } from './schema';

export const INBOX_DOC_PREFIX = 'DI-';
export const inboxDocId = (id: string) => `${INBOX_DOC_PREFIX}${id}`;
export const normGosiNo = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, '');

/** 등록함 종류 → 고시 자료 doc_kind·피드 이름표(기존 값과 같은 말을 쓴다: gongram = 공람·공고) */
export const INBOX_KIND_MAP: Record<InboxEntry['kind'], { doc_kind: string | null; kind_label: string }> = {
  결정고시: { doc_kind: 'decision', kind_label: '결정 고시' },
  열람공고: { doc_kind: 'gongram', kind_label: '공람·공고' },
  인가고시: { doc_kind: 'approval', kind_label: '인가 고시' },
  기타: { doc_kind: null, kind_label: '고시·공고' },
};

export interface InboxMerge {
  /** 넣을 등록함 항목(중복 제거 뒤) */
  entries: InboxEntry[];
  /** 고시 번호가 겹쳐 넣지 않은 항목 */
  duplicates: { id: string; gosi_no: string; with: string }[];
}

/** 이미 있는 고시 번호(문서 id 표시용 → 번호)와 겹치지 않는 등록함 항목만 */
export function dedupeInbox(inbox: readonly InboxEntry[], existing: readonly { label: string; gosi_no: string | null }[]): InboxMerge {
  const seen = new Map<string, string>();
  for (const e of existing) if (normGosiNo(e.gosi_no)) seen.set(normGosiNo(e.gosi_no), e.label);
  const entries: InboxEntry[] = [];
  const duplicates: InboxMerge['duplicates'] = [];
  for (const g of inbox) {
    const k = normGosiNo(g.gosi_no);
    const w = seen.get(k);
    if (w) {
      duplicates.push({ id: g.id, gosi_no: g.gosi_no, with: w });
      continue;
    }
    seen.set(k, `등록함 ${g.id}`);
    entries.push(g);
  }
  return { entries, duplicates };
}

export function inboxDocument(g: InboxEntry): GosiDocument {
  return {
    doc_id: inboxDocId(g.id),
    title: g.title,
    short_title: null,
    doc_kind: INBOX_KIND_MAP[g.kind].doc_kind,
    issuer: g.issuer,
    gosi_no: g.gosi_no,
    published_at: g.date,
    source_name: null,
    source_url: g.url,
    extracted_at: g.added.on,
    origin: 'inbox',
    project_ids: [...g.projects],
  };
}

/** gosi.json에 등록함 문서를 덧붙인다(기존 문서는 그대로, 이전 등록함 문서는 다시 만듦). 바뀐 게 없으면 같은 객체 */
export function mergeInboxIntoGosi(file: GosiFile, inbox: readonly InboxEntry[]): { file: GosiFile; merge: InboxMerge } {
  const base = file.documents.filter((d) => d.origin !== 'inbox');
  const merge = dedupeInbox(inbox, base.map((d) => ({ label: d.doc_id, gosi_no: d.gosi_no })));
  const documents = [...base, ...merge.entries.map(inboxDocument)];
  const same = JSON.stringify(documents) === JSON.stringify(file.documents);
  return { file: same ? file : { ...file, documents }, merge };
}

export interface InboxFeedFile {
  source: 'data-src/manual/gosi-inbox.yaml';
  items: FeedItem[];
}

/**
 * 지도 피드에 더할 항목(지도 피드·gosi.json에 이미 있는 번호는 뺌).
 * P41 A-3: notes(등록함 id → 그 고시를 출처로 쓰는 숫자 메모, build-core numberNotesByGosi)가 있으면 항목에 number_notes로 붙인다
 * (자료 대기라 지도·사업 목록에 없는 사업도 피드에서 메모가 보이게). 없으면 칸을 두지 않는다(모양 그대로).
 */
export function inboxFeedFile(
  inbox: readonly InboxEntry[],
  existing: readonly { label: string; gosi_no: string | null }[],
  notes: ReadonlyMap<string, FutureNumberNote[]> = new Map(),
): { file: InboxFeedFile; merge: InboxMerge } {
  const merge = dedupeInbox(inbox, existing);
  const items: FeedItem[] = [...merge.entries]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : 1))
    .map((g) => ({
      doc_id: inboxDocId(g.id),
      title: g.title,
      short_title: g.title,
      doc_kind: INBOX_KIND_MAP[g.kind].doc_kind ?? 'other',
      kind_label: INBOX_KIND_MAP[g.kind].kind_label,
      gosi_no: g.gosi_no,
      issuer: g.issuer,
      published_at: g.date,
      related: [],
      deadline: null,
      sel: null,
      recent_30d: false,
      source: { doc_id: inboxDocId(g.id), short_title: g.title, pdf_page: null, page_label: null, page_image: null, published_at: g.date },
      source_url: g.url,
      project_ids: [...g.projects],
      origin: 'inbox' as const,
      ...(notes.get(g.id)?.length ? { number_notes: notes.get(g.id)!.map((n) => ({ ...n })) } : {}),
    }));
  return { file: { source: 'data-src/manual/gosi-inbox.yaml', items }, merge };
}
