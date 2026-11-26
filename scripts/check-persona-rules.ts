/**
 * P53 4-3 `npm run check:persona-rules` — data/rules/persona-rules.yaml 검사(파일을 고치지 않음, verify 단계).
 * 검사 내용은 scripts/personaRules/check.ts. P54: 결과 파일(public/data/persona-rules.json)이 YAML과 같은지도 본다(build:persona-rules가 만듦).
 * P55: data/rules/type-lenses.yaml(유형 칩 설명·경매 안내 카드)도 함께 검사한다(형식·금지어·숫자 없음·도메인·결과 파일 type-lenses.json 동기).
 * 실패하면 문제 목록을 출력하고 exit 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { PERSONA_RULE_IDS } from '../src/domain/purposeView';
import {
  PERSONA_RULES_FILE,
  PERSONA_RULES_OUT,
  TYPE_LENSES_FILE,
  TYPE_LENSES_OUT,
  buildPersonaRulesFile,
  buildTypeLensesFile,
  checkPersonaRules,
  checkTypeLenses,
  lensesNeedReview,
  needsReview,
  personaRulesFileText,
  reviewSentenceCount,
} from './personaRules/check';

export function readPersonaRules(root = process.cwd()): unknown {
  return YAML.parse(fs.readFileSync(path.join(root, ...PERSONA_RULES_FILE), 'utf8'));
}

/** P55 유형 칩 설명 YAML(없으면 null) */
export function readTypeLenses(root = process.cwd()): unknown {
  const f = path.join(root, ...TYPE_LENSES_FILE);
  return fs.existsSync(f) ? YAML.parse(fs.readFileSync(f, 'utf8')) : null;
}

/** 결과 파일이 YAML로 다시 만든 글과 같은가(다르면 문제 한 줄) */
export function outOfSync(raw: unknown, root = process.cwd()): string | null {
  return syncCheck(PERSONA_RULES_OUT, () => buildPersonaRulesFile(raw, PERSONA_RULE_IDS), root);
}
export function lensesOutOfSync(raw: unknown, root = process.cwd()): string | null {
  return syncCheck(TYPE_LENSES_OUT, () => buildTypeLensesFile(raw), root);
}
function syncCheck(outPath: readonly string[], build: () => Parameters<typeof personaRulesFileText>[0], root: string): string | null {
  const out = path.join(root, ...outPath);
  let want: string;
  try {
    want = personaRulesFileText(build());
  } catch {
    return null; // YAML 문제는 check가 따로 적는다
  }
  if (!fs.existsSync(out)) return `${outPath.join('/')}이 없어요(npm run build:persona-rules)`;
  return fs.readFileSync(out, 'utf8') === want ? null : `${outPath.join('/')}이 YAML과 달라요(npm run build:persona-rules)`;
}

function main(): void {
  const raw = readPersonaRules();
  const problems = checkPersonaRules(raw, PERSONA_RULE_IDS);
  const sync = outOfSync(raw);
  if (sync) problems.push(sync);
  const lenses = readTypeLenses();
  if (lenses === null) problems.push(`${TYPE_LENSES_FILE.join('/')}이 없어요`);
  else {
    problems.push(...checkTypeLenses(lenses));
    const ls = lensesOutOfSync(lenses);
    if (ls) problems.push(ls);
  }
  const review = [...needsReview(raw), ...(lenses === null ? [] : lensesNeedReview(lenses))];
  const n = Array.isArray((raw as { rules?: unknown[] })?.rules) ? (raw as { rules: unknown[] }).rules.length : 0;
  const m = Array.isArray((lenses as { lenses?: unknown[] } | null)?.lenses) ? (lenses as { lenses: unknown[] }).lenses.length : 0;
  console.log(`check:persona-rules — ${PERSONA_RULES_FILE.join('/')} 규칙 ${n}개(코드 규칙 ID ${PERSONA_RULE_IDS.length}개) · ${TYPE_LENSES_FILE.join('/')} 항목 ${m}개`);
  console.log(`H-57 확인 전 문장이 있는 규칙: ${review.length ? review.join(', ') : '없음'}`);
  // P56 H-57 확인 대상 문장 수(기본 문장 + 답 조건 문장 + 유형 칩 설명)
  const sc = reviewSentenceCount(raw);
  const lensTexts = lenses === null ? 0 : lensesNeedReview(lenses).length;
  console.log(`H-57 확인 대상 문장: 기본 ${sc.myCase} + 답 조건 ${sc.variants} + 유형 칩 설명 ${lensTexts} = ${sc.myCase + sc.variants + lensTexts}개`);
  if (problems.length) {
    console.log(`문제 ${problems.length}건:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('check:persona-rules 통과');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
