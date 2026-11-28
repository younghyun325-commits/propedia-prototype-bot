import { create } from 'zustand'
import type { EvidenceItem } from '../api/feature'
import type { ParcelAt } from '../api/parcel'
import type { BasemapId } from '../map/basemaps'
import type { Radius } from '../infra/radius'
import { todayIso } from './dates'
import { readBool, REDUCE_TRANSPARENCY_KEY, writeBool } from './prefs'
import { parseIsoDate } from './url'
import { poiAll, poiAny, poiNone, type PoiSel } from '../infra/poiSelect'
import { useUiPrefs } from '../../../store/uiPrefs'
import { resolveInitialView, type BuildingsAvailability } from '../three/viewState'
import type { FutureView } from '../future/ids'
import type { FutureProjectsFile } from '../../../data/future'
import type { MassingFile } from '../../../data/massing'

/** P37 B-1 미래 사업 목록 확인 결과(checking = 지도 첫 idle 전, ready = 그릴 사업 1건 이상, none = 0건 또는 파일 없음) */
export type FutureAvailability = { status: 'checking' | 'ready' | 'none'; file: FutureProjectsFile | null }
import {
  defaultUrlState, isParcelLookup, parseAppUrl, type Camera, type LayerStates, type LeftTab, type MapLeftTab, type PanelLayerId, type Selected,
} from './url'

export type Workspace = 'gangnam' | 'project'

/** 지도에 보내는 이동 요청 (nonce가 바뀔 때마다 한 번 실행) */
export type ViewTarget =
  | { type: 'home' }
  | { type: 'bbox'; bbox: [number, number, number, number] }
  /** P19: 지도에 불러온 사업·규제 도형 id (예: project:1, regulation:D10)의 범위로 */
  | { type: 'feature'; id: string }
  /** P29 G: 지금 중심을 두고 이 줌까지 부드럽게 확대([여기까지 확대]) */
  | { type: 'zoom'; zoom: number }
  /** P39 E-2 동 안 단지 목록에서 고른 단지로: 그 점을 가운데로, 줌은 그대로(minZoom보다 작으면 minZoom) */
  | { type: 'point'; lon: number; lat: number; minZoom: number }
export type ViewRequest = ViewTarget & { nonce: number }

/** 검색으로 찾은 곳: 필지 경계가 있으면 pnu로 강조, 없으면 임시 핀 (좌표는 화면 메모리에만, 저장하지 않음) */
export type SearchHit = { label: string; pnu: string | null; point: [number, number] | null; nonce: number } | null

/** 지도 클릭 필지 조회 (P15). 화면 메모리에만 (저장하지 않음). reqId가 다른 (이전) 응답은 버린다 */
export type ParcelLookup =
  | { status: 'idle'; reqId: number }
  | { status: 'loading'; reqId: number; point: [number, number] | null; pnu: string | null }
  /** P63-1 결정 C: stored = 실시간이 실패해 저장된 자료로 만든 카드(기준 한 줄), 실시간이면 없음 */
  | { status: 'done'; reqId: number; data: ParcelAt; fit: boolean; stored?: { basis: string; buildings: { count: number; floorsMax: number | null; years: [number, number] | null } | null } }
  /** retry = 같은 곳을 다시 조회(P63-1 "다시 시도") */
  | { status: 'error'; reqId: number; message: string; retry?: { point: [number, number] } | { pnu: string } }
  /** P14: 고른 동 밖을 눌렀다(조회하지 않음). target = 누른 곳의 동(강남구 밖이면 null) */
  | { status: 'outside_dong'; reqId: number; target: { bjd: string; name: string | null } | null; retry: { point: [number, number] } | { pnu: string } }

export type MapState = {
  leftOpen: boolean
  rightOpen: boolean
  timelineOpen: boolean
  workspace: Workspace
  /** '투명도 줄이기' — html.reduce-transparency */
  reduceTransparency: boolean
  /** 지도 이동 중 — html.map-moving (MapLibre movestart/moveend) */
  mapMoving: boolean
  /** P35 3D 건물 보기(URL v=3d, 2D면 null). 실제로 3D를 그리는지는 자료·WebGL2(can3d)도 본다 */
  view: '3d' | null
  /** P35 3D 건물 자료(목록 파일) 확인 결과 */
  buildings: BuildingsAvailability
  /** P35 F-2 WebGL2 사용 가능(지도를 처음 열 때 한 번 확인, null = 확인 전) */
  webgl2: boolean | null
  /** P35 F-2 느린 기기 안내: 'fallback' = 3초 넘어 2D로 돌아옴 / 'ask' = v=3d로 들어왔지만 느린 기기로 기억됨 */
  slow3d: 'fallback' | 'ask' | null
  /** '그래도 3D로 보기'를 눌렀다(이번 화면에서는 다시 재지 않음) */
  force3d: boolean
  /** P35 A-2 지도에 실제로 들어간 동별 건물 파일(준비 표시 data-buildings-loaded) */
  buildingsLoaded: string[]
  /** P37 C 보기 시점(지금 | 계획대로 지어지면). URL fv=plan → 화면 설정 순서. 미래 사업이 0건이면 늘 '지금' */
  futureView: FutureView
  /** P37 B-1 미래 사업 목록(지도 첫 idle 뒤 한 번). ready = 그릴 사업 1건 이상, none = 0건(파일은 자료 대기 줄에 씀) */
  future: FutureAvailability
  /** P37 C-4 지도에 실제로 그려진 미래 사업 수(준비 표시 data-future-count) */
  futureDrawn: number
  /** P37 B-4 지도에서 미래 덩어리를 눌러 연 지금 사업 카드: '미래 모습' 섹션을 펼쳐 둔다 */
  futureSectionOpen: boolean
  /** P37 새 결정 4: 지금 지도 사업 도형 id(project:1) → project_key(propedia_projects.geojson). MapView가 레이어를 받으면 채운다 */
  projectKeys: Record<string, string>
  /** P49 C-1 지금 지도 사업 project_key → 구역 도형(MultiPolygon 좌표). 자료 대기 미래 사업의 "계획대로 되면" 거리에만(같은 레이어 도형 그대로) */
  projectZones: Record<string, number[][][][]>
  /** P60 받은 계획 모형(사업 id → 결과 파일). 계획 보기에서 그 사업이 화면에 들어올 때 받는다(세션 메모리) */
  massing: Record<string, MassingFile>
  // ---- URL과 동기화하는 상태 (state/url.ts)
  layers: LayerStates
  basemap: BasemapId
  overlap: boolean
  selected: Selected
  leftTab: LeftTab
  /** P13 좌측 패널 탭(이 동·레이어·사업·고시). URL에 넣지 않는다 */
  panelTab: MapLeftTab
  camera: Camera
  poi: PoiSel
  route: string | null
  radius: Radius | null
  /** 기준일 'YYYY-MM-DD' (P19). null = 오늘 */
  asOf: string | null
  // ---- 화면 안 상태
  /** 반경 보기 도구가 켜져 있음 (지도를 누르면 원을 그린다) */
  radiusTool: boolean
  hovered: string | null
  paletteOpen: boolean
  /** P20: 단축키 도움말 모달 (? 키·설정 메뉴) */
  shortcutsOpen: boolean
  viewRequest: ViewRequest | null
  searchHit: SearchHit
  /** 현재 줌 (이동이 끝날 때) — 줌 조건이 있는 레이어 안내용 */
  zoom: number | null
  parcel: ParcelLookup
  /** 원문 보기 모달 (P16): 근거 목록과 지금 보는 칸. 열린 동안 지도 단축키는 쉰다 */
  evidence: { items: EvidenceItem[]; index: number } | null

  toggleLeft: () => void
  toggleRight: () => void
  toggleTimeline: () => void
  select: (s: Selected) => void
  clearSelection: () => void
  setWorkspace: (w: Workspace) => void
  toggleReduceTransparency: () => void
  setMapMoving: (v: boolean) => void
  setBasemap: (b: BasemapId) => void
  /** P35 2D/3D 바꾸기. 화면 설정(uiPrefs.mapView)에도 남긴다. force = '그래도 3D로 보기'·'3D로 보기' */
  setView: (v: '2d' | '3d', opts?: { force?: boolean }) => void
  setBuildings: (b: BuildingsAvailability) => void
  setWebgl2: (v: boolean) => void
  /** 첫 3D 그림이 느렸다: 2D로 돌아가고 이 기기를 기억한다 */
  fallbackSlow3d: () => void
  dismissSlow3d: () => void
  setBuildingsLoaded: (codes: string[]) => void
  /** P37 보기 시점 바꾸기. 화면 설정(uiPrefs.futureView)에도 남긴다 */
  setFutureView: (v: FutureView) => void
  /** P37 미래 사업 목록 확인 결과. 0건이면 보기 시점을 조용히 '지금'으로(화면 설정은 그대로) */
  setFuture: (a: FutureAvailability) => void
  setFutureDrawn: (n: number) => void
  setFutureSectionOpen: (v: boolean) => void
  setProjectKeys: (m: Record<string, string>) => void
  setProjectZones: (m: Record<string, number[][][][]>) => void
  addMassing: (f: MassingFile) => void
  setLayerVisible: (id: PanelLayerId, v: boolean) => void
  setLayersVisible: (ids: PanelLayerId[], v: boolean) => void
  setLayerOpacity: (id: PanelLayerId, pct: number) => void
  setOverlap: (v: boolean) => void
  setLeftTab: (t: LeftTab) => void
  setPanelTab: (t: MapLeftTab) => void
  /** P13: S13에 들어올 때마다 주소(sel·c·z·layers·base)로 다시 맞춘다(store는 화면 사이에 남아 있음) */
  resetFromUrl: (search: string) => void
  setCamera: (c: Camera) => void
  setHovered: (id: string | null) => void
  setPaletteOpen: (v: boolean) => void
  setShortcutsOpen: (v: boolean) => void
  requestView: (r: ViewTarget) => void
  setSearchHit: (h: Omit<NonNullable<SearchHit>, 'nonce'> | null) => void
  setZoom: (z: number) => void
  setParcel: (p: ParcelLookup) => void
  openEvidence: (items: EvidenceItem[], index: number) => void
  setEvidenceIndex: (index: number) => void
  closeEvidence: () => void
  /** 편의시설 선택 (P19-1): layers.pois.visible도 함께 맞춘다 */
  setPoi: (sel: PoiSel) => void
  setRoute: (id: string | null) => void
  setRadius: (r: Radius | null) => void
  setRadiusTool: (v: boolean) => void
  /** 기준일 바꾸기 (P19). 오늘이나 null이면 오늘로 (URL t 제거) */
  setAsOf: (d: string | null) => void
}

function initialUrlState() {
  try {
    return typeof window === 'undefined' ? defaultUrlState() : parseAppUrl(window.location.search)
  } catch {
    return defaultUrlState()
  }
}

/** P37 C-3 보기 시점: URL fv=plan → 화면 설정. 미래 사업이 0건으로 확인됐으면 '지금' */
export function resolveFutureView(urlFv: 'plan' | null, pref: FutureView, available: FutureAvailability['status']): FutureView {
  if (available === 'none') return 'now'
  return urlFv === 'plan' ? 'plan' : pref
}

/** URL v=3d → 화면 설정 순서로 처음 보기를 정한다(느린 기기면 묻기) */
function viewFields(urlView: '3d' | null): { view: '3d' | null; slow3d: 'ask' | null } {
  const p = useUiPrefs.getState()
  const r = resolveInitialView(urlView, { mapView: p.mapView, map3dSlow: p.map3dSlow })
  return { view: r.view === '3d' ? '3d' : null, slow3d: r.askSlow ? 'ask' : null }
}

let nonce = 0

function withPoi(layers: LayerStates, poi: PoiSel): { layers: LayerStates; poi: PoiSel } {
  return { poi, layers: { ...layers, pois: { ...layers.pois, visible: poiAny(poi) } } }
}

export const useMapStore = create<MapState>()((set) => {
  const u = initialUrlState()
  return {
    leftOpen: true,
    rightOpen: true,
    timelineOpen: false,
    workspace: u.selected?.kind === 'project' ? 'project' : 'gangnam',
    // P20: 설정 메뉴에서 고른 값은 이 브라우저에 남긴다 (state/prefs.ts)
    reduceTransparency: readBool(REDUCE_TRANSPARENCY_KEY),
    mapMoving: false,
    ...u,
    ...viewFields(u.view),
    buildings: { status: 'checking' },
    webgl2: null,
    force3d: false,
    buildingsLoaded: [],
    futureView: resolveFutureView(u.futureView, useUiPrefs.getState().futureView, 'checking'),
    future: { status: 'checking', file: null },
    futureDrawn: 0,
    futureSectionOpen: false,
    projectKeys: {},
    projectZones: {},
    massing: {},
    panelTab: 'dong',
    hovered: null,
    paletteOpen: false,
    shortcutsOpen: false,
    viewRequest: null,
    searchHit: null,
    zoom: u.camera?.zoom ?? null,
    parcel: { status: 'idle', reqId: 0 },
    evidence: null,
    radiusTool: u.radius !== null,

    toggleLeft: () => set((s) => ({ leftOpen: !s.leftOpen })),
    toggleRight: () => set((s) => ({ rightOpen: !s.rightOpen })),
    toggleTimeline: () => set((s) => ({ timelineOpen: !s.timelineOpen })),
    // 고르면 인스펙터를 연다 (내용은 P16)
    // 필지 조회가 아닌 대상을 고르면 필지 조회 결과를 내린다
    // P37: 고를 때마다 '미래 모습' 섹션 펼침 표시를 내린다(지도에서 미래 덩어리를 눌렀을 때만 MapView가 다시 켬)
    select: (selected) =>
      set((s) => ({
        futureSectionOpen: false,
        ...(selected ? { selected, rightOpen: true } : { selected: null }),
        ...(isParcelLookup(selected) ? {} : { parcel: { status: 'idle' as const, reqId: s.parcel.reqId + 1 } }),
      })),
    clearSelection: () => set((s) => ({ selected: null, parcel: { status: 'idle', reqId: s.parcel.reqId + 1 } })),
    setWorkspace: (workspace) => set({ workspace }),
    toggleReduceTransparency: () =>
      set((s) => {
        writeBool(REDUCE_TRANSPARENCY_KEY, !s.reduceTransparency)
        return { reduceTransparency: !s.reduceTransparency }
      }),
    setMapMoving: (mapMoving) => set(mapMoving ? { mapMoving, hovered: null } : { mapMoving }),
    setBasemap: (basemap) => set({ basemap }),
    setView: (v, opts) => {
      useUiPrefs.getState().setMapView(v)
      set((s) => ({ view: v === '3d' ? '3d' : null, slow3d: null, force3d: opts?.force ? true : s.force3d }))
    },
    setBuildings: (buildings) => set({ buildings }),
    setWebgl2: (webgl2) => set({ webgl2 }),
    fallbackSlow3d: () => {
      useUiPrefs.getState().setMap3dSlow(true)
      set({ view: null, slow3d: 'fallback' })
    },
    dismissSlow3d: () => set({ slow3d: null }),
    setBuildingsLoaded: (codes) =>
      set((s) => (s.buildingsLoaded.join(',') === codes.join(',') ? {} : { buildingsLoaded: codes })),
    setFutureView: (futureView) => {
      useUiPrefs.getState().setFutureView(futureView)
      set({ futureView })
    },
    setFuture: (future) => set((s) => ({ future, ...(future.status === 'none' && s.futureView === 'plan' ? { futureView: 'now' as const } : {}) })),
    setFutureDrawn: (futureDrawn) => set((s) => (s.futureDrawn === futureDrawn ? {} : { futureDrawn })),
    setFutureSectionOpen: (futureSectionOpen) => set({ futureSectionOpen }),
    setProjectKeys: (projectKeys) =>
      set((s) => (JSON.stringify(s.projectKeys) === JSON.stringify(projectKeys) ? {} : { projectKeys })),
    setProjectZones: (projectZones) =>
      set((s) => (JSON.stringify(s.projectZones) === JSON.stringify(projectZones) ? {} : { projectZones })),
    addMassing: (f) => set((s) => (s.massing[f.project] === f ? {} : { massing: { ...s.massing, [f.project]: f } })),
    // 편의시설 행·그룹 켜기는 '6분류 모두 켜기·끄기'와 같다 (P19-1)
    setLayerVisible: (id, v) =>
      set((s) =>
        id === 'pois'
          ? withPoi(s.layers, v ? poiAll() : poiNone())
          : { layers: { ...s.layers, [id]: { ...s.layers[id], visible: v } } },
      ),
    setLayersVisible: (ids, v) =>
      set((s) => {
        const layers = { ...s.layers }
        for (const id of ids) if (id !== 'pois') layers[id] = { ...layers[id], visible: v }
        return ids.includes('pois') ? withPoi(layers, v ? poiAll() : poiNone()) : { layers }
      }),
    setLayerOpacity: (id, pct) =>
      set((s) => ({
        layers: { ...s.layers, [id]: { ...s.layers[id], opacity: Math.max(0, Math.min(100, Math.round(pct))) } },
      })),
    setOverlap: (overlap) => set({ overlap }),
    setLeftTab: (leftTab) => set({ leftTab }),
    setPanelTab: (panelTab) => set({ panelTab }),
    resetFromUrl: (search) => {
      const v = parseAppUrl(search)
      set((s) => ({ ...v, ...viewFields(v.view), futureView: resolveFutureView(v.futureView, useUiPrefs.getState().futureView, s.future.status), force3d: false, zoom: v.camera?.zoom ?? null, parcel: { status: 'idle', reqId: 0 }, hovered: null, viewRequest: null, searchHit: null,
        evidence: null, radiusTool: false, panelTab: 'dong', futureSectionOpen: false }))
    },
    setCamera: (camera) => set({ camera }),
    setHovered: (hovered) => set({ hovered }),
    setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
    requestView: (r) => set({ viewRequest: { ...r, nonce: ++nonce } }),
    setSearchHit: (h) => set({ searchHit: h ? { ...h, nonce: ++nonce } : null }),
    setZoom: (zoom) => set({ zoom }),
    setParcel: (parcel) => set({ parcel }),
    openEvidence: (items, index) =>
      set(items.length ? { evidence: { items, index: Math.max(0, Math.min(items.length - 1, index)) } } : {}),
    setEvidenceIndex: (index) =>
      set((s) => (s.evidence ? { evidence: { ...s.evidence, index: Math.max(0, Math.min(s.evidence.items.length - 1, index)) } } : {})),
    closeEvidence: () => set({ evidence: null }),
    setPoi: (sel) => set((s) => withPoi(s.layers, sel)),
    // 노선을 고르면 정류장 레이어를 켠다 (강조할 정류장이 보이게)
    setRoute: (route) =>
      set((s) => (route ? { route, layers: { ...s.layers, bus_stops: { ...s.layers.bus_stops, visible: true } } } : { route: null })),
    setRadius: (radius) => set({ radius }),
    setRadiusTool: (radiusTool) => set(radiusTool ? { radiusTool } : { radiusTool, radius: null }),
    setAsOf: (d) => {
      const v = parseIsoDate(d)
      set({ asOf: v && v !== todayIso() ? v : null })
    },
  }
})
