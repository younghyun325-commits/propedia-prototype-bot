/**
 * DS9 P0(D526) 기존 투자 지도(`/pro`)·분석 화면·옛 주소 넘기기 라우트. 첫 화면 묶음에 넣지 않는다 —
 * 운영은 src/appRouter.tsx가 새 셸 표에 정확히 맞지 않는 주소를 처음 열 때 이 묶음을 받아 붙이고, 테스트는 src/router.tsx가 합친다.
 * A01 D268: 기존 투자 지도는 `/pro`(지도 대시보드)·`/pro/settings/*`(설정)·`/pro/analyze/…`(S14~S17).
 */
import { Suspense } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import RouteError from './components/RouteError';
import HiddenRedirect from './components/HiddenRedirect';
import { SCREENS } from './screens';
import { DASHBOARD_PATH, SCREEN_HANDLING, SETTINGS_BASE } from './config/home';
import { DashboardLazy, NotFound, SCREEN_COMPONENTS, SettingsLazy } from './proLazyScreens';
import { LEGACY_REDIRECTS } from './app/routes/legacyRedirects';
import { LegacyRedirect } from './app/routes/Redirects';
import LazyShell from './app/routes/ProShell';

/** 대시보드 모드의 `/pro` 묶음: 지도 대시보드·설정·남긴 분석 화면(S14~S17)·숨긴 화면 넘기기·옛 주소 넘기기 */
export function proDashboardRoutes(): RouteObject[] {
  const keep = SCREENS.filter((s) => SCREEN_HANDLING[s.id] === 'keep');
  const moved = SCREENS.filter((s) => SCREEN_HANDLING[s.id] !== 'keep');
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
  ];
}

/** P37까지의 라우트(VITE_LEGACY_HOME=1, 테스트의 화면 내용 검사): `/` → S01, 모든 분석 화면이 AppShell 안 */
export function legacyAppRoutes(): RouteObject[] {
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

/** 옛 흐름 모드만 옛 404 화면(대시보드 모드는 새 셸 안 "찾을 수 없어요") */
export function legacyNotFound(): RouteObject[] {
  return [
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
