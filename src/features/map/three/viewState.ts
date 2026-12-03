/**
 * P35 C-3·F-2 2D/3D 보기 정하기(순수 함수, tests/p35-view-toggle·p35-fallback).
 * - URL v=3d가 화면 설정(uiPrefs.mapView)보다 우선한다.
 * - '이 기기 3D 느림'을 기억했으면 자동으로 켜지 않는다. URL v=3d로 들어왔으면 묻고(ask) 켠다.
 * - 3D를 켜려면 목록 파일(manifest)이 있고, 고른 동의 파일이 있고, WebGL2가 되어야 한다.
 *   버튼 모양(숨김·비활성·켬)은 getTilt3dState 하나가 정한다(P42h — 자료가 없으면 숨기지 않고 비활성 + 안내).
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

/**
 * 3D를 켤 수 있는가.
 * P63-1 결정 F: **WebGL2만 있으면 언제나**(동을 고르지 않아도, 건물 목록 파일이 없어도 — 그때는 건물 없이 3D 시점만).
 * (옛 P39 F-3 "동 범위에서만"·P42h "자료 없으면 비활성"을 바꿈. av·bjd는 호출 모양을 지키려고 받기만 한다.)
 */
export function can3d(_av: BuildingsAvailability, _bjd: string | null, webgl2: boolean): boolean {
  return webgl2
}

/** P39 이 기기·자료로 어느 동에서든 3D가 되는가(구 전체에서 비활성 3D 버튼을 보일지) */
export function can3dSomewhere(av: BuildingsAvailability, webgl2: boolean): boolean {
  return webgl2 && av.status === 'ready' && av.dongs.length > 0
}

/**
 * P42h B-2 [2D | 3D] 버튼 상태 하나(버튼은 이 결과만 본다, tests/p42h-tilt3d-state).
 * - hidden: 기능 꺼짐(MAP_FLAGS.tilt3d) · WebGL2 없음(기기 문제) · 목록 파일 확인 중(P35 그대로 — 확인이 끝나면 한 번에 보임)
 * - disabled-no-data: 목록 파일을 못 읽음(404·네트워크) 또는 고른 동이 목록에 없음 → 비활성 + "입체 건물 자료를 준비 중이에요."
 *   (동을 안 골랐어도 자료 없음이 먼저 — 자료 없음 > 동 미선택)
 * - disabled-no-dong: 자료는 있는데 동을 안 고름(강남구 전체, P39 D52) → 비활성 + "동을 고르면 3D로 볼 수 있어요"
 * - enabled: 켤 수 있음
 */
export type Tilt3dState = 'hidden' | 'disabled-no-webgl' | 'enabled'
export interface Tilt3dInput {
  flag: boolean
  manifest: 'ok' | 'missing' | 'loading'
  /** 고른 동이 목록 파일에 있는가(동을 안 골랐으면 false) */
  dongInManifest: boolean
  /** null = 아직 확인 전(그동안은 숨김) */
  webgl2: boolean | null
  dongSelected: boolean
}
/**
 * P63-1 결정 F: 기능 꺼짐 → hidden, WebGL2 없음 → disabled-no-webgl(비활성 + 까닭), 그 밖은 늘 enabled
 * (동 미선택·목록 파일 없음·고른 동 파일 없음이어도 켤 수 있다 — 건물은 화면에 보이는 동 중 자료가 있는 동만).
 */
export function getTilt3dState(i: Tilt3dInput): Tilt3dState {
  if (!i.flag || i.webgl2 === null) return 'hidden'
  if (!i.webgl2) return 'disabled-no-webgl'
  return 'enabled'
}

/** 화면 상태(store) → getTilt3dState 입력 */
export function tilt3dInput(flag: boolean, av: BuildingsAvailability, bjd: string | null, webgl2: boolean | null): Tilt3dInput {
  return {
    flag,
    manifest: av.status === 'checking' ? 'loading' : av.status === 'ready' && av.dongs.length > 0 ? 'ok' : 'missing',
    dongInManifest: av.status === 'ready' && !!bjd && av.dongs.includes(bjd),
    webgl2,
    dongSelected: !!bjd,
  }
}

/** 레이어 패널 "3D 건물 자료 준비 중" 한 줄을 보이는가(자료를 확인했는데 없을 때만 — 구 전체는 어느 동에든 자료가 있으면 숨김) */
export function showPreparing(av: BuildingsAvailability, bjd: string | null, webgl2: boolean): boolean {
  if (av.status === 'checking') return false
  // P63-1 결정 F: 3D는 언제나 켜지므로 "준비 중"은 건물 자료가 아예 없을 때(목록 파일 없음)·고른 동 자료가 없을 때만
  void webgl2
  if (av.status === 'none') return true
  return bjd ? !av.dongs.includes(bjd) : !can3dSomewhere(av, true)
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
