/**
 * P36 B-3 (선택) npm run gosi:fetch -- <등록함 id>
 * 그 항목의 pdf_url 하나만 받아 pdf_file 경로(data-src/raw/gosi/, git 제외)에 저장한다. 규칙은 fetchPdf.ts(D35).
 * 이미 파일이 있으면 받지 않는다(-- --force면 다시 받음). 해시는 gosi:extract가 기록한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { MANUAL_HINT, fetchGosiPdf, type FetchLike } from './fetchPdf';
import { futurePaths } from './io';
import { InboxSchema } from './schema';

export async function runGosiFetch(root: string, id: string, fetchImpl: FetchLike, force = false): Promise<{ ok: boolean; message: string }> {
  const p = futurePaths(root);
  if (!fs.existsSync(p.inbox)) return { ok: false, message: 'data-src/manual/gosi-inbox.yaml이 없어요' };
  const inbox = InboxSchema.parse(YAML.parse(fs.readFileSync(p.inbox, 'utf8')));
  const e = inbox.find((x) => x.id === id);
  if (!e) return { ok: false, message: `등록함에 ${id}가 없어요` };
  if (!e.pdf_url) return { ok: false, message: `${id}: pdf_url(파일 직링크)이 없어요 — ${MANUAL_HINT}` };
  const out = path.join(root, ...e.pdf_file.split('/'));
  if (fs.existsSync(out) && !force) return { ok: true, message: `${id}: 이미 파일이 있어요(${e.pdf_file}) — 다시 받으려면 -- --force` };
  const r = await fetchGosiPdf(e.pdf_url, fetchImpl);
  if (!r.ok) return { ok: false, message: `${id}: ${r.reason} — 저장하지 않았어요. ${MANUAL_HINT}` };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = `${out}.tmp`;
  fs.writeFileSync(tmp, r.bytes);
  fs.renameSync(tmp, out);
  return { ok: true, message: `${id}: ${e.pdf_file}에 저장(${(r.bytes.length / 1024).toFixed(1)}KB). 다음: npm run gosi:extract -- ${id}` };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const id = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!id) {
    console.error('사용법: npm run gosi:fetch -- <등록함 id>');
    process.exit(1);
  }
  runGosiFetch(process.cwd(), id, fetch as unknown as FetchLike, process.argv.includes('--force')).then((r) => {
    (r.ok ? console.log : console.error)(r.message);
    process.exit(r.ok ? 0 : 1);
  });
}
