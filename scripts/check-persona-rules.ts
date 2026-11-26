/**
 * P53 4-3 `npm run check:persona-rules` — data/rules/persona-rules.yaml 검사(파일을 고치지 않음, verify 단계).
 * 검사 내용은 scripts/personaRules/check.ts. 실패하면 문제 목록을 출력하고 exit 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { PROS_CONS_RULE_IDS } from '../src/domain/prosConsRules';
import { PERSONA_RULES_FILE, checkPersonaRules, needsReview } from './personaRules/check';

export function readPersonaRules(root = process.cwd()): unknown {
  return YAML.parse(fs.readFileSync(path.join(root, ...PERSONA_RULES_FILE), 'utf8'));
}

function main(): void {
  const raw = readPersonaRules();
  const problems = checkPersonaRules(raw, PROS_CONS_RULE_IDS);
  const review = needsReview(raw);
  const n = Array.isArray((raw as { rules?: unknown[] })?.rules) ? (raw as { rules: unknown[] }).rules.length : 0;
  console.log(`check:persona-rules — ${PERSONA_RULES_FILE.join('/')} 규칙 ${n}개(코드 규칙 ID ${PROS_CONS_RULE_IDS.length}개)`);
  console.log(`H-57 확인 전 문장이 있는 규칙: ${review.length ? review.join(', ') : '없음'}`);
  if (problems.length) {
    console.log(`문제 ${problems.length}건:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('check:persona-rules 통과');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
