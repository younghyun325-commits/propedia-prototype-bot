/** A01 F-5 `/pro`(기존 투자 지도) 껍데기는 지연 묶음 — `/` 첫 화면에 지도 대시보드·분석 흐름 껍데기를 넣지 않는다. 받는 동안 빈 화면(테스트는 미리 받아 동기로 그린다) */
import { Suspense } from 'react';
import { AppShellLazy, DashboardShellLazy } from '../../proLazyScreens';

export default function ProShell({ kind }: { kind: 'dashboard' | 'app' }) {
  const Shell = kind === 'dashboard' ? DashboardShellLazy.Component : AppShellLazy.Component;
  return (
    <Suspense fallback={<div className="h-screen bg-surface" aria-busy="true" data-testid="pro-shell-loading" />}>
      <Shell />
    </Suspense>
  );
}
