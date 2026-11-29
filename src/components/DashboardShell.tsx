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

export default function DashboardShell() {
  const [retryKey, setRetryKey] = useState(0);
  return (
    <div className="flex h-screen min-w-[900px] flex-col bg-white font-sans text-ink" data-testid="dashboard-shell">
      <LegacyHostNotice />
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
