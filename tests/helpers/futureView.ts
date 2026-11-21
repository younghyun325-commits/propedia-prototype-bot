/** P37 테스트 공용: 가상 예시 자료(tests/fixtures/future-view/out)와 지도 피드를 가짜 fetch로, react-query로 감싼 렌더 */
import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import type { FutureProjectOut, FutureProjectsFile } from '../../src/data/future';
import { useMapStore } from '../../src/features/map/state/useMapStore';

const OUT = path.join(process.cwd(), 'tests', 'fixtures', 'future-view', 'out');
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const FIXTURE_FILE = (): FutureProjectsFile => read(path.join(OUT, 'future-projects.fixture.json'));
export const FIXTURE_FEED = () => read(path.join(OUT, 'gosi-feed-inbox.fixture.json')) as { items: unknown[] };
export const REAL_FILE = (): FutureProjectsFile => read(path.join(process.cwd(), 'public', 'data', 'gangnam', 'future-projects.json'));
const MAP_FEED = () => read(path.join(process.cwd(), 'public', 'data', 'map', 'feed.json'));

export const projectOf = (file: FutureProjectsFile, precision: 'A' | 'B'): FutureProjectOut => file.projects.find((p) => p.precision === precision)!;

/** 지도 피드(원본 스냅샷) + 등록함 피드(테스트에서는 가상 고시) */
export function stubFeedFetch(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({
      ok: true,
      status: 200,
      json: async () => (String(url).includes('gosi-feed-inbox') ? FIXTURE_FEED() : MAP_FEED()),
    })),
  );
}

export function setFuture(file: FutureProjectsFile | null, status: 'ready' | 'none' | 'checking' = 'ready', extra: Partial<ReturnType<typeof useMapStore.getState>> = {}): void {
  useMapStore.setState({ future: { status, file }, futureView: 'now', futureSectionOpen: false, projectKeys: {}, selected: null, ...extra });
}

export function renderQ(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, ui));
}
