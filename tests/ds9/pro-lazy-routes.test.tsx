/**
 * DS9 P0(D526): `/pro`를 되살렸고, 운영 라우터는 `/pro` 표를 첫 화면 묶음에 넣지 않고 처음 그 주소를 열 때 붙인다.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baseAppRoutes, createAppRouter } from '../../src/appRouter';
import { buildRoutes } from '../../src/router';
import { DASHBOARD_PATH } from '../../src/config/home';

const paths = (rs: { path?: string; children?: unknown[] }[]): string[] =>
  rs.flatMap((r) => [r.path ?? '', ...paths((r.children ?? []) as { path?: string; children?: unknown[] }[])]).filter(Boolean);

const waitIdle = async (router: ReturnType<typeof createAppRouter>) => {
  for (let i = 0; i < 200 && (router.state.navigation.state !== 'idle' || !router.state.initialized); i++) await new Promise((r) => setTimeout(r, 5));
};

describe('DS9 `/pro` 되살림 · 지연 붙이기', () => {
  it('첫 화면 표에는 `/pro` 주소가 없고, 전체 표(테스트용)에는 있다', () => {
    expect(paths(baseAppRoutes() as never)).not.toContain(DASHBOARD_PATH);
    expect(paths(buildRoutes(false, false) as never)).toContain(DASHBOARD_PATH);
    expect(DASHBOARD_PATH).toBe('/pro');
  });
  it('`/pro`를 열면 `/pro` 표를 붙여 대시보드 라우트가 맞는다', async () => {
    window.history.replaceState(null, '', '/pro');
    const router = createAppRouter();
    await waitIdle(router);
    expect(router.state.location.pathname).toBe('/pro');
    expect(router.state.matches.map((m) => m.route.path)).toContain('/pro');
    router.dispose();
  });
  it('새 화면 주소는 붙이지 않아도 바로 맞는다', async () => {
    window.history.replaceState(null, '', '/list');
    const router = createAppRouter();
    await waitIdle(router);
    expect(router.state.matches.map((m) => m.route.path)).toContain('/list');
    router.dispose();
  });
  it('App은 운영 라우터(appRouter)를 쓰고, appRouter는 `/pro` 표를 동적 import로만 가져온다', () => {
    expect(fs.readFileSync('src/App.tsx', 'utf8')).toMatch(/from '\.\/appRouter'/);
    const src = fs.readFileSync('src/appRouter.tsx', 'utf8');
    expect(src).toMatch(/import\('\.\/proRoutes'\)/);
    expect(src).not.toMatch(/from '\.\/proRoutes'/);
  });
});
