/**
 * DS10 S12 레이어 패널 "더 보기" — 패널을 열 때만 받는 덩어리(`/list` 정적 묶음 밖).
 *  - 스위치 2(D554 단지를 고르면 관련 레이어 켜기 · D555 찜한 단지만 보기 — 이 기기에만)
 *  - 지도 위 표시 범례(D562 — 켜 둔 선 레이어의 선 모양·색 · 버스 노선 "실제 도로와 다를 수 있어요")
 *  - 땅 쓰임새 색인(D563 — 강남구에 있는 9종, `/pro` ZONING_LEGEND 그대로, 브이월드 범례 색)
 *  - 확대 안내(D560 — 켠 레이어가 지금 줌에서 안 보이면 "더 확대하면 보여요 · 여기까지 확대")
 *  - 서울시 참고 2종(D564 — 이용 조건(H-06) 때문에 보여 드리지 않아요, 누를 수 없는 줄)
 */
import { ZONING_LEGEND } from '../../../config/zoningExplain';
import { plainList as L } from '../../../copy/plainList';
import { plainLayers as LP } from '../../../copy/plainLayers';
import { requestZoom, useMapZoom } from './mapZoom';
import { BROKER_MINZOOM, LIFE_MINZOOM as LIFE_POINT_MINZOOM, PARCEL_MINZOOM } from './mapConsts';
import { wmsMinZoom } from '../../../features/map/map/wmsLayers';
import type { LayerId, LayerState, MapPrefs } from './listV2Model';

/** 순수: 켠 레이어 중 지금 줌에서 안 보이는 것과 보이기 시작하는 줌(가장 낮은 값) */
export function zoomHintOf(layers: LayerState, zoom: number): { ids: LayerId[]; to: number } | null {
  const min: Partial<Record<LayerId, number>> = {
    bus: LIFE_POINT_MINZOOM,
    mart: LIFE_POINT_MINZOOM,
    hospital: LIFE_POINT_MINZOOM,
    park: LIFE_POINT_MINZOOM,
    brokers: BROKER_MINZOOM,
    gosiParcel: PARCEL_MINZOOM,
    zoning: wmsMinZoom('ref-zoning'),
    district: wmsMinZoom('ref-district'),
    cadastral: wmsMinZoom('ref-cadastral'),
  };
  const ids = (Object.keys(min) as LayerId[]).filter((id) => layers[id] && zoom < (min[id] ?? 0));
  return ids.length ? { ids, to: Math.min(...ids.map((id) => min[id]!)) } : null;
}

/** 지도 위 표시 범례 줄(켠 레이어만) */
const MARKS: { id: LayerId; style: 'solid' | 'dash' | 'dot' | 'fill'; color: string }[] = [
  { id: 'redev', style: 'dash', color: '#ea580c' },
  { id: 'gosiParcel', style: 'solid', color: '#7c3aed' },
  { id: 'schoolZone', style: 'dash', color: '#b45309' },
];

export default function LayerExtras({ layers, prefs, onPrefs }: { layers: LayerState; prefs: MapPrefs; onPrefs: (p: Partial<MapPrefs>) => void }) {
  const zoom = useMapZoom();
  const hint = zoomHintOf(layers, zoom);
  const marks = MARKS.filter((m) => layers[m.id]);
  return (
    <div className="v2l-lextra" data-testid="v2l-layer-extras">
      {hint && (
        <p className="v2l-layers__note" data-copy="meta" data-testid="v2l-zoom-hint">
          {L.layerExtras.zoomHint}
          <button type="button" className="v2l-link" onClick={() => requestZoom(hint.to)} data-testid="v2l-zoom-to">
            {L.layerExtras.zoomTo}
          </button>
        </p>
      )}
      <section className="v2l-lgroup" data-testid="v2l-lgroup-more">
        <label className="v2l-lswitch">
          <input type="checkbox" role="switch" checked={prefs.autoLayers} aria-checked={prefs.autoLayers} onChange={(e) => onPrefs({ autoLayers: e.target.checked })} data-testid="v2l-auto-layers" />
          {L.layerExtras.auto}
        </label>
        <label className="v2l-lswitch">
          <input type="checkbox" role="switch" checked={prefs.watchOnly} aria-checked={prefs.watchOnly} onChange={(e) => onPrefs({ watchOnly: e.target.checked })} data-testid="v2l-watch-only" />
          {L.layerExtras.watchOnly}
        </label>
      </section>
      {(marks.length > 0 || layers.bus) && (
        <section className="v2l-lgroup" data-testid="v2l-marks">
          <h3 className="v2l-lgroup__t" data-copy="box-title">
            {L.layerExtras.marks}
          </h3>
          <ul className="v2l-marks">
            {marks.map((m) => (
              <li key={m.id} data-mark={m.id} data-copy="fact-line">
                <span className="v2l-mark" data-style={m.style} style={{ borderColor: m.color }} aria-hidden="true" />
                {L.layerExtras.markNames[m.id] ?? LP.names[m.id]}
              </li>
            ))}
            {layers.gosiParcel && (
              <li className="v2l-layers__note" data-copy="meta">
                {L.layerExtras.parcelKinds}
              </li>
            )}
            {layers.bus && (
              <li className="v2l-layers__note" data-copy="meta" data-testid="v2l-bus-note">
                {L.layerExtras.bus}
              </li>
            )}
          </ul>
        </section>
      )}
      {layers.zoning && (
        <details className="v2l-lgroup" data-testid="v2l-zoning-index">
          <summary data-copy-role="disclosure">{LP.zoningIndex}</summary>
          <ul className="v2l-marks">
            {ZONING_LEGEND.map((z) => (
              <li key={z.name} data-copy="fact-line">
                <span className="v2l-mark" data-style="fill" style={{ background: z.color }} aria-hidden="true" />
                {z.name}
                <span className="v2l-layers__note">{z.explain}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <details className="v2l-lgroup" data-testid="v2l-seoul-ref">
        <summary data-copy-role="disclosure">{L.layerExtras.seoulRefTitle}</summary>
        <p className="v2l-layers__note" data-copy="meta">
          {L.layerExtras.seoulRef}
        </p>
      </details>
    </div>
  );
}
