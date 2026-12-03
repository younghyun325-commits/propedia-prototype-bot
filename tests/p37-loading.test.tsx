// @vitest-environment jsdom
/**
 * P37 B-1 미래 자료 불러오기: 첫 idle 뒤 future-projects.json만, 0건이면 이후 요청 0,
 * 계획 보기를 처음 켤 때 future-buildings.geojson 한 번, 2D·지금 보기에서 geojson 요청 0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import FutureLayer from '../src/features/map/future/FutureLayer';
import { futureRequestLog, loadFutureBuildings, loadFutureProjects, resetFutureCache } from '../src/features/map/future/loader';
import { FUTURE_LAYERS, FUTURE_SOURCE, FUTURE_URLS } from '../src/features/map/future/ids';
import { drawableProjects } from '../src/features/map/future/model';
import { drawnProjectIds } from './helpers/dataCounts';

const OUT = path.join(process.cwd(), 'tests', 'fixtures', 'future-view', 'out');
const PROJECTS = JSON.parse(fs.readFileSync(path.join(OUT, 'future-projects.fixture.json'), 'utf8'));
const BUILDINGS = JSON.parse(fs.readFileSync(path.join(OUT, 'future-buildings.fixture.geojson'), 'utf8'));
const fakeFetch = vi.fn(async (url: string) => ({
  ok: true,
  json: async () => (url === FUTURE_URLS.projects ? PROJECTS : url === FUTURE_URLS.buildings ? BUILDINGS : null),
}));

function fakeMap() {
  const sources = new Map<string, Record<string, unknown>>();
  const layers = new Map<string, Record<string, unknown>>();
  return {
    sources, layers,
    isStyleLoaded: () => true,
    getSource: (id: string) => sources.get(id),
    addSource: (id: string, s: Record<string, unknown>) => sources.set(id, s),
    getLayer: (id: string) => layers.get(id),
    addLayer: (l: Record<string, unknown>) => layers.set(String(l.id), l),
    setLayoutProperty: (id: string, k: string, v: unknown) => {
      const l = layers.get(id);
      if (l) l.layout = { ...(l.layout as object), [k]: v };
    },
    on: () => {}, off: () => {},
  };
}
const flush = async () => {
  for (let i = 0; i < 6; i++) await act(async () => await Promise.resolve());
};
const geoRequests = () => futureRequestLog.filter((u) => u.endsWith('.geojson'));
const vis = (m: ReturnType<typeof fakeMap>, id: string) => (m.layers.get(id)?.layout as { visibility?: string } | undefined)?.visibility;

beforeEach(() => {
  resetFutureCache();
  fakeFetch.mockClear();
  vi.stubGlobal('fetch', fakeFetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P37 B-1 불러오기(순수)', () => {
  it('사업 목록은 한 번만, 도형 파일은 따로(부르지 않으면 요청 없음)', async () => {
    await loadFutureProjects();
    await loadFutureProjects();
    expect(futureRequestLog).toEqual([FUTURE_URLS.projects]);
    await loadFutureBuildings();
    await loadFutureBuildings();
    expect(futureRequestLog).toEqual([FUTURE_URLS.projects, FUTURE_URLS.buildings]);
  });
  it('저장하지 않는다(localStorage 그대로)', async () => {
    localStorage.clear();
    await loadFutureProjects();
    expect(Object.keys(localStorage)).toEqual([]);
  });
  it('그릴 사업이 없으면 상태 none — MapView는 이때 레이어 묶음·도형 파일을 받지 않는다(P38: 실제 자료는 한양7차 1건, P41-B부터 은마까지 2건을 그린다)', () => {
    const real = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8'));
    // P63-0 §5 사업 수를 박지 않음 — 결과 파일의 권리 보류 아닌 사업(P61-2 기준 3곳: 한양7차·은마·도곡개포한신)
    expect(drawableProjects(real).map((p) => p.id)).toEqual(drawnProjectIds(real));
    expect(drawnProjectIds(real).length).toBeGreaterThanOrEqual(2);
    expect(drawableProjects({ ...real, projects: [] })).toEqual([]);
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'features', 'map', 'map', 'MapView.tsx'), 'utf8');
    expect(src).toMatch(/map\.once\('idle', \(\) => \{\s*void loadFutureProjects\(\)/);
    expect(src).toMatch(/\{future\.status === 'ready' && \(\s*<Suspense fallback=\{null\}>\s*<FutureLayer/);
    // 앱 시작(첫 화면 묶음)에서는 받지 않는다: 지도 묶음 밖에서 loader를 부르는 곳이 없다
    expect(fs.readFileSync(path.join(process.cwd(), 'src', 'main.tsx'), 'utf8')).not.toMatch(/future/);
  });
});

describe('P37 B-1 FutureLayer(가짜 지도)', () => {
  it('지금 보기(2D·3D)에서는 도형 요청 0, 계획 보기를 처음 켤 때 한 번, 다시 바꿔도 한 번', async () => {
    const map = fakeMap();
    const onDrawn = vi.fn();
    const p = { getMap: () => map as never, loaded: true, is3d: false, onDrawn };
    const r = render(createElement(FutureLayer, { ...p, view: 'now' }));
    await flush();
    r.rerender(createElement(FutureLayer, { ...p, view: 'now', is3d: true }));
    await flush();
    expect(geoRequests()).toEqual([]);
    expect(map.sources.has(FUTURE_SOURCE)).toBe(false);
    r.rerender(createElement(FutureLayer, { ...p, view: 'plan' }));
    await flush();
    expect(geoRequests()).toEqual([FUTURE_URLS.buildings]);
    expect(map.sources.get(FUTURE_SOURCE)!.promoteId).toBe('fid');
    // 2D 계획 보기 = 점선만
    expect([vis(map, FUTURE_LAYERS.fill), vis(map, FUTURE_LAYERS.outline)]).toEqual(['none', 'visible']);
    expect(onDrawn).toHaveBeenLastCalledWith(2);
    r.rerender(createElement(FutureLayer, { ...p, view: 'plan', is3d: true }));
    await flush();
    expect([vis(map, FUTURE_LAYERS.fill), vis(map, FUTURE_LAYERS.outline)]).toEqual(['visible', 'visible']);
    r.rerender(createElement(FutureLayer, { ...p, view: 'now' }));
    await flush();
    expect([vis(map, FUTURE_LAYERS.fill), vis(map, FUTURE_LAYERS.outline)]).toEqual(['none', 'none']);
    expect(onDrawn).toHaveBeenLastCalledWith(0);
    r.rerender(createElement(FutureLayer, { ...p, view: 'plan' }));
    await flush();
    expect(geoRequests()).toEqual([FUTURE_URLS.buildings]);
  });
});
