/**
 * A06 `npm run build:explain` — 설명 문장 자료 한 파일(src/data/explain/explainSpec.json, 앱·가드·테스트가 읽음 — 손으로 고치지 않음).
 *  - factIds: data-src/fact-ids.yaml의 id 틀 → 정규식 원문(가드가 브라우저에서 파일 없이 '모르는 사실 id'를 가린다)
 *  - banned: data-src/explain-banned.yaml(순위·걸어서 표현)
 *  - templates: data-src/explain-templates.yaml(A06-2 문장 틀 — 파일이 없으면 빈 목록)
 * `-- --check`면 쓰지 않고 같은지만. 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import { patternOf, readFactIdDefs } from '../complexes/factIds';
import { parseTemplates } from './templates';
import type { ExplainSpec } from '../../src/engine/explain/spec';

export const SPEC_JSON = (root: string) => path.join(root, 'src', 'data', 'explain', 'explainSpec.json');

export function buildExplainSpec(root: string): { spec: ExplainSpec; problems: string[] } {
  const problems: string[] = [];
  const factIds = readFactIdDefs(root).map((d) => ({ id: d.id, unit: d.unit, money: d.money, re: patternOf(d.id).source }));
  const banned = YAML.parse(fs.readFileSync(path.join(root, 'data-src', 'explain-banned.yaml'), 'utf8')) as { version: number; order_words: string[]; walk: string[]; walk_patterns?: string[] };
  if (banned.version !== 1) problems.push('explain-banned.yaml: version은 1');
  for (const p of banned.walk_patterns ?? [])
    try {
      new RegExp(p);
    } catch {
      problems.push(`explain-banned.yaml: 정규식이 틀려요 ${p}`);
    }
  const tPath = path.join(root, 'data-src', 'explain-templates.yaml');
  const t = fs.existsSync(tPath) ? parseTemplates(fs.readFileSync(tPath, 'utf8'), factIds.map((f) => new RegExp(f.re))) : { templates: [], problems: [] };
  problems.push(...t.problems);
  return {
    spec: { version: 1, factIds, banned: { orderWords: banned.order_words ?? [], walk: banned.walk ?? [], walkPatterns: banned.walk_patterns ?? [] }, templates: t.templates },
    problems,
  };
}

export const specText = (spec: ExplainSpec) => `${JSON.stringify(spec, null, 2)}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { spec, problems } = buildExplainSpec(ROOT);
  if (problems.length) {
    console.error(`build:explain 실패(${problems.length}건):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  const out = SPEC_JSON(ROOT);
  const text = specText(spec);
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === text;
    if (!same) {
      console.error('build:explain --check 실패: src/data/explain/explainSpec.json이 원본과 달라요(npm run build:explain)');
      process.exit(1);
    }
    console.log(`build:explain --check 통과(사실 id 틀 ${spec.factIds.length}개 · 문장 틀 ${spec.templates.length}개)`);
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text);
    console.log(`build:explain → ${path.relative(ROOT, out)} (사실 id 틀 ${spec.factIds.length}개 · 문장 틀 ${spec.templates.length}개)`);
  }
}
