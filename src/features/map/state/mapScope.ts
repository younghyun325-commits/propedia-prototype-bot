/**
 * P39 C-1 지도 범위 상태 하나: `{ kind: 'gu' } | { kind: 'dong', code }`. 기본은 구 전체(gu).
 * - 값은 화면 메모리 appLayer.bjd 한 곳에 둔다(null = 구 전체, 코드 = 그 동). MapView·범례·레이어·필지 조회·3D는 이 값을 읽기만 한다.
 * - 대시보드는 store `map.bjd`(옛 S13 저장값)·S12 맨 위 동을 쓰지 않는다(옛 흐름 S13만 계속 씀 — 거기서는 늘 동 범위).
 * - 주소: `d=<법정동 코드>`(있으면 동, 없으면 구 전체). 동 들어가기는 history push, 지도 이동만은 replace(useUrlSync), 뒤로·앞으로 가기로 범위가 바뀐다.
 * - 화면 설정(uiPrefs)에는 범위를 저장하지 않는다(새로 열면 늘 구 전체, 공유 주소는 예외).
 * - 구 전체로 나가면 3D를 끈다(2D, 기울기 0). 3D는 동 범위에서만(C-3·F-3).
 * 사용자 입력 값(자산·소득 등)은 주소에 넣지 않는다(동 코드만).
 */
import { useAppLayer } from './appLayer'
import { useMapStore } from './useMapStore'

export type MapScope = { kind: 'gu' } | { kind: 'dong'; code: string }
export const GU_SCOPE: MapScope = Object.freeze({ kind: 'gu' }) as MapScope

/** 주소 키(동 범위) */
export const SCOPE_URL_KEY = 'd'
/** 옛 S13 주소의 동 키(숨긴 주소에서 대시보드로 왔을 때 d=로 바꿔 유지) */
export const LEGACY_DONG_KEY = 'bjd'

const BJD_RE = /^11680\d{5}$/

export function isDongCode(v: string | null | undefined): v is string {
  return !!v && BJD_RE.test(v)
}

export function scopeOf(bjd: string | null | undefined): MapScope {
  return isDongCode(bjd) ? { kind: 'dong', code: bjd } : GU_SCOPE
}
export function scopeBjd(s: MapScope): string | null {
  return s.kind === 'dong' ? s.code : null
}
export const sameScope = (a: MapScope, b: MapScope): boolean => scopeBjd(a) === scopeBjd(b)

/** 선택자(appLayer.bjd → 범위). 다른 곳은 이 값을 읽기만 한다 */
export const selectScopeBjd = (s: { bjd: string | null }): string | null => s.bjd
export function useMapScope(): MapScope {
  return scopeOf(useAppLayer(selectScopeBjd))
}
export function currentScope(): MapScope {
  return scopeOf(useAppLayer.getState().bjd)
}

/** 주소 → 범위(d= 우선, 없으면 옛 bjd=, 형식이 틀리면 구 전체) */
export function parseScope(search: string, knownDongs?: readonly string[]): MapScope {
  const q = new URLSearchParams(search)
  const v = q.get(SCOPE_URL_KEY) ?? q.get(LEGACY_DONG_KEY)
  if (!isDongCode(v)) return GU_SCOPE
  if (knownDongs && knownDongs.length && !knownDongs.includes(v)) return GU_SCOPE
  return { kind: 'dong', code: v }
}

/** 지금 주소에 범위를 쓴 search(옛 bjd는 지우고 d만, 다른 키는 그대로) */
export function scopeSearch(current: string, scope: MapScope): string {
  const q = new URLSearchParams(current)
  q.delete(LEGACY_DONG_KEY)
  if (scope.kind === 'dong') q.set(SCOPE_URL_KEY, scope.code)
  else q.delete(SCOPE_URL_KEY)
  const s = q.toString().replaceAll('%2C', ',').replaceAll('%3A', ':')
  return s ? `?${s}` : ''
}

/**
 * 대시보드에 들어올 때(순수): 범위, 지도 store가 읽을 주소(옛 bjd= → d=), 구 전체인데 v=3d였는지(그러면 v를 뺀 주소 — 2D로 열고 안내 한 번).
 */
export function dashEntryOf(search: string): { scope: MapScope; search: string; dropped3d: boolean } {
  const scope = parseScope(search)
  // P63-1 결정 F: 구 전체 + v=3d도 그대로 3D(옛 "v를 빼고 2D + 안내"를 없앰). dropped3d는 늘 false
  return { scope, search: scopeSearch(search, scope), dropped3d: false }
}

export type ScopeHistory = 'push' | 'replace' | 'none'

/** 주소에 범위를 쓸지(대시보드가 켬 — 옛 흐름 S13은 자기 bjd 주소를 그대로 쓴다) */
let urlOn = false
export function setScopeUrlSync(on: boolean): void {
  urlOn = on
}

/**
 * P63-1 결정 E: 누른 것을 따라 동 바꾸기 한 곳. 대시보드는 범위만 바꾸고 지도는 그 자리(enterDong fit:false),
 * 옛 흐름 S13은 자기 저장값으로 동을 정하므로 그 길(appLayer.setBjd)로.
 */
export function switchDongTo(code: string, how: ScopeHistory = 'push'): void {
  if (urlOn) enterDong(code, how, { fit: false })
  else useAppLayer.getState().setBjd(code)
}

function writeUrl(scope: MapScope, how: ScopeHistory): void {
  if (!urlOn || how === 'none' || typeof window === 'undefined') return
  try {
    const url = `${window.location.pathname}${scopeSearch(window.location.search, scope)}${window.location.hash}`
    if (url === `${window.location.pathname}${window.location.search}${window.location.hash}`) return
    if (how === 'push') window.history.pushState(window.history.state, '', url)
    else window.history.replaceState(window.history.state, '', url)
  } catch {
    /* 주소를 못 바꿔도 화면은 그대로 */
  }
}

/**
 * 범위 바꾸기. how: 동 들어가기·구 전체로 = push(뒤로 가기로 돌아옴), 들어올 때 맞추기 = replace, 뒤로 가기 처리 = none.
 * 구 전체로 나가면 3D를 끈다(화면 설정 mapView는 바꾸지 않음 — 새로 열면 늘 구 전체·2D).
 */
export function setMapScope(scope: MapScope, how: ScopeHistory = 'push'): void {
  const prev = currentScope()
  // (P63-1 결정 F: 구 전체로 나가도 3D를 끄지 않는다 — 옛 P39 C-3 규칙을 없앰)
  if (!sameScope(prev, scope)) useAppLayer.setState({ bjd: scopeBjd(scope) })
  writeUrl(scope, how)
}
/**
 * P63-1 결정 E: 누른 것·지도 가운데를 따라 동을 바꿀 때는 지도를 그 동 전체로 다시 맞추지 않는다(보던 자리 그대로).
 * MapView가 바뀐 동을 맞추기 전에 consumeSkipFit(code)로 확인한다(한 번만).
 */
let skipFitFor: string | null = null
export function consumeSkipFit(code: string | null): boolean {
  if (!code || skipFitFor !== code) return false
  skipFitFor = null
  return true
}
export const enterDong = (code: string, how: ScopeHistory = 'push', opts: { fit?: boolean } = {}): void => {
  if (opts.fit === false && scopeBjd(currentScope()) !== code) skipFitFor = code
  setMapScope({ kind: 'dong', code }, how)
}
export const exitToGu = (how: ScopeHistory = 'push'): void => setMapScope(GU_SCOPE, how)

/**
 * 3D 범위 규칙(C-1 예외): 3D가 켜진 상태에서 다른 동의 단지를 고르면 그 동으로 범위를 바꾼다(3D는 동 범위에서만 되기 때문).
 * 2D·같은 동·구 전체(3D가 꺼져 있음)면 범위를 바꾸지 않는다. 바꿨으면 true.
 */
export function followSelectionIn3d(pointBjd: string | null | undefined): boolean {
  if (useMapStore.getState().view !== '3d' || !isDongCode(pointBjd)) return false
  const cur = currentScope()
  if (cur.kind === 'dong' && cur.code === pointBjd) return false
  enterDong(pointBjd, 'push')
  return true
}
