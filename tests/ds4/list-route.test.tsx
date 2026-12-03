/**
 * DS4-5 `/list` 주소: 새 화면(지도 셸 'map'). 지도 라이브러리는 `/` 입구 묶음 밖(정적 검사).
 * DS8(D511): 옛 화면·`?ui=v1` 스위치를 지웠다 — `?ui=v1`이 붙어도 새 화면.
 */
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { clearAllState } from '../../src/dev/presets';
import { preloadV2Pages } from '../../src/app/v2/V2Pages';
import { TAB_ITEMS } from '../../src/ui/navItems';

beforeEach(async () => {
  clearAllState();
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
  await preloadV2Pages();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('/list 주소', () => {
  it('새 셸(map) · 단지 찾기 활성', async () => {
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false), { initialEntries: ['/list'] })} />);
    const shell = await screen.findByTestId('v2-shell');
    expect(shell.getAttribute('data-chrome')).toBe('map');
    expect(await screen.findByTestId('list-v2-empty')).toBeTruthy();
  });
  it('DS8: ?ui=v1이 붙어도 새 화면(스위치 없음)', async () => {
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false), { initialEntries: ['/list?ui=v1'] })} />);
    expect(await screen.findByTestId('v2-shell')).toBeTruthy();
  });
  it('아래 탭: 단지 찾기 /list · 찜 /watch · 확인 결과 /me', () => {
    expect(Object.fromEntries(TAB_ITEMS.map((t) => [t.key, t.href]))).toMatchObject({ find: '/list', saved: '/watch', result: '/me' });
  });
  it('입구 갈림 파일은 지도 라이브러리를 가져오지 않음', () => {
    for (const f of ['src/app/v2/uiRoute.tsx', 'src/app/v2/V2Pages.tsx', 'src/app/v2/list/ListV2.tsx']) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/from 'maplibre-gl'|react-map-gl/);
  });
});
