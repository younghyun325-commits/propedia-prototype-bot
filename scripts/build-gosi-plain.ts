/**
 * P45 D-1 `npm run build:gosi-plain`(네트워크 없음, predev·prebuild): data-src/manual/gosi-plain.yaml(사람이 고치는 원고) + gosi.json
 * → public/data/gangnam/gosi-plain.json. 검사(scripts/gosiPlain/check.ts) 5가지 중 하나라도 실패하면 아무것도 쓰지 않고 exit 1.
 * 실행 시각을 쓰지 않는다(두 번 돌려 같은 결과). gosi.json은 읽기만 한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { z } from 'zod';
import { GosiPlainEntrySchema, GosiPlainFileSchema } from '../src/data/gosiPlain';
import { buildPlainFile, checkPlain, type GosiJson } from './gosiPlain/check';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GOSI_PLAIN_SOURCE = 'data-src/manual/gosi-plain.yaml';

export function readPlainYaml(text: string) {
  return z.array(GosiPlainEntrySchema).parse(parse(text));
}

function main(): void {
  const src = path.join(ROOT, ...GOSI_PLAIN_SOURCE.split('/'));
  const gosi = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'gosi.json'), 'utf8')) as GosiJson;
  let entries;
  try {
    entries = readPlainYaml(fs.readFileSync(src, 'utf8'));
  } catch (e) {
    console.error(`${GOSI_PLAIN_SOURCE} 형식이 올바르지 않아요: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
  const problems = checkPlain(entries, gosi);
  if (problems.length) {
    console.error(`고시 "쉽게 말하면" 원고 검사 실패 ${problems.length}건(아무것도 쓰지 않았어요):`);
    for (const p of problems) console.error(`  [${p.check}] ${p.doc_id}: ${p.detail}`);
    process.exit(1);
  }
  const out = GosiPlainFileSchema.parse(buildPlainFile(entries, gosi, GOSI_PLAIN_SOURCE));
  const file = path.join(ROOT, 'public', 'data', 'gangnam', 'gosi-plain.json');
  const text = `${JSON.stringify(out, null, 2)}\n`;
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (old !== text) fs.writeFileSync(file, text, 'utf8');
  const draft = out.plain.filter((p) => p.review_status === 'draft').length;
  console.log(`gosi-plain.json: 원고 ${out.plain.length}건(검토 전 ${draft}) · 문서 ${out.docs.length}건${old === text ? ' (바뀐 것 없음)' : ''}`);
}

if (process.argv[1] && /build-gosi-plain\.ts$/.test(process.argv[1])) main();
