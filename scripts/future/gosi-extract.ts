/**
 * P36 C npm run gosi:extract -- <등록함 id> [<id> …] | -- --all
 *  1) PDF(pdf_file) 해시 → 등록함 pdf_sha256에 기록(이미 다른 값이면 멈춤 — 원본이 바뀐 것)
 *  2) 글자 뽑기(pdfText.ts) → data-src/derived/gosi-text/<id>.json(git 제외, 쪽 번호 → 줄 목록)
 *  3) 후보 찾기(extract-rules.ts) → data-src/future/<id>.extract.json(git 포함 — 고시 글자 일부와 숫자만, 고시는 저작권법 제7조로 보호되지 않음)
 *  4) 연결된 사업 파일(등록함 projects) 채우기(fill.ts, D34) → 필드별 "찾음 n개 / 못 찾음"과 볼 쪽 번호 출력
 * 외부 AI API·OCR·네트워크 없음.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { EXTRACT_PATTERNS, decide, findCandidates, type Candidate } from './extract-rules';
import { fillProjectYaml, setInboxSha, type FillOutcome } from './fill';
import { futurePaths } from './io';
import { extractPdfText, type PageText } from './pdfText';
import { ENVELOPE_FIELDS, InboxSchema, type EnvelopeField, type InboxEntry } from './schema';

export const GOSI_TEXT_DIR = (root: string) => path.join(root, 'data-src', 'derived', 'gosi-text');

export interface ExtractFile {
  gosi_id: string;
  gosi_no: string;
  pdf_sha256: string;
  pages: number;
  scanned_pages: number[];
  patterns: string[];
  fields: Record<EnvelopeField, { found: number; decided: { value: number; page: number; kind?: string } | null; candidates: Candidate[] }>;
}

/** 순수: 쪽 글자 → 결과 파일 내용 */
export function buildExtract(e: Pick<InboxEntry, 'id' | 'gosi_no'>, sha: string, pages: readonly PageText[]): ExtractFile {
  const all = pages.flatMap((p) => findCandidates(p.page, p.lines));
  const fields = {} as ExtractFile['fields'];
  for (const f of ENVELOPE_FIELDS) {
    const c = all.filter((x) => x.field === f);
    fields[f] = { found: c.length, decided: decide(c), candidates: c };
  }
  return {
    gosi_id: e.id,
    gosi_no: e.gosi_no,
    pdf_sha256: sha,
    pages: pages.length,
    scanned_pages: pages.filter((p) => p.scanned).map((p) => p.page),
    patterns: EXTRACT_PATTERNS.map((p) => p.id),
    fields,
  };
}

const OUTCOME_TEXT: Record<FillOutcome, string> = {
  filled: '채움(검토 전)',
  kept_human: '사람 값 유지',
  multiple: '후보 여러 개 — 비움',
  none: '못 찾음',
  reviewed: '검토 끝 사업이라 채우지 않음',
  no_source: '이 고시를 가리키는 출처(gosi_ref)가 사업 파일에 없어 채우지 않음',
};

export async function runExtract(root: string, id: string): Promise<{ ok: boolean; lines: string[] }> {
  const p = futurePaths(root);
  const lines: string[] = [];
  const inboxText = fs.readFileSync(p.inbox, 'utf8');
  const e = InboxSchema.parse(YAML.parse(inboxText)).find((x) => x.id === id);
  if (!e) return { ok: false, lines: [`등록함에 ${id}가 없어요`] };
  const pdf = path.join(root, ...e.pdf_file.split('/'));
  if (!fs.existsSync(pdf)) return { ok: false, lines: [`${id}: 자료 대기 — PDF가 없어요(${e.pdf_file}). 직접 넣거나 npm run gosi:fetch -- ${id}`] };
  const bytes = fs.readFileSync(pdf);
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');
  const s = setInboxSha(inboxText, id, sha); // 다르면 여기서 멈춤(오류)
  if (s.changed) fs.writeFileSync(p.inbox, s.text);
  const pages = await extractPdfText(new Uint8Array(bytes));
  fs.mkdirSync(GOSI_TEXT_DIR(root), { recursive: true });
  fs.writeFileSync(path.join(GOSI_TEXT_DIR(root), `${id}.json`), `${JSON.stringify({ id, pdf_sha256: sha, pages }, null, 1)}\n`);
  const ex = buildExtract(e, sha, pages);
  fs.mkdirSync(p.futureDir, { recursive: true });
  fs.writeFileSync(path.join(p.futureDir, `${id}.extract.json`), `${JSON.stringify(ex, null, 1)}\n`);
  const scanned = ex.scanned_pages.length;
  lines.push(`${id} ${e.gosi_no}: ${pages.length}쪽${scanned ? `, 글자 없음 — 스캔본으로 보이는 쪽 ${scanned}개(${ex.scanned_pages.join(', ')}쪽, OCR 안 함)` : ''}`);
  const outcomes = new Map<string, Record<EnvelopeField, FillOutcome>>();
  for (const pid of e.projects) {
    const f = path.join(p.futureDir, `${pid}.yaml`);
    if (!fs.existsSync(f)) {
      lines.push(`  사업 ${pid}: 파일이 아직 없어 채우지 않음(후보는 ${id}.extract.json)`);
      continue;
    }
    const r = fillProjectYaml(fs.readFileSync(f, 'utf8'), id, ENVELOPE_FIELDS.flatMap((k) => ex.fields[k].candidates));
    if (r.changed) fs.writeFileSync(f, r.text);
    outcomes.set(pid, r.fields);
  }
  lines.push('  필드 | 찾음 | 볼 쪽 | 사업 파일');
  for (const f of ENVELOPE_FIELDS) {
    const x = ex.fields[f];
    const pagesOf = [...new Set(x.candidates.map((c) => c.page))].sort((a, b) => a - b);
    const kinds = [...new Set(x.candidates.map((c) => c.kind).filter(Boolean))];
    const fill = [...outcomes].map(([pid, o]) => `${pid} ${OUTCOME_TEXT[o[f]]}`).join(' · ') || '-';
    lines.push(
      `  ${f} | ${x.found ? `찾음 ${x.found}개${new Set(x.candidates.map((c) => c.value)).size > 1 ? `(값 ${[...new Set(x.candidates.map((c) => c.value))].join('·')})` : ''}${kinds.length ? ` 종류 ${kinds.join('·')}` : ''}` : '못 찾음'} | ${pagesOf.join(', ') || '-'} | ${fill}`,
    );
  }
  return { ok: true, lines };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const root = process.cwd();
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const all = process.argv.includes('--all');
  const p = futurePaths(root);
  const ids = all ? (fs.existsSync(p.inbox) ? InboxSchema.parse(YAML.parse(fs.readFileSync(p.inbox, 'utf8'))).map((x) => x.id) : []) : args;
  if (!ids.length) {
    console.log(all ? '등록함에 고시가 없어요(data-src/manual/gosi-inbox.yaml)' : '사용법: npm run gosi:extract -- <등록함 id> | -- --all');
    process.exit(all ? 0 : 1);
  }
  (async () => {
    let ok = true;
    for (const id of ids) {
      try {
        const r = await runExtract(root, id);
        (r.ok ? console.log : console.warn)(r.lines.join('\n'));
        if (!r.ok && !all) ok = false;
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
        ok = false;
      }
    }
    process.exit(ok ? 0 : 1);
  })();
}
