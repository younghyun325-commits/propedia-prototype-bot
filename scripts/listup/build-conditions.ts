/**
 * A04 C `npm run build:listup-conditions` — data-src/listup-conditions.yaml 검사 → src/data/listup/listupConditions.json(앱·엔진·테스트가 읽음, 손으로 고치지 않음).
 * `-- --check`면 쓰지 않고 같은지만(테스트 tests/listup/conditions.test.ts도 같은지 본다). 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import { LISTUP_COND_IDS, type ListupConditionDef, type ListupConditions } from '../../src/engine/listup/types';

export const CONDITIONS_YAML = (root: string) => path.join(root, 'data-src', 'listup-conditions.yaml');
export const CONDITIONS_JSON = (root: string) => path.join(root, 'src', 'data', 'listup', 'listupConditions.json');

const TESTS = ['price_margin', 'lte', 'gte', 'years_since_lte', 'land_permit_outside', 'redevelopment'];
const FROM = ['yaml', 'profile', 'none'];

/** yaml 글 → 조건 정의(문제가 있으면 problems) */
export function parseConditions(text: string): { file: ListupConditions | null; problems: string[] } {
  const problems: string[] = [];
  const raw = YAML.parse(text) as { version?: unknown; conditions?: unknown };
  if (raw?.version !== 1) problems.push('version은 1');
  const list = Array.isArray(raw?.conditions) ? (raw.conditions as Record<string, unknown>[]) : [];
  const out: ListupConditionDef[] = [];
  for (const c of list) {
    const id = String(c.id);
    if (!(LISTUP_COND_IDS as readonly string[]).includes(id)) problems.push(`${id}: 모르는 조건 id`);
    if (!TESTS.includes(String(c.test))) problems.push(`${id}: test 값이 틀려요`);
    if (!FROM.includes(String(c.threshold_from))) problems.push(`${id}: threshold_from 값이 틀려요`);
    if (c.threshold !== null && typeof c.threshold !== 'number') problems.push(`${id}: threshold는 숫자나 null`);
    if (typeof c.default_on !== 'boolean') problems.push(`${id}: default_on은 참/거짓`);
    for (const k of ['label', 'fact', 'unit', 'note'] as const) if (typeof c[k] !== 'string') problems.push(`${id}: ${k}는 글자`);
    if (c.source_chip !== null && typeof c.source_chip !== 'string') problems.push(`${id}: source_chip은 글자나 null`);
    out.push({
      id: id as ListupConditionDef['id'],
      label: String(c.label),
      fact: String(c.fact),
      test: c.test as ListupConditionDef['test'],
      threshold: (c.threshold as number | null) ?? null,
      threshold_from: c.threshold_from as ListupConditionDef['threshold_from'],
      unit: String(c.unit ?? ''),
      source_chip: (c.source_chip as string | null) ?? null,
      default_on: c.default_on as boolean,
      note: String(c.note),
    });
  }
  const ids = out.map((c) => c.id);
  for (const id of LISTUP_COND_IDS) if (!ids.includes(id)) problems.push(`${id}: 조건이 빠졌어요`);
  if (new Set(ids).size !== ids.length) problems.push('조건 id가 겹쳐요');
  return { file: problems.length ? null : { version: 1, conditions: out }, problems };
}

export const conditionsJsonText = (f: ListupConditions): string => `${JSON.stringify(f, null, 2)}\n`;

function main(): number {
  const { file, problems } = parseConditions(fs.readFileSync(CONDITIONS_YAML(ROOT), 'utf8'));
  if (!file) {
    for (const p of problems) console.error(`build:listup-conditions 실패: ${p}`);
    return 1;
  }
  const text = conditionsJsonText(file);
  const out = CONDITIONS_JSON(ROOT);
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
  if (process.argv.includes('--check')) {
    if (cur !== text) {
      console.error('build:listup-conditions: listupConditions.json이 yaml과 달라요 — npm run build:listup-conditions');
      return 1;
    }
    console.log('build:listup-conditions: 같아요');
    return 0;
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  console.log(`build:listup-conditions: 조건 ${file.conditions.length}개 → ${path.relative(ROOT, out)}`);
  return 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) process.exitCode = main();
