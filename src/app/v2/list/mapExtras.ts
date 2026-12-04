/**
 * DS10 S12 새 지도 "늦게 받는 묶음" — `/list` 정적 묶음 상한(60KB) 밖. ListMap이 더 그릴 것이 생길 때(점 레이어·새 레이어·찜·동 보기) 한 번 받는다.
 *  - 레이어(D553): 통학구역 외곽선(school-zones.geojson) · 중개사무소 점(brokers.json, 줌 15 이상, 번호·순위·대표자명 없음) · 고시 필지 선(propedia_parcels.geojson —
 *    포함 실선 · 포함될 수 있음 점선 · 참고 가는 점선, `/pro` GOSI_LINK_STYLE 굵기·모양).
 *  - 시설 카드(D556): 지하철역·학교·생활 점·중개사무소를 누르면 이름 · 종류 + [반경 500m · 1km](D557 — 직선 원 + 그 안 목록 단지 수). 버스 정류장이면 지나는 노선 번호 →
 *    누르면 노선 선(D558 — `/pro` routeLine 그대로, 정류장 순서를 직선으로 이음, "실제 도로와 다를 수 있어요").
 *  - 찜 표시(D555): 찜한 단지 점 둘레 분홍 고리.
 *  - 동 보기(D559): 고른 동 바깥을 옅게 덮고 경계를 굵게 · 지도를 멈추면 가운데 동을 알려 목록이 따라옴(줌 13 이상).
 * 모든 자료는 같은 출처 정적 파일을 처음 필요할 때 한 번(세션 메모리).
 */
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MlMap, MapMouseEvent } from 'maplibre-gl';
import { routeGeometry, ROUTE_BASIS } from '../../../features/map/infra/routeLine';
import { haversine } from '../../../features/map/infra/radius';
import { plainMapFar as MF } from '../../../copy/plainMapFar';
import { plainList as L } from '../../../copy/plainList';
import type { LayerId, LayerState } from './listV2Model';

export const EXTRA_FILES = {
  schoolZone: '/data/gangnam/school-zones.geojson',
  brokers: '/data/gangnam/brokers.json',
  gosiParcel: '/data/map/layers/propedia_parcels.geojson',
  busStops: '/data/map/layers/bus_stops.geojson',
  busRoutes: '/data/map/layers/bus_routes.json',
  bjd: '/data/map/base/bjd.geojson',
} as const;
import { BROKER_MINZOOM, PARCEL_MINZOOM } from './mapConsts';
export const FOLLOW_MINZOOM = 13;
export const RADII_M = [500, 1000] as const;
const ZONE_COLOR = '#b45309';
const PARCEL_COLOR = '#7c3aed';
const ROUTE_COLOR = '#15803d';
const WATCH_COLOR = '#e11d48';
const POINT_KINDS: Record<string, string> = { 'pt-subway': 'subway', 'pt-school': 'school', 'pt-bus': 'bus', 'pt-mart': 'mart', 'pt-hospital': 'hospital', 'pt-park': 'park', 'x-brokers': 'brokers' };

type Pin = { lng: number; lat: number; cx: string };
type Fc = { type: 'FeatureCollection'; features: unknown[] };
const EMPTY: Fc = { type: 'FeatureCollection', features: [] };

const cache = new Map<string, Promise<unknown>>();
const getJson = <T>(u: string): Promise<T | null> => {
  if (!cache.has(u)) cache.set(u, fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return cache.get(u) as Promise<T | null>;
};
/** 시험용 */
export function resetExtrasCache(): void {
  cache.clear();
}

/** 순수: 원 다각형(64점, 직선 반경 m) */
export function circlePolygon(lng: number, lat: number, m: number, steps = 64): number[][] {
  const out: number[][] = [];
  const dLat = m / 111320;
  const dLng = m / (111320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    out.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return out;
}
/** 순수: 반경 안 목록 단지 수(직선) */
export const pinsWithin = (pins: readonly Pin[], lng: number, lat: number, m: number): number => pins.filter((p) => haversine(lng, lat, p.lng, p.lat) <= m).length;

/** 순수: 점이 고리 안인지(광선 교차) */
function inRing(x: number, y: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi = 0, yi = 0] = ring[i]!;
    const [xj = 0, yj = 0] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
type Bjd = { code: string; name: string; polys: number[][][][] };
/** 순수: 그 점이 든 동(없으면 null) */
export function dongAt(dongs: readonly Bjd[], lng: number, lat: number): Bjd | null {
  return dongs.find((d) => d.polys.some((p) => inRing(lng, lat, p[0] ?? []))) ?? null;
}
/** 순수: 동 바깥 덮개(강남구 둘레 큰 사각형 − 고른 동) */
export function dongMask(d: Bjd): unknown {
  const outer = [
    [126.9, 37.4],
    [127.25, 37.4],
    [127.25, 37.6],
    [126.9, 37.6],
    [126.9, 37.4],
  ];
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [outer, ...d.polys.map((p) => p[0] ?? [])] } };
}

export interface ExtrasOptions {
  before: string;
  reduce: boolean;
  /** 지금 지도 위 목록 단지(반경 수·찜 고리) */
  getPins: () => readonly Pin[];
  /** 지도를 멈췄을 때 가운데 동(목록 따라가기) */
  onCenterDong?: (code: string | null) => void;
  /** DS12-C C4(D602) 고른 단지(시설 카드 직선거리) */
  getSelected?: () => { name: string; lng: number; lat: number } | null;
}
export interface ExtrasControl {
  setLayers: (l: LayerState) => void;
  setWatched: (cx: ReadonlySet<string>) => void;
  setFocusDong: (code: string | null) => void;
  /** 지도 누르기 — 시설·중개사무소를 눌렀으면 카드를 열고 true */
  onClick: (e: MapMouseEvent) => boolean;
  remove: () => void;
}

export function startExtras(m: MlMap, opts: ExtrasOptions): ExtrasControl {
  const before = m.getLayer(opts.before) ? opts.before : undefined;
  const src = (id: string, data: unknown = EMPTY) => {
    if (!m.getSource(id)) m.addSource(id, { type: 'geojson', data: data as never });
  };
  for (const id of ['x-schoolzone', 'x-brokers', 'x-parcel', 'x-route', 'x-radius', 'x-dong', 'x-watch']) src(id);
  const add = (spec: maplibregl.LayerSpecification) => {
    if (!m.getLayer(spec.id)) m.addLayer(spec, before);
  };
  add({ id: 'x-dong-mask', type: 'fill', source: 'x-dong', filter: ['==', ['get', 'k'], 'mask'], paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.45 } });
  add({ id: 'x-dong-line', type: 'line', source: 'x-dong', filter: ['==', ['get', 'k'], 'line'], paint: { 'line-color': '#1f2328', 'line-width': 2.5 } });
  add({ id: 'x-schoolzone', type: 'line', source: 'x-schoolzone', layout: { visibility: 'none' }, paint: { 'line-color': ZONE_COLOR, 'line-width': 1.5, 'line-dasharray': [3, 2], 'line-opacity': 0.8 } });
  add({ id: 'x-parcel', type: 'line', source: 'x-parcel', minzoom: PARCEL_MINZOOM, filter: ['==', ['get', 'inclusion'], 'included'], layout: { visibility: 'none' }, paint: { 'line-color': PARCEL_COLOR, 'line-width': 2 } });
  add({ id: 'x-parcel-likely', type: 'line', source: 'x-parcel', minzoom: PARCEL_MINZOOM, filter: ['==', ['get', 'inclusion'], 'likely'], layout: { visibility: 'none' }, paint: { 'line-color': PARCEL_COLOR, 'line-width': 2, 'line-dasharray': [2, 1.5] } });
  add({ id: 'x-parcel-ref', type: 'line', source: 'x-parcel', minzoom: PARCEL_MINZOOM, filter: ['!', ['in', ['get', 'inclusion'], ['literal', ['included', 'likely']]]], layout: { visibility: 'none' }, paint: { 'line-color': PARCEL_COLOR, 'line-width': 1, 'line-dasharray': [1, 2] } });
  add({ id: 'x-brokers', type: 'circle', source: 'x-brokers', minzoom: BROKER_MINZOOM, layout: { visibility: 'none' }, paint: { 'circle-radius': 3.5, 'circle-color': '#4b5563', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } });
  add({ id: 'x-radius-fill', type: 'fill', source: 'x-radius', paint: { 'fill-color': '#0065ff', 'fill-opacity': 0.06 } });
  add({ id: 'x-radius-line', type: 'line', source: 'x-radius', paint: { 'line-color': '#0065ff', 'line-width': 1.5, 'line-dasharray': [2, 2] } });
  add({ id: 'x-route', type: 'line', source: 'x-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ROUTE_COLOR, 'line-width': 4, 'line-opacity': 0.9 } });
  add({ id: 'x-watch', type: 'circle', source: 'x-watch', paint: { 'circle-radius': 10, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': WATCH_COLOR, 'circle-stroke-width': 2 } });
  const setData = (id: string, data: unknown) => (m.getSource(id) as GeoJSONSource | undefined)?.setData(data as never);
  const loaded = new Set<string>();
  const load = (id: LayerId) => {
    if (loaded.has(id)) return;
    loaded.add(id);
    if (id === 'schoolZone') void getJson(EXTRA_FILES.schoolZone).then((g) => g && setData('x-schoolzone', g));
    if (id === 'gosiParcel') void getJson(EXTRA_FILES.gosiParcel).then((g) => g && setData('x-parcel', g));
    if (id === 'brokers')
      void getJson<{ brokers: { id: string; name: string; lon: number | null; lat: number | null }[] }>(EXTRA_FILES.brokers).then((b) => {
        if (!b) return;
        setData('x-brokers', {
          type: 'FeatureCollection',
          features: b.brokers.filter((x) => typeof x.lon === 'number' && typeof x.lat === 'number').map((x) => ({ type: 'Feature', properties: { name: x.name }, geometry: { type: 'Point', coordinates: [x.lon, x.lat] } })),
        });
      });
  };
  const vis = (ids: readonly string[], on: boolean) => {
    for (const id of ids) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  };

  let popup: maplibregl.Popup | null = null;
  const closeCard = () => {
    popup?.remove();
    popup = null;
    setData('x-radius', EMPTY);
  };
  const busStopsP = () => getJson<{ features: { properties: { ars_no: string; name: string; lon: number; lat: number; route_ids?: string[] } }[] }>(EXTRA_FILES.busStops);
  const busRoutesP = () => getJson<{ routes: { route_id: string; route_no: string; gangnam_stop_ids: string[] }[] }>(EXTRA_FILES.busRoutes);
  const drawRoute = async (routeId: string) => {
    const [stops, routes] = await Promise.all([busStopsP(), busRoutesP()]);
    const r = routes?.routes.find((x) => x.route_id === routeId);
    if (!r || !stops) return;
    const at = new Map(stops.features.map((f) => [f.properties.ars_no, { lon: f.properties.lon, lat: f.properties.lat }] as const));
    setData('x-route', routeGeometry(routeId, r.gangnam_stop_ids, (ars) => at.get(ars) ?? null).lines);
  };

  const cardEl = (kind: string, name: string, at: maplibregl.LngLat): HTMLElement => {
    const el = document.createElement('div');
    el.className = 'v2l-redev-card v2l-fac-card';
    el.setAttribute('data-testid', 'v2l-fac-card');
    const n = document.createElement('p');
    n.className = 'v2l-redev-card__name';
    n.setAttribute('data-role', 'name');
    n.textContent = name || L.extras.noName;
    const k = document.createElement('p');
    k.className = 'v2l-redev-card__line';
    k.textContent = L.extras.kinds[kind] ?? '';
    const acts = document.createElement('div');
    acts.className = 'v2l-gosi-card__acts';
    const note = document.createElement('p');
    note.className = 'v2l-redev-card__line';
    note.setAttribute('data-testid', 'v2l-fac-radius');
    for (const r of RADII_M) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'v2l-redev-card__link';
      b.setAttribute('data-testid', `v2l-fac-radius-${r}`);
      b.textContent = L.extras.radius(r);
      b.addEventListener('click', () => {
        setData('x-radius', { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circlePolygon(at.lng, at.lat, r)] } });
        note.textContent = L.extras.radiusCount(r, pinsWithin(opts.getPins(), at.lng, at.lat, r));
      });
      acts.append(b);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'v2l-redev-card__close';
    close.textContent = L.extras.close;
    close.addEventListener('click', closeCard);
    acts.append(close);
    el.append(n, k);
    // DS12-C C4(D602) 고른 단지가 있으면 그 단지에서 직선거리 한 줄
    const sel = opts.getSelected?.();
    if (sel) {
      const d = document.createElement('p');
      d.className = 'v2l-redev-card__line';
      d.setAttribute('data-testid', 'v2l-fac-dist');
      d.textContent = MF.fromSelected(sel.name, haversine(sel.lng, sel.lat, at.lng, at.lat));
      el.append(d);
    }
    el.append(acts, note);
    if (kind === 'bus') {
      // 같은 이름·가까운(60m) 정류장의 노선 번호 → 누르면 노선 선
      void Promise.all([busStopsP(), busRoutesP()]).then(([stops, routes]) => {
        const s = stops?.features.find((f) => f.properties.name === name && haversine(at.lng, at.lat, f.properties.lon, f.properties.lat) < 60);
        const ids = s?.properties.route_ids ?? [];
        const list = (routes?.routes ?? []).filter((x) => ids.includes(x.route_id)).slice(0, 12);
        if (!list.length) return;
        const row = document.createElement('div');
        row.className = 'v2l-fac-routes';
        row.setAttribute('data-testid', 'v2l-fac-routes');
        for (const x of list) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'v2l-fac-route';
          b.textContent = x.route_no;
          b.addEventListener('click', () => void drawRoute(x.route_id));
          row.append(b);
        }
        const basis = document.createElement('p');
        basis.className = 'v2l-redev-card__line';
        basis.setAttribute('data-copy', 'meta');
        basis.textContent = L.extras.routeNote;
        void ROUTE_BASIS;
        el.append(row, basis);
      });
    }
    return el;
  };

  // 동 보기 · 따라가기
  let dongs: Bjd[] | null = null;
  const dongsP = () =>
    getJson<{ features: { properties: { bjd_code: string; name: string }; geometry: { type: string; coordinates: unknown } }[] }>(EXTRA_FILES.bjd).then((g) => {
      dongs ??= (g?.features ?? []).map((f) => ({ code: f.properties.bjd_code, name: f.properties.name, polys: f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]) }));
      return dongs;
    });
  const onMoveEnd = () => {
    if (!opts.onCenterDong || m.getZoom() < FOLLOW_MINZOOM) return;
    const c = m.getCenter();
    void dongsP().then((ds) => opts.onCenterDong?.(dongAt(ds, c.lng, c.lat)?.code ?? null));
  };
  m.on('moveend', onMoveEnd);

  return {
    setLayers(l) {
      for (const id of ['schoolZone', 'brokers', 'gosiParcel'] as const) if (l[id]) load(id);
      vis(['x-schoolzone'], l.schoolZone);
      vis(['x-brokers'], l.brokers);
      vis(['x-parcel', 'x-parcel-likely', 'x-parcel-ref'], l.gosiParcel);
      if (!l.bus) setData('x-route', EMPTY);
    },
    setWatched(cx) {
      const pins = opts.getPins().filter((p) => cx.has(p.cx));
      setData('x-watch', { type: 'FeatureCollection', features: pins.map((p) => ({ type: 'Feature', properties: { cx: p.cx }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) });
    },
    setFocusDong(code) {
      if (!code) return setData('x-dong', EMPTY);
      void dongsP().then((ds) => {
        const d = ds.find((x) => x.code === code);
        setData(
          'x-dong',
          d
            ? {
                type: 'FeatureCollection',
                features: [
                  { ...(dongMask(d) as object), properties: { k: 'mask' } },
                  { type: 'Feature', properties: { k: 'line' }, geometry: { type: 'MultiPolygon', coordinates: d.polys } },
                ],
              }
            : EMPTY,
        );
      });
    },
    onClick(e) {
      const ids = Object.keys(POINT_KINDS).filter((id) => m.getLayer(id) && m.getLayoutProperty(id, 'visibility') === 'visible');
      const f = ids.length ? m.queryRenderedFeatures(e.point, { layers: ids })[0] : undefined;
      if (!f) return false;
      closeCard();
      const at = (f.geometry as unknown as { coordinates: [number, number] }).coordinates;
      const ll = new maplibregl.LngLat(at[0], at[1]);
      const name = typeof f.properties?.name === 'string' ? f.properties.name : '';
      popup = new maplibregl.Popup({ className: 'v2l-zonecard', closeButton: false, closeOnClick: true, maxWidth: '280px', offset: 8, anchor: 'top' })
        .setLngLat(ll)
        .setDOMContent(cardEl(POINT_KINDS[f.layer.id] ?? '', name, ll))
        .addTo(m);
      popup.on('close', () => setData('x-radius', EMPTY));
      // 좁은 창: 아래 목록 시트에 카드가 가리지 않게 누른 자리를 위쪽(높이 25%)으로(구역 카드와 같은 규칙, D538)
      const box = m.getContainer();
      if (box.clientWidth < 900) m.easeTo({ center: ll, offset: [0, -Math.round(box.clientHeight * 0.25)], duration: opts.reduce ? 0 : 300 });
      return true;
    },
    remove() {
      closeCard();
      m.off('moveend', onMoveEnd);
      for (const id of ['x-dong-mask', 'x-dong-line', 'x-schoolzone', 'x-parcel', 'x-parcel-likely', 'x-parcel-ref', 'x-brokers', 'x-radius-fill', 'x-radius-line', 'x-route', 'x-watch']) if (m.getLayer(id)) m.removeLayer(id);
      for (const id of ['x-schoolzone', 'x-brokers', 'x-parcel', 'x-route', 'x-radius', 'x-dong', 'x-watch']) if (m.getSource(id)) m.removeSource(id);
    },
  };
}
