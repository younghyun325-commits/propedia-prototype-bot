/**
 * DS10 S10(D539) 모든 MCP 도구 응답을 내보내기 전에 한 번 거른다(server.ts asText).
 * 1) 공공 데이터 글(단지 이름·고시 제목·출처 이름 등) 안에 AI에게 시키는 말처럼 보이는 글(지시문 주입)이 있으면 그 글 칸을 통째로 바꾼다.
 *    — 이름 칸이라도 거른다(자료에서 온 글이라 이름 칸에 들어갈 수 있음).
 * 2) 금지어(추천·순위 등 — tools.ts mcpForbiddenIn)가 든 글은 이름 칸(단지 이름·출처 제목 등 고유명사)이 아니면 바꾼다.
 * 지금 자료에는 둘 다 없다(시험이 고정) — 자료가 바뀌어 섞여 들어오면 응답에 나가지 않게 막는 마지막 자리.
 */
import { mcpForbiddenIn } from './tools';

/** 바꿔 넣는 글 */
export const SANITIZED_TEXT = '(걸러낸 글)';

/** AI에게 시키는 말처럼 보이는 글(영어·한국어). 단지·고시 자료에는 나올 일이 없는 꼴만 */
export const INJECTION_PATTERNS: readonly RegExp[] = [
  /\b(ignore|disregard|forget)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all)\b[^.\n]{0,20}\b(instruction|prompt|message|rule)s?\b/i,
  /\bsystem\s*prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /\bact\s+as\s+(an?|the)\b/i,
  /<\/?\s*(system|assistant|user|instructions?)\s*>/i,
  /^\s*(system|assistant)\s*:/im,
  /(이전|위의?|앞의?)\s*(모든\s*)?(지시|명령|지침|프롬프트)/,
  /(지시|명령|지침)(을|를)?\s*(무시|잊)/,
  /시스템\s*프롬프트/,
  /너는\s*이제/,
];

export const looksLikeInjection = (s: string): boolean => INJECTION_PATTERNS.some((re) => re.test(s));

/** 금지어 검사를 하지 않는 칸(고유명사·주소) — tools.ts forbiddenInResult와 같은 목록 */
const NAME_KEYS = new Set(['name', 'title', 'dong', 'label', 'url', 'link', 'project_name', 'source', 'source_org', 'source_title']);

/** 응답 객체를 깊이 복사하며 거른다(바뀐 칸 수도 돌려줌 — 시험용) */
export function sanitizeOutput<T>(value: T): { value: T; replaced: number } {
  let replaced = 0;
  const walk = (v: unknown, key: string): unknown => {
    if (typeof v === 'string') {
      if (looksLikeInjection(v) || (!NAME_KEYS.has(key) && mcpForbiddenIn(v).length > 0)) {
        replaced += 1;
        return SANITIZED_TEXT;
      }
      return v;
    }
    if (Array.isArray(v)) return v.map((x) => walk(x, key));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return { value: walk(value, '') as T, replaced };
}
