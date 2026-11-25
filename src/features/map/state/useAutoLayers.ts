/**
 * P48 B-2·B-3 자동 레이어를 지도 store에 잇는다(대시보드 지도에서만). 규칙은 lib/autoLayerSession, 대상은 config/autoLayers.
 *
 * - 단지(apt·cx)를 고르면: 처음이면 지금 레이어 상태를 기억(begin)하고 대상 레이어를 켠다. 다른 단지로 바로 옮기면 자동 레이어만 다시 정한다.
 * - 끝(기억한 상태로): 선택 해제(✕·Esc → clearSelection), 빈 곳 누르기(필지 조회 선택), 다른 동으로 나가기·뒤로 가기(범위가 고른 단지의 동 밖으로 바뀜).
 *   학교·역·사업 같은 다른 대상을 고르는 것은 해제가 아니다(자동으로 켠 레이어 위 점을 누를 수 있게).
 * - 선택 중 사용자가 직접 켜고 끈 레이어(레이어 탭·편의시설·노선 고르기 등 store 변경)는 사용자 값으로 남는다.
 * - 스위치(uiPrefs autoLayers)를 끄면 바로 되돌리고, 다시 켜도 다음 선택부터.
 * - 새로 고침으로 sel=이 있는 채 열리면 자동 레이어를 다시 켠다(기억 = 주소에 있던 레이어 상태).
 * - Esc: 대시보드에서 단지를 고른 채 창·메뉴가 열려 있지 않으면 선택을 푼다(해제 경로 하나).
 */
import { useEffect, useMemo } from 'react'
import { autoTargetFor, type AutoTarget } from '../../../config/autoLayers'
import { autoLayerSession, publishAutoLayers, useAutoLayerState, type LayerSnap } from '../../../lib/autoLayerSession'
import { useConditionProfile } from '../../../lib/conditionProfileStore'
import { useUiPrefs } from '../../../store/uiPrefs'
import { useManifest } from '../api/map'
import { ensureWmsProbe } from '../map/wmsProbe'
import { poiAny, poiNode, type PoiSel } from '../infra/poiSelect'
import { appPointFor, useAppLayer } from './appLayer'
import { isParcelLookup, PANEL_LAYER_IDS, type LayerStates, type PanelLayerId, type Selected } from './url'
import { useMapStore, type MapState } from './useMapStore'

const LAYER_IDS = PANEL_LAYER_IDS.filter((id) => id !== 'pois')
const allSubs = (key: string): string[] => (poiNode(key)?.subs ?? []).map((s) => s.slug)

export const snapOf = (s: Pick<MapState, 'layers' | 'poi'>): LayerSnap => ({
  layers: Object.fromEntries(LAYER_IDS.map((id) => [id, !!s.layers[id]?.visible])),
  poi: s.poi as Record<string, string[]>,
})

/** 단지 선택이면 그 키 */
export const complexKeyOf = (sel: Selected): string | null => (sel && (sel.kind === 'apt' || sel.kind === 'cx') ? `${sel.kind}:${sel.id}` : null)
/** 해제로 보는 선택(없음·빈 곳 필지 조회) */
const isRelease = (sel: Selected): boolean => sel === null || isParcelLookup(sel)

let applying = false
let prevKey: string | null = null
let target: AutoTarget & { official: PanelLayerId[] } = { layers: [], poi: [], official: [] }
/** 고른 단지의 법정동(범위가 이 동 밖으로 바뀌면 끝) */
let sessionBjd: string | null = null

function applySnap(snap: LayerSnap): void {
  applying = true
  try {
    useMapStore.setState((st) => {
      const layers = { ...st.layers } as LayerStates
      for (const id of LAYER_IDS) if (id in snap.layers && layers[id].visible !== snap.layers[id]) layers[id] = { ...layers[id], visible: !!snap.layers[id] }
      const poi = snap.poi as PoiSel
      layers.pois = { ...layers.pois, visible: poiAny(poi) }
      return { layers, poi }
    })
  } finally {
    applying = false
  }
}

const bjdOfSelection = (sel: Selected): string | null => appPointFor(useAppLayer.getState().points, sel)?.bjd ?? null

function endSession(): void {
  const restored = autoLayerSession.end(snapOf(useMapStore.getState()))
  sessionBjd = null
  if (restored) applySnap(restored)
}

/** 지금 선택·스위치·대상으로 맞춘다 */
export function syncAutoLayers(): void {
  const st = useMapStore.getState()
  const key = complexKeyOf(st.selected)
  const on = useUiPrefs.getState().autoLayers
  if (!on) {
    if (autoLayerSession.active) endSession()
    prevKey = key
  } else if (key) {
    // P51R D157 아직 WMS 시험 전이면 시험(결과가 오면 manifest가 바뀌어 아래 useAutoLayers가 대상을 다시 정하고 ready만 켠다)
    void ensureWmsProbe()
    const fresh = key !== prevKey
    prevKey = key
    if (!autoLayerSession.active && fresh) autoLayerSession.begin(snapOf(st), key)
    if (autoLayerSession.active) {
      sessionBjd = bjdOfSelection(st.selected)
      applySnap(autoLayerSession.switchComplex(key, target, snapOf(useMapStore.getState()), allSubs))
    }
  } else {
    if (isRelease(st.selected) && autoLayerSession.active) endSession()
    if (isRelease(st.selected)) prevKey = null
  }
  publishAutoLayers(target.official.length)
}

/** 테스트·화면 검사: 대상 바꾸기(훅 밖에서) */
export function setAutoTarget(t: AutoTarget & { official?: PanelLayerId[] }): void {
  target = { layers: [...t.layers], poi: [...t.poi], official: [...(t.official ?? [])] }
}
/** 테스트: 모듈 상태 처음으로 */
export function resetAutoLayers(): void {
  if (autoLayerSession.active) autoLayerSession.end(snapOf(useMapStore.getState()))
  prevKey = null
  sessionBjd = null
  target = { layers: [], poi: [], official: [] }
  publishAutoLayers(0)
}

/** 선택·레이어·범위 변경을 듣는다(대시보드 지도가 붙어 있는 동안). 떼어 낼 함수 */
export function connectAutoLayers(): () => void {
  const unMap = useMapStore.subscribe((s, prev) => {
    if (applying) return
    if (autoLayerSession.active) {
      // 선택 중 사용자가 직접 바꾼 레이어(우리가 바꾼 것이 아님)
      if (s.layers !== prev.layers)
        for (const id of LAYER_IDS) if (s.layers[id]?.visible !== prev.layers[id]?.visible) autoLayerSession.markUserToggle(id, !!s.layers[id]?.visible)
      if (s.poi !== prev.poi)
        for (const k of new Set([...Object.keys(s.poi), ...Object.keys(prev.poi)]))
          if (JSON.stringify(s.poi[k] ?? null) !== JSON.stringify(prev.poi[k] ?? null)) autoLayerSession.markUserPoi(k, s.poi[k] ?? null)
    }
    if (s.selected !== prev.selected) syncAutoLayers()
    else if (s.layers !== prev.layers || s.poi !== prev.poi) publishAutoLayers(target.official.length)
  })
  const unScope = useAppLayer.subscribe((s, prev) => {
    if (s.bjd === prev.bjd || !autoLayerSession.active) return
    // 다른 동으로 나가기·뒤로 가기: 범위가 고른 단지의 동 밖이 되면 끝(구 전체로 나가도 끝)
    if (s.bjd === null || (sessionBjd !== null && s.bjd !== sessionBjd)) {
      endSession()
      publishAutoLayers(target.official.length)
    }
  })
  const unPref = useUiPrefs.subscribe((s, prev) => {
    if (s.autoLayers !== prev.autoLayers) syncAutoLayers()
  })
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    const t = e.target as HTMLElement | null
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
    if (document.querySelector('[role="dialog"],[role="menu"],[aria-modal="true"]')) return
    if (!complexKeyOf(useMapStore.getState().selected)) return
    useMapStore.getState().clearSelection()
  }
  window.addEventListener('keydown', onKey)
  // 새로 고침으로 sel=이 있는 채 열림: 지금(주소에서 온) 레이어 상태를 기억으로
  syncAutoLayers()
  return () => {
    unMap()
    unScope()
    unPref()
    window.removeEventListener('keydown', onKey)
    if (autoLayerSession.active) autoLayerSession.end(snapOf(useMapStore.getState()))
    prevKey = null
    sessionBjd = null
    publishAutoLayers(0)
  }
}

/** 대시보드 지도: 조건·준비된 공식 참고 레이어로 대상을 정하고, 바뀌면 다시 맞춘다 */
export function useAutoLayers(enabled: boolean): void {
  const manifest = useManifest().data
  const profile = useConditionProfile()
  const prefKey = Object.entries(profile.fields)
    .filter(([k, f]) => k.startsWith('pref.') && (f?.value as { selected?: boolean } | null)?.selected === true)
    .map(([k]) => k.slice('pref.'.length))
    .sort()
    .join(',')
  const readyKey = (manifest?.layers ?? [])
    .filter((l) => l.status === 'ready')
    .map((l) => l.id)
    .join(',')
  const t = useMemo(() => autoTargetFor(prefKey ? prefKey.split(',') : [], readyKey ? readyKey.split(',') : []), [prefKey, readyKey])
  useEffect(() => {
    if (!enabled) return
    // 화면 검사 빌드(review)에서만: 자동 레이어 상태 읽기(운영 빌드에는 없음 — check:dist가 이름을 막는다)
    if (import.meta.env.MODE === 'review')
      (window as unknown as { __propediaAutoLayers?: () => unknown }).__propediaAutoLayers = () => ({
        ...useAutoLayerState.getState(),
        target,
        prevKey,
        layers: snapOf(useMapStore.getState()).layers,
        selected: useMapStore.getState().selected,
      })
    return connectAutoLayers()
  }, [enabled])
  useEffect(() => {
    if (!enabled) return
    setAutoTarget(t)
    // 대상이 바뀌면(조건·manifest) 진행 중인 선택에 다시 맞춘다(새 선택을 만들지는 않음)
    if (autoLayerSession.active) syncAutoLayers()
    else publishAutoLayers(t.official.length)
  }, [enabled, t])
}
