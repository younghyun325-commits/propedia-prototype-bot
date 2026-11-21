/**
 * 지도 상태 ↔ URL (docs/map/PLAN.md P14). 순수 함수 — Vitest로 검사한다.
 * 예: ?layers=projects,impact250,impact500,parcels&op=projects:80&base=gray&ov=1&sel=project:1&tab=layers&c=127.05,37.50&z=13
 * P18: route=100100025 (노선 선택), r=127.02760,37.49794,500 (반경 보기)
 * P19: t=2026-05-01 (기준일, 없으면 오늘). 잘못된 날짜는 무시한다
 * P19-1: poi=supermarket,medical:dental+oriental,academy:language (켠 편의시설 분류·하위 분류, infra/poiSelect.ts).
 *   편의시설은 layers 파라미터에 쓰지 않는다 (layers의 'pois'는 무시하고, 켜짐 여부는 poi에서 정한다)
 * - 잘못된 값은 무시하고 기본값을 쓴다.
 * - 기본값과 같은 항목은 URL에 쓰지 않는다 (layers는 기본과 다를 때만, 카메라는 이동한 뒤에만).
 */
import { BASEMAP_ORDER, DEFAULT_BASEMAP, type BasemapId } from '../map/basemaps'
import { formatRadius, parseRadius, type Radius } from '../infra/radius'
import { formatPoi, parsePoi, poiAny, type PoiSel } from '../infra/poiSelect'

export const PANEL_LAYER_IDS = [
  'projects', 'impact250', 'impact500', 'parcels', 'regulations',
  // P15 공식 참고 (기본 꺼짐): 빌드 GeoJSON 2종 + 브이월드 WMS 3종
  'ref-seoulplan', 'ref-uije', 'ref-zoning', 'ref-district', 'ref-cadastral',
  // P17 시장 (기본 꺼짐, 켤 때 불러오기)
  'apartments',
  // P18 생활 인프라: 학교·지하철역 기본 켜짐, 버스정류장·편의시설 기본 꺼짐 (수가 많아서, 켤 때 불러오기)
  'schools', 'stations', 'bus_stops', 'pois',
] as const
export type PanelLayerId = (typeof PANEL_LAYER_IDS)[number]
export const DEFAULT_VISIBLE: PanelLayerId[] = ['projects', 'impact250', 'impact500', 'parcels', 'schools', 'stations']

export type LayerState = { visible: boolean; opacity: number } // opacity 0~100 (%)
export type LayerStates = Record<PanelLayerId, LayerState>

export const LEFT_TABS = ['layers', 'projects', 'feed', 'status'] as const
export type LeftTab = (typeof LEFT_TABS)[number]
/** P13 좌측 패널 탭(이 앱): 이 동 · 레이어 · 사업 · 고시. '상태'는 /dev/map-status로 옮겼다. URL에 넣지 않는다 */
export const MAP_LEFT_TABS = ['dong', 'favorites', 'layers', 'projects', 'notices'] as const
export type MapLeftTab = (typeof MAP_LEFT_TABS)[number]

// apt = 아파트 단지 (P17): sel=apt:11680-218 → 도형 id apt:11680-218, 인스펙터 /map/feature/apartment/apt:11680-218
// P18: school:{학교ID} · station:{역사_ID} · bus:{정류장 번호(ARS)} · poi:{상가업소번호} (도형 id와 같다)
// P13: cx = 이 앱에만 있는 단지(complex_id·officetel_id). 원본 단지와 이어진 단지는 apt로 고른다(state/appLayer.ts)
// P37: future = 미래 사업(지금 지도 사업과 같은 곳이 아닌 것, sel=future:{사업 id}). 같은 곳이면 project:{n}의 '미래 모습' 섹션
export const SELECT_KINDS = ['project', 'parcel', 'regulation', 'apt', 'cx', 'school', 'station', 'bus', 'poi', 'future'] as const
export const INFRA_SELECT_KINDS = ['school', 'station', 'bus', 'poi'] as const
export type SelectKind = (typeof SELECT_KINDS)[number]
/** id는 도형 id에서 kind를 뺀 나머지 (예: project:1 → '1', parcel:1:1168011000105280000 → '1:1168011000105280000') */
export type Selected = { kind: SelectKind; id: string } | null
export type Camera = { lon: number; lat: number; zoom: number } | null

export type UrlState = {
  layers: LayerStates
  basemap: BasemapId
  overlap: boolean
  selected: Selected
  leftTab: LeftTab
  camera: Camera
  /** 켠 편의시설 분류 → 켠 하위 분류 (P19-1). layers.pois.visible은 이 값에서 정한다 */
  poi: PoiSel
  /** 노선 선택 모드: 노선 id */
  route: string | null
  /** 반경 보기 */
  radius: Radius | null
  /** 기준일 'YYYY-MM-DD' (P19). null = 오늘 */
  asOf: string | null
  /** P35 C-3 v=3d(3D 건물 보기). 없으면 null(화면 설정 uiPrefs.mapView를 따름). URL이 화면 설정보다 우선한다 */
  view: '3d' | null
  /** P37 C-3 fv=plan(계획대로 지어지면). 없으면 null(화면 설정 uiPrefs.futureView를 따름). URL이 화면 설정보다 우선한다 */
  futureView: 'plan' | null
}

/** 강남구 주변만 받는다 (지도 이동 범위보다 넓게) */
const LON = [126.9, 127.25] as const
const LAT = [37.4, 37.6] as const
const ZOOM = [11, 19] as const

export function defaultLayers(): LayerStates {
  return Object.fromEntries(
    PANEL_LAYER_IDS.map((id) => [id, { visible: DEFAULT_VISIBLE.includes(id), opacity: 100 }]),
  ) as LayerStates
}

export function defaultUrlState(): UrlState {
  return { layers: defaultLayers(), basemap: DEFAULT_BASEMAP, overlap: false, selected: null, leftTab: 'layers', camera: null,
    poi: {}, route: null, radius: null, asOf: null, view: null, futureView: null }
}

/** sel=parcel:{19자리 PNU} = 지도 클릭 필지 조회 (P15). parcel:{사업}:{PNU}는 Propedia 사업 필지 */
export function isParcelLookup(s: Selected): s is { kind: 'parcel'; id: string } {
  return !!s && s.kind === 'parcel' && /^\d{19}$/.test(s.id)
}

export function featureId(s: NonNullable<Selected>): string {
  return `${s.kind}:${s.id}`
}

export function parseSelected(v: string | null | undefined): Selected {
  if (!v) return null
  const i = v.indexOf(':')
  if (i < 1) return null
  const kind = v.slice(0, i) as SelectKind
  const id = v.slice(i + 1)
  if (!SELECT_KINDS.includes(kind) || !/^[A-Za-z0-9:._-]{1,64}$/.test(id)) return null
  return { kind, id }
}

/** 'YYYY-MM-DD'이고 실제 있는 날짜(1900~2100)면 그대로, 아니면 null */
export function parseIsoDate(v: string | null | undefined): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const [y = 0, m = 0, d = 0] = v.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (y < 1900 || y > 2100 || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return v
}

const isPanelId = (s: string): s is PanelLayerId => (PANEL_LAYER_IDS as readonly string[]).includes(s)
const inRange = (v: number, [lo, hi]: readonly [number, number]) => Number.isFinite(v) && v >= lo && v <= hi

export function parseUrl(search: string): UrlState {
  const q = new URLSearchParams(search)
  const s = defaultUrlState()

  const lv = q.get('layers')
  if (lv !== null) {
    const ids = lv.split(',').map((x) => x.trim()).filter(Boolean)
    const valid = ids.filter(isPanelId).filter((id) => id !== 'pois')
    // 비어 있으면 '모두 끔', 모르는 이름만 있으면 기본값
    if (ids.length === 0 || valid.length > 0)
      for (const id of PANEL_LAYER_IDS) if (id !== 'pois') s.layers[id].visible = valid.includes(id)
  }
  for (const part of (q.get('op') ?? '').split(',')) {
    const [id, v] = part.split(':')
    const n = Number(v)
    if (id && isPanelId(id) && v !== undefined && v !== '' && Number.isInteger(n) && n >= 0 && n <= 100)
      s.layers[id].opacity = n
  }
  const base = q.get('base')
  if (base && (BASEMAP_ORDER as string[]).includes(base)) s.basemap = base as BasemapId
  const ov = q.get('ov')
  if (ov === '1') s.overlap = true
  s.selected = parseSelected(q.get('sel'))
  const tab = q.get('tab')
  if (tab && (LEFT_TABS as readonly string[]).includes(tab)) s.leftTab = tab as LeftTab
  const c = (q.get('c') ?? '').split(',').map(Number)
  const z = Number(q.get('z'))
  const [cx = NaN, cy = NaN] = c
  if (c.length === 2 && inRange(cx, LON) && inRange(cy, LAT) && q.get('z') !== null && inRange(z, ZOOM))
    s.camera = { lon: cx, lat: cy, zoom: z }
  s.poi = parsePoi(q.get('poi'))
  s.layers.pois.visible = poiAny(s.poi)
  const route = q.get('route')
  if (route && /^\d{1,12}$/.test(route)) s.route = route
  s.radius = parseRadius(q.get('r'))
  s.asOf = parseIsoDate(q.get('t'))
  if (q.get('v') === '3d') s.view = '3d'
  if (q.get('fv') === 'plan') s.futureView = 'plan'
  return s
}

/** 우리 키만 쓴 쿼리 문자열 (앞의 ? 없음). 기본값과 같은 항목은 뺀다. */
export function toSearch(s: UrlState): string {
  const d = defaultUrlState()
  const q = new URLSearchParams()
  const visible = PANEL_LAYER_IDS.filter((id) => id !== 'pois' && s.layers[id]?.visible)
  if (visible.join(',') !== DEFAULT_VISIBLE.join(',')) q.set('layers', visible.join(','))
  const op = PANEL_LAYER_IDS.filter((id) => s.layers[id] && s.layers[id].opacity !== 100).map(
    (id) => `${id}:${Math.round(s.layers[id].opacity)}`,
  )
  if (op.length) q.set('op', op.join(','))
  if (s.basemap !== d.basemap) q.set('base', s.basemap)
  if (s.overlap) q.set('ov', '1')
  if (s.selected) q.set('sel', featureId(s.selected))
  if (s.leftTab !== d.leftTab) q.set('tab', s.leftTab)
  if (s.camera) {
    q.set('c', `${s.camera.lon.toFixed(5)},${s.camera.lat.toFixed(5)}`)
    q.set('z', s.camera.zoom.toFixed(2))
  }
  const poi = formatPoi(s.poi)
  if (poi) q.set('poi', poi)
  if (s.route) q.set('route', s.route)
  if (s.radius) q.set('r', formatRadius(s.radius))
  if (s.asOf) q.set('t', s.asOf)
  if (s.view === '3d') q.set('v', '3d')
  if (s.futureView === 'plan') q.set('fv', 'plan')
  return q.toString()
}

export const URL_KEYS = ['layers', 'op', 'base', 'ov', 'sel', 'tab', 'c', 'z', 'poi', 'route', 'r', 't', 'v', 'fv'] as const

/** 지금 주소의 다른 파라미터(debug 등)는 두고 우리 키만 바꾼 search 문자열 */
export function mergeSearch(current: string, ours: string): string {
  const q = new URLSearchParams(current)
  for (const k of URL_KEYS) q.delete(k)
  for (const [k, v] of new URLSearchParams(ours)) q.set(k, v)
  const s = q.toString().replaceAll('%2C', ',').replaceAll('%3A', ':').replaceAll('%2F', '/').replaceAll('%2B', '+')
  return s ? `?${s}` : ''
}

// ---- P13 이 앱 S13 URL: bjd(화면이 관리)와 원본 지도 값 sel·c·z·layers·base만 둔다. 사용자 입력 값은 넣지 않는다.
// P35 C-3: 보기 v(3d일 때만 v=3d)를 더했다(보기 설정이라 사용자 입력이 아님)
// P37 C-3: 보기 시점 fv(계획일 때만 fv=plan, 보기 설정)
export const APP_URL_KEYS = ['layers', 'base', 'sel', 'c', 'z', 'v', 'fv'] as const
/**
 * S13이 쓰는 모든 쿼리 키(bjd 포함). 이 밖의 키는 S13 URL에 남기지 않는다.
 * P39 C-2: d = 대시보드 지도 범위(동 코드, state/mapScope.ts가 쓰고 읽는다 — 동 들어가기는 push). bjd는 옛 흐름 S13의 동.
 * P40 E-4: cp=1 = 내 조건 패널이 열림(화면 상태, 사용자 입력 아님 — 열 때 push, 뒤로 가기로 닫힘, 새로 고침하면 지움).
 * P41 E-1: ai=1 = '내 AI로 채우기' 시트(cp와 같은 규칙). 붙여 넣은 글은 주소에 넣지 않는다.
 */
export const S13_URL_KEYS = ['bjd', 'd', 'cp', 'ai', ...APP_URL_KEYS] as const

/** 허용한 키만 읽는다(op·ov·tab·poi·route·r·t 등 원본 값은 무시) */
export function parseAppUrl(search: string): UrlState {
  const q = new URLSearchParams(search)
  const kept = new URLSearchParams()
  for (const k of APP_URL_KEYS) {
    const v = q.get(k)
    if (v !== null) kept.set(k, v)
  }
  return parseUrl(`?${kept.toString()}`)
}

/** 허용한 키만 쓴다 */
export function toAppSearch(s: UrlState): string {
  const full = new URLSearchParams(toSearch(s))
  const out = new URLSearchParams()
  for (const k of APP_URL_KEYS) {
    const v = full.get(k)
    if (v !== null) out.set(k, v)
  }
  return out.toString()
}

/** 지금 주소에서 S13 키 밖의 값(원본 키 포함)은 지우고, bjd·d(범위, P39)·cp(내 조건 패널, P40)는 두고, 지도 키만 바꾼다 */
export function mergeAppSearch(current: string, ours: string): string {
  const q = new URLSearchParams(current)
  const out = new URLSearchParams()
  const bjd = q.get('bjd')
  if (bjd) out.set('bjd', bjd)
  const d = q.get('d')
  if (d) out.set('d', d)
  if (q.get('cp') === '1') out.set('cp', '1')
  // P41 E-1: ai=1 = '내 AI로 채우기' 시트가 열림(cp와 같은 화면 상태)
  if (q.get('ai') === '1') out.set('ai', '1')
  for (const [k, v] of new URLSearchParams(ours)) out.set(k, v)
  const s = out.toString().replaceAll('%2C', ',').replaceAll('%3A', ':')
  return s ? `?${s}` : ''
}
