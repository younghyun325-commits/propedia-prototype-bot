/**
 * DS4-5 `/list` 스위치: 켜면 새 화면(지도 셸 'map'), 개발 모드 `?ui=v1`이면 옛 화면. 지도 라이브러리는 `/` 입구 묶음 밖(정적 검사).
 */
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { setUiForce } from '../../src/ui/uiV2';
import { UI_V2_FLAGS } from '../../src/config/uiV2Flags';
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
  setUiForce('v1');
});

describe('/list 스위치', () => {
  it('켜짐 → 새 셸(map) · 단지 찾기 활성', async () => {
    expect(UI_V2_FLAGS['/list']).toBe(true);
    setUiForce(null);
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/list'] })} />);
    const shell = await screen.findByTestId('v2-shell');
    expect(shell.getAttribute('data-chrome')).toBe('map');
    expect(await screen.findByTestId('list-v2-empty')).toBeTruthy();
  });
  it('?ui=v1 → 옛 화면(새 셸 없음)', async () => {
    setUiForce(null);
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/list?ui=v1'] })} />);
    expect(await screen.findByTestId('page-title')).toBeTruthy();
    expect(screen.queryByTestId('v2-shell')).toBeNull();
  });
  it('아래 탭: 단지 찾기 /list · 찜 /watch · 확인 결과 /me', () => {
    expect(Object.fromEntries(TAB_ITEMS.map((t) => [t.key, t.href]))).toMatchObject({ find: '/list', saved: '/watch', result: '/me' });
  });
  it('입구 갈림 파일은 지도 라이브러리를 가져오지 않음', () => {
    for (const f of ['src/app/v2/uiRoute.tsx', 'src/app/v2/V2Pages.tsx', 'src/app/v2/list/ListV2.tsx']) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/from 'maplibre-gl'|react-map-gl/);
  });
});
