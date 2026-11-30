/**
 * A03 `npm run check:complexes`(verify 마지막 단계) — 네트워크 없음. 커밋된 결과가 지금 입력으로 다시 만든 것과 같은지:
 *   ① 단지 마스터(complex-master.json, id 안정성·gzip 상한 포함) ② 매칭 보고서(docs/data/COMPLEX_MATCH.md 자동 생성 부분)
 *   ③ 단지별 사실 파일(complex-facts/, 사실 id 목록 검사 포함) ④ 통근 목적지별 파일(commute/<hub_id>.json, A03b — 사실 파일에는 통근 칸 없음)
 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { ROOT } from '../lib/env';
import { readFactInputs } from './inputs';
import { buildMaster, MASTER_OUT } from './build-master';
import { REPORT_FILE, reportDoc } from './report-match';
import { buildAllFacts, factsDiff } from './build-facts';
import { commuteProblems } from '../commute/build-matrix';

export async function checkComplexes(root: string): Promise<string[]> {
  const problems: string[] = [];
  const { inputs } = await readFactInputs(root);
  const m = buildMaster(root, inputs);
  problems.push(...m.problems);
  const cur = fs.existsSync(MASTER_OUT(root)) ? fs.readFileSync(MASTER_OUT(root), 'utf8') : null;
  if (cur !== m.text) problems.push('complex-master.json이 지금 입력으로 만든 것과 달라요 — npm run build:complex-master');
  const rep = fs.existsSync(REPORT_FILE(root)) ? fs.readFileSync(REPORT_FILE(root), 'utf8') : null;
  if (rep !== reportDoc(root)) problems.push('docs/data/COMPLEX_MATCH.md가 지금 자료와 달라요 — npm run report:complex-match');
  // ③ 단지별 사실 파일(A03-2) ④ 통근 행렬 뼈대
  const facts = buildAllFacts(root, inputs);
  problems.push(...facts.problems.slice(0, 20));
  const d = factsDiff(root, facts.files);
  if (d.length) problems.push(`사실 파일 ${d.length}개가 입력과 달라요(${d.slice(0, 3).join(', ')}) — npm run build:complex-facts`);
  problems.push(...commuteProblems(root));
  // A03b I: 단지별 사실 파일에 통근 칸이 없어야 한다(목적지별 파일에서만 읽음)
  const withCommute = [...facts.files.values()].filter((t) => t.includes('"transit.commute.')).length;
  if (withCommute) problems.push(`사실 파일 ${withCommute}개에 transit.commute.* 칸이 있어요(목적지별 파일 commute/<hub_id>.json에서만 읽음)`);
  return problems;
}

async function main(): Promise<void> {
  const problems = await checkComplexes(ROOT);
  if (problems.length) {
    for (const p of problems) console.error(`check:complexes 실패: ${p}`);
    process.exit(1);
  }
  console.log('check:complexes 통과');
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain)
  main().catch((e) => {
    console.error(`check:complexes 실패: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
