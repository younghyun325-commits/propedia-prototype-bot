import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SCREENS } from '../screens';
import { useRules } from '../data/loadRules';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { IconInfo } from './Icons';
import SearchHotkey from './SearchHotkey';
import ScreenSkeleton from './ScreenSkeleton';
import { SummaryPanelLazy } from '../lazyScreens';

/** 좌측 사이드바 + 상단 바 + 본문 + 우측 요약 패널(하단 고지 포함) */
export default function AppShell() {
  const { pathname } = useLocation();
  const current = SCREENS.find((s) => s.path === pathname.replace(/\/+$/, ''));
  const [collapsed, setCollapsed] = useState(false);
  const rules = useRules();
  // P13 S13 동네 지도: 본문을 지도로 꽉 채운다(여백·요약 패널 없음)
  const fullBleed = current?.id === 'S13';

  return (
    <div className="flex h-screen min-w-[900px] bg-white font-sans text-ink">
      <Sidebar current={current} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar current={current} />
        {rules.status === 'error' && (
          <div
            role="alert"
            className="flex items-center gap-2 border-b border-amber-200 bg-warn-bg px-8 py-2.5 text-sm text-warn-text"
          >
            <IconInfo width={16} height={16} />
            규제·비율 데이터(rules.json)를 불러오지 못했어요. 새로고침해 주세요. 계속되면 관리자에게
            알려 주세요. ({rules.error})
          </div>
        )}
        {/* 1024px 미만: 요약 패널을 본문 아래로 내리고 한 번에 스크롤 */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          {fullBleed ? (
            <main className="relative flex min-h-[560px] min-w-0 flex-1 flex-col overflow-hidden" data-testid="main-full">
              <Suspense fallback={<ScreenSkeleton screen={current} />}>
                <Outlet />
              </Suspense>
            </main>
          ) : (
            <main className="min-w-0 flex-1 px-8 py-10 lg:overflow-y-auto xl:px-12">
              {/* P18 A: 화면 묶음을 받는 동안 제목 + 회색 줄. 사이드바·상단 바는 그대로 */}
              <Suspense fallback={<ScreenSkeleton screen={current} />}>
                <Outlet />
              </Suspense>
            </main>
          )}
          {current && !fullBleed && (
            <Suspense fallback={<div className="hidden shrink-0 border-l border-border bg-white lg:block lg:w-summary" aria-hidden="true" />}>
              <SummaryPanelLazy.Component screen={current} />
            </Suspense>
          )}
        </div>
      </div>
      <SearchHotkey />
    </div>
  );
}
