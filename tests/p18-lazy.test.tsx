/**
 * P18 A 화면 지연 로드. 이 파일은 tests/setup.ts의 미리 받기를 건너뛴다(파일 이름 'p18-lazy').
 * - 처음 들어가면 본문 자리에 화면 제목 + 회색 줄(스켈레톤), 사이드바·상단 바는 그대로 → 묶음을 받으면 화면
 * - 직접 주소(새로고침·북마크)로 S17·S15에 들어가도 화면이 뜬다
 * - 다음 화면 미리 받기: prefetchScreen이 그 화면 묶음을 받아 둔다(같은 출처 import()뿐, fetch 요청 없음)
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { AppShellLazy, SCREEN_COMPONENTS, SCREEN_LOADERS, prefetchScreen } from '../src/proLazyScreens';
import { resetAllDataCaches } from '../src/data/resetData';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { getScreen } from '../src/screens';

const DATA = path.resolve(__dirname, '../public/data');
const rules = fs.readFileSync(path.join(DATA, 'rules.json'), 'utf8');
let requested: string[] = [];

beforeEach(() => {
  resetAllDataCaches();
  useAnalysisStore.setState({ ...emptySections(), favorites: [], contactPlan: [], callPrep: {}, callLogs: [] });
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (u: string) => {
      requested.push(String(u));
      return String(u) === '/data/rules.json'
        ? new Response(rules, { status: 200 })
        : new Response('{}', { status: 404 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P18 A 화면 지연 로드', () => {
  it('모든 화면(S01~S17)은 묶음 로더가 있다', () => {
    expect(Object.keys(SCREEN_LOADERS).sort()).toEqual(
      Array.from({ length: 17 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`),
    );
  });

  it('처음엔 스켈레톤(제목 + 회색 줄), 사이드바·상단 바는 그대로 → 받으면 화면', async () => {
    // A01 F-5: `/pro` 껍데기(AppShell)도 지연 묶음이 됐다 — 이 검사는 화면 묶음의 스켈레톤을 보므로 껍데기는 먼저 받아 둔다
    await AppShellLazy.load();
    expect(SCREEN_COMPONENTS.S04.loaded()).toBe(false);
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/analyze/funding/no-loan'] })} />);
    const sk = screen.getByTestId('screen-skeleton');
    expect(sk).toHaveTextContent(getScreen('S04').title);
    expect(screen.getByRole('complementary', { name: '사이드바' })).toBeInTheDocument();
    expect(await screen.findByTestId('next-link', {}, { timeout: 15000 })).toBeInTheDocument();
    expect(screen.queryByTestId('screen-skeleton')).toBeNull();
    expect(SCREEN_COMPONENTS.S04.loaded()).toBe(true);
  }, 30000);

  it('직접 주소로 S17·S15에 들어가도 화면이 뜬다', async () => {
    // 스켈레톤도 같은 제목을 보이므로, 스켈레톤이 사라진 뒤 화면 본문(제목)을 확인한다
    const W = { timeout: 15000 };
    await AppShellLazy.load();
    // A01 D268: S14~S17은 `/pro/analyze/…`(옛 주소는 그리로 보냄)
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [getScreen('S17').path] })} />);
    await waitFor(() => expect(screen.queryByTestId('screen-skeleton')).toBeNull(), W);
    expect(screen.getByRole('heading', { level: 1, name: getScreen('S17').title })).toBeInTheDocument();
    expect(await screen.findByTestId('s17-storage-note', {}, W)).toBeInTheDocument();
    cleanup();
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [getScreen('S15').path] })} />);
    await waitFor(() => expect(screen.queryByTestId('screen-skeleton')).toBeNull(), W);
    expect(screen.getByRole('heading', { level: 1, name: getScreen('S15').title })).toBeInTheDocument();
  }, 30000);

  it('다음 화면 미리 받기: prefetchScreen이 묶음만 받고 데이터 요청은 하지 않는다', async () => {
    expect(SCREEN_COMPONENTS.S16.loaded()).toBe(false);
    const before = requested.length;
    prefetchScreen('S16');
    await SCREEN_COMPONENTS.S16.load();
    expect(SCREEN_COMPONENTS.S16.loaded()).toBe(true);
    expect(requested.length).toBe(before);
    prefetchScreen(undefined);
  });
});
