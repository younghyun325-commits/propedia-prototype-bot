/**
 * 로그인 흔적(Supabase 세션 저장 키 또는 검사 전용 가짜 세션)이 있는가 — 의견 버튼(A13-2a)·테스트 기록(A13d-3a)이 늦게 받는 묶음을 받을지 정한다.
 * 로그인하지 않은 방문자는 SDK·기록기 코드를 받지 않는다. 검사 전용 줄은 운영 빌드에서 빠진다(check:dist).
 */
export function hasLoginTrace(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i) ?? '';
      if (/^sb-.+-auth-token$/.test(k)) return true;
      if ((import.meta.env.DEV || import.meta.env.MODE === 'review') && k === 'propedia-review-session') return true;
    }
  } catch {
    /* 저장소 없음 */
  }
  return false;
}
