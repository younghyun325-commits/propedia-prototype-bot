/**
 * 전체 라우트(테스트·옛 흐름 모드용) = 새 셸 표(src/baseRoutes.tsx) + 기존 투자 지도 표(src/proRoutes.tsx).
 * DS9 P0(D526): 운영 앱은 src/appRouter.tsx — 첫 화면 묶음에는 새 셸 표만 두고 `/pro` 표는 처음 그 주소를 열 때 붙인다.
 */
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { LEGACY_HOME } from './config/home';
import { commonRoutes, newShellRoutes } from './baseRoutes';
import { legacyAppRoutes, legacyNotFound, proDashboardRoutes } from './proRoutes';

export { DEV_PATHS, SOURCES_PATH } from './baseRoutes';

/** 라우트 목록. dev = 개발 확인 화면을 넣을지(기본: 개발 서버일 때만), legacy = P37 구조(기본: VITE_LEGACY_HOME) */
export function buildRoutes(dev: boolean = import.meta.env.DEV, legacy: boolean = LEGACY_HOME): RouteObject[] {
  return [
    ...(legacy ? legacyAppRoutes() : [...proDashboardRoutes(), ...newShellRoutes()]),
    ...commonRoutes(dev),
    ...(legacy ? legacyNotFound() : []),
  ];
}

export const routes: RouteObject[] = buildRoutes();
/** P38 기존 분석 흐름 라우트(S01~S17이 모두 AppShell 안). 화면 내용 검사 테스트가 쓴다 */
export const legacyRoutes: RouteObject[] = buildRoutes(import.meta.env.DEV, true);

export function createAppRouter() {
  return createBrowserRouter(routes);
}
