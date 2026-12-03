/**
 * P18 A 화면 단위 지연 로드. S01~S17·404는 React.lazy로 각자의 묶음(chunk)에 둔다.
 * 엔트리(첫 화면 JS)에는 앱 껍데기·라우터·store·공용 폼 컴포넌트만 남는다(npm run check:dist).
 *
 * lazyWithPreload: 한 번 받은 화면은 Suspense 없이 바로 그린다(미리 받기·테스트 setup의 preloadAllScreens).
 * 네트워크 요청은 같은 출처의 정적 JS 파일(import())뿐이다.
 */
import { lazy, type ComponentType } from 'react';
import type { ScreenId } from './screens';
import type { V2Route } from './app/v2/uiRoute';
import { loadGlossaryIndex } from './lib/glossaryIndexStore';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loader<P = any> = () => Promise<{ default: ComponentType<P> }>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface PreloadableComponent<P = any> {
  Component: ComponentType<P>;
  load: () => Promise<unknown>;
  /** 이미 받았는지(테스트·미리 받기 확인용) */
  loaded: () => boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithPreload<P extends Record<string, any>>(
  loader: Loader<P>,
): PreloadableComponent<P> {
  let Comp: ComponentType<P> | null = null;
  let pending: Promise<{ default: ComponentType<P> }> | null = null;
  const load = () => {
    pending ??= loader().then((m) => {
      Comp = m.default;
      return m;
    });
    return pending;
  };
  const Lazy = lazy(load);
  function Screen(props: P) {
    const C = Comp;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const L = Lazy as unknown as ComponentType<any>;
    return C ? <C {...props} /> : <L {...props} />;
  }
  return { Component: Screen, load, loaded: () => Comp !== null };
}

/** 화면별 묶음. 경로 문자열로 import해야 Vite가 화면마다 파일을 나눈다 */
export const SCREEN_LOADERS: Record<ScreenId, Loader> = {
  S01: () => import('./pages/analyze/S01ConditionsPage'),
  S02: () => import('./pages/analyze/S02FundingPage'),
  S03: () => import('./pages/analyze/S03LoanCommonPage'),
  S04: () => import('./pages/analyze/S04NoLoanPage'),
  S05: () => import('./pages/analyze/S05CreditPage'),
  S06: () => import('./pages/analyze/S06MortgagePage'),
  S07: () => import('./pages/analyze/S07CreditProductsPage'),
  S08: () => import('./pages/analyze/S08MortgageProductsPage'),
  S09: () => import('./pages/analyze/S09FundingResultPage'),
  S10: () => import('./pages/analyze/S10OpportunityPage'),
  S11: () => import('./pages/analyze/S11RequiredReturnPage'),
  S12: () => import('./pages/analyze/S12RegionsPage'),
  S13: () => import('./pages/analyze/S13MapPage'),
  S14: () => import('./pages/analyze/S14FavoritesPage'),
  S15: () => import('./pages/analyze/S15BrokersPage'),
  S16: () => import('./pages/analyze/S16CallPrepPage'),
  S17: () => import('./pages/analyze/S17CallLogPage'),
};

/** P29 B-8 화면 묶음과 용어 목록(glossaryTerms·termMatch)을 함께 받는다 — 화면이 그려질 때 쉬운 설명 ? 버튼이 이미 붙어 있게(첫 화면 묶음에는 넣지 않음) */
const withGlossary = (loader: Loader): Loader => () => Promise.all([loader(), loadGlossaryIndex()]).then(([m]) => m);

export const SCREEN_COMPONENTS = Object.fromEntries(
  Object.entries(SCREEN_LOADERS).map(([id, loader]) => [id, lazyWithPreload(withGlossary(loader))]),
) as Record<ScreenId, PreloadableComponent>;

export const NotFound = lazyWithPreload(() => import('./pages/NotFoundPage'));
/** P19 F 자료 출처 화면(/sources, 공개). 첫 화면 묶음에 넣지 않는다 */
export const SourcesLazy = lazyWithPreload(() => import('./pages/SourcesPage'));
/** P29 D 용어 사전 화면(/glossary, 공개). 첫 화면 묶음에 넣지 않는다 */
export const GlossaryLazy = lazyWithPreload(() => import('./pages/GlossaryPage'));
/** 요약 패널(엔진 계산을 써서 무겁다. 화면과 함께 받는다) */
export const SummaryPanelLazy = lazyWithPreload(() => import('./components/SummaryPanel'));
/** Ctrl K 검색 대화상자 본문(열 때만 받는다) */
export const SearchDialogLazy = lazyWithPreload(() => import('./components/ComplexSearchDialog'));
/** 사이드바 데이터 기준일(데이터 로더·zod 스키마를 써서 따로 받는다) */
export const DataDatesLazy = lazyWithPreload(() => import('./components/DataDates'));

/** P38 지도 대시보드(`/`) — S13 지도 화면 + 첫 방문 카드·질문 모달. 용어 목록과 함께 받는다 */
export const DashboardLazy = lazyWithPreload(withGlossary(() => import('./pages/dashboard/DashboardPage')));
/** P38 설정 페이지(`/settings/*`) */
export const SettingsLazy = lazyWithPreload(withGlossary(() => import('./pages/settings/SettingsPage')));
/** P38 상단 바의 무거운 부분(규제 짧은 칩·내 조건 버튼 — 규칙·조건 계산을 쓴다) */
export const DashTopBarExtrasLazy = lazyWithPreload(() => import('./components/DashTopBarExtras'));

/**
 * A01 F-5 기존 투자 지도(`/pro`)의 껍데기도 따로 받는다 — `/` 새 시작 화면의 첫 화면 묶음에 지도 대시보드·분석 흐름 껍데기를 넣지 않는다.
 * 테스트는 preloadAllScreens로 미리 받아 동기로 그린다.
 */
export const DashboardShellLazy = lazyWithPreload(() => import('./components/DashboardShell'));
export const AppShellLazy = lazyWithPreload(() => import('./components/AppShell'));

/** A01 E 새 제품 빈 화면(`/` 시작 화면만 첫 화면 묶음, 나머지는 화면마다 묶음) */
export const APP_SCREEN_COMPONENTS = {
  start: lazyWithPreload(() => import('./app/intake/QuestionsPage')),
  import: lazyWithPreload(() => import('./app/intake/ImportPage')),
  profile: lazyWithPreload(() => import('./app/intake/ProfilePage')),
  list: lazyWithPreload(() => import('./app/listup/ListPage')),
  complex: lazyWithPreload(() => import('./app/v2/ComplexGate')),
  checkNew: lazyWithPreload(() => import('./app/check/CheckNewPage')),
  reportList: lazyWithPreload(() => import('./app/report/ReportListPage')),
  report: lazyWithPreload(() => import('./app/report/ReportPage')),
  watch: lazyWithPreload(() => import('./app/watch/WatchPage')),
  // A08-2 로그인 화면들(Supabase SDK는 이 화면들이 열릴 때만 동적으로 받음)
  login: lazyWithPreload(() => import('./features/auth/LoginPage')),
  authCallback: lazyWithPreload(() => import('./features/auth/AuthCallbackPage')),
  me: lazyWithPreload(() => import('./features/auth/MePage')),
  meRequest: lazyWithPreload(() => import('./features/auth/MeRequestPage')),
  meReport: lazyWithPreload(() => import('./features/report/MeReportPage')),
  ops: lazyWithPreload(() => import('./features/auth/OpsPage')),
  // A13-3 토스 결제위젯(테스트 키만) — SDK는 결제 화면 안에서 다시 동적 import
  pay: lazyWithPreload(() => import('./features/pay/PayPage')),
  paySuccess: lazyWithPreload(() => import('./features/pay/PaySuccessPage')),
  payFail: lazyWithPreload(() => import('./features/pay/PayFailPage')),
  notFound: lazyWithPreload(() => import('./app/shell/AppNotFound')),
} as const;

/**
 * DS3 새 디자인 화면(ui.v2 — src/app/v2/uiRoute UiRoute가 옛·새 중 하나를 고름). 셸도 새 화면이면 지연 묶음(V2ShellRoute).
 * `/` 옛 시작 화면도 지연 묶음으로 뺐다 — 새 홈이 기본이 되어 첫 화면 묶음에 옛 홈을 남기지 않음.
 */
export const APP_V2_SCREENS = {
  /** 새 셸 + 홈, 나머지 새 화면은 이 묶음 안에서 다시 지연(엔트리에는 이 이름 하나 — D399) */
  pages: lazyWithPreload<{ route: V2Route }>(() => import('./app/v2/V2Pages')),
  homeV1: lazyWithPreload(() => import('./app/intake/StartChoicePage')),
} as const;

/** A02-2 새 셸 상단 '내 조건' 칩 안쪽(store를 읽음 — `/` 첫 화면 묶음 밖) */
export const HomeConditionChipLazy = lazyWithPreload(() => import('./app/shell/ConditionChip'));
/** DS7(D436) 옛 셸 껍데기(면책·하단 탭 — 옛 화면에서만) */
export const HomeShellV1Lazy = lazyWithPreload(() => import('./app/shell/HomeShellV1'));

/** 다음 화면 미리 받기(버튼이 보이거나 마우스를 올릴 때). 실패해도 화면은 나중에 다시 받는다 */
export function prefetchScreen(id: ScreenId | undefined): void {
  if (!id) return;
  SCREEN_COMPONENTS[id].load().catch(() => {});
}

/** 모든 화면을 미리 받는다(테스트 setup에서 동기 렌더용) */
export function preloadAllScreens(): Promise<unknown[]> {
  return Promise.all([
    ...Object.values(SCREEN_COMPONENTS).map((c) => c.load()),
    NotFound.load(),
    DashboardLazy.load(),
    SettingsLazy.load(),
    DashTopBarExtrasLazy.load(),
    SummaryPanelLazy.load(),
    SearchDialogLazy.load(),
    DataDatesLazy.load(),
    DashboardShellLazy.load(),
    AppShellLazy.load(),
    ...Object.values(APP_SCREEN_COMPONENTS).map((c) => c.load()),
    APP_V2_SCREENS.homeV1.load(),
    APP_V2_SCREENS.pages.load().then((m) => (m as { preloadV2Pages: () => Promise<unknown> }).preloadV2Pages()),
    HomeConditionChipLazy.load(),
    HomeShellV1Lazy.load(),
  ]);
}
