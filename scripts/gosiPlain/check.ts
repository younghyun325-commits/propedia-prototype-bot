/**
 * P45 D-1(D108·D109) 고시 "쉽게 말하면" 원고 검사·결과 만들기(순수 함수). scripts/build-gosi-plain.ts와 tests/p45-gosi-plain-build가 쓴다.
 * 검사 5가지(하나라도 실패하면 결과를 쓰지 않음):
 *  1. 대상 10건(규제에 이어지지 않은 문서 = gosi.json 문서 − regulationLinks) 모두 있고 그 밖 문서 없음
 *  2. 줄 1~2, 줄마다 공백 뺀 글자 45자 이하
 *  3. 줄 안 숫자(쉼표·소수점 포함 덩어리)가 basis의 항목 summary·evidence, 사업 사실, 문서 제목(doc: true)에 있음
 *  4. 금지어(앱 공통 + 호재·유망·오를·예정·전망)·날짜 모양 없음
 *  5. basis의 item_key·project_key가 gosi.json에 있음(그리고 basis가 비어 있지 않음)
 */
import { REGULATION_DOC_LINKS } from '../../src/config/regulationLinks';
import { forbiddenIn, hasWord } from '../../src/lib/wording';
import type { GosiDocMeta, GosiPlainEntry, GosiPlainFile } from '../../src/data/gosiPlain';
import { docOrder, referencedPages } from '../pages/plan';

export const PLAIN_LINE_MAX = 45;
export const PLAIN_EXTRA_FORBIDDEN = ['호재', '유망', '오를', '예정', '전망'] as const;
/** 날짜 모양: 연도 4자리(19xx·20xx), 월.일, n월 n일, YYYY-MM */
export const DATE_PATTERNS: readonly RegExp[] = [/(?<!\d)(?:19|20)\d{2}(?!\d)/, /(?<!\d)\d{1,2}\s*\.\s*\d{1,2}(?!\d)/, /\d+\s*월\s*\d+\s*일/, /\d+\s*년/];

export type GosiDoc = {
  doc_id: string;
  doc_kind: string;
  short_title?: string | null;
  title: string;
  gosi_no?: string | null;
  issuer?: string | null;
  published_at?: string | null;
  source_url?: string | null;
};
export type GosiJson = {
  documents: GosiDoc[];
  items: { item_key: string; doc_id: string; summary?: string | null; evidence?: string | null; pdf_page: number | null }[];
  projects: {
    project_key: string;
    doc_id?: string;
    name?: string;
    aliases?: string[];
    location_text?: string | null;
    land_use?: string | null;
    facts?: { label?: string; value?: unknown; evidence?: string | null; pdf_page?: number | null }[];
    deadlines?: { pdf_page?: number | null }[];
    related_history?: { pdf_page?: number | null }[];
  }[];
  pending_review?: { doc_id?: string; pdf_page?: number | null }[];
};

export const charCount = (s: string): number => s.replace(/\s+/g, '').length;

/** 숫자 덩어리(쉼표 지움): "1,149,476㎡" → "1149476", "264.9%" → "264.9", "6-1" → "6","1" */
export function numberTokens(s: string): string[] {
  return [...s.matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => m[0].replace(/,/g, ''));
}

/** 줄 대상 문서 = gosi.json 문서 중 규제(regulationLinks)에 이어지지 않은 것 */
export function plainTargets(gosi: GosiJson): string[] {
  return gosi.documents
    .map((d) => d.doc_id)
    .filter((id) => !(id in REGULATION_DOC_LINKS))
    .sort(docOrder);
}

export type PlainProblem = { doc_id: string; check: 1 | 2 | 3 | 4 | 5; detail: string };

export function checkPlain(entries: readonly GosiPlainEntry[], gosi: GosiJson): PlainProblem[] {
  const out: PlainProblem[] = [];
  const targets = plainTargets(gosi);
  const ids = entries.map((e) => e.doc_id);
  for (const t of targets) if (!ids.includes(t)) out.push({ doc_id: t, check: 1, detail: '원고가 없어요' });
  for (const id of ids) if (!targets.includes(id)) out.push({ doc_id: id, check: 1, detail: '대상이 아닌 문서예요(규제 연결 문서이거나 gosi.json에 없음)' });
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  for (const d of new Set(dup)) out.push({ doc_id: d, check: 1, detail: '같은 문서가 두 번 있어요' });

  const items = new Map(gosi.items.map((i) => [i.item_key, i]));
  const projects = new Map(gosi.projects.map((p) => [p.project_key, p]));
  const docs = new Map(gosi.documents.map((d) => [d.doc_id, d]));
  for (const e of entries) {
    if (e.lines.length < 1 || e.lines.length > 2) out.push({ doc_id: e.doc_id, check: 2, detail: `줄 수 ${e.lines.length}` });
    if (e.review_status === 'reviewed' && (!e.reviewed_by || !e.reviewed_on)) out.push({ doc_id: e.doc_id, check: 5, detail: '검토 끝이면 reviewed_by·reviewed_on 필요' });
    for (const l of e.lines) {
      const n = charCount(l.text);
      if (n > PLAIN_LINE_MAX) out.push({ doc_id: e.doc_id, check: 2, detail: `${n}자 > ${PLAIN_LINE_MAX}자: ${l.text}` });
      // 5. 근거 참조
      const b = l.basis;
      if (!b.item_keys?.length && !b.projects?.length && !b.doc) out.push({ doc_id: e.doc_id, check: 5, detail: `근거가 비어 있어요: ${l.text}` });
      const texts: string[] = [];
      for (const k of b.item_keys ?? []) {
        const it = items.get(k);
        if (!it) out.push({ doc_id: e.doc_id, check: 5, detail: `gosi.json에 없는 항목 ${k}` });
        else texts.push(it.summary ?? '', it.evidence ?? '');
      }
      for (const k of b.projects ?? []) {
        const p = projects.get(k);
        if (!p) out.push({ doc_id: e.doc_id, check: 5, detail: `gosi.json에 없는 사업 ${k}` });
        else
          texts.push(
            p.name ?? '',
            ...(p.aliases ?? []),
            p.location_text ?? '',
            p.land_use ?? '',
            ...(p.facts ?? []).flatMap((f) => [String(f.label ?? ''), String(f.value ?? ''), f.evidence ?? '']),
          );
      }
      if (b.doc) {
        const d = docs.get(e.doc_id);
        if (d) texts.push(d.title, d.short_title ?? '');
      }
      // 3. 숫자
      const have = new Set(texts.flatMap(numberTokens));
      for (const t of numberTokens(l.text)) if (!have.has(t)) out.push({ doc_id: e.doc_id, check: 3, detail: `근거에 없는 숫자 ${t}: ${l.text}` });
      // 4. 금지어·날짜
      for (const w of [...forbiddenIn(l.text), ...PLAIN_EXTRA_FORBIDDEN.filter((x) => hasWord(l.text, x))]) out.push({ doc_id: e.doc_id, check: 4, detail: `금지어 "${w}"` });
      for (const re of DATE_PATTERNS) if (re.test(l.text)) out.push({ doc_id: e.doc_id, check: 4, detail: `날짜 모양: ${l.text}` });
    }
  }
  return out;
}

/** gosi.json 문서 → 화면용 머리 정보(가리키는 첫 쪽 포함) */
export function docMetas(gosi: GosiJson): GosiDocMeta[] {
  const refs = referencedPages(gosi as Parameters<typeof referencedPages>[0], []);
  return [...gosi.documents]
    .sort((a, b) => docOrder(a.doc_id, b.doc_id))
    .map((d) => ({
      doc_id: d.doc_id,
      doc_kind: d.doc_kind,
      short_title: d.short_title || d.title,
      title: d.title,
      gosi_no: d.gosi_no ?? null,
      issuer: d.issuer ?? null,
      published_at: d.published_at ?? null,
      source_url: d.source_url ?? null,
      first_page: refs.find((r) => r.doc_id === d.doc_id)?.page ?? null,
    }));
}

export function buildPlainFile(entries: readonly GosiPlainEntry[], gosi: GosiJson, source: string): GosiPlainFile {
  return {
    rule: 'D108',
    source,
    docs: docMetas(gosi),
    plain: [...entries].sort((a, b) => docOrder(a.doc_id, b.doc_id)),
  };
}
