/**
 * P38 지도 대시보드·설정 페이지 껍데기: 상단 바(DashTopBar) + 본문(지도 또는 설정). 분석 흐름 사이드바·요약 패널은 없다.
 * 첫 화면 JS에 들어가므로 가볍게 둔다(규제 칩·내 조건 버튼은 DashTopBarExtras 지연 묶음).
 */
import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import DashTopBar from './DashTopBar';
import RecoveryNotice from './RecoveryNotice';
import DataErrorBanner from './DataErrorBanner';
import SearchHotkey from './SearchHotkey';
import LegacyHostNotice from './LegacyHostNotice';
import ProBanner from './ProBanner';

export default function DashboardShell() {
  const [retryKey, setRetryKey] = useState(0);
  return (
    // P63-2b 결정 B: 900px 미만(휴대폰·작은 태블릿)은 최소 폭 없이 창 폭에 맞춘다(지도는 지도 폭 760 미만이면 하단 시트 — P14 A-1). 900px 이상은 그대로.
    <div className="flex h-screen flex-col bg-white font-sans text-ink max-[899px]:h-[100dvh] min-[900px]:min-w-[900px]" data-testid="dashboard-shell">
      <LegacyHostNotice />
      <ProBanner />
      <DashTopBar />
      <RecoveryNotice />
      <DataErrorBanner onRetry={() => setRetryKey((k) => k + 1)} />
      <main key={retryKey} className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" data-testid="main-full">
        <Suspense fallback={<div className="h-full bg-surface" data-testid="dashboard-loading" aria-busy="true" />}>
          <Outlet />
        </Suspense>
      </main>
      <SearchHotkey />
    </div>
  );
}
