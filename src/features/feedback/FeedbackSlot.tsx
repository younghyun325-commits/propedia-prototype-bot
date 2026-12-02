/**
 * A13-2a "의견 보내기" 자리(첫 화면 묶음에 드는 작은 부품). 로그인 흔적(Supabase 세션 저장 키 또는 검사 전용 가짜 세션)이 있고
 * 의견을 받는 화면(`/`·`/list`·`/complex`·`/check/new`·`/me/*`)일 때만 버튼 묶음을 늦게 받는다 — 로그인하지 않은 방문자는 SDK·버튼 코드를 받지 않는다.
 * 테스터인지는 버튼 묶음이 서버(/api/me)로 확인한다(테스터가 아니면 아무것도 그리지 않음). 새 셸(HomeShell)은 고치지 않고 라우터에서 옆에 둔다.
 */
import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { feedbackRouteAllowed } from '../../shared/feedbackRoutes';

const FeedbackButton = lazy(() => import('./FeedbackButton'));

// 같은 판정이 src/lib/loginTrace.ts에도 있다 — 첫 화면 묶음이 그 파일을 다른 묶음과 나눠 쓰면 내보내기가 늘어 따로 둔다(A13d-3a, `/` 크기 변화 0)
function hasLoginTrace(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i) ?? '';
      if (/^sb-.+-auth-token$/.test(k)) return true;
      // 검사 전용 가짜 세션(운영 빌드에서는 이 줄이 빠짐 — check:dist)
      if ((import.meta.env.DEV || import.meta.env.MODE === 'review') && k === 'propedia-review-session') return true;
    }
  } catch {
    /* 저장소 없음 */
  }
  return false;
}

export default function FeedbackSlot() {
  const { pathname } = useLocation();
  if (!feedbackRouteAllowed(pathname) || !hasLoginTrace()) return null;
  return (
    <Suspense fallback={null}>
      <FeedbackButton route={pathname} />
    </Suspense>
  );
}
