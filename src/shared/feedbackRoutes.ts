/**
 * A13-2a 의견 버튼이 보이는 화면(경로 앞부분) — 첫 화면 묶음에 드는 작은 조각만 따로(유형·문구·가림 규칙은 src/shared/feedback.ts, 늦게 받는 묶음).
 */
export const FEEDBACK_ROUTES = ['/', '/list', '/complex', '/check/new', '/me'] as const;

/** 순수: 경로가 의견 버튼을 보일 화면인가 */
export function feedbackRouteAllowed(pathname: string): boolean {
  if (pathname === '/') return true;
  return FEEDBACK_ROUTES.some((p) => p !== '/' && (pathname === p || pathname.startsWith(`${p}/`)));
}
