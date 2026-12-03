/**
 * DS9 P0(D526) 첫 화면 묶음에 드는 라우트: 새 셸(HomeShell + 새 화면 주소)·자료 출처·용어 사전·개발 확인 화면.
 * 기존 투자 지도(`/pro`)·분석 화면·옛 주소 넘기기는 src/proRoutes.tsx(지연 묶음 — src/appRouter.tsx가 처음 그 주소를 열 때 붙임).
 * 테스트는 src/router.tsx가 두 표를 합친 것을 쓴다.
 */
import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import RouteError from './components/RouteError';
import { APP_SCREEN_COMPONENTS, APP_V2_SCREENS, GlossaryLazy, SourcesLazy } from './lazyScreens';
import { GLOSSARY_PATH } from './lib/termCopy';
import HomeShell from './app/shell/HomeShell';
import FeedbackSlot from './features/feedback/FeedbackSlot';
import { APP_PATHS } from './app/copy';
import { UiRoute } from './app/v2/uiRoute';
import { RootGate } from './app/routes/Redirects';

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
      { path: '/dev/rules', lazy: () => import('./pages/dev/RulesPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/calc', lazy: () => import('./pages/dev/CalcPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/data', lazy: () => import('./pages/dev/DataPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/complexes', lazy: () => import('./pages/dev/ComplexesPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/goldset', lazy: () => import('./pages/dev/GoldsetPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/estimates', lazy: () => import('./pages/dev/EstimatesPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/gosi', lazy: () => import('./pages/dev/GosiPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/map-status', lazy: () => import('./pages/dev/MapStatusPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/map', lazy: () => import('./pages/dev/MapDevPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/preset', lazy: () => import('./pages/dev/PresetPage').then((m) => ({ Component: m.default })) },
      { path: '/dev/status', lazy: () => import('./pages/dev/StatusPage').then((m) => ({ Component: m.default })) },
      // A11a-2 H 운영자 통화 결과 입력(개발 전용, 픽스처 요청)
      { path: '/dev/ops-call', lazy: () => import('./pages/dev/OpsCallDevPage').then((m) => ({ Component: m.default })) },
      // DS1-2 새 디자인 부품 12개 전시
      { path: '/dev/ui', lazy: () => import('./pages/dev/UiGalleryPage').then((m) => ({ Component: m.default })) },
    ]
  : [];

/** `/`와 새 화면 주소·404 — 새 모바일 셸(src/app/shell/HomeShell) */
export function newShellRoutes(): RouteObject[] {
  const A = APP_SCREEN_COMPONENTS;
  const V2 = APP_V2_SCREENS;
  return [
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

/** 자료 출처·용어 사전·개발 확인 화면 */
export function commonRoutes(dev: boolean): RouteObject[] {
  return [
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
  ];
}
