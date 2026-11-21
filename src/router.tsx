import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import RouteError from './components/RouteError';
import { Suspense } from 'react';
import AppShell from './components/AppShell';
import DashboardShell from './components/DashboardShell';
import HiddenRedirect from './components/HiddenRedirect';
import { SCREENS } from './screens';
import { DASHBOARD_PATH, LEGACY_HOME, SCREEN_HANDLING, settingsPath } from './config/home';
// P18 A: 화면마다 React.lazy 묶음(첫 화면 JS에는 껍데기·라우터·store만)
import { DashboardLazy, GlossaryLazy, NotFound, SCREEN_COMPONENTS, SettingsLazy, SourcesLazy } from './lazyScreens';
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

/** P38 대시보드 모드 라우트(기본): `/` 지도 대시보드, `/settings/*` 설정, 숨긴 주소는 보냄, S14~S17은 그대로 */
function dashboardRoutes(): RouteObject[] {
  const keep = SCREENS.filter((s) => SCREEN_HANDLING[s.id] === 'keep');
  const moved = SCREENS.filter((s) => SCREEN_HANDLING[s.id] !== 'keep');
  return [
    {
      element: <DashboardShell />,
      errorElement: <RouteError />,
      children: [
        { path: DASHBOARD_PATH, element: <DashboardLazy.Component /> },
        { path: '/settings', element: <Navigate to={settingsPath('funding')} replace /> },
        { path: '/settings/:menu', element: <SettingsLazy.Component /> },
      ],
    },
    {
      element: <AppShell />,
      errorElement: <RouteError />,
      children: keep.map((s) => {
        const Page = SCREEN_COMPONENTS[s.id].Component;
        return { path: s.path, element: <Page /> };
      }),
    },
    ...moved.map((s) => ({ path: s.path, element: <HiddenRedirect id={s.id} /> })),
  ];
}

/** P37까지의 라우트(VITE_LEGACY_HOME=1, 테스트의 화면 내용 검사): `/` → S01, 모든 분석 화면이 AppShell 안 */
function legacyAppRoutes(): RouteObject[] {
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
  ];
}

/** 라우트 목록. dev = 개발 확인 화면을 넣을지(기본: 개발 서버일 때만), legacy = P37 구조(기본: VITE_LEGACY_HOME) */
export function buildRoutes(dev: boolean = import.meta.env.DEV, legacy: boolean = LEGACY_HOME): RouteObject[] {
  return [
    ...(legacy ? legacyAppRoutes() : dashboardRoutes()),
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
/** P38 기존 분석 흐름 라우트(S01~S17이 모두 AppShell 안). 화면 내용 검사 테스트가 쓴다 */
export const legacyRoutes: RouteObject[] = buildRoutes(import.meta.env.DEV, true);

export function createAppRouter() {
  return createBrowserRouter(routes);
}
