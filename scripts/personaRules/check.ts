/**
 * P53 4-3 data/rules/persona-rules.yaml 검사(순수 — 테스트·CLI·check:release·build:persona-rules가 같이 쓴다). 파일을 고치지 않는다.
 *
 * 검사: ① YAML 모양(version·purposes·rules, 칸 이름 — 스키마는 src/data/personaRules.ts) ② id가 코드 규칙 ID(PERSONA_RULE_IDS)와 1:1(빠짐·남음·겹침 없음)
 *   ③ order 키는 목적 3종만, 값은 1부터의 정수, 같은 목적 안에서 겹치지 않음 ④ my_case 키는 목적 3종만, 문장 금지어(forbiddenInPurpose)
 *   ⑤ verified: true면 checked_on이 날짜(YYYY-MM-DD)이고 sources가 1개 이상.
 *   P54: ⑥ my_case 문장에 숫자(세율·기간·금액·비율) 없음(D182, numbersIn) ⑦ sources 링크는 허용 도메인(SOURCE_DOMAINS)만, found_on은 날짜 또는 null.
 *   P56: ⑧ my_case_variants 형식·조건 키와 값(D194 표)·겹침·문장 금지어와 숫자(집 세는 말 허용 목록 HOUSE_COUNT_WORDS).
 * H-57(미리보기 막음): my_case가 비어 있지 않은데 verified: false인 규칙이 하나라도 있으면 막는다(needsReview).
 */
import { SET_PURPOSES } from '../../src/domain/purpose';
import { forbiddenInPurpose } from '../../src/lib/wording';
import { PersonaRulesFileSchema, PersonaRulesSchema, numbersIn, sourceDomainOk, type PersonaRulesFile } from '../../src/data/personaRules';
import { factValuesOf, questionOf, variantsOverlap, type VariantWhen } from '../../src/domain/purposeAnswers';
import { TYPE_LENS_TEXT_IDS, TypeLensesFileSchema, TypeLensesSchema, lensSourceOk, type TypeLensesFile } from '../../src/data/typeLenses';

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
    // ⑧ P56 D196 my_case_variants
    out.push(...checkVariants(r.id, r.my_case_variants));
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

/**
 * P56 3-2 집을 세는 말 허용 목록: 숫자 검사(numbersIn) 전에 지운다(세율·기간·금액·비율이 아님).
 * "3채 이상"은 선택지 표시용이라 목록에 있지만 variants 문장 안에서는 쓰지 않는다(따로 막음).
 */
export const HOUSE_COUNT_WORDS = ['한 채', '두 채', '여러 채', '3채 이상'] as const;
const OPTION_ONLY_WORDS = ['3채 이상'] as const;

/** 집 세는 말을 뺀 뒤 남는 숫자 */
export function numbersOutsideHouseCount(text: string): string[] {
  let t = text;
  for (const w of HOUSE_COUNT_WORDS) t = t.split(w).join(' ');
  return numbersIn(t);
}

/** ⑧ variants: 목적 키 3종, 조건 키·값은 D194 표(domain/purposeAnswers) 안, 키는 그 목적의 질문, 같은 규칙·목적 안 조건 겹침 없음, 문장 금지어·숫자 없음 */
export function checkVariants(id: string, variants: PersonaRules['rules'][number]['my_case_variants']): string[] {
  const out: string[] = [];
  for (const [p, list] of Object.entries(variants ?? {})) {
    if (!PURPOSE_SET.has(p)) {
      out.push(`${id}: my_case_variants 키 "${p}"는 목적 3종이 아니에요`);
      continue;
    }
    list.forEach((v, i) => {
      const at = `${id}: my_case_variants.${p}[${i}]`;
      const keys = Object.keys(v.when);
      if (!keys.length) out.push(`${at} 조건이 비었어요`);
      for (const k of keys) {
        const q = questionOf(k);
        if (!q) {
          out.push(`${at} 조건 키 "${k}"는 질문 목록(D194)에 없어요`);
          continue;
        }
        if (q.purpose !== p) out.push(`${at} 조건 키 "${k}"는 ${p} 목적의 질문이 아니에요`);
        const vals = typeof v.when[k] === 'string' ? [v.when[k] as string] : (v.when[k] as string[]);
        const okVals = factValuesOf(q.key);
        for (const x of vals) if (!okVals.includes(x)) out.push(`${at} 조건 ${k} = "${x}"는 답 목록(${okVals.join('·')})에 없어요`);
      }
      const bad = forbiddenInPurpose(v.text);
      if (bad.length) out.push(`${at} 쓰면 안 되는 말(${bad.join(', ')})`);
      const nums = numbersOutsideHouseCount(v.text);
      if (nums.length) out.push(`${at} 숫자를 쓰지 않아요(${nums.join(', ')})`);
      for (const w of OPTION_ONLY_WORDS) if (v.text.includes(w)) out.push(`${at} "${w}"는 선택지에만 써요`);
    });
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++)
        if (variantsOverlap(list[i]!.when as VariantWhen, list[j]!.when as VariantWhen)) out.push(`${id}: my_case_variants.${p}[${i}]와 [${j}] 조건이 겹쳐요`);
  }
  return out;
}

/** H-57: 문장(my_case 또는 variants)이 있는데 확인 전(verified false)인 규칙 id. 비면 미리보기를 막지 않는다 */
export function needsReview(raw: unknown): string[] {
  const parsed = PersonaRulesSchema.safeParse(raw);
  if (!parsed.success) return ['(형식 오류)'];
  return parsed.data.rules
    .filter((r) => (Object.keys(r.my_case).length > 0 || Object.values(r.my_case_variants ?? {}).some((l) => l.length > 0)) && !r.verified)
    .map((r) => r.id);
}

/** H-57 확인 대상 문장 수(기본 my_case 문장 + variants 문장) — GATES·HUMAN_TODO·보고 */
export function reviewSentenceCount(raw: unknown): { myCase: number; variants: number } {
  const parsed = PersonaRulesSchema.safeParse(raw);
  if (!parsed.success) return { myCase: 0, variants: 0 };
  let myCase = 0;
  let variants = 0;
  for (const r of parsed.data.rules) {
    if (r.verified) continue;
    myCase += Object.values(r.my_case).filter((v) => typeof v === 'string' && v.trim()).length;
    variants += Object.values(r.my_case_variants ?? {}).reduce((n, l) => n + l.length, 0);
  }
  return { myCase, variants };
}

/** 검사를 통과한 YAML → 앱·MCP가 읽는 결과 파일(public/data/persona-rules.json). 틀리면 문제를 모두 적은 오류 */
export function buildPersonaRulesFile(raw: unknown, codeIds: readonly string[]): PersonaRulesFile {
  const problems = checkPersonaRules(raw, codeIds);
  if (problems.length) throw new Error(`persona-rules.yaml 문제 ${problems.length}건\n- ${problems.join('\n- ')}`);
  const doc = PersonaRulesSchema.parse(raw);
  return PersonaRulesFileSchema.parse({
    source: 'data/rules/persona-rules.yaml',
    version: 1,
    rules: doc.rules.map((r) => ({
      id: r.id,
      order: r.order,
      my_case: r.my_case,
      ...(r.my_case_variants && Object.keys(r.my_case_variants).length ? { my_case_variants: r.my_case_variants } : {}),
      sources: r.sources,
      verified: r.verified,
      checked_on: r.checked_on,
    })),
  });
}

/** 결과 파일 글(같은 입력이면 같은 글 — 실행 시각 없음) */
export const personaRulesFileText = (f: PersonaRulesFile | TypeLensesFile): string => `${JSON.stringify(f, null, 2)}\n`;

// ── P55 D189 data/rules/type-lenses.yaml(유형 칩 설명·경매 안내 카드) ─────────────────

export const TYPE_LENSES_FILE = ['data', 'rules', 'type-lenses.yaml'] as const;
export const TYPE_LENSES_OUT = ['public', 'data', 'type-lenses.json'] as const;

/** 문제 목록(비면 통과): 형식, id = 칩 3개 + auction_card(빠짐·남음·겹침), 문장 금지어·숫자 없음, 출처 도메인, verified 조건 */
export function checkTypeLenses(raw: unknown): string[] {
  const parsed = TypeLensesSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => `type-lenses 형식: ${i.path.join('.') || '(전체)'} — ${i.message}`);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const l of parsed.data.lenses) {
    if (seen.has(l.id)) out.push(`type-lenses id 겹침: ${l.id}`);
    seen.add(l.id);
    const bad = forbiddenInPurpose(l.text);
    if (bad.length) out.push(`type-lenses ${l.id}: 쓰면 안 되는 말(${bad.join(', ')})`);
    const nums = numbersIn(l.text);
    if (nums.length) out.push(`type-lenses ${l.id}: 숫자를 쓰지 않아요(${nums.join(', ')})`);
    for (const s of l.sources) if (!lensSourceOk(l.id, s.url)) out.push(`type-lenses ${l.id}: sources 링크가 허용 도메인 밖이에요(${s.url})`);
    if (l.verified) {
      if (!l.checked_on || !Day.test(l.checked_on)) out.push(`type-lenses ${l.id}: verified true면 checked_on이 날짜(YYYY-MM-DD)여야 해요`);
      if (l.sources.length === 0) out.push(`type-lenses ${l.id}: verified true면 sources가 1개 이상이어야 해요`);
    } else if (l.checked_on !== null && !Day.test(l.checked_on)) out.push(`type-lenses ${l.id}: checked_on은 날짜 또는 null이에요`);
  }
  for (const id of TYPE_LENS_TEXT_IDS) if (!seen.has(id)) out.push(`type-lenses 빠진 항목: ${id}`);
  for (const id of seen) if (!(TYPE_LENS_TEXT_IDS as readonly string[]).includes(id)) out.push(`type-lenses 남는 항목: ${id}`);
  return out;
}

/** H-57: 문장이 있는데 확인 전인 유형 칩 설명 id */
export function lensesNeedReview(raw: unknown): string[] {
  const parsed = TypeLensesSchema.safeParse(raw);
  if (!parsed.success) return ['(type-lenses 형식 오류)'];
  return parsed.data.lenses.filter((l) => l.text.trim() && !l.verified).map((l) => `type-lenses:${l.id}`);
}

export function buildTypeLensesFile(raw: unknown): TypeLensesFile {
  const problems = checkTypeLenses(raw);
  if (problems.length) throw new Error(`type-lenses.yaml 문제 ${problems.length}건\n- ${problems.join('\n- ')}`);
  const doc = TypeLensesSchema.parse(raw);
  return TypeLensesFileSchema.parse({ source: 'data/rules/type-lenses.yaml', version: 1, lenses: doc.lenses });
}
