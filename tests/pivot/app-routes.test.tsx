/**
 * DS8(D511·D512·D513) 라우트: 모든 사용자 화면이 새 셸(V2Pages) 안에서 그려지고, 지운 주소(`/pro`·`/pro/*`·`/analyze/…`·`/settings…`·`/glossary`)는
 * 표 한 곳(src/app/routes/legacyRedirects.ts)으로 새 화면에 한 번에 넘어간다(replace). 옛 A01 시험(옛 셸·`/pro` 띠·시작 화면 세 갈래)은 화면과 함께 지웠다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { LEGACY_REDIRECTS, ROOT_LEGACY_QUERY_KEYS, legacyRedirectTarget, rootRedirectTarget } from '../../src/app/routes/legacyRedirects';
import { V2_EXTRA_ROUTES, V2_ROUTE_LIST } from '../../src/app/v2/uiRoute';
import { NOT_FOUND_BODY, PAGE_TITLES, REPORT_LIST_EMPTY } from '../../src/app/copy';
import { clearAllState } from '../../src/dev/presets';
import { LEGACY_REDIRECT_SCENES } from '../../scripts/review/screens';

const ROOT = path.resolve(__dirname, '..', '..');

beforeEach(() => {
  clearAllState();
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** 라우터를 띄우고 지나간 주소를 모두 모은다(이동이 몇 번이었는지) */
function openAt(entry: string) {
  const r = createMemoryRouter(buildRoutes(false), { initialEntries: [entry] });
  const seen: string[] = [];
  r.subscribe((s) => seen.push(`${s.location.pathname}${s.location.search}${s.location.hash}`));
  render(<RouterProvider router={r} />);
  return { r, seen, here: () => `${r.state.location.pathname}${r.state.location.search}${r.state.location.hash}` };
}

describe('DS8 지운 주소 넘기기 표(순수)', () => {
  it('표의 넘어갈 곳은 모두 새 화면 주소', () => {
    for (const row of LEGACY_REDIRECTS) expect(['/', '/list', '/profile', '/watch', '/me'], row.from).toContain(row.to);
  });
  it('지도에서 고른 단지(sel=cx:…)는 /list?c=<url_id>, 그 밖 지도 쿼리는 버림', () => {
    const pro = LEGACY_REDIRECTS.find((r) => r.from === '/pro')!;
    expect(legacyRedirectTarget(pro, `?sel=${encodeURIComponent('cx:kapt:A13583507')}&z=16&bjd=1168010600`, '')).toEqual({ pathname: '/list', search: '?c=kapt-A13583507', hash: '' });
    expect(legacyRedirectTarget(pro, '?bjd=1168010600&layers=schools', '')).toEqual({ pathname: '/list', search: '', hash: '' });
    // 단지가 아닌 선택(사업·필지)·모양이 틀린 id는 그냥 /list
    expect(legacyRedirectTarget(pro, '?sel=project:abc', '').search).toBe('');
    expect(legacyRedirectTarget(pro, `?sel=${encodeURIComponent('cx:a:b:c')}`, '').search).toBe('');
  });
  it('조건 링크·목적 해시는 /import로 해시째', () => {
    const settings = LEGACY_REDIRECTS.find((r) => r.from === '/settings')!;
    expect(legacyRedirectTarget(settings, '?x=1', '#c=2.e30')).toEqual({ pathname: '/import', search: '', hash: '#c=2.e30' });
    expect(legacyRedirectTarget(settings, '', '#purpose=first_home').pathname).toBe('/import');
  });
  it('`/`: 옛 지도 쿼리·링크 해시만 넘기고 홈 쿼리(home=1)는 그대로', () => {
    expect(rootRedirectTarget('?home=1', '')).toBeNull();
    expect(rootRedirectTarget('', '')).toBeNull();
    for (const k of ROOT_LEGACY_QUERY_KEYS) expect(rootRedirectTarget(`?${k}=1`, ''), k).not.toBeNull();
    expect(rootRedirectTarget('', '#c=2.e30')).toEqual({ pathname: '/import', search: '', hash: '#c=2.e30' });
  });
  it('화면 검사 장면 표(scripts/review/screens LEGACY_REDIRECT_SCENES)의 기대 주소 = 표 결과', () => {
    // 라우터처럼 같은 주소 → 가장 긴 `/*` 앞부분 순으로 고른다
    const rowOf = (p: string) =>
      LEGACY_REDIRECTS.find((r) => r.from === p) ??
      LEGACY_REDIRECTS.filter((r) => r.from.endsWith('/*') && p.startsWith(r.from.slice(0, -1))).sort((a, b) => b.from.length - a.from.length)[0]!;
    for (const s of LEGACY_REDIRECT_SCENES) {
      if (s.name === 'glossary') continue; // 홈이 조건 있는 재방문을 다시 /list로 보냄(D389) — 아래 라우터 시험
      const u = new URL(s.from, 'http://x');
      const t = u.pathname === '/' ? rootRedirectTarget(u.search, u.hash) : legacyRedirectTarget(rowOf(u.pathname), u.search, u.hash);
      expect(t && `${t.pathname}${t.search}${t.hash}`, s.name).toBe(s.expect);
    }
  });
});

describe('DS8 라우터: 지운 주소 → 새 화면(한 번에, replace)', () => {
  it.each([
    ['/pro', '/list'],
    ['/pro/settings/funding', '/list'],
    ['/pro/settings', '/list'],
    ['/pro/analyze/favorites', '/list'],
    ['/pro/analyze/call-prep', '/list'],
    ['/pro/analyze/agents', '/list'],
    ['/pro/anything/else', '/list'],
    ['/settings', '/profile'],
    ['/settings/opportunity', '/profile'],
    ['/analyze/conditions', '/profile'],
    ['/analyze/funding/credit-products', '/profile'],
    ['/analyze/map?bjd=1168010600', '/list'],
    ['/analyze/favorites', '/watch'],
    ['/analyze/call-log', '/me'],
    ['/glossary', '/'],
    ['/pro#c=2.e30', '/import#c=2.e30'],
    ['/?bjd=1168010600', '/list'],
  ])('%s → %s', async (from, to) => {
    const { r, seen, here } = openAt(from);
    await waitFor(() => expect(here()).toBe(to));
    expect(r.state.historyAction).toBe('REPLACE');
    // 중간 주소를 거치지 않고 바로(두 번 넘어가지 않음)
    expect(seen.filter((x) => x !== to)).toEqual([]);
  });
  it('/complex/:id → 새 상세 /list?c=&d=1', async () => {
    const { here } = openAt(`/complex/${encodeURIComponent('kapt:A13583507')}`);
    await waitFor(() => expect(here()).toBe('/list?c=kapt-A13583507&d=1'));
  });
});

describe('DS8 새 셸 안 주소', () => {
  it('사용자 화면 12개 + 그 밖 4개(확인 결과 자리·로그인 돌아오는 곳·운영 콘솔·없는 주소)', () => {
    expect(V2_ROUTE_LIST.length).toBe(12);
    expect([...V2_EXTRA_ROUTES]).toEqual(['/report', '/auth/callback', '/ops', '*']);
  });
  it('/report(목록 자리)도 새 셸', async () => {
    openAt('/report');
    expect(await screen.findByTestId('v2-shell')).toBeTruthy();
    expect((await screen.findByTestId('page-title')).textContent).toBe(PAGE_TITLES.reportList);
    expect(screen.getByText(REPORT_LIST_EMPTY)).toBeTruthy();
  });
  it('없는 주소 → 새 셸 안 "찾을 수 없어요"', async () => {
    openAt('/no/such/page');
    expect(await screen.findByTestId('v2-shell')).toBeTruthy();
    expect(await screen.findByText(PAGE_TITLES.notFound)).toBeTruthy();
    expect(screen.getByText(NOT_FOUND_BODY)).toBeTruthy();
  });
  it('/sources(자료 출처)는 그대로 열림', async () => {
    openAt('/sources');
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
  });
});

describe('DS8 지운 코드가 남지 않음', () => {
  it('`/pro`·옛 화면 폴더가 없다', () => {
    for (const d of ['src/pages/analyze', 'src/pages/dashboard', 'src/pages/settings', 'src/app/complex', 'src/app/intake', 'src/features/interest', 'vendor/map-origin'])
      expect(fs.existsSync(path.join(ROOT, d)), d).toBe(false);
    // src/app/listup에는 새 화면이 같이 쓰는 자료 로더·완화 적용만 남는다(옛 리스트 화면 파일은 없음)
    for (const f of ['src/app/listup/ListPage.tsx', 'src/app/listup/ComplexCard.tsx', 'src/components/ProBanner.tsx', 'src/components/DashboardShell.tsx', 'src/components/AppShell.tsx', 'src/app/shell/HomeShellV1.tsx', 'src/config/home.ts'])
      expect(fs.existsSync(path.join(ROOT, f)), f).toBe(false);
  });
  it('라우터·셸 코드에 `?ui=` 스위치가 없다', () => {
    for (const f of ['src/router.tsx', 'src/app/v2/uiRoute.tsx', 'src/app/shell/HomeShell.tsx', 'src/app/v2/ComplexGate.tsx']) {
      const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
      expect(t, f).not.toMatch(/isUiV2|UI_V2_FLAGS|setUiForce/);
    }
  });
});
