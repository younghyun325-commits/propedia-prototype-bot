import { useEffect } from 'react'
import { useMapStore, type MapState } from './useMapStore'
import { mergeAppSearch, toAppSearch, type LayerStates, type UrlState } from './url'
import { autoLayerSession } from '../../../lib/autoLayerSession'

const DEBOUNCE_MS = 300

/** P48 D132 자동으로 켠 레이어는 주소(layers=)에 넣지 않는다(사용자가 직접 켠 것만 지금처럼) */
export function urlLayers(layers: LayerStates): LayerStates {
  if (!autoLayerSession.active || !autoLayerSession.autoLayers.length) return layers
  const out = { ...layers }
  for (const id of autoLayerSession.autoLayers) {
    const k = id as keyof LayerStates
    if (out[k]) out[k] = { ...out[k], visible: autoLayerSession.urlLayerVisible(id, out[k].visible) }
  }
  return out
}

export function pick(s: MapState): UrlState {
  return { layers: urlLayers(s.layers), basemap: s.basemap, overlap: s.overlap, selected: s.selected, leftTab: s.leftTab, camera: s.camera,
    poi: s.poi, route: s.route, radius: s.radius, asOf: s.asOf,
    // P35: 3D 자료를 확인하기 전(checking)에는 들어온 값 그대로, 자료가 없으면 v=3d를 쓰지 않는다
    view: s.view && s.buildings.status !== 'none' ? '3d' : null,
    // P37: 미래 사업이 0건으로 확인되면 fv=plan을 쓰지 않는다(확인 전에는 들어온 값 그대로)
    futureView: s.futureView === 'plan' && s.future.status !== 'none' ? 'plan' : null }
}

/**
 * store → URL (history.replaceState, 300ms 디바운스). P13: 원본 키 중 sel·c·z·layers·base만 쓰고 bjd는 그대로 둔다
 * (mergeAppSearch). React Router의 history.state(key 등)는 그대로 넘긴다.
 */
export function useUrlSync(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let last = toAppSearch(pick(useMapStore.getState()))
    const unsub = useMapStore.subscribe((s) => {
      const next = toAppSearch(pick(s))
      if (next === last) return
      last = next
      clearTimeout(timer)
      timer = setTimeout(() => {
        try {
          const url = `${window.location.pathname}${mergeAppSearch(window.location.search, next)}${window.location.hash}`
          window.history.replaceState(window.history.state, '', url)
        } catch {
          /* 주소를 못 바꿔도 화면은 그대로 */
        }
      }, DEBOUNCE_MS)
    })
    return () => {
      clearTimeout(timer)
      unsub()
    }
  }, [])
}
