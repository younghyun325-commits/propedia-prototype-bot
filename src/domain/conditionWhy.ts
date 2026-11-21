/**
 * P42d B-1 AI 추론 근거(why) 한 줄 정리(한 곳). 링크 읽기·붙여넣기·MCP가 같은 함수를 쓴다(domain/conditionEntry가 다시 내보냄).
 * - 60자 이하(넘으면 59자 + "…"), 공백 정리
 * - 금지어가 있거나 개인정보로 보이는 꼴(전화번호·이메일·주민등록번호)이면 버린다(값은 받는다 — 부르는 쪽)
 * why는 로그에 남기지 않는다(조건 값과 같은 규칙).
 */
import { forbiddenIn } from '../lib/wording';

/** why 한 줄 상한(글자) */
export const WHY_MAX = 60;
export const WHY_ELLIPSIS = '…';

/** 개인정보로 보이는 꼴(전화번호·이메일·주민등록번호) */
const PII_PATTERNS: readonly RegExp[] = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, // 이메일
  /\d{6}\s*-\s*[1-8]\d{6}/, // 주민등록번호 꼴
  /(?:\+?82[\s-]?)?0\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4}/, // 전화번호 꼴
];
export const looksLikePii = (text: string): boolean => PII_PATTERNS.some((r) => r.test(text));

/** why 정리: 문자열이 아니거나 비었으면 undefined, 금지어·개인정보 꼴이면 undefined, 60자 넘으면 잘라 "…" */
export function cleanWhy(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const t = raw.replace(/\s+/g, ' ').trim();
  if (!t) return undefined;
  if (looksLikePii(t) || forbiddenIn(t).length) return undefined;
  const chars = [...t];
  return chars.length > WHY_MAX ? chars.slice(0, WHY_MAX - 1).join('') + WHY_ELLIPSIS : t;
}
