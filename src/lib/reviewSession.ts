/**
 * A13-1 검사 전용 가짜 세션 스위치 — 개발 서버(import.meta.env.DEV)와 화면 검사 빌드(`vite build --mode review`)에서만 켤 수 있다.
 * 운영 빌드에서는 조건이 상수 false로 접혀 이 안의 글·동적 import가 모두 빠진다(check:dist가 키 이름·'devSession'을 막음).
 * 켜는 법: localStorage `propedia-review-session` = 'tester' | 'operator'(화면 검사 a13-auth 절이 넣음). 없으면 실제 Supabase.
 */
export type ReviewRole = 'tester' | 'operator';

/** 가짜 세션 역할(없으면 null). 운영 빌드는 늘 null */
export function reviewRole(): ReviewRole | null {
  if (import.meta.env.DEV || import.meta.env.MODE === 'review') {
    try {
      const v = globalThis.localStorage?.getItem('propedia-review-session');
      return v === 'tester' || v === 'operator' ? v : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** 서버 기능 켜짐(VITE_SERVER_ENABLED) — 가짜 세션이면 켠 것으로 본다(화면 검사가 결제·보내기 화면을 그릴 수 있게) */
export function serverFlagOn(): boolean {
  return import.meta.env.VITE_SERVER_ENABLED === 'true' || reviewRole() !== null;
}
