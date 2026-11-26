/**
 * P54 data/rules/persona-rules.yaml 검사 → public/data/persona-rules.json(앱 단지 카드 "나에게 중요한 것"·MCP get_complex purpose_view가 읽음).
 * 네트워크 없음·실행 시각 없음(같은 입력이면 같은 파일). predev·prebuild에서 자동. 검사에 걸리면 한국어 오류 + exit 1(기존 파일 그대로).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PERSONA_RULE_IDS } from '../src/domain/purposeView';
import { readPersonaRules } from './check-persona-rules';
import { PERSONA_RULES_OUT, buildPersonaRulesFile, needsReview, personaRulesFileText } from './personaRules/check';

function main(): void {
  const raw = readPersonaRules();
  const file = buildPersonaRulesFile(raw, PERSONA_RULE_IDS);
  const out = path.join(process.cwd(), ...PERSONA_RULES_OUT);
  const text = personaRulesFileText(file);
  // 내용이 같으면 쓰지 않는다(dev·build마다 git 변경이 생기지 않게)
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== text) fs.writeFileSync(out, text);
  process.stdout.write(`build:persona-rules: 규칙 ${file.rules.length}개(확인 전 문장 ${needsReview(raw).length}개)\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
