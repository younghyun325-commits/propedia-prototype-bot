/**
 * P54 목적별 규칙 자료(data/rules/persona-rules.yaml → npm run build:persona-rules → public/data/persona-rules.json) 형식.
 * 스크립트(검사·빌드)·앱(단지 카드 "나에게 중요한 것")·MCP(get_complex purpose_view)가 같은 스키마를 쓴다.
 *
 * - order: 목적별 보여 주는 순서(1부터, D181). 없으면 그 목적에서는 보이지 않는다.
 * - my_case: 목적별 "내 조건에서는 →" 문장(D182 — 세율·기간·금액·비율 숫자 없음). 없으면 기존 카드 설명만.
 * - sources: 공식 기관 페이지(허용 도메인 SOURCE_DOMAINS). 웹 검색으로 찾았으면 found_on에 그 날, 저장소에 있던 링크면 null.
 * - verified·checked_on: 사람이 원문과 맞춰 본 뒤에만 바꾼다(관문 H-57, 영현 님 몫).
 */
import { z } from 'zod';

/** P54 3-3 sources에 쓸 수 있는 공식 기관 도메인(그 하위 도메인 포함) */
export const SOURCE_DOMAINS = ['law.go.kr', 'molit.go.kr', 'seoul.go.kr', 'gangnam.go.kr', 'mois.go.kr', 'wetax.go.kr', 'nts.go.kr', 'fsc.go.kr'] as const;

/** 링크의 호스트가 허용 도메인(또는 그 하위 도메인)인가 */
export function sourceDomainOk(url: string): boolean {
  let host: string;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    host = u.hostname.toLowerCase();
  } catch {
    return false;
  }
  return SOURCE_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

/**
 * P54 D182 문장 속 숫자(세율·기간·금액·비율) 찾기: 아라비아 숫자, 퍼센트 기호, 한자어 수사 + 단위(삼년·오십퍼센트·이억 원…),
 * 고유어 수사 + 기간(두 해·세 달). 집을 세는 말("두 채")은 기간·금액·비율이 아니라 잡지 않는다(지시 3-1 문장에 있음).
 */
const NUMBER_PATTERNS: readonly RegExp[] = [
  /[0-9０-９]+/g,
  /[%％]/g,
  /[일이삼사오육칠팔구십백천만억]+\s*(?:년|개월|퍼센트|프로|억|만\s*원|배|할|분의)/g,
  /(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:해|달)(?![가-힣])/g,
];
export function numbersIn(text: string): string[] {
  const out: string[] = [];
  for (const re of NUMBER_PATTERNS) for (const m of text.matchAll(re)) out.push(m[0]);
  return out;
}

const Day = /^\d{4}-\d{2}-\d{2}$/;

export const PersonaSourceSchema = z.strictObject({
  url: z.string().min(1),
  title: z.string().min(1),
  /** 웹 검색으로 찾은 날(YYYY-MM-DD). 저장소에 이미 있던 링크면 null */
  found_on: z.string().regex(Day).nullable(),
});
export type PersonaSource = z.infer<typeof PersonaSourceSchema>;

/**
 * P56 D196 답에 따라 바뀌는 문장: 목적 → [{ when: {질문 키: 값 | [값…]}, text }]. 조건이 맞는 첫 항목을 쓴다(domain/purposeAnswers pickVariant).
 * 키·값 목록은 domain/purposeAnswers(D194 표) — 검사 스크립트가 확인한다.
 */
export const MyCaseVariantSchema = z.strictObject({
  when: z.record(z.string(), z.union([z.string(), z.array(z.string()).min(1)])),
  text: z.string().min(1),
});
export type MyCaseVariantRaw = z.infer<typeof MyCaseVariantSchema>;

export const PersonaRuleSchema = z.strictObject({
  id: z.string().min(1),
  order: z.record(z.string(), z.unknown()),
  my_case: z.record(z.string(), z.unknown()),
  my_case_variants: z.record(z.string(), z.array(MyCaseVariantSchema)).optional(),
  sources: z.array(PersonaSourceSchema),
  verified: z.boolean(),
  checked_on: z.string().nullable(),
});
export type PersonaRuleRaw = z.infer<typeof PersonaRuleSchema>;

/** YAML 원본 모양 */
export const PersonaRulesSchema = z.strictObject({
  version: z.literal(1),
  purposes: z.array(z.string()),
  rules: z.array(PersonaRuleSchema),
});
export type PersonaRulesYaml = z.infer<typeof PersonaRulesSchema>;

/** 앱·MCP가 읽는 결과 파일(public/data/persona-rules.json) — 검사를 통과한 값만 */
export const PersonaRulesFileSchema = z.strictObject({
  source: z.literal('data/rules/persona-rules.yaml'),
  version: z.literal(1),
  rules: z.array(
    z.strictObject({
      id: z.string(),
      order: z.record(z.string(), z.number().int().positive()),
      my_case: z.record(z.string(), z.string()),
      /** P56 목적별 답 조건 문장(없으면 키 없음) */
      my_case_variants: z.record(z.string(), z.array(MyCaseVariantSchema)).optional(),
      sources: z.array(PersonaSourceSchema),
      verified: z.boolean(),
      checked_on: z.string().nullable(),
    }),
  ),
});
export type PersonaRulesFile = z.infer<typeof PersonaRulesFileSchema>;
export type PersonaRule = PersonaRulesFile['rules'][number];
