import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import RouteError from './components/RouteError';
import { Suspense } from 'react';
import AppShell from './components/AppShell';
import { SCREENS } from './screens';
// P18 A: 화면마다 React.lazy 묶음(첫 화면 JS에는 껍데기·라우터·store만)
import { GlossaryLazy, NotFound, SCREEN_COMPONENTS, SourcesLazy } from './lazyScreens';
import { GLOSSARY_PATH } from './lib/termCopy';

/** P19 F 자료 출처 화면(공개, 지연 로드) */
export const SOURCES_PATH = '/sources';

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
  '/dev/preset',
  '/dev/status',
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
      // P19 B·E 검토용 프리셋·데이터 현황(개발 전용)
      {
        path: '/dev/preset',
        lazy: () => import('./pages/dev/PresetPage').then((m) => ({ Component: m.default })),
      },
      {
        path: '/dev/status',
        lazy: () => import('./pages/dev/StatusPage').then((m) => ({ Component: m.default })),
      },
    ]
  : [];

/** 라우트 목록. dev = 개발 확인 화면을 넣을지(기본: 개발 서버일 때만) */
export function buildRoutes(dev: boolean = import.meta.env.DEV): RouteObject[] {
  return [
    { path: '/', element: <Navigate to="/analyze/conditions" replace /> },
    {
      element: <AppShell />,
      // P20 C-5 화면을 그리다 예외가 나도 하얀 화면 대신 안내·다시 시도
      errorElement: <RouteError />,
      children: SCREENS.map((s) => {
        const Page = SCREEN_COMPONENTS[s.id].Component;
        return { path: s.path, element: <Page /> };
      }),
    },
    {
      path: SOURCES_PATH,
      element: (
        <Suspense fallback={null}>
          <SourcesLazy.Component />
        </Suspense>
      ),
    },
    {
      // P29 D 용어 사전(공개, 지연 로드)
      path: GLOSSARY_PATH,
      element: (
        <Suspense fallback={null}>
          <GlossaryLazy.Component />
        </Suspense>
      ),
    },
    ...(dev ? devRoutes : []),
    {
      path: '*',
      element: (
        <Suspense fallback={null}>
          <NotFound.Component />
        </Suspense>
      ),
    },
  ];
}

export const routes: RouteObject[] = buildRoutes();

export function createAppRouter() {
  return createBrowserRouter(routes);
}
