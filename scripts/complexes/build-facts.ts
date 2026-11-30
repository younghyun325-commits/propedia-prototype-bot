/**
 * A03 E-2 `npm run build:complex-facts` → public/data/gangnam/complex-facts/<url_id>.json(단지마다 하나, 필요할 때만 받음).
 * 만드는 함수는 src/engine/facts/build.ts 한 곳(D283 — 단지 마스터 요약 칸·MCP와 같은 함수). `-- --check`면 쓰지 않고 같은지만.
 * 사실 id는 data-src/fact-ids.yaml 틀에 맞아야 하고(아니면 실패), 단지 안 중복·빈 값·기준일 없는 값을 막는다. 네트워크 없음, 실행 시각 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { buildComplexFacts, type FactInputs } from '../../src/engine/facts/build';
import { readFactInputs } from './inputs';
import { factProblems, readFactIdDefs } from './factIds';

export const FACTS_DIR = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'complex-facts');

export interface FactsBuild {
  files: Map<string, string>;
  problems: string[];
}

export function buildAllFacts(root: string, inputs: FactInputs): FactsBuild {
  const defs = readFactIdDefs(root);
  const ids = [...inputs.complexes.complexes.map((c) => c.complex_id), ...(inputs.officetels?.complexes ?? []).map((o) => o.officetel_id)];
  const files = new Map<string, string>();
  const problems: string[] = [];
  for (const id of ids) {
    const f = buildComplexFacts(id, inputs);
    if (!f) {
      problems.push(`${id}: 사실 묶음을 만들지 못했어요`);
      continue;
    }
    problems.push(...factProblems(f, defs));
    files.set(`${f.url_id}.json`, `${JSON.stringify(f)}\n`);
  }
  return { files, problems };
}

/** 지금 폴더와 비교: 다른 파일·빠진 파일·남는 파일 */
export function factsDiff(root: string, files: Map<string, string>): string[] {
  const dir = FACTS_DIR(root);
  const out: string[] = [];
  const have = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
  for (const [name, text] of files) {
    const p = path.join(dir, name);
    if (!fs.existsSync(p)) out.push(`없음 ${name}`);
    else if (fs.readFileSync(p, 'utf8') !== text) out.push(`다름 ${name}`);
  }
  for (const h of have) if (!files.has(h)) out.push(`남음 ${h}`);
  return out;
}

async function main(): Promise<void> {
  const { inputs } = await readFactInputs(ROOT);
  const r = buildAllFacts(ROOT, inputs);
  if (r.problems.length) {
    for (const p of r.problems.slice(0, 40)) console.error(`build:complex-facts 실패: ${p}`);
    console.error(`문제 ${r.problems.length}건`);
    process.exit(1);
  }
  const dir = FACTS_DIR(ROOT);
  if (process.argv.includes('--check')) {
    const d = factsDiff(ROOT, r.files);
    if (d.length) {
      console.error(`build:complex-facts --check: 사실 파일 ${d.length}개가 입력과 달라요(${d.slice(0, 5).join(', ')}…) — npm run build:complex-facts`);
      process.exit(1);
    }
    console.log('build:complex-facts --check 통과');
    return;
  }
  fs.mkdirSync(dir, { recursive: true });
  for (const h of fs.readdirSync(dir)) if (h.endsWith('.json') && !r.files.has(h)) fs.rmSync(path.join(dir, h));
  let bytes = 0;
  for (const [name, text] of r.files) {
    bytes += Buffer.byteLength(text);
    const p = path.join(dir, name);
    if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) fs.writeFileSync(p, text);
  }
  console.log(`build:complex-facts: 파일 ${r.files.size}개 · 합계 ${(bytes / 1024 / 1024).toFixed(2)}MB · 평균 ${(bytes / r.files.size / 1024).toFixed(1)}KB`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain)
  main().catch((e) => {
    console.error(`build:complex-facts 실패: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
