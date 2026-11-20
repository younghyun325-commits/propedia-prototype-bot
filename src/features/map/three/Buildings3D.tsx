/**
 * P35 3D 건물(지도 묶음 안에서 지연 로드 — 3D를 처음 켤 때만 받는다, F-3).
 * - 기본 내보내기 Buildings3D: 소스·레이어 4개 + 고른 단지 테두리를 지도에 넣고(D-2), 고른 동 + 인접 동 파일을 받고(D-1),
 *   단지 건물 색을 feature-state로 넣는다(조건 비교 = selectComplexFitMap, 건물 나이 = selectComplexAgeMap). 색 기준·조건이 바뀌면 상태만 다시 넣는다.
 *   배경 전환 등으로 스타일을 다시 만들면(styledata) 빠진 소스·레이어를 다시 넣는다.
 *   첫 3D 그림 시간(클릭 → 첫 idle)을 performance.measure로 재고 3초를 넘으면 onSlow(F-2).
 */
import { useEffect, useRef } from 'react'
import type * as maplibregl from 'maplibre-gl'
import { useFitStore, selectComplexFitMap } from '../../../lib/fitStore'
import { useAgeStore, selectComplexAgeMap } from '../../../lib/ageStore'
import { useUiPrefs } from '../../../store/uiPrefs'
import { gangnamLoaders } from '../../../data/loadGangnam'
import type { BuildingsManifest } from '../../../data/buildingFiles'
import { useMapStore } from '../state/useMapStore'
import { BLD_BEFORE, BLD_LAYERS, BLD_LAYER_IDS, BLD_SOURCE, PERF_3D_IDLE, PERF_3D_MEASURE, PERF_3D_START, SLOW_3D_MS } from './ids'
import { buildingCat, buildingLayers, dongFilters, layerCounts, selectedFilter } from './layers'
import { loadDongFile, mergeBuildings, missingDongs, wantedDongs, type BuildingFC, type MergedBuildings } from './loader'
import { isSlow3d } from './viewState'

export interface Buildings3DProps {
  getMap: () => maplibregl.Map | undefined
  loaded: boolean
  active: boolean
  bjd: string | null
  manifest: BuildingsManifest
  /** 고른 단지 id(테두리) */
  complexId: string | null
  onSlow: () => void
}

export default function Buildings3D({ getMap, loaded, active, bjd, manifest, complexId, onSlow }: Buildings3DProps) {
  const byDong = useRef(new Map<string, BuildingFC>())
  const merged = useRef<MergedBuildings | null>(null)
  const timing = useRef(false)
  const stateRef = useRef({ active, bjd, complexId })
  stateRef.current = { active, bjd, complexId }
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

  /** 소스·레이어가 없으면 넣는다(스타일을 다시 만든 뒤에도). 있으면 그대로 */
  const ensure = () => {
    const map = getMap()
    const st = stateRef.current
    if (!map || !map.isStyleLoaded() || !merged.current || !st.bjd) return
    let added = false
    if (!map.getSource(BLD_SOURCE)) {
      map.addSource(BLD_SOURCE, { type: 'geojson', data: merged.current.fc as never, promoteId: 'id' })
      added = true
    }
    const before = BLD_BEFORE.find((id) => map.getLayer(id))
    for (const spec of buildingLayers(st.bjd, st.complexId)) {
      if (map.getLayer(spec.id)) continue
      map.addLayer({ ...spec, layout: { visibility: st.active ? 'visible' : 'none' } } as never, before)
      added = true
    }
    if (added) applyStates()
  }

  // 스타일을 다시 만들면 빠진 소스·레이어를 다시 넣는다
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const onStyle = () => {
      if (merged.current && !map.getSource(BLD_SOURCE)) ensure()
      else if (merged.current && BLD_LAYER_IDS.some((id) => !map.getLayer(id))) ensure()
    }
    map.on('styledata', onStyle)
    return () => {
      map.off('styledata', onStyle)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  // 불러오기: 3D일 때만, 고른 동 + 인접 동 중 아직 받지 않은 파일만
  useEffect(() => {
    if (!loaded || !active || !bjd) return
    let alive = true
    void (async () => {
      const adj = await gangnamLoaders.bjdAdjacency.load().then((a) => a.adjacency).catch(() => ({}) as Record<string, string[]>)
      const want = wantedDongs(bjd, adj, Object.keys(manifest.dongs))
      const need = missingDongs(want, byDong.current.keys())
      const got = await Promise.allSettled(need.map((d) => loadDongFile(d, manifest).then((fc) => [d, fc] as const)))
      if (!alive) return
      for (const g of got) if (g.status === 'fulfilled') byDong.current.set(g.value[0], g.value[1])
      const map = getMap()
      if (!map) return
      if (need.length || !merged.current) {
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
                layers: merged.current && stateRef.current.bjd ? layerCounts(merged.current.fc.features, stateRef.current.bjd) : null,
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
  }, [loaded, active, bjd, manifest])

  // 보이기·숨기기(2D로 돌아가면 숨김, 파일은 메모리에 남김)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !map.isStyleLoaded()) return
    for (const id of BLD_LAYER_IDS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', active ? 'visible' : 'none')
    if (!active) setBuildingsLoaded([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, active])

  // 동이 바뀌면 필터만
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !bjd || !map.isStyleLoaded()) return
    for (const [id, f] of Object.entries(dongFilters(bjd))) if (map.getLayer(id)) map.setFilter(id, f as never)
  }, [loaded, bjd, getMap])

  // 고른 단지 테두리
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !map.isStyleLoaded() || !map.getLayer(BLD_LAYERS.selected)) return
    map.setFilter(BLD_LAYERS.selected, selectedFilter(complexId) as never)
  }, [loaded, complexId, getMap])

  // 색 기준·조건이 바뀌면 상태만 다시 넣는다(파일을 다시 받지 않음)
  useEffect(() => {
    if (loaded) applyStates()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, colorMode, fitMap, ageMap])

  return null
}

