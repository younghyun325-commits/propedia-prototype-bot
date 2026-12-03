import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import RouteError from './components/RouteError';
import { Suspense } from 'react';
import { SourcesLazy } from './lazyScreens';
// 새 셸 자리·의견 보내기·주소 표
import HomeShell from './app/shell/HomeShell';
import FeedbackSlot from './features/feedback/FeedbackSlot';
import { APP_PATHS } from './app/copy';
import { UiRoute } from './app/v2/uiRoute';
import { LEGACY_REDIRECTS } from './app/routes/legacyRedirects';
import { LegacyRedirect, RootGate } from './app/routes/Redirects';
import ComplexGate from './app/v2/ComplexGate';

/** P19 F 자료 출처 화면(공개, 지연 로드) */
export const SOURCES_PATH = '/sources';

/**
 * 개발 확인 화면 경로(개발 서버에서만 등록). DS8(D514): `/pro` 시절 확인 화면 11개를 지우고 새 디자인 부품 전시·운영자 입력 시험만 남겼다.
 */
export const DEV_PATHS = ['/dev/ops-call', '/dev/ui'] as const;

/**
 * /dev 화면은 동적 import(lazy)로만 불러온다. 운영 빌드에서는 import.meta.env.DEV가 false로 바뀌어
 * 이 배열이 []가 되고, 동적 import도 함께 빠져 dist에 /dev 화면 코드가 들어가지 않는다(npm run check:dist).
 */
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      // A11a-2 H 운영자 통화 결과 입력(개발 전용, 픽스처 요청)
      {
        path: '/dev/ops-call',
        lazy: () => import('./pages/dev/OpsCallDevPage').then((m) => ({ Component: m.default })),
      },
      // DS1-2 새 디자인 부품 전시
      {
        path: '/dev/ui',
        lazy: () => import('./pages/dev/UiGalleryPage').then((m) => ({ Component: m.default })),
      },
    ]
  : [];

/**
 * 라우트(DS8 — 새 화면만). 모든 사용자 화면은 새 셸(src/app/v2/V2Pages) 안에서 그린다.
 * 지운 주소(`/pro…`·`/analyze/…`·`/settings…`·`/glossary`)는 표 한 곳(src/app/routes/legacyRedirects.ts)으로 새 화면에 넘긴다(replace).
 */
function appRoutes(): RouteObject[] {
  return [
    ...LEGACY_REDIRECTS.map((row) => ({ path: row.from, element: <LegacyRedirect row={row} /> })),
    {
      // A13-2a 의견 보내기 자리는 셸 옆(로그인 흔적이 있을 때만 버튼 묶음을 받음)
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
              <UiRoute route="/" />
            </RootGate>
          ),
        },
        { path: APP_PATHS.start, element: <UiRoute route="/start" /> },
        { path: APP_PATHS.import, element: <UiRoute route="/import" /> },
        { path: APP_PATHS.profile, element: <UiRoute route="/profile" /> },
        { path: APP_PATHS.list, element: <UiRoute route="/list" /> },
        // 옛 단지 상세 주소 → 새 상세(D435)
        { path: APP_PATHS.complex, element: <ComplexGate /> },
        { path: APP_PATHS.checkNew, element: <UiRoute route="/check/new" /> },
        { path: APP_PATHS.reportList, element: <UiRoute route="/report" /> },
        { path: APP_PATHS.report, element: <UiRoute route="/report/" /> },
        { path: APP_PATHS.watch, element: <UiRoute route="/watch" /> },
        { path: APP_PATHS.login, element: <UiRoute route="/login" /> },
        { path: APP_PATHS.authCallback, element: <UiRoute route="/auth/callback" /> },
        { path: APP_PATHS.me, element: <UiRoute route="/me" /> },
        { path: APP_PATHS.meRequest, element: <UiRoute route="/me/requests/" /> },
        { path: APP_PATHS.meReport, element: <UiRoute route="/me/requests/" /> },
        { path: APP_PATHS.ops, element: <UiRoute route="/ops" /> },
        { path: APP_PATHS.paySuccess, element: <UiRoute route="/pay/" /> },
        { path: APP_PATHS.payFail, element: <UiRoute route="/pay/" /> },
        { path: APP_PATHS.pay, element: <UiRoute route="/pay/" /> },
        { path: '*', element: <UiRoute route="*" /> },
      ],
    },
  ];
}

/** 라우트 목록. dev = 개발 확인 화면을 넣을지(기본: 개발 서버일 때만) */
export function buildRoutes(dev: boolean = import.meta.env.DEV): RouteObject[] {
  return [
    ...appRoutes(),
    {
      path: SOURCES_PATH,
      element: (
        <Suspense fallback={null}>
          <SourcesLazy.Component />
        </Suspense>
      ),
    },
    ...(dev ? devRoutes : []),
  ];
}

export const routes: RouteObject[] = buildRoutes();

export function createAppRouter() {
  return createBrowserRouter(routes);
}
