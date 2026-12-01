/**
 * A13-2a 테스터 의견 — 화면(의견 보내기)·서버(`POST /api/feedback`)가 같이 쓰는 규칙: 유형·길이·경로·가림.
 * 본문에 전화번호·이메일 모양이 있으면 서버가 `[가림]`으로 바꿔 저장한다(화면도 같은 안내). 경로는 쿼리·해시를 뺀 경로만.
 */
export const FEEDBACK_KINDS = ['confusing', 'wrong_info', 'error', 'liked', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_KIND_LABEL: Record<FeedbackKind, string> = {
  confusing: '헷갈림',
  wrong_info: '틀린 정보',
  error: '오류',
  liked: '좋았던 점',
  other: '기타',
};
export const FEEDBACK_MAX = 500;
export const FEEDBACK_PER_HOUR = 20;
export const FEEDBACK_MASK = '[가림]';

/** 의견 버튼이 보이는 화면(경로 앞부분) */
export const FEEDBACK_ROUTES = ['/', '/list', '/complex', '/check/new', '/me'] as const;

/** 순수: 경로가 의견 버튼을 보일 화면인가 */
export function feedbackRouteAllowed(pathname: string): boolean {
  if (pathname === '/') return true;
  return FEEDBACK_ROUTES.some((p) => p !== '/' && (pathname === p || pathname.startsWith(`${p}/`)));
}

/** 순수: 화면 경로 → 저장할 경로(쿼리·해시 제거, 200자). 모양이 틀리면 null */
export function cleanRoute(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const p = raw.split(/[?#]/)[0]!.trim();
  if (!p.startsWith('/') || p.startsWith('//') || p.length > 200 || /[\s\\]/.test(p)) return null;
  return p;
}

const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g;
/** 전화번호 모양: 0으로 시작하는 9~11자리(구분자 - . 공백 허용), +82 형식, 숫자만 10~11자리 */
const PHONE = /(?:\+?82[-.\s]?)?0?1[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g;

/** 순수: 본문 가림(전화번호·이메일 모양 → [가림]) */
export function maskFeedbackBody(body: string): string {
  return body.replace(EMAIL, FEEDBACK_MASK).replace(PHONE, FEEDBACK_MASK);
}
