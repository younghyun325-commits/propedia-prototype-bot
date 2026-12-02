/**
 * A01 E 새 모바일 셸 자리(AI 집찾기 비서). 새 디자인 주소(ui.v2)면 본문만 — 새 셸은 새 화면 묶음(src/app/v2/V2Pages)이 그린다.
 * 옛 화면이면 옛 껍데기(상단 바 · 본문 · 면책 · 하단 탭 4개 — HomeShellV1, A01 모양 그대로)를 늦게 받아 그린다(DS7 D436: 면책·쉬운 설명 부품을 첫 화면 묶음에서 뺌).
 * 지도·MapLibre·대시보드 상태를 가져오지 않는다(첫 화면 묶음 — check:dist).
 */
import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { HomeShellV1Lazy } from '../../lazyScreens';
import { useV2Route } from '../v2/uiRoute';

export default function HomeShell() {
  const v2 = useV2Route();
  const V1 = HomeShellV1Lazy.Component;
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-surface" aria-busy="true" data-testid={v2 ? 'v2-shell-loading' : 'home-shell-loading'} />}>
      {v2 ? <Outlet /> : <V1 />}
    </Suspense>
  );
}
