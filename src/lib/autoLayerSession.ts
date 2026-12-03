/**
 * P48 B-3 자동 레이어 켜기·되돌리기(D131·D132). 순수 상태 함수(AutoLayerSession) + 보이는 상태 store(useAutoLayerState, 레이어 탭 표시·주소용).
 * 지도 store 연결은 features/map/state/useAutoLayers.ts(이 파일은 지도 store를 가져오지 않는다).
 *
 * 규칙:
 *  - 단지를 처음 고를 때(begin) 레이어 상태를 기억한다. 새로 고침으로 sel=이 있는 채 열리면 "주소에 있던 레이어 상태"가 기억이 된다.
 *  - applyAuto: 대상 중 꺼져 있고 사용자가 직접 바꾸지 않은 것만 켠다(이미 켠 레이어는 그대로). 대상에서 빠진 자동 레이어는 다시 끈다.
 *  - markUserToggle: 선택 중 사용자가 직접 켜고 끈 레이어 — 되돌릴 때 사용자 마지막 값으로 남는다.
 *  - switchComplex: 다른 단지로 바로 옮기면 기억은 처음 것 그대로, 자동 레이어만 새 단지 기준으로 다시 정한다.
 *  - end: 기억한 상태로 돌린다(사용자가 바꾼 레이어는 사용자 값). 해제 = ✕·Esc·빈 곳 누르기(필지 조회)·다른 동으로 나가기·뒤로 가기.
 *  - 자동으로 켠 레이어는 주소(layers=)에 넣지 않는다(urlLayerVisible).
 */
import { create } from 'zustand'
import type { PanelLayerId } from '../features/map/state/url'
import type { AutoTarget } from '../config/autoLayers'

/** 레이어 켜짐(패널 레이어 id → 보임) + 편의시설 선택(분류 key → 하위 분류 slug, 없는 key = 꺼짐) */
export interface LayerSnap {
  layers: Record<string, boolean>
  poi: Record<string, string[]>
}

const cloneSnap = (s: LayerSnap): LayerSnap => ({ layers: { ...s.layers }, poi: Object.fromEntries(Object.entries(s.poi).map(([k, v]) => [k, [...v]])) })

export class AutoLayerSession {
  /** 진행 중인가 */
  active = false
  complexId: string | null = null
  private base: LayerSnap | null = null
  /** 자동으로 켠 패널 레이어·편의시설 분류 */
  autoLayers: string[] = []
  autoPoi: string[] = []
  /** 선택 중 사용자가 직접 바꾼 값(마지막 값) */
  private userLayers = new Map<string, boolean>()
  private userPoi = new Map<string, string[] | null>()

  begin(snapshot: LayerSnap, complexId: string): void {
    this.active = true
    this.complexId = complexId
    this.base = cloneSnap(snapshot)
    this.autoLayers = []
    this.autoPoi = []
    this.userLayers.clear()
    this.userPoi.clear()
  }

  /** 대상대로 켜고(이미 켠 것·사용자가 바꾼 것은 그대로), 대상에서 빠진 자동 레이어는 끈다. 바뀐 다음 상태 */
  applyAuto(complexId: string, target: AutoTarget, current: LayerSnap, allSubs: (key: string) => string[]): LayerSnap {
    if (!this.active) return current
    this.complexId = complexId
    const next = cloneSnap(current)
    // 대상에서 빠진 자동 레이어 끄기
    for (const id of this.autoLayers)
      if (!target.layers.includes(id as PanelLayerId) && !this.userLayers.has(id)) next.layers[id] = this.base?.layers[id] ?? false
    this.autoLayers = this.autoLayers.filter((id) => target.layers.includes(id as PanelLayerId) && !this.userLayers.has(id))
    for (const k of this.autoPoi)
      if (!target.poi.includes(k) && !this.userPoi.has(k)) {
        const b = this.base?.poi[k]
        if (b) next.poi[k] = [...b]
        else delete next.poi[k]
      }
    this.autoPoi = this.autoPoi.filter((k) => target.poi.includes(k) && !this.userPoi.has(k))
    // 켜기
    for (const id of target.layers) {
      if (this.userLayers.has(id) || next.layers[id]) continue
      next.layers[id] = true
      if (!this.autoLayers.includes(id)) this.autoLayers.push(id)
    }
    for (const k of target.poi) {
      if (this.userPoi.has(k) || k in next.poi) continue
      next.poi[k] = allSubs(k)
      if (!this.autoPoi.includes(k)) this.autoPoi.push(k)
    }
    return next
  }

  markUserToggle(layerId: string, on: boolean): void {
    if (!this.active) return
    this.userLayers.set(layerId, on)
    this.autoLayers = this.autoLayers.filter((x) => x !== layerId)
  }

  markUserPoi(key: string, subs: string[] | null): void {
    if (!this.active) return
    this.userPoi.set(key, subs ? [...subs] : null)
    this.autoPoi = this.autoPoi.filter((x) => x !== key)
  }

  /** 다른 단지로 바로: 기억은 처음 것 그대로, 자동 레이어만 새 단지 기준 */
  switchComplex(newId: string, target: AutoTarget, current: LayerSnap, allSubs: (key: string) => string[]): LayerSnap {
    return this.applyAuto(newId, target, current, allSubs)
  }

  /** 끝: 되돌릴 상태(사용자가 바꾼 레이어는 사용자 값). 진행 중이 아니면 null */
  end(current: LayerSnap): LayerSnap | null {
    if (!this.active || !this.base) return null
    const out = cloneSnap(current)
    for (const [id, v] of Object.entries(this.base.layers)) out.layers[id] = this.userLayers.has(id) ? this.userLayers.get(id)! : v
    for (const k of new Set([...Object.keys(this.base.poi), ...Object.keys(current.poi)])) {
      if (this.userPoi.has(k)) {
        const u = this.userPoi.get(k)
        if (u) out.poi[k] = [...u]
        else delete out.poi[k]
        continue
      }
      const b = this.base.poi[k]
      if (b) out.poi[k] = [...b]
      else delete out.poi[k]
    }
    for (const [k, u] of this.userPoi) if (!(k in out.poi) && u) out.poi[k] = [...u]
    this.active = false
    this.complexId = null
    this.base = null
    this.autoLayers = []
    this.autoPoi = []
    this.userLayers.clear()
    this.userPoi.clear()
    return out
  }

  /** 주소(layers=)에 쓸 켜짐: 자동으로 켠 레이어는 기억한 값(꺼짐)으로 */
  urlLayerVisible(id: string, visible: boolean): boolean {
    return this.active && this.autoLayers.includes(id) ? (this.base?.layers[id] ?? false) : visible
  }
}

/** 화면에 보이는 자동 레이어 상태(레이어 탭 "단지 선택으로 켬" 표시·공식 참고 안내) */
export interface AutoLayerView {
  active: boolean
  autoLayers: string[]
  autoPoi: string[]
  /** 이번 선택에서 켤 수 있는 공식 참고 레이어 수(지금 0) */
  officialReady: number
}
export const useAutoLayerState = create<AutoLayerView>()(() => ({ active: false, autoLayers: [], autoPoi: [], officialReady: 0 }))

/** 앱에 하나(지도 화면이 하나뿐이라) */
export const autoLayerSession = new AutoLayerSession()

export function publishAutoLayers(officialReady: number): void {
  const s = autoLayerSession
  useAutoLayerState.setState({ active: s.active, autoLayers: [...s.autoLayers], autoPoi: [...s.autoPoi], officialReady })
}
