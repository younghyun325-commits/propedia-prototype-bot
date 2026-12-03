/**
 * DS9 P0(D526) 운영 앱 라우터. 첫 화면 묶음에는 새 셸 표(src/baseRoutes.tsx)만 넣고,
 * 새 셸 표에 정확히 맞지 않는 주소(`/pro…`·`/analyze/…`·`/settings`·옛 주소 — 새 셸의 `*`만 맞는 경우 포함)를 처음 열 때
 * 기존 투자 지도 표(src/proRoutes.tsx)를 받아 붙인다(React Router patchRoutesOnNavigation — 같은 출처 정적 JS 한 번).
 * 붙인 뒤에는 그 주소를 다시 맞춰 본다. 테스트는 두 표를 처음부터 합친 src/router.tsx를 쓴다.
 */
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { commonRoutes, newShellRoutes } from './baseRoutes';

const LEGACY = import.meta.env.VITE_LEGACY_HOME === '1';

/** 첫 화면 묶음의 라우트(옛 흐름 모드면 공통 화면만 — 나머지는 붙임) */
export function baseAppRoutes(): RouteObject[] {
  return [...(LEGACY ? [] : newShellRoutes()), ...commonRoutes(import.meta.env.DEV)];
}

let patched: Promise<RouteObject[]> | null = null;

/** `/pro` 표 받기(한 번만) */
export function loadProRoutes(): Promise<RouteObject[]> {
  patched ??= import('./proRoutes').then((m) => (LEGACY ? [...m.legacyAppRoutes(), ...m.legacyNotFound()] : m.proDashboardRoutes()));
  return patched;
}

export function createAppRouter() {
  let done = false;
  return createBrowserRouter(baseAppRoutes(), {
    async patchRoutesOnNavigation({ patch }) {
      if (done) return;
      const routes = await loadProRoutes();
      if (done) return;
      done = true;
      patch(null, routes);
    },
  });
}
