/**
 * P53 4-3 `npm run check:persona-rules` — data/rules/persona-rules.yaml 검사(파일을 고치지 않음, verify 단계).
 * 검사 내용은 scripts/personaRules/check.ts. P54: 결과 파일(public/data/persona-rules.json)이 YAML과 같은지도 본다(build:persona-rules가 만듦).
 * 실패하면 문제 목록을 출력하고 exit 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { PERSONA_RULE_IDS } from '../src/domain/purposeView';
import { PERSONA_RULES_FILE, PERSONA_RULES_OUT, buildPersonaRulesFile, checkPersonaRules, needsReview, personaRulesFileText } from './personaRules/check';

export function readPersonaRules(root = process.cwd()): unknown {
  return YAML.parse(fs.readFileSync(path.join(root, ...PERSONA_RULES_FILE), 'utf8'));
}

/** 결과 파일이 YAML로 다시 만든 글과 같은가(다르면 문제 한 줄) */
export function outOfSync(raw: unknown, root = process.cwd()): string | null {
  const out = path.join(root, ...PERSONA_RULES_OUT);
  let want: string;
  try {
    want = personaRulesFileText(buildPersonaRulesFile(raw, PERSONA_RULE_IDS));
  } catch {
    return null; // YAML 문제는 checkPersonaRules가 따로 적는다
  }
  if (!fs.existsSync(out)) return `${PERSONA_RULES_OUT.join('/')}이 없어요(npm run build:persona-rules)`;
  return fs.readFileSync(out, 'utf8') === want ? null : `${PERSONA_RULES_OUT.join('/')}이 YAML과 달라요(npm run build:persona-rules)`;
}

function main(): void {
  const raw = readPersonaRules();
  const problems = checkPersonaRules(raw, PERSONA_RULE_IDS);
  const sync = outOfSync(raw);
  if (sync) problems.push(sync);
  const review = needsReview(raw);
  const n = Array.isArray((raw as { rules?: unknown[] })?.rules) ? (raw as { rules: unknown[] }).rules.length : 0;
  console.log(`check:persona-rules — ${PERSONA_RULES_FILE.join('/')} 규칙 ${n}개(코드 규칙 ID ${PERSONA_RULE_IDS.length}개)`);
  console.log(`H-57 확인 전 문장이 있는 규칙: ${review.length ? review.join(', ') : '없음'}`);
  if (problems.length) {
    console.log(`문제 ${problems.length}건:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('check:persona-rules 통과');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
