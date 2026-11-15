import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import type { ComponentType } from 'react';
import AppShell from './components/AppShell';
import NotFoundPage from './pages/NotFoundPage';
import * as P from './pages/analyze';
import { SCREENS, type ScreenId } from './screens';

const PAGES: Record<ScreenId, ComponentType> = {
  S01: P.S01ConditionsPage,
  S02: P.S02FundingPage,
  S03: P.S03LoanCommonPage,
  S04: P.S04NoLoanPage,
  S05: P.S05CreditPage,
  S06: P.S06MortgagePage,
  S07: P.S07CreditProductsPage,
  S08: P.S08MortgageProductsPage,
  S09: P.S09FundingResultPage,
  S10: P.S10OpportunityPage,
  S11: P.S11RequiredReturnPage,
  S12: P.S12RegionsPage,
  S13: P.S13MapPage,
  S14: P.S14FavoritesPage,
  S15: P.S15NotReadyPage,
  S16: P.S16NotReadyPage,
  S17: P.S17NotReadyPage,
};

/** 개발 확인 화면 경로(사이드바에 넣지 않음). P11 C-1: 개발 서버(import.meta.env.DEV)에서만 등록한다 */
export const DEV_PATHS = [
  '/dev/rules',
  '/dev/calc',
  '/dev/data',
  '/dev/complexes',
  '/dev/goldset',
  '/dev/estimates',
  '/dev/gosi',
  '/dev/map-status',
  '/dev/map',
] as const;

/**
 * /dev 화면은 동적 import(lazy)로만 불러온다. 운영 빌드에서는 import.meta.env.DEV가 false로 바뀌어
 * 이 배열이 []가 되고, 동적 import도 함께 빠져 dist에 /dev 화면 코드가 들어가지 않는다(npm run check:dist).
 */
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: '/dev/rules',
        lazy: () => import('./pages/dev/RulesPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/calc',
        lazy: () => import('./pages/dev/CalcPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/data',
        lazy: () => import('./pages/dev/DataPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/complexes',
        lazy: () => import('./pages/dev/ComplexesPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/goldset',
        lazy: () => import('./pages/dev/GoldsetPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/estimates',
        lazy: () => import('./pages/dev/EstimatesPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/gosi',
        lazy: () => import('./pages/dev/GosiPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/map-status',
        lazy: () => import('./pages/dev/MapStatusPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/map',
        lazy: () => import('./pages/dev/MapDevPage').then((m) => ({ Component: m.default })),
      },
    ]
  : [];

/** 라우트 목록. dev = 개발 확인 화면을 넣을지(기본: 개발 서버일 때만) */
export function buildRoutes(dev: boolean = import.meta.env.DEV): RouteObject[] {
  return [
    { path: '/', element: <Navigate to="/analyze/conditions" replace /> },
    {
      element: <AppShell />,
      children: SCREENS.map((s) => {
        const Page = PAGES[s.id];
        return { path: s.path, element: <Page /> };
      }),
    },
    ...(dev ? devRoutes : []),
    { path: '*', element: <NotFoundPage /> },
  ];
}

export const routes: RouteObject[] = buildRoutes();

export function createAppRouter() {
  return createBrowserRouter(routes);
}
