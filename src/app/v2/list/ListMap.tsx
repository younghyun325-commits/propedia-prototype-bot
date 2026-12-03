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
import { AREA_COLORS, AREA_LINE_WIDTH, CLUSTER_MAX_ZOOM, GOOD_DOT_MAX_ZOOM, focusCamera, splitPins, type LayerState, type PinFeature } from './listV2Model';
import { loadAreaFiles } from '../../../features/map/areas/loader';
import { pickAreaSources } from '../../../lib/areaSource';
import { REDEV_GEOJSON_PATH } from '../../../domain/redevelopmentStages';
import { redevCardEl, type RedevCardProps } from './redevCard';

maplibregl.setWorkerUrl(workerUrl);

/** 기존 배경 지도 키 주소(미니 지도와 같은 값) */
const MAP_CONFIG_URL = '/api/map-config';
// DS5-0(D445): 역 반경 원(500m·1km) 레이어는 지도에 넣지 않는다 — 역까지 직선거리 계산·판정은 엔진·카드 그대로.
// DS5-1 F-4(D458): 지하철역·학교는 **점만**(원·이름 없음), 처음 켤 때 같은 출처 정적 파일을 한 번 받는다(첫 화면 요청 0).
/** DS5-3 생활 점(버스·대형마트·병원·공원)은 줌 15 이상에서만 그린다 */
export const LIFE_POINT_MINZOOM = 15;
const POINT_LAYERS: Record<'subway' | 'school' | 'bus' | 'mart' | 'hospital' | 'park', { url: string; color: string; radius: number; minzoom?: number }> = {
  subway: { url: '/data/map/layers/stations.geojson', color: '#1f2328', radius: 5 },
  school: { url: '/data/map/layers/schools.geojson', color: '#b45309', radius: 4 },
  bus: { url: '/data/gangnam/life/bus.geojson', color: '#15803d', radius: 3, minzoom: LIFE_POINT_MINZOOM },
  mart: { url: '/data/gangnam/life/mart.geojson', color: '#7c3aed', radius: 5, minzoom: LIFE_POINT_MINZOOM },
  hospital: { url: '/data/gangnam/life/hospital.geojson', color: '#dc2626', radius: 4, minzoom: LIFE_POINT_MINZOOM },
  park: { url: '/data/gangnam/life/park.geojson', color: '#0f766e', radius: 5, minzoom: LIFE_POINT_MINZOOM },
};
const AREA_LAYERS = ['area-fill', 'area-hatch', 'area-line'] as const;
// DS5-4 C 개발 계획(정비사업): 구역 경계 = 옅은 주황 채움 + 점선 테두리, 경계가 없으면 대표 점. 줌 14 이상에서 구역 위에 쉬운 단계 이름.
// 켤 때 한 번 받는다(첫 화면·지도 처음 요청 0). 구역 수가 적어(지금 경계 2·점 25) 줌별 단순화 도형은 만들지 않는다(D496).
const REDEV_LAYERS = ['redev-fill', 'redev-line', 'redev-pt', 'redev-lbl'] as const;
const REDEV_PICK = ['redev-fill', 'redev-pt', 'redev-lbl'] as const;
const REDEV_COLOR = '#ea580c';
const REDEV_LABEL_MINZOOM = 14;

const BLUE = '#0065ff';
/** 누르면 단지를 고르는 레이어(가격 핀 · 맞는 단지 점·핀 · 경계 · 묶음) */
const PICK_LAYERS = ['good-pins', 'good-dot', 'pins', 'clusters', 'area-fill'] as const;
/** 단지마다 바뀌는 레이어(단지 레이어를 끄면 함께 숨김) */
const COMPLEX_LAYERS = ['pins', 'clusters', 'good-dot', 'good-pins', 'area-fill', 'area-hatch', 'area-line'] as const;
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

/** 캔버스로 그린 그림 등록(핀 `pin|글|모두|규제` · 묶음 `clu|수`, `lbl|글`은 DS5-0부터 쓰는 곳 없음) — 같은 이름은 한 번만 */
function drawImage(map: MlMap, id: string) {
  if (map.hasImage(id)) return;
  const [kind, a = '', b = '', c = ''] = id.split('|');
  const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d');
  if (!g) return;
  const font = (px: number, w = 700) => `${w} ${px * dpr}px Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
  if (kind === 'hatch') {
    // DS5-1 E 단지 경계 빗금(맞는 단지 색 — 12px 칸에 45° 선 하나, 바탕 투명)
    const s = 12 * dpr;
    cv.width = s;
    cv.height = s;
    g.strokeStyle = a;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.5 * dpr;
    g.beginPath();
    g.moveTo(0, s);
    g.lineTo(s, 0);
    g.moveTo(-s / 2, s / 2);
    g.lineTo(s / 2, -s / 2);
    g.moveTo(s / 2, s + s / 2);
    g.lineTo(s + s / 2, s / 2);
    g.stroke();
  } else if (kind === 'clu') {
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
  /** DS5-1 D 지도 이동 요청(동 범위 · 검색 단지) — seq가 바뀔 때 한 번 */
  flyTo?: { bounds?: [[number, number], [number, number]]; center?: [number, number]; seq: number } | null;
  onSelect: (cx: string) => void;
  onClear: () => void;
  /** 데스크톱 팝오버(고른 핀 아래) — 모바일은 null */
  popover: ReactNode;
  label: string;
}

export default function ListMap({ pins, bounds, padding, focusPadding, zoomButtons, selected, layers, flyTo, onSelect, onClear, popover, label }: ListMapProps) {
  const split = splitPins(pins);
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
  const redevPopup = useRef<maplibregl.Popup | null>(null);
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
          // DS5-1 E(D453): 단지 경계(맞는 단지만 — 옅은 채움 + 빗금 + 테두리, 한 소스·레이어 셋) → 덜 맞는 단지(묶음) → 맞는 단지(묶지 않음)
          m.addSource('area', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          const toneColor = ['match', ['get', 'tone'], 'all', AREA_COLORS.all, AREA_COLORS.half] as unknown as maplibregl.ExpressionSpecification;
          m.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': toneColor, 'fill-opacity': 0.12 } });
          m.addLayer({ id: 'area-hatch', type: 'fill', source: 'area', paint: { 'fill-pattern': ['concat', 'hatch|', ['match', ['get', 'tone'], 'all', AREA_COLORS.all, AREA_COLORS.half]] as unknown as maplibregl.ExpressionSpecification } });
          m.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': toneColor, 'line-width': AREA_LINE_WIDTH as unknown as maplibregl.ExpressionSpecification, 'line-opacity': 0.9 } });
          m.addSource('pins', { type: 'geojson', data: split.less as never, cluster: true, clusterMaxZoom: CLUSTER_MAX_ZOOM, clusterRadius: 44 });
          m.addLayer({ id: 'clusters', type: 'symbol', source: 'pins', filter: ['has', 'point_count'], layout: { 'icon-image': ['concat', 'clu|', ['to-string', ['get', 'point_count']]], 'icon-allow-overlap': true } });
          m.addLayer({
            id: 'pins',
            type: 'symbol',
            source: 'pins',
            filter: ['!', ['has', 'point_count']],
            layout: { 'icon-image': pinImageExpr(layers.reg), 'icon-anchor': 'bottom', 'icon-allow-overlap': false, 'icon-size': 0.85 },
            paint: { 'icon-opacity': 0.6 },
          });
          m.addSource('good', { type: 'geojson', data: split.good as never });
          m.addLayer({
            id: 'good-dot',
            type: 'circle',
            source: 'good',
            maxzoom: GOOD_DOT_MAX_ZOOM,
            paint: { 'circle-radius': 5, 'circle-color': toneColor, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 },
          });
          m.addLayer({
            id: 'good-pins',
            type: 'symbol',
            source: 'good',
            minzoom: GOOD_DOT_MAX_ZOOM,
            layout: { 'icon-image': pinImageExpr(layers.reg), 'icon-anchor': 'bottom', 'icon-allow-overlap': false },
          });
          for (const [id, p] of Object.entries(POINT_LAYERS)) {
            m.addSource(`pt-${id}`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            m.addLayer({ id: `pt-${id}`, type: 'circle', source: `pt-${id}`, ...(p.minzoom ? { minzoom: p.minzoom } : {}), layout: { visibility: 'none' }, paint: { 'circle-radius': p.radius, 'circle-color': p.color, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 } }, 'clusters');
          }
          m.addSource('redev', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          const isArea = ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]] as unknown as maplibregl.FilterSpecification;
          m.addLayer({ id: 'redev-fill', type: 'fill', source: 'redev', filter: isArea, layout: { visibility: 'none' }, paint: { 'fill-color': REDEV_COLOR, 'fill-opacity': 0.14 } }, 'clusters');
          m.addLayer({ id: 'redev-line', type: 'line', source: 'redev', filter: isArea, layout: { visibility: 'none' }, paint: { 'line-color': REDEV_COLOR, 'line-width': 2, 'line-dasharray': [2, 1.5] } }, 'clusters');
          m.addLayer(
            { id: 'redev-pt', type: 'circle', source: 'redev', filter: ['==', ['geometry-type'], 'Point'], layout: { visibility: 'none' }, paint: { 'circle-radius': 6, 'circle-color': REDEV_COLOR, 'circle-opacity': 0.85, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 } },
            'clusters',
          );
          m.addLayer(
            {
              id: 'redev-lbl',
              type: 'symbol',
              source: 'redev',
              minzoom: REDEV_LABEL_MINZOOM,
              layout: { visibility: 'none', 'icon-image': ['concat', 'lbl|', ['coalesce', ['get', 'stage'], '단계 확인 불가']] as unknown as maplibregl.ExpressionSpecification, 'icon-anchor': 'top', 'icon-offset': [0, 8], 'icon-allow-overlap': false },
            },
            'clusters',
          );
          m.addSource('sel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'sel-ring', type: 'circle', source: 'sel', paint: { 'circle-radius': 80, 'circle-color': BLUE, 'circle-opacity': 0.12, 'circle-stroke-color': BLUE, 'circle-stroke-opacity': 0.4, 'circle-stroke-width': 1.5 } }, 'clusters');
          m.on('click', (e) => {
            const f = m.queryRenderedFeatures(e.point, { layers: [...PICK_LAYERS] })[0];
            if (!f) {
              // DS5-4 C 단지가 아니면 개발 계획 구역·점 → 작은 카드(이름 · 단계 · 날짜 · 공식 자료 링크)
              const r = m.getLayer('redev-fill') && m.getLayoutProperty('redev-fill', 'visibility') === 'visible' ? m.queryRenderedFeatures(e.point, { layers: [...REDEV_PICK] })[0] : undefined;
              if (r) {
                redevPopup.current?.remove();
                redevPopup.current = new maplibregl.Popup({ closeButton: false, closeOnClick: true, maxWidth: '280px', offset: 8 })
                  .setLngLat(e.lngLat)
                  .setDOMContent(redevCardEl(r.properties as RedevCardProps, () => redevPopup.current?.remove()))
                  .addTo(m);
                return;
              }
              return cb.current.onClear();
            }
            const cid = f.properties?.cluster_id as number | undefined;
            if (cid !== undefined) {
              void (m.getSource('pins') as GeoJSONSource).getClusterExpansionZoom(cid).then((z) => m.easeTo({ center: (f.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom: z, duration: reduce ? 0 : 400 }));
              return;
            }
            const cx = f.properties?.cx;
            if (typeof cx === 'string') cb.current.onSelect(cx);
          });
          for (const id of [...PICK_LAYERS, ...REDEV_PICK]) {
            m.on('mouseenter', id, () => (m.getCanvas().style.cursor = 'pointer'));
            m.on('mouseleave', id, () => (m.getCanvas().style.cursor = ''));
          }
          setReady(true);
        });
        mapRef.current = map;
        // DS5-1 화면 검사 빌드에서만(줌 11·13·16 장면 — check:dist가 운영 빌드에서 막음)
        if (import.meta.env.MODE === 'review') (window as unknown as { __propediaListMap?: unknown }).__propediaListMap = map;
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
    (m.getSource('pins') as GeoJSONSource).setData(split.less as never);
    (m.getSource('good') as GeoJSONSource).setData(split.good as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, ready]);

  // DS5-1 E 단지 경계: 맞는 단지가 있을 때 /pro와 같은 영역 파일을 한 번 받아(필지 경계 → 건물 윤곽, pickAreaSources) 맞는 단지 도형만 한 소스로
  const [areaGeo, setAreaGeo] = useState<ReadonlyMap<string, unknown> | null>(null);
  const hasGood = split.good.features.length > 0;
  useEffect(() => {
    if (!ready || !hasGood || areaGeo) return;
    let alive = true;
    void loadAreaFiles().then(({ parcels, footprints }) => {
      if (!alive) return;
      const pick = pickAreaSources(parcels, footprints);
      const geo = new Map<string, unknown>();
      for (const f of parcels?.features ?? []) if (pick.get(f.properties.id)?.source === 'parcel') geo.set(f.properties.id, f.geometry);
      for (const f of footprints?.features ?? []) if (pick.get(f.properties.id)?.source === 'building') geo.set(f.properties.id, f.geometry);
      setAreaGeo(geo);
    });
    return () => {
      alive = false;
    };
  }, [ready, hasGood, areaGeo]);
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !areaGeo) return;
    const features = split.good.features.flatMap((p) => {
      const g = areaGeo.get(p.properties.cx);
      return g ? [{ type: 'Feature' as const, properties: { cx: p.properties.cx, tone: p.properties.tone === 'all' ? 'all' : 'half' }, geometry: g }] : [];
    });
    (m.getSource('area') as GeoJSONSource).setData({ type: 'FeatureCollection', features } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, ready, areaGeo]);

  // DS5-1 D 동 범위·검색 단지로 이동(요청마다 한 번)
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !flyTo) return;
    if (flyTo.bounds) m.fitBounds(flyTo.bounds, { padding, maxZoom: 16, duration: reduce ? 0 : 600 });
    else if (flyTo.center) m.flyTo({ center: flyTo.center, zoom: Math.max(m.getZoom(), 16), duration: reduce ? 0 : 600, padding: focusPadding });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTo?.seq, ready]);

  // 레이어 켜고 끄기
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    const vis = layers.complex ? 'visible' : 'none';
    for (const id of COMPLEX_LAYERS) m.setLayoutProperty(id, 'visibility', vis);
    for (const id of AREA_LAYERS) m.setLayoutProperty(id, 'visibility', layers.complex && layers.area ? 'visible' : 'none');
    m.setLayoutProperty('pins', 'icon-image', pinImageExpr(layers.reg));
    m.setLayoutProperty('good-pins', 'icon-image', pinImageExpr(layers.reg));
  }, [layers.complex, layers.reg, layers.area, ready]);

  // 지하철역·학교 점: 켤 때 한 번 받고 그 뒤로는 보이기만 바꿈
  const loadedPts = useRef(new Set<string>());
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    for (const [id, p] of Object.entries(POINT_LAYERS)) {
      const on = layers[id as keyof typeof POINT_LAYERS];
      m.setLayoutProperty(`pt-${id}`, 'visibility', on ? 'visible' : 'none');
      if (!on || loadedPts.current.has(id)) continue;
      loadedPts.current.add(id);
      fetch(p.url)
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (g: unknown) => {
            if (g && mapRef.current) (mapRef.current.getSource(`pt-${id}`) as GeoJSONSource | undefined)?.setData(g as never);
          },
          () => loadedPts.current.delete(id),
        );
    }
  }, [layers.subway, layers.school, layers.bus, layers.mart, layers.hospital, layers.park, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // DS5-4 C 개발 계획: 켤 때 한 번 받고 그 뒤로는 보이기만 바꿈(끄면 열린 카드도 닫음)
  const redevLoaded = useRef(false);
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    for (const id of REDEV_LAYERS) m.setLayoutProperty(id, 'visibility', layers.redev ? 'visible' : 'none');
    if (!layers.redev) redevPopup.current?.remove();
    if (!layers.redev || redevLoaded.current) return;
    redevLoaded.current = true;
    fetch(REDEV_GEOJSON_PATH)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (g: unknown) => {
          if (g && mapRef.current) (mapRef.current.getSource('redev') as GeoJSONSource | undefined)?.setData(g as never);
        },
        () => {
          redevLoaded.current = false;
        },
      );
  }, [layers.redev, ready]);

  // 고른 단지: 확대 이동 · 고른 핀(DOM) · 둘레 원 · 데스크톱 팝오버
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    (m.getSource('sel') as GeoJSONSource).setData({ type: 'FeatureCollection', features: selected ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [selected.lng, selected.lat] } }] : [] });
    m.setFilter('pins', selected ? ['all', ['!', ['has', 'point_count']], ['!=', ['get', 'cx'], selected.cx]] : ['!', ['has', 'point_count']]);
    m.setFilter('good-pins', selected ? ['!=', ['get', 'cx'], selected.cx] : null);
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
    <div ref={box} className="v2l-map" role="region" aria-label={label} data-testid="list-map" data-map-ready={ready ? '1' : '0'} data-pins={pins.features.length} data-good={split.good.features.length} data-areas={areaGeo ? '1' : '0'}>
      {popEl && popover && selected ? createPortal(popover, popEl) : null}
    </div>
  );
}
