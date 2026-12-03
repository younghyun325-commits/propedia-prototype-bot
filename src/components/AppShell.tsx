import { Suspense, useEffect, useState, type CSSProperties } from 'react';
import RecoveryNotice from './RecoveryNotice';
import DataErrorBanner from './DataErrorBanner';
import LegacyHostNotice from './LegacyHostNotice';
import ProBanner from './ProBanner';
import { Outlet, useLocation } from 'react-router-dom';
import { SCREENS } from '../screens';
import { useRules } from '../data/loadRules';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { IconInfo, IconPanel } from './Icons';
import SearchHotkey from './SearchHotkey';
import ScreenSkeleton from './ScreenSkeleton';
import { SummaryPanelLazy } from '../proLazyScreens';
import { ResizablePanel } from './ResizablePanel';
import { PANEL_LIMITS, useUiPrefs, type PanelKey } from '../store/uiPrefs';
import { fitPanels } from '../lib/panelLayout';

/** 화면 최소 폭(모바일 미대응, AppShell min-w) */
const APP_MIN_W = 900;
/** 요약 패널이 본문 옆에 놓이는 폭(Tailwind lg) */
const LG = 1024;
/** 사이드바 접힘(아이콘 줄) 64px, 요약 패널 접힘 막대 40px */
const SIDEBAR_RAIL_W = 64;
const COLLAPSED_BAR_W = 40;
/** 본문(상단 바 포함) 최소 폭: 계획은 400px 이상. 900px 창 × 사이드바 최대 480 × 글자 1.25에서 상단 바·S03 칸이 넘쳐 480으로 둔다(P28 review:screens) */
const APP_MIN_CONTENT_W = 480;

function useWindowWidth(): number {
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

/** 좌측 사이드바 + 상단 바 + 본문 + 우측 요약 패널(하단 고지 포함). P28: 두 패널은 너비 조절(ResizablePanel, src/store/uiPrefs.ts) */
export default function AppShell() {
  const { pathname } = useLocation();
  const current = SCREENS.find((s) => s.path === pathname.replace(/\/+$/, ''));
  const prefs = useUiPrefs();
  // 끄는 동안의 너비(놓으면 uiPrefs에 저장하고 지운다)
  const [live, setLive] = useState<Partial<Record<PanelKey, number>>>({});
  const winW = useWindowWidth();
  // P20 C-5 자료 다시 시도: 캐시를 비운 뒤 본문을 다시 그린다
  const [retryKey, setRetryKey] = useState(0);
  const rules = useRules();
  // P13 S13 동네 지도: 본문을 지도로 꽉 채운다(여백·요약 패널 없음)
  const fullBleed = current?.id === 'S13';
  const leftCollapsed = prefs.collapsed.appLeft;
  const rightCollapsed = prefs.collapsed.appRight;
  const hasSummary = !!current && !fullBleed;
  const sideBySide = winW >= LG;

  // 본문 최소 폭(APP_MIN_CONTENT_W): 오른쪽(요약 패널)부터 줄이고 그다음 왼쪽(사이드바)
  const fit = fitPanels({
    available: Math.max(APP_MIN_W, winW),
    left: leftCollapsed ? SIDEBAR_RAIL_W : (live.appLeft ?? prefs.widths.appLeft),
    right: hasSummary && sideBySide ? (rightCollapsed ? COLLAPSED_BAR_W : (live.appRight ?? prefs.widths.appRight)) : 0,
    leftMin: PANEL_LIMITS.appLeft.min,
    rightMin: PANEL_LIMITS.appRight.min,
    leftResizable: !leftCollapsed,
    rightResizable: hasSummary && sideBySide && !rightCollapsed,
    minContent: APP_MIN_CONTENT_W,
  });

  const onWidth = (k: PanelKey) => (w: number, final: boolean) => {
    if (final) {
      prefs.setWidth(k, w);
      setLive((v) => ({ ...v, [k]: undefined }));
    } else setLive((v) => ({ ...v, [k]: w }));
  };

  return (
    <div className="flex h-screen min-w-[900px] bg-white font-sans text-ink">
      <ResizablePanel
        className="h-full shrink-0"
        style={{ width: fit.left }}
        handle={{
          side: 'left',
          width: fit.left,
          min: PANEL_LIMITS.appLeft.min,
          max: PANEL_LIMITS.appLeft.max,
          defaultWidth: PANEL_LIMITS.appLeft.def,
          collapsed: leftCollapsed,
          onWidth: onWidth('appLeft'),
          onCollapsedChange: (c) => prefs.setCollapsed('appLeft', c),
          label: '왼쪽 사이드바 너비',
          controls: 'app-sidebar',
          testId: 'resize-app-left',
        }}
      >
        <div id="app-sidebar" className="h-full">
          <Sidebar current={current} collapsed={leftCollapsed} onToggle={() => prefs.setCollapsed('appLeft', !leftCollapsed)} />
        </div>
      </ResizablePanel>
      <div className="flex min-w-0 flex-1 flex-col">
        <LegacyHostNotice />
        <ProBanner />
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
        <RecoveryNotice />
        <DataErrorBanner onRetry={() => setRetryKey((k) => k + 1)} />
        {/* 1024px 미만: 요약 패널을 본문 아래로 내리고 한 번에 스크롤 */}
        <div key={retryKey} className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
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
          {hasSummary &&
            (sideBySide && rightCollapsed ? (
              <div className="relative flex h-full w-10 shrink-0 flex-col items-center border-l border-border bg-white py-4" data-testid="summary-collapsed">
                <button
                  type="button"
                  onClick={() => prefs.setCollapsed('appRight', false)}
                  className="rounded-control p-1.5 text-ink-muted hover:bg-surface"
                  aria-label="요약 패널 펼치기"
                  title="요약 패널 펼치기"
                >
                  <IconPanel className="rotate-180" />
                </button>
              </div>
            ) : (
              <ResizablePanel
                className="w-full shrink-0 lg:h-full lg:w-[var(--summary-w)]"
                style={{ '--summary-w': `${fit.right}px` } as CSSProperties}
                handle={{
                  side: 'right',
                  width: fit.right,
                  min: PANEL_LIMITS.appRight.min,
                  max: PANEL_LIMITS.appRight.max,
                  defaultWidth: PANEL_LIMITS.appRight.def,
                  collapsed: false,
                  onWidth: onWidth('appRight'),
                  onCollapsedChange: (c) => prefs.setCollapsed('appRight', c),
                  label: '오른쪽 요약 패널 너비',
                  controls: 'app-summary',
                  testId: 'resize-app-right',
                }}
                handleHidden={!sideBySide}
              >
                <div id="app-summary" className="relative lg:h-full">
                  {sideBySide && (
                    <button
                      type="button"
                      onClick={() => prefs.setCollapsed('appRight', true)}
                      className="absolute right-1 top-1 z-10 rounded-control p-1 text-ink-muted hover:bg-surface"
                      aria-label="요약 패널 접기"
                      title="요약 패널 접기"
                      data-testid="summary-collapse"
                    >
                      <IconPanel className="rotate-180" />
                    </button>
                  )}
                  <Suspense fallback={<div className="hidden h-full shrink-0 border-l border-border bg-white lg:block" aria-hidden="true" />}>
                    <SummaryPanelLazy.Component screen={current} />
                  </Suspense>
                </div>
              </ResizablePanel>
            ))}
        </div>
      </div>
      <SearchHotkey />
    </div>
  );
}
