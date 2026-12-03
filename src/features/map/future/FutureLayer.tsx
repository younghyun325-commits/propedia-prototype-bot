/**
 * P37 미래 건물 레이어(지도 묶음 안에서 지연 로드 — 미래 사업이 있을 때만 받는다).
 * - 기본 내보내기 FutureLayer: 계획 보기를 처음 켤 때 future-buildings.geojson을 받아 소스(promoteId 'fid')와 레이어 2개(덩어리·점선)를 넣고,
 *   보기 시점·2D/3D에 따라 보이기만 바꾼다(지금 보기로 돌아가면 숨김, 파일은 메모리에 남김). 스타일을 다시 만들면 빠진 소스·레이어를 다시 넣는다.
 * - FutureLabels: 사업마다 라벨 하나(HTML 마커, P28 — MapLibre 글자 레이어를 쓰지 않음). 누르면 그 사업 카드.
 * - FutureLegendRows: 범례 '미래(계획)'·'철거 예정' 두 줄(계획 보기일 때만, 견본 = 지도 상수).
 * 철거될 지금 건물 흐리게는 Buildings3D(demolish 속성)가 한다.
 */
import { useEffect, useMemo, useRef } from 'react'
import type * as maplibregl from 'maplibre-gl'
import { Marker } from 'react-map-gl/maplibre'
import { FUTURE_STYLE, dashPx } from '../../../config/mapStyles'
import RuleMark from '../../../components/RuleMark'
import type { MassingIndex } from '../../../data/massing'
import { useMapStore } from '../state/useMapStore'
import { FLOOR_HEIGHT_RULE_KEY, FUTURE_LAYERS, FUTURE_SOURCE, LEGEND_DEMOLISH, LEGEND_FUTURE, legendFutureNote, type FutureView } from './ids'
import { loadFutureBuildings, type FutureFC } from './loader'
import { loadMassingFile, loadMassingIndex } from './massing'
import {
  FUTURE_FILL_BEFORE,
  FUTURE_OUTLINE_BEFORE,
  MASSING_LAYERS,
  MASSING_SOURCE,
  bboxInView,
  boxFilterExcluding,
  futureLayers,
  futureVisibility,
  massingCollection,
  massingLayers,
  massingVisibility,
  type FutureLabel,
} from './model'

export interface FutureLayerProps {
  getMap: () => maplibregl.Map | undefined
  loaded: boolean
  view: FutureView
  /** 3D 건물을 그리는 중(덩어리는 3D에서만) */
  is3d: boolean
  /** 그려진 사업 수(준비 표시 data-future-count) */
  onDrawn: (n: number) => void
  /** P60 "투명도 줄이기" 설정(MapView가 이미 지켜보는 값 — 모형 덩어리를 불투명하게) */
  opaque?: boolean
}

const distinctProjects = (fc: FutureFC | null) => new Set((fc?.features ?? []).map((f) => f.properties.project_id)).size

export default function FutureLayer({ getMap, loaded, view, is3d, onDrawn, opaque = false }: FutureLayerProps) {
  const data = useRef<FutureFC | null>(null)
  const stateRef = useRef({ view, is3d })
  stateRef.current = { view, is3d }

  // isStyleLoaded()는 소스(3D 건물 등)를 받는 동안 false라 그것으로 막지 않는다 — 레이어가 있으면 보이기만 바꾼다
  const applyVisibility = () => {
    const map = getMap()
    if (!map) return
    const v = futureVisibility(stateRef.current.view, stateRef.current.is3d)
    if (map.getLayer(FUTURE_LAYERS.fill)) map.setLayoutProperty(FUTURE_LAYERS.fill, 'visibility', v.fill ? 'visible' : 'none')
    if (map.getLayer(FUTURE_LAYERS.outline)) map.setLayoutProperty(FUTURE_LAYERS.outline, 'visibility', v.outline ? 'visible' : 'none')
    onDrawn(v.outline && map.getSource(FUTURE_SOURCE) ? distinctProjects(data.current) : 0)
  }

  /** 소스·레이어가 없으면 넣는다(스타일을 다시 만든 뒤에도). 스타일을 아직 바꾸는 중이라 넣지 못하면 다음 idle에 한 번 더 */
  const ensure = () => {
    const map = getMap()
    if (!map || !data.current) return
    try {
      if (!map.getSource(FUTURE_SOURCE)) map.addSource(FUTURE_SOURCE, { type: 'geojson', data: data.current as never, promoteId: 'fid' })
      const v = futureVisibility(stateRef.current.view, stateRef.current.is3d)
      for (const spec of futureLayers()) {
        if (map.getLayer(spec.id)) continue
        const before = (spec.id === FUTURE_LAYERS.fill ? FUTURE_FILL_BEFORE : FUTURE_OUTLINE_BEFORE).find((id) => map.getLayer(id))
        const on = spec.id === FUTURE_LAYERS.fill ? v.fill : v.outline
        map.addLayer({ ...spec, layout: { visibility: on ? 'visible' : 'none' } } as never, before)
      }
      // P60 모형이 이미 있는 사업은 육면체를 그리지 않는다(레이어를 다시 넣을 때도)
      const ex = boxFilterExcluding(Object.keys(useMapStore.getState().massing))
      if (ex && map.getLayer(FUTURE_LAYERS.fill)) map.setFilter(FUTURE_LAYERS.fill, ex as never)
    } catch {
      map.once('idle', ensure)
      return
    }
    applyVisibility()
  }

  // 스타일을 다시 만들면 빠진 소스·레이어를 다시 넣는다
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const onStyle = () => {
      if (data.current && (!map.getSource(FUTURE_SOURCE) || !map.getLayer(FUTURE_LAYERS.fill) || !map.getLayer(FUTURE_LAYERS.outline))) ensure()
    }
    map.on('styledata', onStyle)
    return () => {
      map.off('styledata', onStyle)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  // 계획 보기를 처음 켤 때만 도형을 받는다(지금 보기에서는 요청 0)
  useEffect(() => {
    if (!loaded || view !== 'plan' || data.current) return
    let alive = true
    void loadFutureBuildings().then((fc) => {
      if (!alive || !fc) return
      data.current = fc
      ensure()
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, view])

  // 보기 시점·2D/3D가 바뀌면 보이기만
  useEffect(() => {
    if (loaded) applyVisibility()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, view, is3d])

  return <MassingLayer getMap={getMap} loaded={loaded} plan={view === 'plan'} is3d={is3d} opaque={opaque} />
}

/**
 * P60 계획 모형(동별 3D). 계획 보기를 켜면 목록(index)을 한 번 받고, 지도를 움직일 때마다 화면에 들어온 사업의 모형 파일을 한 번씩 받는다.
 * 받은 모형은 지도 상태(massing)에 넣고, 동 덩어리·바닥 테두리 레이어를 그리고, 그 사업의 육면체(future-fill)는 필터로 뺀다(구역 점선은 그대로).
 */
function MassingLayer({ getMap, loaded, plan, is3d, opaque }: { getMap: () => maplibregl.Map | undefined; loaded: boolean; plan: boolean; is3d: boolean; opaque: boolean }) {
  const massing = useMapStore((s) => s.massing)
  const stateRef = useRef({ plan, is3d, opaque })
  stateRef.current = { plan, is3d, opaque }
  const files = useMemo(() => Object.values(massing), [massing])

  // 계획 보기: 목록 → 화면에 들어온 사업 파일
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !plan) return
    let alive = true
    let index: MassingIndex | null = null
    const fetchInView = () => {
      if (!index || !alive) return
      const b = map.getBounds()
      const v = { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() }
      for (const e of index.projects)
        if (!useMapStore.getState().massing[e.project] && bboxInView(e.bbox, v))
          void loadMassingFile(e.project).then((f) => {
            if (alive && f) useMapStore.getState().addMassing(f)
          })
    }
    void loadMassingIndex().then((ix) => {
      index = ix
      fetchInView()
    })
    map.on('moveend', fetchInView)
    return () => {
      alive = false
      map.off('moveend', fetchInView)
    }
  }, [getMap, loaded, plan])

  // 소스·레이어·필터·보이기
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !files.length) return
    const apply = () => {
      try {
        const data = massingCollection(files) as never
        const src = map.getSource(MASSING_SOURCE) as maplibregl.GeoJSONSource | undefined
        if (src) src.setData(data)
        else map.addSource(MASSING_SOURCE, { type: 'geojson', data, promoteId: 'fid' })
        const v = massingVisibility(stateRef.current.plan, stateRef.current.is3d)
        for (const spec of massingLayers(stateRef.current.opaque)) {
          if (map.getLayer(spec.id)) map.removeLayer(spec.id)
          const before = (spec.id === MASSING_LAYERS.fill ? FUTURE_FILL_BEFORE : FUTURE_OUTLINE_BEFORE).find((id) => map.getLayer(id))
          const on = spec.id === MASSING_LAYERS.fill ? v.fill : v.line
          map.addLayer({ ...spec, layout: { visibility: on ? 'visible' : 'none' } } as never, before)
        }
        if (map.getLayer(FUTURE_LAYERS.fill)) map.setFilter(FUTURE_LAYERS.fill, boxFilterExcluding(files.map((f) => f.project)) as never)
      } catch {
        map.once('idle', apply)
      }
    }
    apply()
    const onStyle = () => {
      if (!map.getSource(MASSING_SOURCE) || !map.getLayer(MASSING_LAYERS.fill)) apply()
    }
    map.on('styledata', onStyle)
    return () => {
      map.off('styledata', onStyle)
    }
  }, [getMap, loaded, files, opaque])

  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const v = massingVisibility(plan, is3d)
    if (map.getLayer(MASSING_LAYERS.fill)) map.setLayoutProperty(MASSING_LAYERS.fill, 'visibility', v.fill ? 'visible' : 'none')
    if (map.getLayer(MASSING_LAYERS.line)) map.setLayoutProperty(MASSING_LAYERS.line, 'visibility', v.line ? 'visible' : 'none')
  }, [getMap, loaded, plan, is3d, files])

  return null
}

/** 사업마다 라벨 하나(계획 보기, 2D·3D). 지도 안(<Map> 자식)에서만 그린다 */
export function FutureLabels({ labels, onSelect }: { labels: readonly FutureLabel[]; onSelect: (id: string) => void }) {
  return (
    <>
      {labels.map((l) => (
        <Marker key={l.id} longitude={l.at[0]} latitude={l.at[1]} anchor="center">
          <button
            type="button"
            className="map-future-label"
            style={{ borderColor: FUTURE_STYLE.line }}
            data-testid={FUTURE_LAYERS.label}
            data-project={l.id}
            onClick={(e) => {
              e.stopPropagation()
              onSelect(l.id)
            }}
          >
            {l.text}
          </button>
        </Marker>
      ))}
    </>
  )
}

/** E-3 범례 두 줄(계획 보기일 때만). 견본 색·선 = 지도와 같은 상수(FUTURE_STYLE). 층고는 빌드 결과의 규칙 값 + "확인 전" 배지 */
export function FutureLegendRows({ floorRule }: { floorRule: { m: number | null; verified: boolean } }) {
  const dash = dashPx(FUTURE_STYLE.shape, FUTURE_STYLE.lineWidth)
  return (
    <section className="space-y-1 border-t border-black/10 pt-2" data-testid="legend-future" aria-label={LEGEND_FUTURE}>
      <ul className="space-y-0.5 text-xs">
        <li className="flex items-center gap-1.5" data-testid="legend-future-plan" data-fill={FUTURE_STYLE.fill} data-line={FUTURE_STYLE.line} data-opacity={FUTURE_STYLE.fillOpacity}>
          <svg width="16" height="14" aria-hidden="true" className="shrink-0">
            <rect x="1" y="1" width="14" height="12" rx="2" fill={FUTURE_STYLE.fill} fillOpacity={FUTURE_STYLE.fillOpacity} stroke={FUTURE_STYLE.line} strokeWidth={FUTURE_STYLE.lineWidth / 1.5} strokeDasharray={dash} />
          </svg>
          {LEGEND_FUTURE}
        </li>
        <li className="flex items-center gap-1.5" data-testid="legend-future-demolish" data-fill={FUTURE_STYLE.demolishFill} data-opacity={FUTURE_STYLE.demolishOpacity}>
          <svg width="16" height="14" aria-hidden="true" className="shrink-0">
            <rect x="1" y="1" width="14" height="12" rx="2" fill={FUTURE_STYLE.demolishFill} fillOpacity={FUTURE_STYLE.demolishOpacity} stroke="currentColor" strokeOpacity={0.25} />
          </svg>
          {LEGEND_DEMOLISH}
        </li>
      </ul>
      <p className="text-xs text-ink-muted" data-testid="legend-future-note">
        {legendFutureNote(floorRule.m)}
        <RuleMark rules={[{ rule_key: FLOOR_HEIGHT_RULE_KEY, verified: floorRule.verified, value_null: floorRule.m === null }]} testId="legend-future-rule" />
      </p>
    </section>
  )
}
