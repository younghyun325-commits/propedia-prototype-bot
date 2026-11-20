/**
 * P35 C-3·F-2 2D/3D 보기 정하기(순수 함수, tests/p35-view-toggle·p35-fallback).
 * - URL v=3d가 화면 설정(uiPrefs.mapView)보다 우선한다.
 * - '이 기기 3D 느림'을 기억했으면 자동으로 켜지 않는다. URL v=3d로 들어왔으면 묻고(ask) 켠다.
 * - 3D를 보이려면 목록 파일(manifest)이 있고, 고른 동의 파일이 있고, WebGL2가 되어야 한다(아니면 버튼을 숨김).
 */
import type { MapView } from '../../../store/uiPrefs'

export interface InitialView {
  view: MapView
  /** v=3d로 들어왔지만 느린 기기로 기억돼 있어 물어본다 */
  askSlow: boolean
}

export function resolveInitialView(urlView: '3d' | null, prefs: { mapView: MapView; map3dSlow: boolean }): InitialView {
  if (urlView === '3d') return prefs.map3dSlow ? { view: '2d', askSlow: true } : { view: '3d', askSlow: false }
  if (prefs.mapView === '3d' && !prefs.map3dSlow) return { view: '3d', askSlow: false }
  return { view: '2d', askSlow: false }
}

export type BuildingsAvailability =
  | { status: 'checking' }
  | { status: 'ready'; dongs: readonly string[] }
  /** 목록 파일이 없거나 읽지 못함(배포 미리보기 등) */
  | { status: 'none' }

/** 3D 버튼을 보이는가: 자료 있음 + 고른 동 파일 있음 + WebGL2 */
export function can3d(av: BuildingsAvailability, bjd: string | null, webgl2: boolean): boolean {
  if (!webgl2 || av.status !== 'ready') return false
  return bjd ? av.dongs.includes(bjd) : av.dongs.length > 0
}

/** 레이어 패널 "3D 건물 자료 준비 중" 한 줄을 보이는가(자료를 확인했는데 없을 때만) */
export function showPreparing(av: BuildingsAvailability, bjd: string | null, webgl2: boolean): boolean {
  return av.status !== 'checking' && !can3d(av, bjd, webgl2)
}

/** WebGL2를 쓸 수 있는가(캔버스를 하나 만들어 본다). 실패하면 false */
export function detectWebGL2(doc: Pick<Document, 'createElement'> | null = typeof document === 'undefined' ? null : document): boolean {
  if (!doc) return false
  try {
    if (typeof WebGL2RenderingContext === 'undefined') return false
    const c = doc.createElement('canvas') as HTMLCanvasElement
    return !!c.getContext('webgl2')
  } catch {
    return false
  }
}

/** 첫 3D 그림 시간 판정: 넘으면 2D로 돌아간다(사용자가 '그래도 3D로 보기'를 눌렀으면 다시 재지 않음) */
export function isSlow3d(ms: number, limitMs: number, forced: boolean): boolean {
  return !forced && ms > limitMs
}

/** 3D로 바꿀 때 카메라: 줌이 작으면 키운다 */
export function camera3d(zoom: number, cam: { pitch: number; bearing: number; minZoom: number }): { pitch: number; bearing: number; zoom?: number } {
  return zoom < cam.minZoom ? { pitch: cam.pitch, bearing: cam.bearing, zoom: cam.minZoom } : { pitch: cam.pitch, bearing: cam.bearing }
}
