/**
 * P60 §3·§4 `npm run build:massing [-- --fixture]` · `npm run check:massing [-- --fixture]`(verify 단계, 네트워크 없음).
 *
 * build: 기록마다 형식(zod) → 변환·결과 → 검사. 실패가 하나라도 있으면 아무 파일도 쓰지 않는다(경고는 출력만).
 *   쓰는 것 = 결과 JSON·목록(index)·메타(<id>.meta.json — 오차·변환 종류, YAML은 덮어쓰지 않음). 기록이 0개면 빈 목록만.
 * check: 같은 계산을 하고 검사 실패면 exit 1, 저장소의 결과 파일이 지금 YAML로 다시 만든 글과 다르면 exit 1("build:massing을 다시 돌리세요").
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildMassing, checkMassing, massingIndexJson, massingJson, massingMetaJson, type ExistingBuilding, type MassingBuilt, type MassingProblem } from './core';
import { existingBuildings, indexFile, massingPaths, massingYamlFiles, metaFile, outFile, readYamlFile, zonesOf } from './io';
import { MassingYamlSchema } from './schema';

export interface RunResult {
  built: MassingBuilt[];
  problems: { project: string; problem: MassingProblem }[];
  /** 쓸 파일(경로 → 글) */
  files: Map<string, string>;
}

/** opts.existing: 지금 건물을 넘겨받는다(테스트 — 큰 동별 건물 파일을 읽지 않게, P35 A-1). 없으면 동별 파일을 읽는다 */
export function runMassing(root: string, fixture = false, opts: { existing?: ExistingBuilding[] } = {}): RunResult {
  const p = massingPaths(root, fixture);
  const ymls = massingYamlFiles(p);
  const zones = zonesOf(p);
  const existing = opts.existing ?? (ymls.length ? existingBuildings(p) : []);
  const built: MassingBuilt[] = [];
  const problems: RunResult['problems'] = [];
  for (const f of ymls) {
    const name = path.basename(f, '.yaml');
    const parsed = MassingYamlSchema.safeParse(readYamlFile(f));
    if (!parsed.success) {
      for (const i of parsed.error.issues) problems.push({ project: name, problem: { level: 'fail', rule: 'schema', message: `${i.path.join('.')}: ${i.message}` } });
      continue;
    }
    const y = parsed.data;
    if (y.project !== name) problems.push({ project: name, problem: { level: 'fail', rule: 'schema', message: `파일 이름(${name})과 project(${y.project})가 달라요` } });
    const ctx = { zone: zones.get(y.project) ?? null, existing };
    let b: MassingBuilt;
    try {
      b = buildMassing(y, ctx);
    } catch (e) {
      problems.push({ project: name, problem: { level: 'fail', rule: 'georef', message: e instanceof Error ? e.message : String(e) } });
      continue;
    }
    built.push(b);
    for (const pr of checkMassing(y, b, ctx)) problems.push({ project: y.project, problem: pr });
  }
  const files = new Map<string, string>();
  files.set(indexFile(p), massingIndexJson(built.map((b) => b.index)));
  for (const b of built) {
    files.set(outFile(p, b.file.project), massingJson(b.file));
    files.set(metaFile(p, b.file.project), massingMetaJson(b.meta));
  }
  return { built, problems, files };
}

function main(): void {
  const argv = process.argv.slice(2);
  const fixture = argv.includes('--fixture');
  const check = argv.includes('--check');
  const root = process.cwd();
  const r = runMassing(root, fixture);
  const fails = r.problems.filter((x) => x.problem.level === 'fail');
  for (const x of r.problems) console.log(`${x.problem.level === 'fail' ? '실패' : '경고'} ${x.project} [${x.problem.rule}] ${x.problem.message}`);
  for (const b of r.built)
    console.log(
      `${b.file.project}: 동 ${b.file.features.length}(탑 ${b.index.tower_count}) · 변환 ${b.meta.transform} · 오차 ${b.meta.rms_m}m · 바닥 면적 비율 ${b.meta.coverage ?? '-'} · 숨길 지금 건물 ${b.file.hide_existing.length} · ${(Buffer.byteLength(massingJson(b.file)) / 1024).toFixed(1)}KB`,
    );
  if (fails.length) {
    console.log(`build:massing: 실패 ${fails.length}건 — ${check ? '검사 실패' : '아무 파일도 쓰지 않았어요'}`);
    process.exit(1);
  }
  if (check) {
    const diff = [...r.files].filter(([f, t]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== t).map(([f]) => path.relative(root, f));
    if (diff.length) {
      console.log(`check:massing: 결과 파일이 기록과 달라요 — npm run build:massing${fixture ? ' -- --fixture' : ''}을 다시 돌리세요: ${diff.join(', ')}`);
      process.exit(1);
    }
    console.log(`check:massing 통과: 모형 ${r.built.length}개(경고 ${r.problems.length}건)`);
    return;
  }
  for (const [f, t] of r.files) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, t);
  }
  console.log(`build:massing: 모형 ${r.built.length}개 · 파일 ${r.files.size}개를 썼어요`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
