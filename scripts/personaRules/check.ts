/**
 * P53 4-3 data/rules/persona-rules.yaml 검사(순수 — 테스트·CLI·check:release·build:persona-rules가 같이 쓴다). 파일을 고치지 않는다.
 *
 * 검사: ① YAML 모양(version·purposes·rules, 칸 이름 — 스키마는 src/data/personaRules.ts) ② id가 코드 규칙 ID(PERSONA_RULE_IDS)와 1:1(빠짐·남음·겹침 없음)
 *   ③ order 키는 목적 3종만, 값은 1부터의 정수, 같은 목적 안에서 겹치지 않음 ④ my_case 키는 목적 3종만, 문장 금지어(forbiddenInPurpose)
 *   ⑤ verified: true면 checked_on이 날짜(YYYY-MM-DD)이고 sources가 1개 이상.
 *   P54: ⑥ my_case 문장에 숫자(세율·기간·금액·비율) 없음(D182, numbersIn) ⑦ sources 링크는 허용 도메인(SOURCE_DOMAINS)만, found_on은 날짜 또는 null.
 * H-57(미리보기 막음): my_case가 비어 있지 않은데 verified: false인 규칙이 하나라도 있으면 막는다(needsReview).
 */
import { SET_PURPOSES } from '../../src/domain/purpose';
import { forbiddenInPurpose } from '../../src/lib/wording';
import { PersonaRulesFileSchema, PersonaRulesSchema, numbersIn, sourceDomainOk, type PersonaRulesFile } from '../../src/data/personaRules';

export { PersonaRulesSchema };
export type PersonaRules = import('../../src/data/personaRules').PersonaRulesYaml;

export const PERSONA_RULES_FILE = ['data', 'rules', 'persona-rules.yaml'] as const;
export const PERSONA_RULES_OUT = ['public', 'data', 'persona-rules.json'] as const;

const Day = /^\d{4}-\d{2}-\d{2}$/;
const PURPOSE_SET = new Set<string>(SET_PURPOSES);

/** 문제 목록(비면 통과) */
export function checkPersonaRules(raw: unknown, codeIds: readonly string[]): string[] {
  const parsed = PersonaRulesSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => `형식: ${i.path.join('.') || '(전체)'} — ${i.message}`);
  const doc = parsed.data;
  const out: string[] = [];
  if (doc.purposes.length !== SET_PURPOSES.length || doc.purposes.some((p) => !PURPOSE_SET.has(p)) || new Set(doc.purposes).size !== doc.purposes.length)
    out.push(`purposes는 ${SET_PURPOSES.join('·')} 세 개여야 해요`);
  const ids = doc.rules.map((r) => r.id);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) out.push(`id 겹침: ${id}`);
    seen.add(id);
  }
  for (const id of codeIds) if (!seen.has(id)) out.push(`빠진 규칙: ${id}(코드에는 있음)`);
  for (const id of seen) if (!codeIds.includes(id)) out.push(`남는 규칙: ${id}(코드에 없음)`);
  // ③ order: 목적별 값 겹침 검사
  const used = new Map<string, Map<number, string>>();
  for (const r of doc.rules) {
    for (const [k, v] of Object.entries(r.order)) {
      if (!PURPOSE_SET.has(k)) {
        out.push(`${r.id}: order 키 "${k}"는 목적 3종이 아니에요`);
        continue;
      }
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
        out.push(`${r.id}: order.${k}는 1부터의 정수여야 해요`);
        continue;
      }
      const m = used.get(k) ?? new Map<number, string>();
      const prev = m.get(v);
      if (prev) out.push(`order.${k} = ${v}가 겹쳐요(${prev}, ${r.id})`);
      m.set(v, r.id);
      used.set(k, m);
    }
    // ④ my_case
    for (const [k, v] of Object.entries(r.my_case)) {
      if (!PURPOSE_SET.has(k)) out.push(`${r.id}: my_case 키 "${k}"는 목적 3종이 아니에요`);
      if (typeof v !== 'string' || !v.trim()) {
        out.push(`${r.id}: my_case.${k}는 비어 있지 않은 문장이어야 해요`);
        continue;
      }
      const bad = forbiddenInPurpose(v);
      if (bad.length) out.push(`${r.id}: my_case.${k}에 쓰면 안 되는 말(${bad.join(', ')})`);
      // ⑥ P54 D182 숫자 없음
      const nums = numbersIn(v);
      if (nums.length) out.push(`${r.id}: my_case.${k}에 숫자를 쓰지 않아요(${nums.join(', ')})`);
    }
    // ⑦ P54 3-3 출처 도메인
    for (const s of r.sources) if (!sourceDomainOk(s.url)) out.push(`${r.id}: sources 링크가 허용 도메인 밖이에요(${s.url})`);
    // ⑤ verified
    if (r.verified) {
      if (!r.checked_on || !Day.test(r.checked_on)) out.push(`${r.id}: verified true면 checked_on이 날짜(YYYY-MM-DD)여야 해요`);
      if (r.sources.length === 0) out.push(`${r.id}: verified true면 sources가 1개 이상이어야 해요`);
    } else if (r.checked_on !== null && !Day.test(r.checked_on)) out.push(`${r.id}: checked_on은 날짜 또는 null이에요`);
  }
  return out;
}

/** H-57: 문장(my_case)이 있는데 확인 전(verified false)인 규칙 id. 비면 미리보기를 막지 않는다 */
export function needsReview(raw: unknown): string[] {
  const parsed = PersonaRulesSchema.safeParse(raw);
  if (!parsed.success) return ['(형식 오류)'];
  return parsed.data.rules.filter((r) => Object.keys(r.my_case).length > 0 && !r.verified).map((r) => r.id);
}

/** 검사를 통과한 YAML → 앱·MCP가 읽는 결과 파일(public/data/persona-rules.json). 틀리면 문제를 모두 적은 오류 */
export function buildPersonaRulesFile(raw: unknown, codeIds: readonly string[]): PersonaRulesFile {
  const problems = checkPersonaRules(raw, codeIds);
  if (problems.length) throw new Error(`persona-rules.yaml 문제 ${problems.length}건\n- ${problems.join('\n- ')}`);
  const doc = PersonaRulesSchema.parse(raw);
  return PersonaRulesFileSchema.parse({
    source: 'data/rules/persona-rules.yaml',
    version: 1,
    rules: doc.rules.map((r) => ({ id: r.id, order: r.order, my_case: r.my_case, sources: r.sources, verified: r.verified, checked_on: r.checked_on })),
  });
}

/** 결과 파일 글(같은 입력이면 같은 글 — 실행 시각 없음) */
export const personaRulesFileText = (f: PersonaRulesFile): string => `${JSON.stringify(f, null, 2)}\n`;
