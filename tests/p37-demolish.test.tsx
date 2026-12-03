// @vitest-environment jsdom
/**
 * P37 B-3 철거될 지금 건물 흐리게: 계획 보기에서만 bld-demolish, 지금 건물 레이어 4개에서 그 id 제외,
 * 사람이 확인한 demolish만(자동 후보는 안 씀), 지금 보기로 돌아오면 원래대로, 건물 파일을 다시 받지 않음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import Buildings3D from '../src/features/map/three/Buildings3D';
import { requestLog, resetBuildingCache } from '../src/features/map/three/loader';
import { BLD_LAYERS } from '../src/features/map/three/ids';
import { demolishFilter, demolishLayer, dongFilters, notIn } from '../src/features/map/three/layers';
import { BLD_DEMOLISH } from '../src/features/map/future/ids';
import { demolishIds } from '../src/features/map/future/model';
import { FUTURE_STYLE } from '../src/config/mapStyles';
import { building3d } from '../src/config/colors';
import { gangnamLoaders } from '../src/data/loadGangnam';
import { BUILDINGS_MANIFEST_URL, type BuildingsManifest } from '../src/data/buildingFiles';
import { useMapStore } from '../src/features/map/state/useMapStore';
import type { FutureProjectsFile } from '../src/data/future';

const Y = '1168010100';
const IDS = ['b1', 'b2', 'b3'];
const MANIFEST: BuildingsManifest = {
  generated_at: 'x', as_of: '2026-11-09', source: { title: 't', url: 'https://www.data.go.kr/data/15052097/fileData.do' },
  height_bases: ['register', 'gis', 'floors', 'none'],
  dongs: { [Y]: { file: `${Y}.geojson`, buildings: 4, gzip_kb: 1, stale: 0, as_of: '2026-11-09' } },
};
const sq = [[[127, 37.5], [127.001, 37.5], [127.001, 37.501], [127, 37.5]]];
const FC = { type: 'FeatureCollection', features: ['b1', 'b2', 'b3', 'b4'].map((id) => ({ type: 'Feature', properties: { id, height_basis: 'gis', h: 10 }, geometry: { type: 'Polygon', coordinates: sq } })) };
const fakeFetch = vi.fn(async (url: string) => (url === BUILDINGS_MANIFEST_URL ? { ok: true, json: async () => MANIFEST } : { ok: true, json: async () => FC }));

function fakeMap() {
  const sources = new Map<string, unknown>();
  const layers = new Map<string, Record<string, unknown>>();
  return {
    sources, layers,
    isStyleLoaded: () => true,
    getSource: (id: string) => (sources.has(id) ? { setData: (d: unknown) => sources.set(id, d) } : undefined),
    addSource: (id: string, s: unknown) => sources.set(id, s),
    getLayer: (id: string) => layers.get(id),
    addLayer: (l: Record<string, unknown>) => layers.set(String(l.id), l),
    setLayoutProperty: (id: string, k: string, v: unknown) => {
      const l = layers.get(id);
      if (l) l.layout = { ...(l.layout as object), [k]: v };
    },
    setFilter: (id: string, f: unknown) => {
      const l = layers.get(id);
      if (l) l.filter = f;
    },
    setFeatureState: () => {},
    on: () => {}, off: () => {}, once: () => {},
  };
}
const flush = async () => {
  for (let i = 0; i < 6; i++) await act(async () => await Promise.resolve());
};
const vis = (m: ReturnType<typeof fakeMap>, id: string) => (m.layers.get(id)!.layout as { visibility: string }).visibility;

beforeEach(() => {
  resetBuildingCache();
  vi.stubGlobal('fetch', fakeFetch);
  vi.spyOn(gangnamLoaders.bjdAdjacency, 'load').mockResolvedValue({ generated_at: 'x', source: 's', tolerance_m: 5, adjacency: {} } as never);
  useMapStore.setState({ buildingsLoaded: [], force3d: false });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('P37 B-3 필터(순수)', () => {
  it('철거 id가 없으면 P35와 같은 필터, 있으면 지금 건물 레이어 4개에서 뺀다', () => {
    const base = dongFilters(Y);
    expect(dongFilters(Y, [])).toEqual(base);
    const f = dongFilters(Y, IDS);
    for (const id of [BLD_LAYERS.flat, BLD_LAYERS.context, BLD_LAYERS.existing, BLD_LAYERS.complex]) {
      expect(f[id]).toEqual([...base[id]!, notIn(IDS)]);
    }
  });
  it('bld-demolish: 그 id만, 색 building3d.demolish, 투명도 0.25', () => {
    const l = demolishLayer(IDS) as unknown as { id: string; filter: unknown[]; paint: Record<string, unknown> };
    expect(l.id).toBe(BLD_DEMOLISH);
    expect(l.filter).toEqual(demolishFilter(IDS));
    expect(JSON.stringify(l.filter)).toContain('["in",["get","id"],["literal",["b1","b2","b3"]]]');
    expect(l.paint['fill-extrusion-color']).toBe(building3d.demolish.fill);
    expect(l.paint['fill-extrusion-opacity']).toBe(FUTURE_STYLE.demolishOpacity);
    expect(FUTURE_STYLE.demolishOpacity).toBe(0.25);
  });
  it('철거 목록은 사업 파일의 확인된 demolish만(자동 후보 파일은 읽지 않음)', () => {
    const file = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests', 'fixtures', 'future-view', 'out', 'future-projects.fixture.json'), 'utf8')) as FutureProjectsFile;
    expect(demolishIds(file.projects)).toEqual([...file.projects.flatMap((p) => p.demolish)].sort());
    expect(demolishIds(file.projects)).toHaveLength(3);
    const src = fs.readdirSync(path.join(process.cwd(), 'src')).length && fs.readFileSync(path.join(process.cwd(), 'src', 'features', 'map', 'future', 'model.ts'), 'utf8');
    expect(src).not.toMatch(/demolish-candidates/);
  });
});

describe('P37 B-3 Buildings3D(가짜 지도)', () => {
  it('지금 보기(빈 목록) → 계획 보기(철거 3) → 지금 보기: 레이어·필터만 바뀌고 건물 파일은 다시 받지 않는다', async () => {
    const map = fakeMap();
    // P63-1 결정 F: 받을 동은 viewDongs(화면에 보이는 동)
    const p = { getMap: () => map as never, loaded: true, active: true, bjd: Y, manifest: MANIFEST, complexId: null, onSlow: () => {}, viewDongs: [Y] };
    const r = render(createElement(Buildings3D, { ...p, demolish: [] }));
    await flush();
    expect(vis(map, BLD_DEMOLISH)).toBe('none');
    const files = requestLog.filter((u) => u.endsWith('.geojson')).length;
    r.rerender(createElement(Buildings3D, { ...p, demolish: IDS }));
    await flush();
    expect(vis(map, BLD_DEMOLISH)).toBe('visible');
    expect(map.layers.get(BLD_LAYERS.existing)!.filter).toEqual(dongFilters(Y, IDS)[BLD_LAYERS.existing]);
    expect(map.layers.get(BLD_DEMOLISH)!.filter).toEqual(demolishFilter(IDS));
    r.rerender(createElement(Buildings3D, { ...p, demolish: [] }));
    await flush();
    expect(vis(map, BLD_DEMOLISH)).toBe('none');
    expect(map.layers.get(BLD_LAYERS.existing)!.filter).toEqual(dongFilters(Y)[BLD_LAYERS.existing]);
    expect(requestLog.filter((u) => u.endsWith('.geojson')).length).toBe(files);
  });
  it('2D(active false)면 계획 보기여도 철거 표시를 그리지 않는다', async () => {
    const map = fakeMap();
    render(createElement(Buildings3D, { getMap: () => map as never, loaded: true, active: false, bjd: Y, manifest: MANIFEST, complexId: null, onSlow: () => {}, demolish: IDS }));
    await flush();
    expect(map.layers.has(BLD_DEMOLISH)).toBe(false);
  });
});
