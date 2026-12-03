/**
 * P38 C-3 대시보드 상단 바: 로고 · 강남구 · 검색 · 규제 칩(짧은 이름) · 기준일 · 내 조건 · 설정(톱니).
 * 규제 칩·내 조건 버튼은 규칙·조건 계산을 써서 지연 묶음(DashTopBarExtras). 톱니·기준일은 설정 페이지로 간다(지금 지도 주소를 기억 — dashReturn).
 */
import { Suspense } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { IconSearch, IconSettings } from './Icons';
import { useSearchDialog } from '../store/searchDialog';
import { DashTopBarExtrasLazy } from '../proLazyScreens';
import { rememberDashboard } from '../lib/dashReturn';
import { DASHBOARD_PATH, settingsPath } from '../config/home';

export default function DashTopBar() {
  // 지도는 주소를 history.replaceState로 바꾸므로(useUrlSync) 라우터 위치 대신 지금 주소를 기억한다. 라우터 위치는 다시 그리기용
  useLocation();
  const openSearch = useSearchDialog((s) => s.openDialog);
  const remember = () => rememberDashboard(window.location);
  return (
    // P63-2b 결정 B: 창 900px 미만은 두 줄(첫 줄 로고·강남구·검색, 둘째 줄 규제 칩·내 조건·설정 — 넘치면 그 줄만 가로로 밀림), 누름 칸 44px.
    // max-[899px]: 변형만 더해 900px 이상은 그대로다.
    <header className="@container relative z-30 flex h-topbar shrink-0 items-center gap-2 border-b border-border bg-white px-4 max-[899px]:h-auto max-[899px]:flex-wrap max-[899px]:gap-y-0 max-[899px]:px-3" data-testid="dash-topbar">
      <Link to={DASHBOARD_PATH} className="shrink-0 text-base font-bold text-brand-indigo max-[899px]:inline-flex max-[899px]:min-h-11 max-[899px]:items-center" data-testid="dash-logo">
        Propedia
      </Link>
      <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink" data-testid="dash-area">
        강남구
      </span>
      <button
        type="button"
        onClick={() => openSearch('browse')}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-border px-2.5 py-1 text-xs text-ink-muted hover:bg-surface max-[899px]:min-h-11 max-[899px]:min-w-11 max-[899px]:justify-center"
        aria-label="지역·단지 검색 (Ctrl K)"
        data-testid="dash-search"
      >
        <IconSearch width={14} height={14} />
        <span className="hidden @[760px]:inline">검색</span>
      </button>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2 max-[899px]:basis-full max-[899px]:justify-start max-[899px]:overflow-x-auto max-[899px]:pb-1" data-testid="dash-topbar-right">
        <Suspense fallback={null}>
          <DashTopBarExtrasLazy.Component />
        </Suspense>
        <Link
          to={settingsPath('data')}
          onClick={remember}
          className="hidden shrink-0 whitespace-nowrap rounded-control px-2 py-1 text-xs text-ink-muted hover:bg-surface @[900px]:inline"
          data-testid="dash-data-date"
        >
          자료 기준일
        </Link>
        <Link
          to={settingsPath('funding')}
          onClick={remember}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-surface max-[899px]:h-11 max-[899px]:w-11"
          aria-label="설정"
          title="설정"
          data-testid="dash-settings"
        >
          <IconSettings width={18} height={18} />
        </Link>
      </div>
    </header>
  );
}
