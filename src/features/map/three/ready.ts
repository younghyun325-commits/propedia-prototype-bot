/**
 * P35 A-2 지도 준비 표시(캡처가 상태를 놓치지 않게). 지도 컨테이너([data-testid="map"])에 단다:
 *   data-map-ready = '1'(스타일을 다 읽고 idle) | '0'(움직이는 중·스타일 읽는 중)
 *   data-color-mode = 'fit' | 'age' — 지도에 실제로 그려진 핀의 cat 값(없으면 마지막으로 넣은 핀 자료의 색 기준)
 *   data-view = '2d' | '3d' — 기울기가 있고 3D 건물 레이어가 보이면 '3d'
 *   data-buildings-loaded = 지도 소스에 실제로 들어간 동 코드(쉼표, 2D면 빈 값)
 * 값은 MapLibre idle 뒤 실제 레이어 상태(probe)에서 읽는다. review:screens는 이 값이 기대값과 같을 때까지 기다린다(최대 30초).
 */
import { AGE_CLASSES } from '../../../engine/age'
import type { MapColorMode } from '../../../store/uiPrefs'

export const READY_ATTR = {
  ready: 'data-map-ready',
  colorMode: 'data-color-mode',
  view: 'data-view',
  buildings: 'data-buildings-loaded',
  /** P37 C-4 'now' | 'plan' — 미래 점선 레이어가 실제로 보이면 plan */
  futureView: 'data-future-view',
  /** P37 C-4 지도에 그려진 미래 사업 수(계획 보기가 아니면 0) */
  futureCount: 'data-future-count',
} as const

export interface MapProbe {
  styleLoaded: boolean
  moving: boolean
  pitch: number
  /** 3D 건물 레이어 중 하나라도 visibility가 visible인가 */
  buildingsVisible: boolean
  /** 화면에 그려진 단지 핀의 cat 값들 */
  renderedCats: readonly string[]
  /** 마지막으로 지도에 넣은 핀 자료의 색 기준 */
  appliedMode: MapColorMode
  /** 지도 소스에 들어간 동 코드 */
  loadedDongs: readonly string[]
  /** P37 미래 점선 레이어(future-outline)가 visible인가 */
  futureVisible?: boolean
  /** P37 미래 소스에 들어간 사업 수 */
  futureProjects?: number
}

const AGE = new Set<string>(AGE_CLASSES)

export function readyMarkers(p: MapProbe): Record<(typeof READY_ATTR)[keyof typeof READY_ATTR], string> {
  const cats = p.renderedCats.filter(Boolean)
  const mode: MapColorMode = cats.length ? (cats.every((c) => AGE.has(c)) ? 'age' : cats.some((c) => AGE.has(c)) ? p.appliedMode : 'fit') : p.appliedMode
  const view = p.pitch > 1 && p.buildingsVisible ? '3d' : '2d'
  return {
    [READY_ATTR.ready]: p.styleLoaded && !p.moving ? '1' : '0',
    [READY_ATTR.colorMode]: mode,
    [READY_ATTR.view]: view,
    [READY_ATTR.buildings]: view === '3d' ? [...p.loadedDongs].sort().join(',') : '',
    [READY_ATTR.futureView]: p.futureVisible ? 'plan' : 'now',
    [READY_ATTR.futureCount]: String(p.futureVisible ? (p.futureProjects ?? 0) : 0),
  }
}
