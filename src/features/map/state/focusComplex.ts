/**
 * P48 B-1 단지를 고르는 길 하나(D130). 지도 핀 · '동별' 탭 동 목록 단지 줄 · 조건 맞춤순 줄 · 관심 탭 줄 · 검색 결과(대시보드가 떠 있을 때)가
 * 모두 이 함수를 부른다.
 *
 * 순서: ① 범위 — 지금 다른 동 범위면 그 단지의 동으로(P39 동 들어가기, history push). 조건 맞춤순은 P47대로 구 전체에서도 그 동으로 들어간다.
 *       ② 선택(인스펙터) ③ 지도 이동 — 단지 대표점을 **보이는 지도 영역**(인스펙터·왼쪽 패널을 뺀 곳)의 가운데로, 줌 17
 *       (지금 줌이 17보다 크면 줌은 그대로). 3D면 기울기·방위 그대로, 이동 시간은 다른 지도 이동과 같고(600ms) 움직임 줄이기면 바로(MapView).
 * 위치가 없는 단지(P62 D238 appLayer.noLocation)는 범위·지도 이동 없이 카드만 연다. 목록 어디에도 없으면 false(아무것도 하지 않음).
 */
import { useAppLayer, selectionFor } from './appLayer'
import { enterDong } from './mapScope'
import { useMapStore } from './useMapStore'

export const FOCUS_ZOOM = 17
export type FocusFrom = 'pin' | 'dong-list' | 'coverage' | 'interest' | 'search' | 'map-area'
/** P50 'map-area' = 2D 단지 영역·기호 배지 누르기 */
export const FOCUS_FROMS: readonly FocusFrom[] = ['pin', 'dong-list', 'coverage', 'interest', 'search', 'map-area']

/** 마지막으로 부른 길(테스트·화면 검사용, 화면 메모리만) */
let lastFrom: FocusFrom | null = null
export const lastFocusFrom = (): FocusFrom | null => lastFrom

export function focusComplex(complexId: string, opts: { from: FocusFrom }): boolean {
  const app = useAppLayer.getState()
  const p = app.points.find((x) => x.complexId === complexId)
  if (!p) {
    // P62 D238 위치 없는 단지: 범위·지도 이동 없이 카드만 연다(검색 "지도에서 보기"가 부르는 길)
    if (!app.noLocation.some((x) => x.complexId === complexId)) return false
    lastFrom = opts.from
    useMapStore.getState().select({ kind: 'cx', id: complexId })
    return true
  }
  lastFrom = opts.from
  const otherDong = !!app.bjd && app.bjd !== p.bjd
  // P63-1 결정 E: 바로 그 동으로(안내·버튼 없음). 지도는 아래 단지 이동만(동 전체로 다시 맞추지 않음)
  if (otherDong || (opts.from === 'coverage' && app.bjd !== p.bjd)) enterDong(p.bjd, 'push', { fit: false })
  const st = useMapStore.getState()
  st.select(selectionFor(p))
  st.requestView({ type: 'point', lon: p.lon, lat: p.lat, minZoom: FOCUS_ZOOM })
  return true
}
