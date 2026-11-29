/** 지도용 API (P14). 화면은 값을 새로 계산하지 않고 받은 문구·건수를 그대로 쓴다. */
import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { snapshotPaths } from '../infra/snapshotPath'
import { FEATURES } from '../../../config/features'
import { isWmsId, wmsLayersEnabled, wmsMinZoom, wmsReady } from '../map/wmsLayers'
import { WMS_CHECKING_TEXT, WMS_PENDING_TEXT, useWmsProbe, type WmsProbeState } from '../map/wmsProbe'
import { FUTURE_URLS, futureUrls } from '../future/ids'
import type { FutureNumberNote } from '../../../data/future'

export type LayerStatus = 'ready' | 'pending' | 'not_adopted'
export type ManifestLayer = {
  id: string
  group: string
  name: string
  kind: 'fill' | 'line' | 'symbol' | 'raster'
  source: string | null
  license: string | null
  as_of: string | null
  count: number | null
  status: LayerStatus
  note: string | null
  available_from: string | null
  unverified: boolean
  doc_ids: string[]
  source_pages: string[]
  badge?: string
  count_by_judgment?: { included: number; possible: number; likely: number }
  unverified_count?: number
  // P15 공식 참고
  lazy?: boolean
  min_zoom?: number
  wms_layer?: string
  file?: string | null
  size_bytes?: number | null
  disclaimer?: string | null
  ref?: boolean
  // P17 아파트 단지
  points_file?: string | null
  fill_min_zoom?: number | null
  boundary_note?: string | null
}
export type Ratio = { num: number; den: number }
export type MarketStatus =
  | { available: false; layer_count: number | null }
  | {
      available: true
      trade_from: string | null
      trade_to: string | null
      trade_count: number
      cancelled_count: number
      fetched_on: string | null
      m22: Ratio | null
      m23: Ratio | null
      basis_linked: number
      list_total: number | null
      basis_check: string | null
      layer_count: number | null
    }
export type Manifest = {
  generated_as_of: string | null
  db_as_of: string | null
  build_at: string | null
  /** patch_* 스크립트가 DB를 마지막으로 고친 시각 (P20). run_all로 새로 만든 DB면 null */
  patched_at?: string | null
  groups: { id: string; name: string }[]
  layers: ManifestLayer[]
  notes: string[]
  market?: MarketStatus
}

export type Source = { doc_id: string; short_title: string; pdf_page: number | null; page_image: string | null; /** P30: 공고 원문 주소(자료에 있을 때, 인스펙터 "원문 보기") */ source_url?: string | null }
export type Notice = {
  doc_id: string
  item_key: string
  short_title: string
  title: string
  doc_kind: string
  kind_label: string
  effective_label: string | null
  effective_status_label: string | null
  source: Source
}
export type MapProject = {
  id: number
  feature_id: string
  /** P19: 기준일에 첫 근거 문서가 발행돼 있으면 true (false인 사업은 hidden 목록으로 따로 뺀다) */
  shown?: boolean
  shown_from?: string | null
  name: string
  short_name: string
  aliases: string[]
  project_type_label: string
  position_label: string
  stage_seq: number
  stage_total: number
  stage_title: string
  status_badge: string
  /** P16: 공람 중 / 공람 마감 / 승인 고시 미확인 (progress 값을 문구로) */
  status_badges: string[]
  stage_note: string | null
  deadline: { title: string; d_day_label: string; status: 'open' | 'closed'; due_on: string } | null
  representative_jibun: string | null
  representative_pnu: string | null
  bbox: [number, number, number, number] | null
  parcels: { included: number; possible: number; likely: number }
  parcels_unverified: number
  unverified: boolean
  hover_line: string
}
export type Health = {
  status: string
  as_of: string | null
  build_at: string | null
  patched_at?: string | null
  keys?: { vworld: string; juso: string }
  key_notes?: string[]
}

export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(path, { signal })
  if (!r.ok) {
    let detail = `HTTP ${r.status}`
    try {
      detail = (await r.json()).detail ?? detail
    } catch {
      /* 본문 없음 */
    }
    throw new Error(detail)
  }
  return r.json() as Promise<T>
}

/** P14 필지 조회 서버 함수처럼 오류 응답에도 본문(JSON)이 있는 경우: 상태 코드와 본문을 함께 */
export async function getJsonWithStatus<T>(path: string, signal?: AbortSignal): Promise<{ status: number; body: T | null }> {
  const r = await fetch(path, { signal })
  try {
    return { status: r.status, body: (await r.json()) as T }
  } catch {
    return { status: r.status, body: null }
  }
}

/** 지도 설정 (P20): 배경지도(브이월드 WMTS) 키는 빌드에 넣지 않고 실행 중에 서버에서 받는다. 값을 로그에 남기지 않는다 */
export type MapConfig = { basemap: { key: string | null; configured: boolean } }
/** P13 D-6: 개발 서버 미들웨어(vite.config.ts)·Vercel 함수(api/map-config.ts, 배포 전). 정적 미리보기에는 없다(배경 없이 그림) */
export const MAP_CONFIG_URL = '/api/map-config'

export const useMapConfig = () =>
  useQuery({
    queryKey: ['map', 'config'],
    queryFn: ({ signal }) => getJson<MapConfig>(MAP_CONFIG_URL, signal),
    staleTime: Infinity,
    retry: 1,
  })

/** P26 H-06: 꺼 둔 공식 참고 레이어(FEATURES.refLayers)는 '준비 중'으로 바꿔 켤 수 없게 한다(순수 함수) */
export const REF_GEO_LAYER_IDS = ['ref-seoulplan', 'ref-uije'] as const
/** P63-1 결정 D: 막힌 까닭은 이용 조건(공공누리 4유형, H-06) — ⓘ와 줄 아래 한 줄에 같은 말. P63-2d: 영현 결정 "끈 채로"(2026-11-30) */
export const REF_LAYERS_OFF_SHORT = '이용 조건 때문에 보여 드리지 않아요'
export const REF_LAYERS_OFF_NOTE = `${REF_LAYERS_OFF_SHORT}(공공누리 4유형 자료)`
export function applyRefLayerSwitch(m: Manifest, on: boolean = FEATURES.refLayers): Manifest {
  if (on) return m
  return {
    ...m,
    layers: m.layers.map((l) =>
      (REF_GEO_LAYER_IDS as readonly string[]).includes(l.id)
        ? { ...l, status: 'pending' as const, note: REF_LAYERS_OFF_NOTE, file: null, count: null, available_from: null, size_bytes: null }
        : l,
    ),
  }
}

/** P51 WMS 3종이 '준비 중'일 때 문구(스위치를 끔) */
export const WMS_OFF_NOTE = '이번 배포에서는 이 참고 레이어를 아직 켤 수 없어요(브이월드 그림 연결 확인 중)'

/**
 * P51R D157 WMS 3종(용도지역·지구단위계획구역·지적도)은 스위치(wmsLayersEnabled)가 켜져 있고 실행 때 시험 그림(wmsProbe.ts)이 왔을 때만 '준비됨'(순수 함수).
 * 시험 전·시험 중은 "확인 중…", 시험 실패는 "브이월드 연결 확인 중이에요(준비 중)"(레이어 탭 그 줄에 [다시 시도]).
 */
export function applyWmsSwitch(m: Manifest, probe: WmsProbeState, enabled: boolean = wmsLayersEnabled()): Manifest {
  const ready = wmsReady(probe, enabled)
  const note = !enabled ? WMS_OFF_NOTE : probe === 'pending' ? WMS_PENDING_TEXT : WMS_CHECKING_TEXT
  return {
    ...m,
    layers: m.layers.map((l) =>
      isWmsId(l.id)
        ? ready
          ? { ...l, status: 'ready' as const, note: null, min_zoom: wmsMinZoom(l.id), source: `국토교통부 브이월드 WMS ${l.wms_layer ?? ''}`.trim() }
          : { ...l, status: 'pending' as const, note, min_zoom: wmsMinZoom(l.id) }
        : l,
    ),
  }
}

/** manifest(스냅샷) + WMS 시험 결과. 시험 결과가 바뀌면(세션 안) 다시 계산한다 */
export const useManifest = () => {
  const q = useQuery({
    queryKey: ['map', 'manifest'],
    queryFn: async ({ signal }) => applyRefLayerSwitch(await getJson<Manifest>(snapshotPaths.manifest, signal)),
  })
  const probe = useWmsProbe((s) => s.state)
  const raw = q.data
  const data = useMemo(() => (raw ? applyWmsSwitch(raw, probe) : undefined), [raw, probe])
  return { ...q, data }
}
/** 그날 규제 효력 상태 (P19, core/map.state_at). 지도에서 효력 중이 아니면 흐리게 */
export type RegulationState = {
  feature_id: string
  doc_id: string
  item_key: string
  status: 'in_force' | 'not_started' | 'ended' | null
  status_label: string | null
  effective_from: string | null
  effective_to: string | null
  /** P20: 적용 범위 (SIDO·SGG·BJD·PARCEL)와 지도 도형 유무 — 도형이 없으면 법정동·구 경계로 대신 강조 */
  scope_type: 'SIDO' | 'SGG' | 'SAENGHWAL' | 'BJD' | 'PARCEL'
  scope_ref: string[]
  has_geometry: boolean
}
export type Notices = { as_of: string; items: Notice[]; regulations: RegulationState[] }
/** 숨긴 사업 (그날 첫 근거 문서가 아직 없음) */
export type HiddenProject = { id: number; feature_id: string; shown: false; shown_from: string | null }
export type MapProjects = { as_of: string; projects: MapProject[]; hidden: HiddenProject[] }

/** P13: 기준일 타임라인은 뺐다(D-5). 정적 스냅샷은 추출한 날(SNAPSHOT.json as_of) 기준 하나 → 늘 null */
export const useAsOf = (): string | null => null

/** 상단 칩 + 규제 효력 상태 (P19: 기준일마다 다시 받는다, 받는 동안 이전 값 유지) */
export const useNotices = () => {
  const asOf = useAsOf()
  return useQuery({
    queryKey: ['map', 'notices', asOf],
    queryFn: ({ signal }) => getJson<Notices>(snapshotPaths.notices, signal),
    placeholderData: keepPreviousData,
  })
}
/** 사업 목록. 그날 보이지 않는 사업은 projects에서 빼고 hidden에 둔다 (P19) */
export const useMapProjects = () => {
  const asOf = useAsOf()
  return useQuery({
    queryKey: ['map', 'projects', asOf],
    queryFn: ({ signal }) =>
      getJson<{ as_of: string; projects: (MapProject | HiddenProject)[] }>(snapshotPaths.projects, signal),
    select: (d): MapProjects => ({
      as_of: d.as_of,
      projects: d.projects.filter((p): p is MapProject => p.shown !== false),
      hidden: d.projects.filter((p): p is HiddenProject => p.shown === false),
    }),
    placeholderData: keepPreviousData,
  })
}

// ---- 타임라인·고시 피드 (P19) ----
export type TlSource = { doc_id: string; short_title: string; pdf_page: number | null; page_label?: string | null;
  page_image: string | null; published_at?: string | null }
export type TlPoint = { id: string; date: string; title: string; sel?: string | null; doc_id?: string; doc_kind?: string;
  kind_label?: string; code?: string; project_id?: number; as_of_label?: string; source?: TlSource | null }
export type TlBar = { id: string; start: string; end: string | null; title: string; sel?: string | null; doc_id?: string | null;
  item_key?: string; project_id?: number; source?: TlSource | null }
export type LaneId = 'publish' | 'review' | 'effective' | 'stage' | 'data_as_of'
export type TimelineData = {
  from: string
  to: string
  lane_labels: Record<LaneId, string>
  lanes: { publish: TlPoint[]; review: TlBar[]; effective: TlBar[]; stage: TlPoint[]; data_as_of: TlPoint[] }
}

export type FeedItem = {
  doc_id: string
  title: string
  short_title: string
  doc_kind: string
  kind_label: string
  gosi_no: string | null
  issuer: string | null
  published_at: string
  related: { kind: 'project' | 'regulation'; id: string; label: string | null; effective_label?: string | null; status?: string | null }[]
  deadline: { title: string; starts_on: string | null; due_on: string; d_day: number; d_day_label: string; status: 'open' | 'closed' } | null
  sel: string | null
  recent_30d: boolean
  source: TlSource | null
  /** P36 D-3 고시 등록함에서 온 항목(gosi-feed-inbox.json)만: 원문 게시 페이지·연결된 미래 사업(화면에서 쓰는 것은 P37) */
  source_url?: string | null
  project_ids?: string[]
  origin?: 'inbox'
  /** P41 A-3 이 고시를 출처로 쓰는 미래 사업 숫자 중 메모가 있는 것(사업 파일 값·쪽·메모 그대로) */
  number_notes?: FutureNumberNote[]
}
/** P36 D-3 고시 등록함 항목(scripts/future/build.ts가 만듦, 지도 스냅샷 feed.json은 고치지 않음). P37 F 가상 예시 모드면 가상 고시 파일 */
export const GOSI_INBOX_FEED_URL = FUTURE_URLS.feed
type FeedFile = { as_of: string; total: number; items: FeedItem[] }
/** 지도 피드 + 등록함 항목. 등록함 항목이 없으면 원래 피드 그대로(순서도 같음), 있으면 고시 번호가 겹치지 않는 것만 더해 날짜 최신순 */
export function mergeInboxFeed(base: FeedFile, extra: readonly FeedItem[]): FeedFile {
  const norm = (s: string | null) => (s ?? '').replace(/\s+/g, '')
  const have = new Set(base.items.map((i) => norm(i.gosi_no)).filter(Boolean))
  const add = extra.filter((i) => !have.has(norm(i.gosi_no)))
  if (!add.length) return base
  const items = [...base.items, ...add].sort((a, b) => (a.published_at < b.published_at ? 1 : a.published_at > b.published_at ? -1 : 0))
  return { ...base, total: base.total + add.length, items }
}
export const useFeed = () => {
  const asOf = useAsOf()
  return useQuery({
    queryKey: ['feed', asOf],
    queryFn: async ({ signal }) => {
      const base = await getJson<FeedFile>(snapshotPaths.feed, signal)
      // 등록함 파일이 없거나 못 읽으면 원래 피드만(오류 띠를 띄우지 않음)
      const extra = await getJson<{ items: FeedItem[] }>(futureUrls().feed, signal).then((x) => (Array.isArray(x?.items) ? x.items : []), () => [])
      return mergeInboxFeed(base, extra)
    },
    placeholderData: keepPreviousData,
  })
}
export const useHealth = () =>
  useQuery({ queryKey: ['health'], queryFn: ({ signal }) => getJson<Health>(snapshotPaths.health, signal) })
