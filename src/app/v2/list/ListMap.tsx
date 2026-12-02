/**
 * DS4 새 리스트 화면 지도(지연 묶음 — `/list`에 들어와 자료가 준비된 뒤에만 이 파일과 MapLibre를 받는다).
 * 기존 지도 코드를 다시 쓴다: MapLibre + 배경 지도 설정(/api/map-config 키 → features/map basemapTileSources, A07 미니 지도와 같은 길). 새 외부 지도 없음.
 * 성능(D416): 가격 핀·묶음 원은 심볼 레이어(그림은 캔버스로 한 번 그려 등록 — 스타일에 글꼴이 없어서, P52와 같은 방식), DOM 마커는 고른 단지 하나(PricePin)와 데스크톱 팝오버만.
 * 지도 타일 요청에는 타일 좌표만 — 개인 금액·조건 값은 실리지 않는다.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MlMap, StyleSpecification } from 'maplibre-gl';
import { basemapTileSources } from '../../../features/map/map/basemapStatus';
import { createPricePinElement } from '../../../ui/pricePinDom';
import { CLUSTER_MAX_ZOOM, STATION_RADII, STATION_RING_MIN_ZOOM, circlePolygon, focusCamera, type LayerState, type PinFeature } from './listV2Model';

maplibregl.setWorkerUrl(workerUrl);

/** 기존 배경 지도 키 주소(미니 지도와 같은 값) */
const MAP_CONFIG_URL = '/api/map-config';
/** 역 점(원본 지도 스냅샷 OA-21232, 같은 출처 정적 파일 — 역 반경 레이어를 켤 때 한 번) */
export const STATIONS_URL = '/data/map/layers/stations.geojson';

const BLUE = '#0065ff';
const RED = '#e64040';
const INK = '#111214';
const GRAY = '#6b7280';

function styleOf(key: string | null): StyleSpecification {
  const tiles = basemapTileSources(key, 'base');
  return {
    version: 8,
    sources: Object.fromEntries(tiles.map((t) => [t.id, { type: 'raster', tiles: [t.url], tileSize: 256, attribution: '© VWorld' }])),
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eeedea' } }, ...tiles.map((t) => ({ id: t.id, type: 'raster' as const, source: t.id }))],
  };
}

/** 캔버스로 그린 그림 등록(핀 `pin|글|모두|규제` · 묶음 `clu|수` · 역 반경 글 `lbl|글`) — 같은 이름은 한 번만 */
function drawImage(map: MlMap, id: string) {
  if (map.hasImage(id)) return;
  const [kind, a = '', b = '', c = ''] = id.split('|');
  const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d');
  if (!g) return;
  const font = (px: number, w = 700) => `${w} ${px * dpr}px Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
  if (kind === 'clu') {
    const s = 40 * dpr;
    cv.width = s;
    cv.height = s;
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.strokeStyle = BLUE;
    g.lineWidth = 2 * dpr;
    g.beginPath();
    g.arc(s / 2, s / 2, s / 2 - 2 * dpr, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.font = font(14);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(a, s / 2, s / 2 + dpr);
  } else {
    const label = a;
    const reg = c === '1';
    const noPrice = kind === 'lbl' ? false : label.includes('?');
    g.font = font(kind === 'lbl' ? 11 : 13, kind === 'lbl' ? 500 : 700);
    const tw = Math.ceil(g.measureText(label).width);
    const padX = (kind === 'lbl' ? 6 : 10) * dpr;
    const h = (kind === 'lbl' ? 18 : 28) * dpr;
    const tail = kind === 'pin' ? 6 * dpr : 0;
    cv.width = tw + padX * 2 + 4 * dpr;
    cv.height = h + tail + 4 * dpr;
    g.font = font(kind === 'lbl' ? 11 : 13, kind === 'lbl' ? 500 : 700);
    const x = 2 * dpr;
    const y = 2 * dpr;
    const w = cv.width - 4 * dpr;
    const r = h / 2;
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fillStyle = kind === 'lbl' ? 'rgba(255,255,255,0.85)' : '#ffffff';
    g.shadowColor = 'rgba(17,18,20,0.18)';
    g.shadowBlur = kind === 'lbl' ? 0 : 4 * dpr;
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = (reg ? 2.5 : 1) * dpr;
    g.strokeStyle = reg ? RED : 'rgba(17,18,20,0.12)';
    g.stroke();
    if (tail) {
      g.fillStyle = INK;
      g.beginPath();
      g.arc(cv.width / 2, h + y + tail - 2 * dpr, 2 * dpr, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = noPrice ? GRAY : kind === 'lbl' ? BLUE : INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, cv.width / 2, y + h / 2 + dpr / 2);
    void b;
  }
  const img = g.getImageData(0, 0, cv.width, cv.height);
  map.addImage(id, { width: cv.width, height: cv.height, data: img.data }, { pixelRatio: dpr });
}

const pinImageExpr = (regOn: boolean) =>
  ['concat', 'pin|', ['get', 'label'], '|', ['to-string', ['get', 'all']], '|', regOn ? ['to-string', ['get', 'reg']] : '0'] as unknown as maplibregl.ExpressionSpecification;

export interface ListMapProps {
  pins: { type: 'FeatureCollection'; features: PinFeature[] };
  bounds: [[number, number], [number, number]];
  /** 처음 범위를 맞출 때 패널·시트가 가리는 쪽 여백 */
  padding: { top: number; bottom: number; left: number; right: number };
  /** 단지를 골라 이동할 때 여백(팝오버·아래 카드 자리를 비움) */
  focusPadding: { top: number; bottom: number; left: number; right: number };
  /** 확대·축소 버튼(모바일은 위 버튼과 겹쳐 두지 않음 — 손가락으로 확대) */
  zoomButtons: boolean;
  selected: { cx: string; lng: number; lat: number; label: string } | null;
  layers: LayerState;
  /** 고른 단지의 가장 가까운 역 이름(그 역 원만 강조) */
  stationName: string | null;
  onSelect: (cx: string) => void;
  onClear: () => void;
  /** 데스크톱 팝오버(고른 핀 아래) — 모바일은 null */
  popover: ReactNode;
  label: string;
}

export default function ListMap({ pins, bounds, padding, focusPadding, zoomButtons, selected, layers, stationName, onSelect, onClear, popover, label }: ListMapProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  /** 데스크톱 팝오버를 담는 요소(마커가 지도 위 자리를 잡고, 내용은 portal로 그림) */
  const [popEl] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const el = Object.assign(document.createElement('div'), { className: 'v2l-popover' });
    // 팝오버 안 누르기·끌기·휠이 지도로 가지 않게(지도 빈 곳 누르기로 보고 선택을 풀지 않도록)
    for (const t of ['mousedown', 'mouseup', 'click', 'dblclick', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel']) el.addEventListener(t, (e) => e.stopPropagation());
    return el;
  });
  /** 역 자료를 넣은 뒤 강조 효과를 다시 돌리려고 */
  const [stationsTick, setStationsTick] = useState(0);
  const cb = useRef({ onSelect, onClear });
  useEffect(() => {
    cb.current = { onSelect, onClear };
  }, [onSelect, onClear]);
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // 지도 만들기(배경 키를 받은 뒤 한 번)
  useEffect(() => {
    let alive = true;
    let map: MlMap | null = null;
    fetch(MAP_CONFIG_URL)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((j: { basemap?: { key?: string | null } } | null) => {
        if (!alive || !box.current) return;
        map = new maplibregl.Map({ container: box.current, style: styleOf(j?.basemap?.key ?? null), bounds, fitBoundsOptions: { padding, maxZoom: 15 }, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: reduce ? 0 : 300 });
        map.touchZoomRotate.disableRotation();
        if (zoomButtons) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        // MapLibre 6: 이벤트(styleimagemissing)로는 그 요청에 그림을 채울 수 없어 해결 함수로 등록한다
        map.setMissingStyleImageResolver((id) => drawImage(map!, id));
        map.on('load', () => {
          const m = map!;
          m.addSource('pins', { type: 'geojson', data: pins as never, cluster: true, clusterMaxZoom: CLUSTER_MAX_ZOOM, clusterRadius: 44 });
          m.addLayer({ id: 'clusters', type: 'symbol', source: 'pins', filter: ['has', 'point_count'], layout: { 'icon-image': ['concat', 'clu|', ['to-string', ['get', 'point_count']]], 'icon-allow-overlap': true } });
          m.addLayer({
            id: 'pins',
            type: 'symbol',
            source: 'pins',
            filter: ['!', ['has', 'point_count']],
            layout: { 'icon-image': pinImageExpr(layers.reg), 'icon-anchor': 'bottom', 'icon-allow-overlap': false, 'symbol-sort-key': ['-', 1, ['get', 'all']] },
            paint: { 'icon-opacity': ['case', ['==', ['get', 'all'], 1], 1, 0.6] },
          });
          m.addSource('sel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'sel-ring', type: 'circle', source: 'sel', paint: { 'circle-radius': 80, 'circle-color': BLUE, 'circle-opacity': 0.12, 'circle-stroke-color': BLUE, 'circle-stroke-opacity': 0.4, 'circle-stroke-width': 1.5 } }, 'clusters');
          m.on('click', (e) => {
            const f = m.queryRenderedFeatures(e.point, { layers: ['pins', 'clusters'] })[0];
            if (!f) return cb.current.onClear();
            const cid = f.properties?.cluster_id as number | undefined;
            if (cid !== undefined) {
              void (m.getSource('pins') as GeoJSONSource).getClusterExpansionZoom(cid).then((z) => m.easeTo({ center: (f.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom: z, duration: reduce ? 0 : 400 }));
              return;
            }
            const cx = f.properties?.cx;
            if (typeof cx === 'string') cb.current.onSelect(cx);
          });
          for (const id of ['pins', 'clusters']) {
            m.on('mouseenter', id, () => (m.getCanvas().style.cursor = 'pointer'));
            m.on('mouseleave', id, () => (m.getCanvas().style.cursor = ''));
          }
          setReady(true);
        });
        mapRef.current = map;
      });
    return () => {
      alive = false;
      map?.remove();
      mapRef.current = null;
    };
    // 지도는 한 번만 만든다(자료·레이어는 아래 효과가 setData·visibility로 바꿈)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 핀 자료(탭·조건이 바뀌면 setData만)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    (m.getSource('pins') as GeoJSONSource).setData(pins as never);
  }, [pins, ready]);

  // 레이어 켜고 끄기
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    const vis = layers.complex ? 'visible' : 'none';
    for (const id of ['pins', 'clusters']) m.setLayoutProperty(id, 'visibility', vis);
    m.setLayoutProperty('pins', 'icon-image', pinImageExpr(layers.reg));
  }, [layers.complex, layers.reg, ready]);

  // 역 반경(켤 때 역 점 파일을 한 번 받음)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    if (!layers.station) {
      for (const id of ['st-ring-fill', 'st-ring-line', 'st-ring-hi', 'st-lbl', 'st-pt']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none');
      return;
    }
    if (m.getSource('st-pt')) {
      for (const id of ['st-ring-fill', 'st-ring-line', 'st-ring-hi', 'st-lbl', 'st-pt']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'visible');
      return;
    }
    let alive = true;
    fetch(STATIONS_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { features?: { geometry: { coordinates: [number, number] }; properties: { name: string } }[] } | null) => {
        if (!alive || !j?.features || m.getSource('st-pt')) return;
        const pts = j.features.map((f) => ({ type: 'Feature' as const, properties: { name: f.properties.name }, geometry: f.geometry }));
        const rings = j.features.flatMap((f) =>
          STATION_RADII.map((r) => ({ type: 'Feature' as const, properties: { name: f.properties.name, r }, geometry: { type: 'Polygon' as const, coordinates: [circlePolygon(f.geometry.coordinates[0], f.geometry.coordinates[1], r)] } })),
        );
        const lbls = j.features.map((f) => ({ type: 'Feature' as const, properties: { name: f.properties.name }, geometry: { type: 'Point' as const, coordinates: circlePolygon(f.geometry.coordinates[0], f.geometry.coordinates[1], 500, 4)[1]! } }));
        m.addSource('st-ring', { type: 'geojson', data: { type: 'FeatureCollection', features: rings } as never });
        m.addSource('st-pt', { type: 'geojson', data: { type: 'FeatureCollection', features: pts } as never });
        m.addSource('st-lbl', { type: 'geojson', data: { type: 'FeatureCollection', features: lbls } as never });
        const before = m.getLayer('sel-ring') ? 'sel-ring' : undefined;
        m.addLayer({ id: 'st-ring-fill', type: 'fill', source: 'st-ring', minzoom: STATION_RING_MIN_ZOOM, paint: { 'fill-color': BLUE, 'fill-opacity': 0.04 } }, before);
        m.addLayer({ id: 'st-ring-line', type: 'line', source: 'st-ring', minzoom: STATION_RING_MIN_ZOOM, paint: { 'line-color': BLUE, 'line-opacity': 0.6, 'line-width': 1.5, 'line-dasharray': [3, 2] } }, before);
        m.addLayer({ id: 'st-ring-hi', type: 'line', source: 'st-ring', filter: ['==', ['get', 'name'], ''], paint: { 'line-color': BLUE, 'line-width': 3, 'line-dasharray': [3, 2] } }, before);
        m.addLayer({ id: 'st-lbl', type: 'symbol', source: 'st-lbl', minzoom: STATION_RING_MIN_ZOOM, layout: { 'icon-image': 'lbl|500m', 'icon-allow-overlap': true } }, before);
        m.addLayer({ id: 'st-pt', type: 'circle', source: 'st-pt', paint: { 'circle-radius': 5, 'circle-color': '#5b3cc4', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } }, before);
        setStationsTick((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [layers.station, ready]);

  // 고른 단지의 가장 가까운 역 원 강조
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !m.getLayer('st-ring-hi')) return;
    m.setFilter('st-ring-hi', ['==', ['get', 'name'], stationName ?? '']);
  }, [stationName, ready, stationsTick]);

  // 고른 단지: 확대 이동 · 고른 핀(DOM) · 둘레 원 · 데스크톱 팝오버
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    (m.getSource('sel') as GeoJSONSource).setData({ type: 'FeatureCollection', features: selected ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [selected.lng, selected.lat] } }] : [] });
    m.setFilter('pins', selected ? ['all', ['!', ['has', 'point_count']], ['!=', ['get', 'cx'], selected.cx]] : ['!', ['has', 'point_count']]);
    if (!selected) return;
    const cam = focusCamera(selected, reduce);
    // 패널·카드가 가리지 않는 칸의 가운데로(지도 padding은 바꾸지 않고 이번 이동에만)
    const pad = focusPadding;
    if (cam.duration === 0) m.jumpTo({ center: cam.center, zoom: Math.max(m.getZoom(), cam.zoom), padding: pad });
    else m.flyTo({ center: cam.center, zoom: Math.max(m.getZoom(), cam.zoom), duration: cam.duration, padding: pad });
    const pinEl = createPricePinElement({ label: selected.label, selected: true });
    pinEl.setAttribute('data-testid', 'map-selected-pin');
    const pin = new maplibregl.Marker({ element: pinEl, anchor: 'bottom' }).setLngLat([selected.lng, selected.lat]).addTo(m);
    const pop = popover !== null && popEl ? new maplibregl.Marker({ element: popEl, anchor: 'top', offset: [0, 16] }).setLngLat([selected.lng, selected.lat]).addTo(m) : null;
    return () => {
      pin.remove();
      pop?.remove();
    };
    // popover 내용이 바뀌는 것만으로는 마커를 다시 만들지 않는다(portal이 그림)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.cx, ready, popover === null]);

  return (
    <div ref={box} className="v2l-map" role="region" aria-label={label} data-testid="list-map" data-map-ready={ready ? '1' : '0'} data-pins={pins.features.length}>
      {popEl && popover && selected ? createPortal(popover, popEl) : null}
    </div>
  );
}
