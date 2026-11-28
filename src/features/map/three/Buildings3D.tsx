/**
 * P35 3D 건물(지도 묶음 안에서 지연 로드 — 3D를 처음 켤 때만 받는다, F-3).
 * - 기본 내보내기 Buildings3D: 소스·레이어 4개 + 고른 단지 테두리를 지도에 넣고(D-2), 고른 동 + 인접 동 파일을 받고(D-1),
 *   단지 건물 색을 feature-state로 넣는다(조건 비교 = selectComplexFitMap, 건물 나이 = selectComplexAgeMap). 색 기준·조건이 바뀌면 상태만 다시 넣는다.
 *   배경 전환 등으로 스타일을 다시 만들면(styledata) 빠진 소스·레이어를 다시 넣는다.
 *   첫 3D 그림 시간(클릭 → 첫 idle)을 performance.measure로 재고 3초를 넘으면 onSlow(F-2).
 * - BuildingPopup: 일반 건물을 누르면 뜨는 작은 카드(E-1). 단지 건물은 인스펙터(MapView가 처리).
 * - Legend3DRow: 범례 '3D 건물' 줄(E-2, 3D일 때만).
 */
import { useEffect, useRef } from 'react'
import type * as maplibregl from 'maplibre-gl'
import { X } from 'lucide-react'
import { useFitStore, selectComplexFitMap } from '../../../lib/fitStore'
import { useAgeStore, selectComplexAgeMap } from '../../../lib/ageStore'
import { useUiPrefs } from '../../../store/uiPrefs'
import { useRules } from '../../../data/loadRules'
import type { BuildingFeatureProps, BuildingsManifest } from '../../../data/buildingFiles'
import { ageStyle, COLOR_MODE_LABEL } from '../../../lib/ageView'
import { fitStyle } from '../../../lib/fitView'
import { FIT_STATUSES } from '../../../engine/fit'
import { AGE_CLASSES } from '../../../engine/age'
import RuleMark from '../../../components/RuleMark'
import { GlassPanel } from '../ui/GlassPanel'
import { useMapStore } from '../state/useMapStore'
import {
  BLD_BEFORE, BLD_LAYERS, BLD_LAYER_IDS, BLD_SOURCE, LEGEND_3D_NOTE, LEGEND_3D_TITLE, PERF_3D_IDLE, PERF_3D_MEASURE, PERF_3D_START, SLOW_3D_MS, VIEW_DONGS,
} from './ids'
import {
  buildingCat, buildingLayers, CONTEXT_OPACITY, demolishFilter, demolishLayer, dongFilters, layerCounts, LEGEND_SWATCH, selectedFilter,
} from './layers'
import { BLD_DEMOLISH } from '../future/ids'
import { dongsToForget, forgetDongFile, loadDongFile, mergeBuildings, missingDongs, type BuildingFC, type MergedBuildings } from './loader'
import { buildingPopupText, popupPosition } from './popup'
import { isSlow3d } from './viewState'
import { building3d } from '../../../config/colors'

export interface Buildings3DProps {
  getMap: () => maplibregl.Map | undefined
  loaded: boolean
  active: boolean
  bjd: string | null
  manifest: BuildingsManifest
  /** 고른 단지 id(테두리) */
  complexId: string | null
  onSlow: () => void
  /** P37 B-3 계획 보기의 철거 건물 id(사람이 확인한 demolish만, 지금 보기면 빈 목록). 지금 건물 레이어 4개에서 빼고 bld-demolish로 흐리게 */
  demolish?: readonly string[]
  /** P60 계획 보기에서 아예 숨길 지금 건물 id(계획 모형이 있는 사업의 구역 안 건물 — 흐리게가 아니라 뺌) */
  hidden?: readonly string[]
  /**
   * P63-1 결정 F: 받을 동 = 화면에 보이는 동(고른 동 먼저, 가운데에 가까운 순, 최대 4개 — MapView가 이동이 끝날 때 정함, three/loader viewportDongs).
   * 줌 14 미만이면 빈 목록(새로 받지 않음). 최근 8개 동까지 메모리에 두고 나머지는 뺀다.
   */
  viewDongs?: readonly string[]
}

const NO_IDS: readonly string[] = []

export default function Buildings3D({ getMap, loaded, active, bjd, manifest, complexId, onSlow, demolish = NO_IDS, hidden = NO_IDS, viewDongs = NO_IDS }: Buildings3DProps) {
  const byDong = useRef(new Map<string, BuildingFC>())
  /** 최근에 쓴 순서(앞이 오래됨) */
  const recent = useRef<string[]>([])
  const viewKey = viewDongs.join(',')
  const merged = useRef<MergedBuildings | null>(null)
  const timing = useRef(false)
  const stateRef = useRef({ active, bjd, complexId, demolish, hidden })
  stateRef.current = { active, bjd, complexId, demolish, hidden }
  const demolishKey = `${demolish.join(',')}|${hidden.join(',')}`
  const colorMode = useUiPrefs((s) => s.mapColorMode)
  const fitMap = useFitStore(selectComplexFitMap)
  const ageMap = useAgeStore(selectComplexAgeMap)
  const paintRef = useRef({ colorMode, fitMap, ageMap })
  paintRef.current = { colorMode, fitMap, ageMap }
  const setBuildingsLoaded = useMapStore((s) => s.setBuildingsLoaded)

  /** 단지 건물 색(feature-state)만 다시 넣는다 */
  const applyStates = () => {
    const map = getMap()
    const m = merged.current
    if (!map || !m || !map.getSource(BLD_SOURCE)) return
    const { colorMode: mode, fitMap: fm, ageMap: am } = paintRef.current
    for (const [cid, ids] of m.byComplex) {
      const cat = buildingCat(mode, cid, fm, am)
      for (const id of ids) map.setFeatureState({ source: BLD_SOURCE, id }, { cat })
    }
  }

  /**
   * 소스·레이어가 없으면 넣는다(스타일을 다시 만든 뒤에도). 있으면 그대로.
   * P37: isStyleLoaded()는 다른 소스(미래 도형 등)를 받는 동안에도 false라 그것으로 막으면 3D 건물이 영영 들어가지 않을 수 있다 —
   * 넣어 보고, 스타일을 아직 바꾸는 중이라 넣지 못하면 다음 idle에 한 번 더.
   */
  const ensure = () => {
    const map = getMap()
    const st = stateRef.current
    if (!map || !merged.current) return
    let added = false
    try {
      if (!map.getSource(BLD_SOURCE)) {
        map.addSource(BLD_SOURCE, { type: 'geojson', data: merged.current.fc as never, promoteId: 'id' })
        added = true
      }
      const before = BLD_BEFORE.find((id) => map.getLayer(id))
      // P37: 지금 건물 → 철거 표시(bld-demolish) → 미래 덩어리 순서. 철거 id가 있으면 지금 건물 레이어 필터에서 뺀다
      const filters = dongFilters(st.bjd, [...st.demolish, ...st.hidden])
      for (const spec of [...buildingLayers(st.bjd, st.complexId), demolishLayer(st.demolish)]) {
        if (map.getLayer(spec.id)) continue
        const f = filters[spec.id]
        const vis = st.active && (spec.id !== BLD_DEMOLISH || st.demolish.length > 0) ? 'visible' : 'none'
        map.addLayer({ ...spec, ...(f ? { filter: f } : {}), layout: { visibility: vis } } as never, before)
        added = true
      }
    } catch {
      map.once('idle', ensure)
      return
    }
    if (added) applyStates()
  }

  // 스타일을 다시 만들면 빠진 소스·레이어를 다시 넣는다
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const onStyle = () => {
      if (merged.current && !map.getSource(BLD_SOURCE)) ensure()
      else if (merged.current && [...BLD_LAYER_IDS, BLD_DEMOLISH].some((id) => !map.getLayer(id))) ensure()
    }
    map.on('styledata', onStyle)
    return () => {
      map.off('styledata', onStyle)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  // 불러오기: 3D일 때만, 화면에 보이는 동(최대 4개) 중 아직 받지 않은 파일만. 최근 8개 동 밖은 메모리에서 뺀다(P63-1 결정 F)
  useEffect(() => {
    if (!loaded || !active || !viewDongs.length) return
    let alive = true
    void (async () => {
      const want = viewDongs.filter((d) => manifest.dongs[d])
      const need = missingDongs(want, byDong.current.keys())
      const got = await Promise.allSettled(need.map((d) => loadDongFile(d, manifest).then((fc) => [d, fc] as const)))
      if (!alive) return
      for (const g of got) if (g.status === 'fulfilled') byDong.current.set(g.value[0], g.value[1])
      recent.current = [...recent.current.filter((d) => !want.includes(d)), ...want]
      const forget = dongsToForget(recent.current, want, VIEW_DONGS.keep)
      for (const d of forget) {
        byDong.current.delete(d)
        forgetDongFile(d)
      }
      recent.current = recent.current.filter((d) => !forget.includes(d))
      const map = getMap()
      if (!map) return
      if (need.length || forget.length || !merged.current) {
        merged.current = mergeBuildings(byDong.current)
        const src = map.getSource(BLD_SOURCE) as maplibregl.GeoJSONSource | undefined
        if (src) {
          src.setData(merged.current.fc as never)
          applyStates()
        }
      }
      ensure()
      // 첫 그림 시간: 클릭 표시(PERF_3D_START)가 있으면 첫 idle까지 잰다
      if (!timing.current) {
        timing.current = true
        map.once('idle', () => {
          timing.current = false
          const loadedDongs = [...byDong.current.keys()].sort()
          setBuildingsLoaded(loadedDongs)
          try {
            if (performance.getEntriesByName(PERF_3D_START).length) {
              performance.mark(PERF_3D_IDLE)
              const m = performance.measure(PERF_3D_MEASURE, PERF_3D_START, PERF_3D_IDLE)
              performance.clearMarks(PERF_3D_START)
              const ms = m.duration
              ;(window as unknown as { __propedia3d?: unknown }).__propedia3d = {
                ms: Math.round(ms),
                dongs: loadedDongs,
                kb: loadedDongs.reduce((s, d) => s + (manifest.dongs[d]?.gzip_kb ?? 0), 0),
                drawn: merged.current ? merged.current.counts.total - merged.current.counts.stale : 0,
                counts: merged.current?.counts ?? null,
                layers: merged.current ? layerCounts(merged.current.fc.features, stateRef.current.bjd) : null,
              }
              if (isSlow3d(ms, SLOW_3D_MS, useMapStore.getState().force3d)) onSlow()
            }
          } catch {
            /* 계측을 못 해도 그림은 그대로 */
          }
        })
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, active, viewKey, manifest])

  // 보이기·숨기기(2D로 돌아가면 숨김, 파일은 메모리에 남김). P37: 다른 소스를 받는 중이어도 레이어가 있으면 바꾼다(isStyleLoaded로 막지 않음)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    for (const id of BLD_LAYER_IDS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', active ? 'visible' : 'none')
    if (!active) setBuildingsLoaded([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, active])

  // 동이 바뀌거나 보기 시점(철거 목록)이 바뀌면 필터만(건물 파일을 다시 받지 않음).
  // P37: isStyleLoaded()는 건물 소스를 받는 동안 false라 그것으로 막지 않는다(레이어가 있으면 필터만 바꾼다)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const ids = stateRef.current.demolish
    for (const [id, f] of Object.entries(dongFilters(bjd, [...ids, ...stateRef.current.hidden]))) if (map.getLayer(id)) map.setFilter(id, f as never)
    if (map.getLayer(BLD_DEMOLISH)) {
      map.setFilter(BLD_DEMOLISH, demolishFilter(ids) as never)
      // 철거 표시는 3D + 계획 보기(철거 id가 있을 때)만
      map.setLayoutProperty(BLD_DEMOLISH, 'visibility', active && ids.length ? 'visible' : 'none')
    }
  }, [loaded, active, bjd, getMap, demolishKey])

  // 고른 단지 테두리
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !map.getLayer(BLD_LAYERS.selected)) return
    map.setFilter(BLD_LAYERS.selected, selectedFilter(complexId) as never)
  }, [loaded, complexId, getMap])

  // 색 기준·조건이 바뀌면 상태만 다시 넣는다(파일을 다시 받지 않음)
  useEffect(() => {
    if (loaded) applyStates()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, colorMode, fitMap, ageMap])

  return null
}

export interface PopupState {
  x: number
  y: number
  props: BuildingFeatureProps
  /** P60 계획 모형 동을 눌렀을 때 글("101동 · 약 49층 (고시)") — 있으면 지금 건물 글 대신 이것만 */
  massingText?: string
}

/** E-1 일반 건물 정보 카드(인스펙터가 아니라 작은 팝업). 단지 건물은 MapView가 인스펙터로 연다 */
export function BuildingPopup({
  popup,
  asOf,
  onClose,
  area,
}: {
  popup: PopupState
  asOf: string
  onClose: () => void
  /** 지도 영역 크기·패널 여백(카드가 패널 밑이나 화면 밖으로 가지 않게) */
  area?: { w: number; h: number; insets: { top: number; right: number; bottom: number; left: number } }
}) {
  const rules = useRules()
  const t = popup.massingText
    ? { text: popup.massingText, rules: [] }
    : buildingPopupText(popup.props, rules.status === 'ready' ? rules.data.rules : null, asOf)
  const pos = popupPosition(popup, area)
  return (
    <GlassPanel
      role="dialog"
      aria-label="건물 정보"
      data-testid="building-popup"
      data-basis={popup.massingText ? 'massing' : popup.props.height_basis}
      className="absolute flex max-w-xs items-start gap-2 px-3 py-2 text-xs"
      style={{ left: pos.left, top: pos.top, borderRadius: 10 }}
    >
      <p className="flex flex-wrap items-center" data-testid="building-popup-text">
        <span>{t.text}</span>
        <RuleMark rules={t.rules} testId="building-popup-rule-mark" />
      </p>
      <button type="button" onClick={onClose} aria-label="건물 정보 닫기" className="shrink-0 rounded p-0.5 hover:bg-white/70">
        <X size={14} aria-hidden="true" />
      </button>
    </GlassPanel>
  )
}

/** E-2 범례 '3D 건물' 줄(3D일 때만). 견본 색은 지도와 같은 상수 */
export function Legend3DRow() {
  const colorMode = useUiPrefs((s) => s.mapColorMode)
  const sw = (fill: string, opacity = 1, flat = false) => (
    <span
      aria-hidden="true"
      className="inline-block h-3.5 w-3.5 shrink-0 rounded-sm border border-black/20"
      style={{ background: fill, opacity, ...(flat ? { height: 6 } : {}) }}
    />
  )
  const cats = colorMode === 'age' ? AGE_CLASSES.map((c) => ageStyle(c).fill) : FIT_STATUSES.map((s) => fitStyle(s).fill)
  return (
    <section className="space-y-1 border-t border-black/10 pt-2" data-testid="legend-3d" aria-labelledby="legend-3d-title">
      <h4 id="legend-3d-title" className="text-xs font-semibold">
        {LEGEND_3D_TITLE}
      </h4>
      <ul className="space-y-0.5 text-xs">
        <li className="flex items-center gap-1.5" data-testid="legend-3d-existing" data-fill={LEGEND_SWATCH.existing}>
          {sw(LEGEND_SWATCH.existing)}
          {building3d.base.label}
          <span className="text-ink-muted">(옆 동은 흐리게 {Math.round(CONTEXT_OPACITY * 100)}%)</span>
        </li>
        <li className="flex items-center gap-1.5" data-testid="legend-3d-complex" data-mode={colorMode}>
          <span className="flex shrink-0 gap-0.5" aria-hidden="true">
            {cats.map((c) => (
              <span key={c}>{sw(c)}</span>
            ))}
          </span>
          단지 건물({COLOR_MODE_LABEL[colorMode]} 색)
        </li>
        <li className="flex items-center gap-1.5" data-testid="legend-3d-flat" data-fill={LEGEND_SWATCH.flat}>
          {sw(LEGEND_SWATCH.flat, 1, true)}
          높이 자료 없음(바닥만)
        </li>
      </ul>
      <p className="text-xs text-ink-muted" data-testid="legend-3d-note">
        {LEGEND_3D_NOTE}
      </p>
    </section>
  )
}
