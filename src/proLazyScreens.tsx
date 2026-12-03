/**
 * DS9 P0(D526) 기존 투자 지도(`/pro`)·분석 화면(S01~S17) 지연 묶음 목록. 첫 화면 묶음(src/lazyScreens.tsx)에서 떼어 냈다 —
 * `/pro` 표(src/proRoutes.tsx)·옛 셸 부품만 가져온다. 테스트 setup은 lazyScreens의 preloadAllScreens가 이 목록도 함께 받는다.
 */
import type { ScreenId } from './screens';
import { lazyWithPreload, type PreloadableComponent } from './lazyScreens';
import { loadGlossaryIndex } from './lib/glossaryIndexStore';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loader = () => Promise<{ default: React.ComponentType<any> }>;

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

/** P29 B-8 화면 묶음과 용어 목록(glossaryTerms·termMatch)을 함께 받는다 — 화면이 그려질 때 쉬운 설명 ? 버튼이 이미 붙어 있게 */
const withGlossary = (loader: Loader): Loader => () => Promise.all([loader(), loadGlossaryIndex()]).then(([m]) => m);

export const SCREEN_COMPONENTS = Object.fromEntries(
  Object.entries(SCREEN_LOADERS).map(([id, loader]) => [id, lazyWithPreload(withGlossary(loader))]),
) as Record<ScreenId, PreloadableComponent>;

export const NotFound = lazyWithPreload(() => import('./pages/NotFoundPage'));
/** 요약 패널(엔진 계산을 써서 무겁다. 화면과 함께 받는다) */
export const SummaryPanelLazy = lazyWithPreload(() => import('./components/SummaryPanel'));
/** Ctrl K 검색 대화상자 본문(열 때만 받는다) */
export const SearchDialogLazy = lazyWithPreload(() => import('./components/ComplexSearchDialog'));
/** 사이드바 데이터 기준일(데이터 로더·zod 스키마를 써서 따로 받는다) */
export const DataDatesLazy = lazyWithPreload(() => import('./components/DataDates'));
/** P38 지도 대시보드(`/pro`) — S13 지도 화면 + 첫 방문 카드·질문 모달. 용어 목록과 함께 받는다 */
export const DashboardLazy = lazyWithPreload(withGlossary(() => import('./pages/dashboard/DashboardPage')));
/** P38 설정 페이지(`/pro/settings/*`) */
export const SettingsLazy = lazyWithPreload(withGlossary(() => import('./pages/settings/SettingsPage')));
/** P38 상단 바의 무거운 부분(규제 짧은 칩·내 조건 버튼 — 규칙·조건 계산을 쓴다) */
export const DashTopBarExtrasLazy = lazyWithPreload(() => import('./components/DashTopBarExtras'));
/** A01 F-5 기존 투자 지도(`/pro`)의 껍데기 */
export const DashboardShellLazy = lazyWithPreload(() => import('./components/DashboardShell'));
export const AppShellLazy = lazyWithPreload(() => import('./components/AppShell'));

/** 다음 화면 미리 받기(버튼이 보이거나 마우스를 올릴 때). 실패해도 화면은 나중에 다시 받는다 */
export function prefetchScreen(id: ScreenId | undefined): void {
  if (!id) return;
  SCREEN_COMPONENTS[id].load().catch(() => {});
}

/** `/pro` 화면을 모두 미리 받는다(테스트 setup — lazyScreens preloadAllScreens가 부름) */
export function preloadProScreens(): Promise<unknown[]> {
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
  ]);
}
