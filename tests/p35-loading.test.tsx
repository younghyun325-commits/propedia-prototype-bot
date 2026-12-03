/**
 * P35 D-1 건물 파일 불러오기: 2D에서는 건물 요청 0, 3D에서 고른 동 + 인접 동만, 동을 바꾸면 빠진 것만 더 받는다(세션 메모리 캐시).
 * 가짜 지도·가짜 fetch(작은 합성 표본)로 Buildings3D를 그려 본다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import Buildings3D from '../src/features/map/three/Buildings3D';
import { cachedDongs, loadDongFile, loadManifest, mergeBuildings, missingDongs, requestLog, resetBuildingCache, wantedDongs, type BuildingFC } from '../src/features/map/three/loader';
import { gangnamLoaders } from '../src/data/loadGangnam';
import { BUILDINGS_MANIFEST_URL, type BuildingsManifest } from '../src/data/buildingFiles';
import { BLD_LAYER_IDS, BLD_SOURCE } from '../src/features/map/three/ids';
import { useMapStore } from '../src/features/map/state/useMapStore';

const D = { yeoksam: '1168010100', samseong: '1168010500', daechi: '1168010600', nonhyeon: '1168010800', apgujeong: '1168011000', sinsa: '1168010700', cheongdam: '1168010400' };
const ADJ: Record<string, string[]> = {
  [D.yeoksam]: [D.samseong, D.daechi, D.nonhyeon],
  [D.apgujeong]: [D.cheongdam, D.sinsa],
};
const dongs = [D.yeoksam, D.samseong, D.daechi, D.nonhyeon, D.apgujeong, D.cheongdam];
const MANIFEST: BuildingsManifest = {
  generated_at: 'x',
  as_of: '2026-11-09',
  source: { title: 't', url: 'https://www.data.go.kr/data/15052097/fileData.do' },
  height_bases: ['register', 'gis', 'floors', 'none'],
  dongs: Object.fromEntries(dongs.map((d) => [d, { file: `${d}.geojson`, buildings: 2, gzip_kb: 1, stale: 1, as_of: '2026-11-09' }])),
};
const fc = (bjd: string): BuildingFC => ({
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { id: `g${bjd}1`, pnu: `${bjd}100010000`, height_basis: 'gis', h: 20, complex_id: `kapt:${bjd}` }, geometry: { type: 'Polygon', coordinates: [[[127, 37.5], [127.001, 37.5], [127.001, 37.501], [127, 37.5]]] } },
    { type: 'Feature', properties: { id: `g${bjd}2`, pnu: `${bjd}100020000`, height_basis: 'none', stale: true }, geometry: { type: 'Polygon', coordinates: [[[127, 37.5], [127.001, 37.5], [127.001, 37.501], [127, 37.5]]] } },
  ],
});
const fakeFetch = vi.fn(async (url: string) => {
  if (url === BUILDINGS_MANIFEST_URL) return { ok: true, json: async () => MANIFEST };
  const m = /(\d{10})\.geojson$/.exec(url);
  return m ? { ok: true, json: async () => fc(m[1]!) } : { ok: false, json: async () => null };
});

/** 소스·레이어·feature-state를 기억하는 가짜 지도 */
function fakeMap() {
  const sources = new Map<string, unknown>();
  const layers = new Map<string, Record<string, unknown>>();
  const states = new Map<string, unknown>();
  const handlers = new Map<string, (() => void)[]>();
  return {
    sources,
    layers,
    states,
    isStyleLoaded: () => true,
    getSource: (id: string) => (sources.has(id) ? { setData: (d: unknown) => sources.set(id, d) } : undefined),
    addSource: (id: string, s: unknown) => sources.set(id, s),
    getLayer: (id: string) => layers.get(id),
    addLayer: (l: Record<string, unknown>) => layers.set(String(l.id), l),
    setLayoutProperty: (id: string, k: string, v: unknown) => {
      const l = layers.get(id);
      if (l) l.layout = { ...(l.layout as object), [k]: v };
    },
    setFilter: () => {},
    setFeatureState: (t: { id: string }, s: unknown) => states.set(t.id, s),
    on: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
    off: () => {},
    once: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
  };
}

beforeEach(() => {
  resetBuildingCache();
  fakeFetch.mockClear();
  vi.stubGlobal('fetch', fakeFetch);
  vi.spyOn(gangnamLoaders.bjdAdjacency, 'load').mockResolvedValue({ generated_at: 'x', source: 's', tolerance_m: 5, adjacency: ADJ } as never);
  useMapStore.setState({ buildingsLoaded: [], force3d: false });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const dongRequests = () => requestLog.filter((u) => u.endsWith('.geojson'));
const flush = async () => {
  for (let i = 0; i < 6; i++) await act(async () => await Promise.resolve());
};

describe('P35 D-1 불러오기 규칙(순수)', () => {
  it('받을 동 = 고른 동 + 인접 동(목록에 있는 것만), 받은 것은 빼기', () => {
    expect(wantedDongs(D.yeoksam, ADJ, dongs)).toEqual([D.yeoksam, D.samseong, D.daechi, D.nonhyeon]);
    expect(wantedDongs(D.apgujeong, ADJ, dongs)).toEqual([D.apgujeong, D.cheongdam]); // 신사동은 목록에 없음
    expect(wantedDongs(null, ADJ, dongs)).toEqual([]);
    expect(missingDongs([D.yeoksam, D.samseong], [D.samseong])).toEqual([D.yeoksam]);
  });
  it('같은 파일은 한 번만 받는다(세션 메모리)', async () => {
    await loadDongFile(D.yeoksam, MANIFEST);
    await loadDongFile(D.yeoksam, MANIFEST);
    expect(dongRequests()).toEqual([`/data/gangnam/buildings/${D.yeoksam}.geojson`]);
    expect(cachedDongs()).toEqual([D.yeoksam]);
  });
  it('목록 파일이 없으면(404) null — 3D를 숨긴다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => null })));
    expect(await loadManifest()).toBeNull();
  });
  it('합치기: bjd 속성을 붙이고 stale은 단지 색 대상에서 뺀다', () => {
    const m = mergeBuildings(new Map([[D.yeoksam, fc(D.yeoksam)]]));
    expect(m.fc.features.every((f) => f.properties.bjd === D.yeoksam)).toBe(true);
    expect(m.counts).toEqual({ total: 2, stale: 1, byDong: { [D.yeoksam]: 2 } });
    expect([...m.byComplex]).toEqual([[`kapt:${D.yeoksam}`, [`g${D.yeoksam}1`]]]);
  });
  it('localStorage에 저장하지 않는다', async () => {
    localStorage.clear();
    await loadDongFile(D.yeoksam, MANIFEST);
    expect(Object.keys(localStorage)).toEqual([]);
  });
});

describe('P35 D-1 Buildings3D(가짜 지도)', () => {
  it('2D(active false)에서는 건물 요청 0, 소스·레이어도 넣지 않는다', async () => {
    const map = fakeMap();
    render(<Buildings3D getMap={() => map as never} loaded active={false} bjd={D.yeoksam} manifest={MANIFEST} complexId={null} onSlow={() => {}} />);
    await flush();
    expect(dongRequests()).toEqual([]);
    expect(map.sources.has(BLD_SOURCE)).toBe(false);
  });
  // P63-1 결정 F: 받을 동 = 화면에 보이는 동(viewDongs, MapView가 정함 — 고른 동 + 인접 동이 아님)
  it('3D: 화면에 보이는 동만 받고, 동이 바뀌면 빠진 것만 더 받는다', async () => {
    const map = fakeMap();
    const p = { getMap: () => map as never, loaded: true, active: true, manifest: MANIFEST, complexId: null, onSlow: () => {} };
    const V1 = [D.yeoksam, D.samseong, D.daechi, D.nonhyeon];
    const V2 = [D.apgujeong, D.cheongdam];
    const { rerender } = render(<Buildings3D {...p} bjd={D.yeoksam} viewDongs={V1} />);
    await flush();
    expect(dongRequests().sort()).toEqual(V1.map((d) => `/data/gangnam/buildings/${d}.geojson`).sort());
    expect(map.sources.has(BLD_SOURCE)).toBe(true);
    for (const id of BLD_LAYER_IDS) expect(map.layers.has(id)).toBe(true);
    // 단지 건물 색(feature-state)이 들어갔다(stale 건물은 빠짐)
    expect(map.states.has(`g${D.yeoksam}1`)).toBe(true);
    expect(map.states.has(`g${D.yeoksam}2`)).toBe(false);
    const before = dongRequests().length;
    rerender(<Buildings3D {...p} bjd={D.apgujeong} viewDongs={V2} />);
    await flush();
    const added = dongRequests().slice(before);
    expect(added.sort()).toEqual(V2.map((d) => `/data/gangnam/buildings/${d}.geojson`).sort());
    // 역삼동 쪽으로 돌아오면(최근 8개 안) 더 받지 않는다
    const n = dongRequests().length;
    rerender(<Buildings3D {...p} bjd={D.yeoksam} viewDongs={V1} />);
    await flush();
    expect(dongRequests().length).toBe(n);
  });
  it('3D → 2D: 레이어를 숨기고 파일은 다시 받지 않는다', async () => {
    const map = fakeMap();
    const p = { getMap: () => map as never, loaded: true, bjd: D.yeoksam, manifest: MANIFEST, complexId: null, onSlow: () => {}, viewDongs: [D.yeoksam] };
    const { rerender } = render(<Buildings3D {...p} active />);
    await flush();
    const n = dongRequests().length;
    rerender(<Buildings3D {...p} active={false} />);
    await flush();
    for (const id of BLD_LAYER_IDS) expect((map.layers.get(id)!.layout as { visibility: string }).visibility).toBe('none');
    expect(dongRequests().length).toBe(n);
  });
});
