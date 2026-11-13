/**
 * data-src/rules.yaml → 검증 → public/data/rules.json
 * 실행: npm run build:rules  (predev·prebuild에서 자동 실행)
 * 실패하면 몇 번째 행의 어느 필드가 왜 틀렸는지 한국어로 출력하고 exit code 1로 끝낸다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import type { z } from 'zod';
import { RuleRowBaseSchema, crossCheckRow, type Rule, type RulesFile } from '../src/data/types';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RULES_YAML_PATH = path.join(ROOT, 'data-src', 'rules.yaml');
export const RULES_JSON_PATH = path.join(ROOT, 'public', 'data', 'rules.json');

export type ValidationResult = { ok: true; rules: Rule[] } | { ok: false; errors: string[] };

function describeIssue(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.input === undefined) return '필수 필드가 없습니다';
      return /[가-힣]/.test(issue.message)
        ? `${issue.message} (지금 값: ${JSON.stringify(issue.input)})`
        : `형식이 틀렸습니다 (기대: ${issue.expected}, 지금 값: ${JSON.stringify(issue.input)})`;
    case 'unrecognized_keys':
      return `알 수 없는 필드가 있습니다: ${issue.keys.join(', ')}`;
    default:
      return issue.message;
  }
}

function rowName(row: unknown, index: number): string {
  const key =
    row && typeof row === 'object' && 'rule_key' in row && typeof row.rule_key === 'string'
      ? ` (${row.rule_key})`
      : '';
  return `${index + 1}번째 행${key}`;
}

/** YAML을 파싱한 결과(행 배열)를 검증한다. 파일 입출력 없음. */
export function validateRules(raw: unknown): ValidationResult {
  if (!Array.isArray(raw)) {
    return { ok: false, errors: ['rules.yaml 최상위는 행 목록(- rule_key: ...)이어야 합니다'] };
  }
  const errors: string[] = [];
  const rules: Rule[] = [];

  const fieldName = (p: readonly PropertyKey[]) =>
    p.length ? p.map(String).join('.') : '(행 전체)';

  // 한 행에 타입 오류가 있어도 교차 검사(날짜 순서, verified+null, value↔unit·bands 정렬)와
  // 중복 검사는 끝까지 돌린다. 형식이 틀려 검사할 수 없는 필드만 건너뛴다.
  raw.forEach((row, i) => {
    // reportInput: 틀린 값을 오류 안내에 보여 주고, "없음"과 "형식 틀림"을 구분하기 위해
    const parsed = RuleRowBaseSchema.safeParse(row, { reportInput: true });
    const cross = crossCheckRow(row);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(
          `${rowName(row, i)}의 '${fieldName(issue.path)}' 필드: ${describeIssue(issue)}`,
        );
      }
    }
    for (const issue of cross) {
      errors.push(`${rowName(row, i)}의 '${fieldName(issue.path)}' 필드: ${issue.message}`);
    }
    if (parsed.success && cross.length === 0) rules.push(parsed.data as unknown as Rule);
  });

  // (rule_key, version) 중복
  const seen = new Map<string, number>();
  raw.forEach((row, i) => {
    if (!row || typeof row !== 'object') return;
    const r = row as { rule_key?: unknown; version?: unknown };
    if (typeof r.rule_key !== 'string' || typeof r.version !== 'number') return;
    const id = `${r.rule_key}@${r.version}`;
    const first = seen.get(id);
    if (first !== undefined) {
      errors.push(
        `${rowName(row, i)}의 'rule_key' 필드: (rule_key, version) = (${r.rule_key}, ${r.version})이 ${first + 1}번째 행과 중복됩니다`,
      );
    } else {
      seen.set(id, i);
    }
  });

  return errors.length ? { ok: false, errors } : { ok: true, rules };
}

export function sortRules(rules: Rule[]): Rule[] {
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...rules].sort(
    (a, b) => cmp(a.category, b.category) || cmp(a.rule_key, b.rule_key) || a.version - b.version,
  );
}

export function parseRulesYaml(text: string): ValidationResult {
  let raw: unknown;
  try {
    raw = parseYaml(text);
  } catch (e) {
    return { ok: false, errors: [`YAML 문법 오류: ${(e as Error).message}`] };
  }
  return validateRules(raw);
}

export function toRulesFile(rules: Rule[], generatedAt: string): RulesFile {
  const sorted = sortRules(rules);
  return {
    generated_at: generatedAt,
    rule_count: sorted.length,
    unverified_count: sorted.filter((r) => !r.verified).length,
    rules: sorted,
  };
}

function main(): void {
  const text = fs.readFileSync(RULES_YAML_PATH, 'utf8');
  const result = parseRulesYaml(text);
  if (!result.ok) {
    console.error(`rules.yaml 검증 실패 (${result.errors.length}건)`);
    for (const e of result.errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  // 룰 내용이 그대로면 generated_at을 유지해 불필요한 diff를 만들지 않는다.
  let generatedAt = new Date().toISOString();
  if (fs.existsSync(RULES_JSON_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(RULES_JSON_PATH, 'utf8')) as RulesFile;
      const same = JSON.stringify(prev.rules) === JSON.stringify(sortRules(result.rules));
      if (same && typeof prev.generated_at === 'string') generatedAt = prev.generated_at;
    } catch {
      // 이전 파일이 깨졌으면 새로 쓴다.
    }
  }

  const out = toRulesFile(result.rules, generatedAt);
  fs.mkdirSync(path.dirname(RULES_JSON_PATH), { recursive: true });
  fs.writeFileSync(RULES_JSON_PATH, JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log(
    `rules.json 생성: ${out.rule_count}개 규칙 (확인 전 ${out.unverified_count}개) → ${path.relative(ROOT, RULES_JSON_PATH)}`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
