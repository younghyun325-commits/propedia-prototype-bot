// @vitest-environment jsdom
/**
 * P50 D-2 층: 순서·minzoom 15·신호등이 바뀌면 setFilter만(원천 setData 0회)·핀과 같은 목록·영역 없는 단지 핀 유지·3D면 숨김.
 */
import { createElement } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { FeatureCollection } from 'geojson';
import { FIT_STATUSES } from '../src/engine/fit';
import { FIT_AREA } from '../src/config/mapStyles';
import {
  ALL_AREA_LAYERS, AREA_BEFORE, AREA_BLDLINE_LAYER, AREA_HIT_LAYERS, areaFillLayer, areaFilterPlan, areaGroups, areaHaloLayer, areaLayers, areaLineLayer,
  areaSelectedLayer, areaSourceData,
} from '../src/features/map/areas/model';
import { shownOf } from '../src/features/map/areas/useFitAreas';
import FitAreaLayer from '../src/features/map/areas/FitAreaLayer';
import type { AppPoint } from '../src/features/map/state/appLayer';
import type { AreaPick } from '../src/lib/areaSource';

const picks = new Map<string, AreaPick>([
  ['kapt:A', { source: 'parcel', n: 1 }],
  ['kapt:B', { source: 'building', n: 2 }],
]);
const appCx = (st: Record<string, string>): FeatureCollection => ({
  type: 'FeatureCollection',
  features: Object.entries(st).map(([fid, status]) => ({ type: 'Feature', properties: { id: fid, status }, geometry: { type: 'Point', coordinates: [127, 37.5] } })),
});
const pt = (complexId: string, kind: 'apt' | 'cx'): AppPoint =>
  ({ complexId, assetType: 'apartment', name: complexId, bjd: '1168010100', lon: 127, lat: 37.5, coord: kind === 'apt' ? 'origin' : 'gis_building', originId: kind === 'apt' ? `o-${complexId}` : null, status: 'gray' }) as AppPoint;
const POINTS = [pt('kapt:A', 'cx'), pt('kapt:B', 'cx'), pt('kapt:C', 'cx')];
const byFid = new Map(POINTS.map((p) => [`cx:${p.complexId}`, p]));

describe('P50 층 정의', () => {
  const ls = areaLayers('#5d34a9');
  const ids = ls.map((l) => l.id);
  it('순서(아래 → 위): 채우기 10 → 고른 단지 강조 → 흰 받침 → 굵은 선 10 → 건물 얇은 선 → 마우스 선', () => {
    const at = (id: string) => ids.indexOf(id);
    expect(at(areaFillLayer('building', 'gray'))).toBeLessThan(at(areaSelectedLayer('parcel')));
    expect(at(areaSelectedLayer('building'))).toBeLessThan(at(areaHaloLayer('parcel')));
    expect(at(areaHaloLayer('building'))).toBeLessThan(at(areaLineLayer('parcel', 'green')));
    expect(at(areaLineLayer('building', 'gray'))).toBeLessThan(at(AREA_BLDLINE_LAYER));
    expect(ids.slice(-2)).toEqual(['fit-area-parcel-hover', 'fit-area-building-hover']);
    expect(AREA_HIT_LAYERS).toHaveLength(10);
    expect(AREA_BEFORE).toBe('app-cx-cluster');
  });
  it('모두 minzoom 15, 채우기는 신호등 무늬 그림 고정', () => {
    for (const l of ls) expect((l as { minzoom?: number }).minzoom).toBe(FIT_AREA.minZoom);
    // P52 D173: 회색은 무늬 없이 옅은 채움(tests/p52-gray-dashed)
    for (const s of FIT_STATUSES.filter((x) => x !== 'gray')) expect((ls.find((l) => l.id === areaFillLayer('parcel', s)) as { paint: Record<string, unknown> }).paint['fill-pattern']).toBe(`fit-pat-${s}`);
  });
  it('굵은 선 2.5(줌 15) · 4(17) · 5(18) px, 흰 받침 +2', () => {
    const w = (ls.find((l) => l.id === areaLineLayer('parcel', 'red')) as { paint: Record<string, unknown> }).paint['line-width'];
    expect(w).toEqual(['interpolate', ['linear'], ['zoom'], 15, 2.5, 17, 4, 18, 5]);
    expect((ls.find((l) => l.id === areaHaloLayer('parcel')) as { paint: Record<string, unknown> }).paint['line-width']).toEqual(['interpolate', ['linear'], ['zoom'], 15, 4.5, 17, 6, 18, 7]);
  });
});

describe('P50 같은 목록 · 영역 없는 단지 핀', () => {
  it('핀 목록(appCx 점)에서 영역이 있는 단지만 원천·신호등별로, 영역 없는 단지(kapt:C)는 drawn 밖 = 핀 유지', () => {
    const { groups, drawn } = areaGroups(shownOf(appCx({ 'cx:kapt:A': 'green', 'cx:kapt:B': 'red', 'cx:kapt:C': 'yellow' }), byFid), picks);
    expect(groups.parcel.green).toEqual(['cx:kapt:A']);
    expect(groups.building.red).toEqual(['cx:kapt:B']);
    expect([...drawn].sort()).toEqual(['cx:kapt:A', 'cx:kapt:B']);
  });
  it('범례 필터·관심 단지만 보기로 핀에서 빠진 단지는 영역에서도 빠진다(같은 목록)', () => {
    const { drawn } = areaGroups(shownOf(appCx({ 'cx:kapt:B': 'red' }), byFid), picks);
    expect([...drawn]).toEqual(['cx:kapt:B']);
  });
});

function fakeMap() {
  const calls = { setFilter: [] as string[], setData: 0, addSource: [] as string[], addLayer: [] as string[], vis: new Map<string, string>() };
  const layers = new Set<string>();
  const sources = new Set<string>();
  const images = new Set<string>();
  const map = {
    getLayer: (id: string) => (layers.has(id) ? { id } : undefined),
    getSource: (id: string) => (sources.has(id) ? { setData: () => void calls.setData++ } : undefined),
    addSource: (id: string) => (sources.add(id), calls.addSource.push(id)),
    addLayer: (l: { id: string; layout?: { visibility?: string } }) => (layers.add(l.id), calls.addLayer.push(l.id), calls.vis.set(l.id, l.layout?.visibility ?? 'visible')),
    setFilter: (id: string) => void calls.setFilter.push(id),
    setPaintProperty: () => {},
    setLayoutProperty: (id: string, _p: string, v: string) => void calls.vis.set(id, v),
    getLayoutProperty: (id: string) => calls.vis.get(id),
    hasImage: (id: string) => images.has(id),
    addImage: (id: string) => void images.add(id),
    on: () => {},
    off: () => {},
    once: () => {},
  };
  return { map, calls, images };
}

describe('P50 FitAreaLayer', () => {
  const data = areaSourceData(
    {
      parcels: { features: [{ properties: { id: 'kapt:A', pnus: ['1'], check: 'ok' }, geometry: { type: 'MultiPolygon', coordinates: [] } }] },
      footprints: { features: [{ properties: { id: 'kapt:B', buildings: 2 }, geometry: { type: 'MultiPolygon', coordinates: [] } }] },
    },
    picks,
    new Map(POINTS.map((p) => [p.complexId, { fid: `cx:${p.complexId}`, name: p.name }])),
  );
  const g1 = areaGroups(shownOf(appCx({ 'cx:kapt:A': 'green', 'cx:kapt:B': 'red' }), byFid), picks).groups;
  const g2 = areaGroups(shownOf(appCx({ 'cx:kapt:A': 'red', 'cx:kapt:B': 'blue' }), byFid), picks).groups;
  it('원천 자료는 한 번 넣고, 신호등이 바뀌면 setFilter만(setData 0회), 무늬 그림 5개 등록', () => {
    const { map, calls, images } = fakeMap();
    const props = { getMap: () => map as never, loaded: true, data, selectedFid: null, hoveredFid: null, visible: true, selectedColor: '#5d34a9' };
    const r = render(createElement(FitAreaLayer, { ...props, groups: g1 }));
    expect(calls.addSource.sort()).toEqual(['fit-area-building', 'fit-area-parcel']);
    expect(calls.addLayer).toEqual(ALL_AREA_LAYERS);
    // P52 D173: 회색 무늬 그림이 없어 4개
    expect(images.size).toBe(4);
    const before = calls.setFilter.length;
    r.rerender(createElement(FitAreaLayer, { ...props, groups: g2 }));
    expect(calls.setFilter.length).toBeGreaterThan(before);
    expect(calls.setData).toBe(0);
    expect(calls.addSource).toHaveLength(2);
  });
  it('3D·줌 14 이하(visible=false)면 모든 영역 층을 숨긴다', () => {
    const { map, calls } = fakeMap();
    render(createElement(FitAreaLayer, { getMap: () => map as never, loaded: true, data, groups: g1, selectedFid: null, hoveredFid: null, visible: false, selectedColor: '#5d34a9' }));
    for (const id of ALL_AREA_LAYERS) expect(calls.vis.get(id)).toBe('none');
  });
  it('filter 계획: 채우기·선 = 그 신호등 id, 건물 얇은 선 = 필지로 그린 단지, 고른 단지 강조', () => {
    const plan = areaFilterPlan(g1, 'cx:kapt:A', null);
    const f = new Map(plan.filters);
    expect(f.get(areaFillLayer('parcel', 'green'))).toEqual(['in', ['get', 'id'], ['literal', ['cx:kapt:A']]]);
    expect(f.get(AREA_BLDLINE_LAYER)).toEqual(['in', ['get', 'id'], ['literal', ['cx:kapt:A']]]);
    expect(f.get(areaSelectedLayer('parcel'))).toEqual(['in', ['get', 'id'], ['literal', ['cx:kapt:A']]]);
    expect(f.get(areaSelectedLayer('building'))).toEqual(['in', ['get', 'id'], ['literal', []]]);
  });
  it('단지 900곳 다시 칠하기(filter 계산) 50ms 안', () => {
    const many = new Map<string, AreaPick>();
    const pts: AppPoint[] = [];
    const st: Record<string, string> = {};
    for (let i = 0; i < 900; i++) {
      many.set(`k${i}`, { source: i % 2 ? 'parcel' : 'building', n: 1 });
      pts.push({ ...pt(`k${i}`, 'cx') });
      st[`cx:k${i}`] = FIT_STATUSES[i % 5]!;
    }
    const bf = new Map(pts.map((p) => [`cx:${p.complexId}`, p]));
    const t0 = performance.now();
    const { groups } = areaGroups(shownOf(appCx(st), bf), many);
    areaFilterPlan(groups, 'cx:k1', 'cx:k2');
    expect(performance.now() - t0).toBeLessThan(50);
  });
});
