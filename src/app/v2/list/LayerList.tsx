/**
 * DS10 S5(D532) 레이어 패널 — /pro 레이어 탭처럼 묶음별(단지·규제·교통·학교·생활·개발 계획·공식 지도) + 맨 아래 배경 지도.
 * DS12-B(D589) 패널을 열 때만 받는 묶음으로 옮김(`/list` 첫 묶음을 줄이려고 — 글·동작은 같음).
 */
import { Suspense, lazy } from 'react';
import { plainList as L } from '../../../copy/plainList';
import { useWmsProbeState } from './wmsState';
import { LAYER_GROUPS, LIFE_LAYER_IDS, LIST_LAYERS, MAP_BASEMAPS, WMS_LAYER_IDS, type LayerId, type LayerState, type MapPrefs } from './listV2Model';

/** DS10 S12 레이어 패널 더 보기(패널을 열 때만) */
const LayerExtras = lazy(() => import('./LayerExtras'));
const ICON_OF = new Map(LIST_LAYERS.map((l) => [l.id, l.icon] as const));

export default function LayerList({ layers, onToggle, tiles, prefs, onPrefs }: { layers: LayerState; onToggle: (id: LayerId) => void; tiles?: boolean; prefs?: MapPrefs; onPrefs?: (p: Partial<MapPrefs>) => void }) {
  const wms = useWmsProbeState(WMS_LAYER_IDS.some((id) => layers[id]));
  return (
    <div className={tiles ? 'v2l-layers v2l-layers--tiles' : 'v2l-layers'} data-testid="v2l-layers">
      {LAYER_GROUPS.map((g) => (
        <section key={g.id} className="v2l-lgroup" data-testid={`v2l-lgroup-${g.id}`}>
          <h3 className="v2l-lgroup__t" data-copy="box-title">
            {L.layerGroups[g.id]}
          </h3>
          <ul className="v2l-lgroup__list">
            {g.layers.map((id) => (
              <li key={id}>
                <button type="button" aria-pressed={layers[id]} className="v2l-layer" data-on={layers[id] ? '1' : undefined} onClick={() => onToggle(id)} data-testid={`v2l-layer-${id}`}>
                  <span aria-hidden="true">{ICON_OF.get(id)}</span>
                  {L.layers[id]}
                </button>
              </li>
            ))}
          </ul>
          {L.layerGroupNote[g.id] && (
            <p className="v2l-layers__note" data-copy="meta">
              {L.layerGroupNote[g.id]}
            </p>
          )}
          {g.id === 'life' && LIFE_LAYER_IDS.some((id) => layers[id]) && (
            <p className="v2l-layers__note" data-copy="meta" data-testid="v2l-layers-zoom">
              {L.layersZoomNote}
            </p>
          )}
          {g.id === 'official' && WMS_LAYER_IDS.some((id) => layers[id]) && wms.state !== 'ready' && (
            <p className="v2l-layers__note" data-copy="meta" data-testid="v2l-wms-state" data-state={wms.state}>
              {wms.state === 'pending' ? L.wmsPending : L.wmsChecking}
              {wms.state === 'pending' && (
                <button type="button" className="v2l-link" onClick={wms.retry} data-testid="v2l-wms-retry">
                  {L.wmsRetry}
                </button>
              )}
            </p>
          )}
        </section>
      ))}
      {prefs && onPrefs && (
        <Suspense fallback={null}>
          <LayerExtras layers={layers} prefs={prefs} onPrefs={onPrefs} />
        </Suspense>
      )}
      {prefs && onPrefs && (
        <section className="v2l-lgroup" data-testid="v2l-lgroup-basemap">
          <h3 className="v2l-lgroup__t" data-copy="box-title">
            {L.basemapTitle}
          </h3>
          <div className="v2l-lgroup__list" role="radiogroup" aria-label={L.basemapTitle}>
            {MAP_BASEMAPS.map((b) => (
              <button key={b} type="button" role="radio" aria-checked={prefs.basemap === b} className="v2l-layer" data-on={prefs.basemap === b ? '1' : undefined} onClick={() => onPrefs({ basemap: b })} data-testid={`v2l-basemap-${b}`}>
                {L.basemaps[b]}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
