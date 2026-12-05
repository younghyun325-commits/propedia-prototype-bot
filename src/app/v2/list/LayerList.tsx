/**
 * DS10 S5(D532) 레이어 패널 — 묶음별 레이어 버튼. DS12-B(D589) 패널을 열 때만 받는 묶음.
 * DS12-C C5(D603): 단지·단지 경계·개발 계획은 늘 켜짐이라 빼고, 남은 레이어는 교통·교육·생활·규제·고시 네 묶음.
 *  - 데스크톱: 묶음 제목 = 그 묶음 전체 켜기·끄기 단추, 1280×800에서 스크롤 없이 두 칸.
 *  - 좁은 창(아래 시트): 묶음마다 접고 펴기(제목) + 안에 "모두 켜기·끄기".
 *  - 배경 지도 고르기는 지도 단추 상자로 옮김(FitLegend). 법령 이름(용도지역·지구단위계획구역)은 고칠 수 없는 이름이라 글 검사의 용어 규칙 밖(data-proper-noun).
 */
import { Suspense, lazy } from 'react';
import { plainList as L } from '../../../copy/plainList';
import { plainLayers as LP } from '../../../copy/plainLayers';
import { useWmsProbeState } from './wmsState';
import { LAYER_GROUPS, layerIcon } from './layerPanel';
import { LIFE_LAYER_IDS, LIST_LAYERS, WMS_LAYER_IDS, type LayerId, type LayerState, type MapPrefs } from './listV2Model';

/** DS10 S12 레이어 패널 더 보기(패널을 열 때만) */
const LayerExtras = lazy(() => import('./LayerExtras'));
const ICON_OF = new Map(LIST_LAYERS.map((l) => [l.id, layerIcon(l.id, l.icon)] as const));
/** 법령에 적힌 이름 그대로인 레이어 */
const LEGAL_NAMES = new Set<LayerId>(['zoning', 'district', 'cadastral']);

const layerName = (id: LayerId) => (LEGAL_NAMES.has(id) ? <span data-proper-noun="">{LP.names[id]}</span> : LP.names[id]);

export default function LayerList({ layers, onToggle, tiles, prefs, onPrefs }: { layers: LayerState; onToggle: (id: LayerId) => void; tiles?: boolean; prefs?: MapPrefs; onPrefs?: (p: Partial<MapPrefs>) => void }) {
  const wms = useWmsProbeState(WMS_LAYER_IDS.some((id) => layers[id]));
  // 묶음 전체: 하나라도 꺼져 있으면 모두 켜고, 모두 켜져 있으면 모두 끔
  const toggleAll = (ids: readonly LayerId[]) => {
    const all = ids.every((id) => layers[id]);
    for (const id of ids) if (layers[id] === all) onToggle(id);
  };
  return (
    <div className={tiles ? 'v2l-layers v2l-layers--tiles' : 'v2l-layers v2l-layers--cols'} data-testid="v2l-layers">
      {LAYER_GROUPS.map((g) => {
        const all = g.layers.every((id) => layers[id]);
        const name = LP.groups[g.id];
        // '규제·고시'는 지시에 적힌 묶음 이름 그대로 — '고시'는 사전의 더보기 안 용어라 이 제목만 글 검사 예외(D603, D596과 같은 표시)
        const title = g.id === 'reg' ? <span data-copy-ignore="">{tiles ? LP.groupAll(name, all) : name}</span> : tiles ? LP.groupAll(name, all) : name;
        const allBtn = (
          <button type="button" className="v2l-lgroup__all" aria-pressed={all} aria-label={tiles ? undefined : LP.groupAll(name, all)} onClick={() => toggleAll(g.layers)} data-copy-role="disclosure" data-testid={`v2l-lgroup-all-${g.id}`}>
            {title}
          </button>
        );
        const body = (
          <>
            <ul className="v2l-lgroup__list">
              {g.layers.map((id) => (
                <li key={id}>
                  <button type="button" aria-pressed={layers[id]} className="v2l-layer" data-on={layers[id] ? '1' : undefined} onClick={() => onToggle(id)} data-testid={`v2l-layer-${id}`}>
                    <span aria-hidden="true">{ICON_OF.get(id)}</span>
                    {layerName(id)}
                  </button>
                </li>
              ))}
            </ul>
            {LP.groupNote[g.id] && (
              <p className="v2l-layers__note" data-copy="meta">
                {LP.groupNote[g.id]}
              </p>
            )}
            {g.layers.some((id) => LIFE_LAYER_IDS.includes(id) && layers[id]) && (
              <p className="v2l-layers__note" data-copy="meta" data-testid="v2l-layers-zoom">
                {L.layersZoomNote}
              </p>
            )}
            {g.id === 'reg' && WMS_LAYER_IDS.some((id) => layers[id]) && wms.state !== 'ready' && (
              <p className="v2l-layers__note" data-copy="meta" data-testid="v2l-wms-state" data-state={wms.state}>
                {wms.state === 'pending' ? L.wmsPending : L.wmsChecking}
                {wms.state === 'pending' && (
                  <button type="button" className="v2l-link" onClick={wms.retry} data-testid="v2l-wms-retry">
                    {L.wmsRetry}
                  </button>
                )}
              </p>
            )}
          </>
        );
        // 좁은 창: 접고 펴는 묶음(제목) + 안에 묶음 전체 단추
        return tiles ? (
          <details key={g.id} className="v2l-lgroup" data-testid={`v2l-lgroup-${g.id}`} open>
            <summary className="v2l-lgroup__t" data-copy-role="disclosure">
              {g.id === 'reg' ? <span data-copy-ignore="">{name}</span> : name}
            </summary>
            <div className="v2l-lgroup__allrow">{allBtn}</div>
            {body}
          </details>
        ) : (
          <section key={g.id} className="v2l-lgroup" data-testid={`v2l-lgroup-${g.id}`}>
            <h3 className="v2l-lgroup__t" data-copy="box-title">
              {allBtn}
            </h3>
            {body}
          </section>
        );
      })}
      {prefs && onPrefs && (
        <Suspense fallback={null}>
          <LayerExtras layers={layers} prefs={prefs} onPrefs={onPrefs} />
        </Suspense>
      )}
    </div>
  );
}
