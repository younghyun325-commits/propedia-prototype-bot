/**
 * A07-2 F-7 미니 지도(지연 묶음 — 위치 섹션이 화면에 들어오거나 [지도 보기]를 누를 때만 이 파일과 MapLibre를 받는다).
 * 이 단지 대표점(크게) + 주변 2km 안 **리스트에 있는 단지**를 새 흐름 색(engine/listup/color toFitColor)으로. 조작은 확대·축소·이동만, 점을 누르면 그 단지 상세.
 * 배경은 기존 설정(/api/map-config 키 → 기존 basemapTileSources). 키가 없거나 받지 못하면 배경 없이(회색 바탕) 점만 — 새 외부 지도 없음.
 * 움직임 줄이기면 이동 애니메이션 없음.
 */
import { useEffect, useMemo, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Map, NavigationControl, type MapLayerMouseEvent } from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import { basemapTileSources } from '../../features/map/map/basemapStatus';
import { fitStatus } from '../../config/colors';

/** 기존 배경 지도 키 주소(features/map/api/map MAP_CONFIG_URL과 같은 값 — 그 파일은 react-query를 싣고 있어 글자만 옮김, tests/p11-screens가 글자를 확인) */
const MINI_MAP_CONFIG_URL = '/api/map-config';
import type { ListupColor } from '../../engine/listup/color';
import type { MiniPoint } from './complexView';

maplibregl.setWorkerUrl(workerUrl);

const COLOR_FILL: Record<ListupColor, string> = {
  green: fitStatus.match.fill,
  blue: fitStatus.blue.fill,
  yellow: fitStatus.check.fill,
  gray: fitStatus.noData.fill,
  red: fitStatus.outside.fill,
};

function styleOf(key: string | null): StyleSpecification {
  const tiles = basemapTileSources(key, 'base');
  return {
    version: 8,
    sources: Object.fromEntries(tiles.map((t) => [t.id, { type: 'raster', tiles: [t.url], tileSize: 256, attribution: '© VWorld' }])),
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eeedea' } }, ...tiles.map((t) => ({ id: t.id, type: 'raster' as const, source: t.id }))],
  };
}

export default function MiniMap({ points, onPick, label }: { points: readonly MiniPoint[]; onPick: (urlId: string) => void; label: string }) {
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    fetch(MINI_MAP_CONFIG_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { basemap?: { key?: string | null } } | null) => alive && setKey(j?.basemap?.key ?? null))
      .catch(() => alive && setKey(null));
    return () => {
      alive = false;
    };
  }, []);
  const self = points.find((p) => p.self) ?? points[0];
  const geo = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: points.map((p) => ({ type: 'Feature' as const, properties: { url: p.urlId, fill: COLOR_FILL[p.color], self: p.self ? 1 : 0 }, geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] } })),
    }),
    [points],
  );
  const style = useMemo(() => (key === undefined ? null : styleOf(key)), [key]);
  if (!self || !style) return <div className="h-64 rounded-card bg-surface" aria-busy="true" />;
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className="h-64 overflow-hidden rounded-card border border-border" role="region" aria-label={label} data-testid="mini-map" data-points={points.length}>
      <Map
        mapLib={maplibregl}
        initialViewState={{ longitude: self.lng, latitude: self.lat, zoom: 14 }}
        mapStyle={style}
        style={{ width: '100%', height: '100%' }}
        dragRotate={false}
        touchPitch={false}
        pitchWithRotate={false}
        fadeDuration={reduce ? 0 : 300}
        interactiveLayerIds={['pts']}
        onClick={(e: MapLayerMouseEvent) => {
          const u = e.features?.[0]?.properties?.url;
          if (typeof u === 'string') onPick(u);
        }}
        onLoad={(e) => {
          const m = e.target;
          if (!m.getSource('pts')) {
            m.addSource('pts', { type: 'geojson', data: geo });
            m.addLayer({ id: 'pts', type: 'circle', source: 'pts', paint: { 'circle-color': ['get', 'fill'], 'circle-radius': ['case', ['==', ['get', 'self'], 1], 10, 6], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['case', ['==', ['get', 'self'], 1], 3, 1.5] } });
          }
        }}
      >
        <NavigationControl showCompass={false} />
      </Map>
    </div>
  );
}
