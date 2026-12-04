/**
 * DS10 S7(D535) 새 지도 3D 건물 — `3D` 단추를 처음 누를 때만 받는 묶음(ListMap이 import()로 부름, `/list` 첫 묶음 밖).
 * - 건물 자료는 /pro 3D와 같은 동별 파일(public/data/gangnam/buildings, 같은 출처 정적 파일) — 받기는 features/map/three/loader 그대로(세션 메모리).
 * - 화면에 보이는 동만(최대 4곳, 줌 14 이상) 받는다. 철거 전 건물(stale)은 그리지 않는다(P35 D29와 같음).
 * - 색: 단지 건물 = 그 단지 지도 점 색(색 기준이 '건물 나이'면 나이 색 — 점과 같은 값을 받음) · 단지 밖 건물 = 연한 회색 · 고른 단지 = 진하게(불투명).
 * - 줌 15 이상만 입체. 높이 자료가 없는 건물은 평면(바닥만).
 */
import type { Map as MlMap, GeoJSONSource, LayerSpecification, MapLayerMouseEvent } from 'maplibre-gl';
import { Popup } from 'maplibre-gl';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { building3d } from '../../../config/colors';
import type { BuildingFeatureProps } from '../../../data/buildingFiles';
import { loadDongFile, loadManifest, mergeBuildings, viewportDongs, type BuildingFC, type LonLatBox } from '../../../features/map/three/loader';

export const BLD3 = { source: 'bld3', flat: 'bld3-flat', ctx: 'bld3-ctx', cx: 'bld3-cx', sel: 'bld3-sel' } as const;
export const BLD3_LAYERS = [BLD3.flat, BLD3.ctx, BLD3.cx, BLD3.sel] as const;
/** 입체로 그리는 가장 낮은 줌(S7 지시: 줌 15 이상만) */
export const BLD3_MIN_ZOOM = 15;
/** 동 파일을 받기 시작하는 줌(줌 15 가까이에서 미리) */
const LOAD_MIN_ZOOM = 14;
const MAX_DONGS = 4;
/** 단지 밖 건물 색(/pro 3D 일반 건물 색) */
export const CTX_HEX = building3d.base.fill;
export const OPACITY = { ctx: 0.5, cx: 0.8, sel: 1 } as const;
const BJD_URL = '/data/map/base/bjd.geojson';

export type Bld3Props = BuildingFeatureProps & { bjd: string; c?: string };
type Fc = FeatureCollection<Geometry, Bld3Props>;

const HEIGHT = ['coalesce', ['get', 'h'], 0];
const NOT_STALE = ['!=', ['get', 'stale'], true];
const HAS_H = ['!=', ['get', 'height_basis'], 'none'];

/** 순수: 층마다 필터(고른 단지 · DS10 S8 미래 모습에서 숨길 지금 건물 id) */
export function bld3Filters(sel: string | null, hidden: readonly string[] = []): Record<(typeof BLD3_LAYERS)[number], unknown[]> {
  const cxSel = ['==', ['get', 'complex_id'], sel ?? '__none__'];
  const isCx = ['has', 'c'];
  const shown = hidden.length > 0 ? [['!', ['in', ['get', 'id'], ['literal', [...hidden]]]]] : [];
  return {
    [BLD3.flat]: ['all', NOT_STALE, ...shown, ['==', ['get', 'height_basis'], 'none']],
    [BLD3.ctx]: ['all', NOT_STALE, ...shown, HAS_H, ['!', isCx]],
    [BLD3.cx]: ['all', NOT_STALE, ...shown, HAS_H, isCx, ['!', cxSel]],
    [BLD3.sel]: ['all', NOT_STALE, ...shown, HAS_H, isCx, cxSel],
  } as Record<(typeof BLD3_LAYERS)[number], unknown[]>;
}

/** 순수: 그릴 층(아래부터 평면 → 단지 밖 → 단지 → 고른 단지) */
export function bld3Layers(sel: string | null, hidden: readonly string[] = []): LayerSpecification[] {
  const f = bld3Filters(sel, hidden);
  return [
    { id: BLD3.flat, type: 'fill', source: BLD3.source, minzoom: BLD3_MIN_ZOOM, filter: f[BLD3.flat], paint: { 'fill-color': ['coalesce', ['get', 'c'], CTX_HEX], 'fill-opacity': 0.55 } },
    { id: BLD3.ctx, type: 'fill-extrusion', source: BLD3.source, minzoom: BLD3_MIN_ZOOM, filter: f[BLD3.ctx], paint: { 'fill-extrusion-color': CTX_HEX, 'fill-extrusion-height': HEIGHT, 'fill-extrusion-opacity': OPACITY.ctx } },
    { id: BLD3.cx, type: 'fill-extrusion', source: BLD3.source, minzoom: BLD3_MIN_ZOOM, filter: f[BLD3.cx], paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-height': HEIGHT, 'fill-extrusion-opacity': OPACITY.cx } },
    { id: BLD3.sel, type: 'fill-extrusion', source: BLD3.source, minzoom: BLD3_MIN_ZOOM, filter: f[BLD3.sel], paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-height': HEIGHT, 'fill-extrusion-opacity': OPACITY.sel } },
  ] as unknown as LayerSpecification[];
}

/** 순수: 합친 건물에 단지 색(c)을 입힌다 — 지도 점에 없는 단지(조건에서 빠져 점이 없는 단지 등)의 건물은 단지 밖과 같은 회색 */
export function colorBuildings(fc: FeatureCollection<Geometry, BuildingFeatureProps & { bjd: string }>, colorById: ReadonlyMap<string, string>): Fc {
  const features: Feature<Geometry, Bld3Props>[] = fc.features.map((f) => {
    const c = f.properties.complex_id ? colorById.get(f.properties.complex_id) : undefined;
    return c ? { ...f, properties: { ...f.properties, c } } : (f as Feature<Geometry, Bld3Props>);
  });
  return { type: 'FeatureCollection', features };
}

/** 동 상자(한 번 받음) */
let boxesP: Promise<{ code: string; box: LonLatBox }[]> | null = null;
function dongBoxes(): Promise<{ code: string; box: LonLatBox }[]> {
  boxesP ??= fetch(BJD_URL)
    .then((r) => (r.ok ? r.json() : null))
    .then((g: { features?: { properties: { bjd_code: string }; geometry: { type: string; coordinates: unknown } }[] } | null) =>
      (g?.features ?? []).map((f) => {
        const pts = (f.geometry.coordinates as unknown[]).flat(f.geometry.type === 'Polygon' ? 1 : 2) as number[][];
        const xs = pts.map((p) => p[0] ?? 0);
        const ys = pts.map((p) => p[1] ?? 0);
        return { code: f.properties.bjd_code, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as LonLatBox };
      }),
    )
    .catch(() => {
      boxesP = null;
      return [];
    });
  return boxesP;
}

/** 순수: 건물 카드 글(높이 근거별 — 층수 어림은 '확인 전', 층고 숫자는 쓰지 않음) */
export function buildingCardText(p: Partial<Pick<BuildingFeatureProps, 'h' | 'floors' | 'height_basis'>>): string {
  const n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('ko-KR');
  const fl = p.floors ? ` · 지상 ${p.floors}층` : '';
  if (!p.height_basis || p.height_basis === 'none' || typeof p.h !== 'number') return `높이 자료가 없어요${fl}`;
  if (p.height_basis === 'floors') return `높이 약 ${n1(p.h)}m${fl} · 층수로 어림한 높이(확인 전)`;
  return `높이 ${n1(p.h)}m${fl} · 건물 자료 높이`;
}

export interface Bld3Control {
  /** 단지 색·고른 단지가 바뀌면 */
  update(colorById: ReadonlyMap<string, string>, sel: string | null): void;
  /** DS10 S8 미래 모습: 그리지 않을 지금 건물 id(빈 목록이면 모두 그림) */
  setHidden(ids: readonly string[]): void;
  /** 끄기(층·소스를 지도에서 뺌 — 받은 파일은 메모리에 남김) */
  remove(): void;
}

/**
 * 3D 건물을 지도에 넣는다. `before` 층 아래로(가격 글씨·점보다 아래).
 * 받은 건물을 처음 그릴 때부터 지도가 멈출 때까지 걸린 시간을 onFirstPaint로 알린다(받는 시간은 빼고 그리는 시간만) — 느린 기기 판단은 부르는 쪽.
 */
export function start3d(map: MlMap, opts: { colorById: ReadonlyMap<string, string>; sel: string | null; hidden?: readonly string[]; before?: string; onFirstPaint?: (ms: number) => void }): Bld3Control {
  let colorById = opts.colorById;
  let sel = opts.sel;
  let hidden = opts.hidden ?? [];
  const applyFilters = () => {
    const f = bld3Filters(sel, hidden);
    for (const id of BLD3_LAYERS) if (map.getLayer(id)) map.setFilter(id, f[id] as never);
  };
  let alive = true;
  let measured = false;
  const byDong = new Map<string, BuildingFC>();
  map.addSource(BLD3.source, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const before = opts.before && map.getLayer(opts.before) ? opts.before : undefined;
  for (const l of bld3Layers(sel, hidden)) map.addLayer(l, before);
  const paint = () => {
    if (!alive) return;
    if (!measured && byDong.size > 0 && map.getZoom() >= BLD3_MIN_ZOOM) {
      measured = true;
      const t0 = performance.now();
      map.once('idle', () => {
        if (alive) opts.onFirstPaint?.(performance.now() - t0);
      });
    }
    (map.getSource(BLD3.source) as GeoJSONSource | undefined)?.setData(colorBuildings(mergeBuildings(byDong).fc, colorById) as never);
  };
  const refresh = async () => {
    if (!alive || map.getZoom() < LOAD_MIN_ZOOM) return;
    const [manifest, boxes] = await Promise.all([loadManifest(), dongBoxes()]);
    if (!alive || !manifest) return;
    const b = map.getBounds();
    const c = map.getCenter();
    const want = viewportDongs([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], [c.lng, c.lat], boxes, Object.keys(manifest.dongs), null, MAX_DONGS);
    const missing = want.filter((d) => !byDong.has(d));
    if (missing.length === 0) return;
    const got = await Promise.all(missing.map((d) => loadDongFile(d, manifest).then((fc) => [d, fc] as const).catch(() => null)));
    for (const g of got) if (g) byDong.set(g[0], g[1]);
    paint();
  };
  const onMoveEnd = () => void refresh();
  map.on('moveend', onMoveEnd);
  void refresh();
  // DS10 S12(D566) 단지 밖 건물을 누르면 작은 카드(높이 · 지상 층수 · 높이 근거) — 층수로 어림한 높이는 '확인 전'(층고 규칙 숫자는 쓰지 않음)
  let card: Popup | null = null;
  const onBld = (e: MapLayerMouseEvent) => {
    const p = e.features?.[0]?.properties as Partial<BuildingFeatureProps> | undefined;
    if (!p) return;
    card?.remove();
    const el = document.createElement('div');
    el.className = 'v2l-redev-card v2l-bld-card';
    el.setAttribute('data-testid', 'v2l-bld-card');
    el.textContent = buildingCardText(p);
    card = new Popup({ className: 'v2l-zonecard', closeButton: false, closeOnClick: true, maxWidth: '260px', offset: 8 }).setLngLat(e.lngLat).setDOMContent(el).addTo(map);
  };
  for (const id of [BLD3.ctx, BLD3.flat]) map.on('click', id, onBld);
  return {
    update(next, nextSel) {
      colorById = next;
      if (nextSel !== sel) {
        sel = nextSel;
        applyFilters();
      }
      paint();
    },
    setHidden(ids) {
      hidden = ids;
      applyFilters();
    },
    remove() {
      alive = false;
      map.off('moveend', onMoveEnd);
      for (const id of [BLD3.ctx, BLD3.flat]) map.off('click', id, onBld);
      card?.remove();
      for (const id of BLD3_LAYERS) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(BLD3.source)) map.removeSource(BLD3.source);
    },
  };
}
