/**
 * 셸 자리(AI 집찾기 비서). DS8(D511): 옛 껍데기(HomeShellV1)를 지웠다 — 모든 주소가 새 셸(src/app/v2/V2Pages)로 그려지고 여기서는 본문 자리만 둔다.
 * 지도·MapLibre·대시보드 상태를 가져오지 않는다(첫 화면 묶음 — check:dist).
 */
import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';

export default function HomeShell() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-surface" aria-busy="true" data-testid="v2-shell-loading" />}>
      <Outlet />
    </Suspense>
  );
}
