import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import RouteError from './components/RouteError';
import { Suspense } from 'react';
import HiddenRedirect from './components/HiddenRedirect';
import { SCREENS } from './screens';
import { DASHBOARD_PATH, LEGACY_HOME, SCREEN_HANDLING, SETTINGS_BASE } from './config/home';
// P18 A: 화면마다 React.lazy 묶음(첫 화면 JS에는 껍데기·라우터·store만)
import {
  APP_SCREEN_COMPONENTS,
  APP_V2_SCREENS,
  DashboardLazy,
  GlossaryLazy,
  NotFound,
  SCREEN_COMPONENTS,
  SettingsLazy,
  SourcesLazy,
} from './lazyScreens';
import { GLOSSARY_PATH } from './lib/termCopy';
// A01 E 새 모바일 셸·시작 화면(첫 화면 묶음)과 옛 주소 이동 표
import HomeShell from './app/shell/HomeShell';
import FeedbackSlot from './features/feedback/FeedbackSlot';
import { APP_PATHS } from './app/copy';
import { UiRoute } from './app/v2/uiRoute';
import { LEGACY_REDIRECTS } from './app/routes/legacyRedirects';
import { LegacyRedirect, RootGate } from './app/routes/Redirects';
import LazyShell from './app/routes/ProShell';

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
  '/dev/ops-call',
  // DS1-2 새 디자인 부품 전시
  '/dev/ui',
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
      // A11a-2 H 운영자 통화 결과 입력(개발 전용, 픽스처 요청)
      {
        path: '/dev/ops-call',
        lazy: () => import('./pages/dev/OpsCallDevPage').then((m) => ({ Component: m.default })),
      },
      // DS1-2 새 디자인 부품 12개 전시(화면은 아직 쓰지 않음)
      {
        path: '/dev/ui',
        lazy: () => import('./pages/dev/UiGalleryPage').then((m) => ({ Component: m.default })),
      },
    ]
  : [];

/**
 * 대시보드 모드 라우트(기본).
 * A01 D268: 기존 투자 지도는 `/pro`(지도 대시보드)·`/pro/settings/*`(설정)·`/pro/analyze/…`(S14~S17) — 화면 파일은 그대로, 주소만.
 * 숨긴 S01~S13 주소·옛 설정·옛 S14~S17 주소는 한 번에 새 주소로 보낸다(src/app/routes/legacyRedirects.ts).
 * `/`와 새 빈 화면 8개(+ 확인 결과 목록 자리)·404는 새 모바일 셸(src/app/shell/HomeShell).
 */
function dashboardRoutes(): RouteObject[] {
  const keep = SCREENS.filter((s) => SCREEN_HANDLING[s.id] === 'keep');
  const moved = SCREENS.filter((s) => SCREEN_HANDLING[s.id] !== 'keep');
  const A = APP_SCREEN_COMPONENTS;
  const V2 = APP_V2_SCREENS;
  return [
    {
      element: <LazyShell kind="dashboard" />,
      errorElement: <RouteError />,
      children: [
        { path: DASHBOARD_PATH, element: <DashboardLazy.Component /> },
        { path: `${SETTINGS_BASE}/:menu`, element: <SettingsLazy.Component /> },
      ],
    },
    {
      element: <LazyShell kind="app" />,
      errorElement: <RouteError />,
      children: keep.map((s) => {
        const Page = SCREEN_COMPONENTS[s.id].Component;
        return { path: s.path, element: <Page /> };
      }),
    },
    ...moved.map((s) => ({ path: s.path, element: <HiddenRedirect id={s.id} /> })),
    ...LEGACY_REDIRECTS.map((row) => ({ path: row.from, element: <LegacyRedirect row={row} /> })),
    {
      // A13-2a 의견 보내기 자리는 셸 옆(셸 구조는 그대로 — 로그인 흔적이 있을 때만 버튼 묶음을 받음)
      element: (
        <>
          <HomeShell />
          <FeedbackSlot />
        </>
      ),
      errorElement: <RouteError />,
      children: [
        {
          path: APP_PATHS.home,
          element: (
            <RootGate>
              <UiRoute route="/" v1={V2.homeV1} />
            </RootGate>
          ),
        },
        { path: APP_PATHS.start, element: <UiRoute route="/start" v1={A.start} /> },
        { path: APP_PATHS.import, element: <UiRoute route="/import" v1={A.import} /> },
        { path: APP_PATHS.profile, element: <UiRoute route="/profile" v1={A.profile} /> },
        { path: APP_PATHS.list, element: <UiRoute route="/list" v1={A.list} /> },
        { path: APP_PATHS.complex, element: <A.complex.Component /> },
        { path: APP_PATHS.checkNew, element: <UiRoute route="/check/new" v1={A.checkNew} /> },
        { path: APP_PATHS.reportList, element: <A.reportList.Component /> },
        { path: APP_PATHS.report, element: <UiRoute route="/report/" v1={A.report} /> },
        { path: APP_PATHS.watch, element: <UiRoute route="/watch" v1={A.watch} /> },
        { path: APP_PATHS.login, element: <UiRoute route="/login" v1={A.login} /> },
        { path: APP_PATHS.authCallback, element: <A.authCallback.Component /> },
        { path: APP_PATHS.me, element: <UiRoute route="/me" v1={A.me} /> },
        { path: APP_PATHS.meRequest, element: <UiRoute route="/me/requests/" v1={A.meRequest} /> },
        { path: APP_PATHS.meReport, element: <UiRoute route="/me/requests/" v1={A.meReport} /> },
        { path: APP_PATHS.ops, element: <A.ops.Component /> },
        { path: APP_PATHS.paySuccess, element: <UiRoute route="/pay/" v1={A.paySuccess} /> },
        { path: APP_PATHS.payFail, element: <UiRoute route="/pay/" v1={A.payFail} /> },
        { path: APP_PATHS.pay, element: <UiRoute route="/pay/" v1={A.pay} /> },
        { path: '*', element: <A.notFound.Component /> },
      ],
    },
  ];
}

/** P37까지의 라우트(VITE_LEGACY_HOME=1, 테스트의 화면 내용 검사): `/` → S01, 모든 분석 화면이 AppShell 안 */
function legacyAppRoutes(): RouteObject[] {
  return [
    { path: '/', element: <Navigate to="/analyze/conditions" replace /> },
    {
      element: <LazyShell kind="app" />,
      // P20 C-5 화면을 그리다 예외가 나도 하얀 화면 대신 안내·다시 시도
      errorElement: <RouteError />,
      children: SCREENS.map((s) => {
        const Page = SCREEN_COMPONENTS[s.id].Component;
        return { path: s.path, element: <Page /> };
      }),
    },
    // A01: 옛 S14~S17 주소(/analyze/…)는 옛 흐름 모드에서도 /pro/analyze/…로
    ...LEGACY_REDIRECTS.filter((r) => r.from.startsWith('/analyze/')).map((row) => ({ path: row.from, element: <LegacyRedirect row={row} /> })),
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
    // A01 E-7 대시보드 모드의 없는 주소는 새 셸 안 "찾을 수 없어요"(dashboardRoutes). 옛 흐름 모드만 옛 404 화면
    ...(legacy
      ? [
          {
            path: '*',
            element: (
              <Suspense fallback={null}>
                <NotFound.Component />
              </Suspense>
            ),
          },
        ]
      : []),
  ];
}

export const routes: RouteObject[] = buildRoutes();
/** P38 기존 분석 흐름 라우트(S01~S17이 모두 AppShell 안). 화면 내용 검사 테스트가 쓴다 */
export const legacyRoutes: RouteObject[] = buildRoutes(import.meta.env.DEV, true);

export function createAppRouter() {
  return createBrowserRouter(routes);
}
