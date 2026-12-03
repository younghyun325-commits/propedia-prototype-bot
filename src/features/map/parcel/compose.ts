/**
 * P14 B-3 필지 조회 응답 조합(순수 함수). 서버 함수(/api/parcel-at)는 외부 실시간 값(필지 경계·토지 정보)만 주고,
 * 나머지는 이미 받은 정적 자료로 브라우저가 채워 원본 ParcelAt과 같은 모양을 만든다(원본 core/map.py _assemble + core/lookup.py fill_layers).
 *
 * - included_projects·land_use_documented·건축물: parcel-context.json(map:export가 원본 조회로 받아 둔 사업 필지·건축물 빌드 캐시)
 * - nearby_projects: 필지 중심점에서 500m 안 사업(하버사인 거리, 원본 round = 반올림 짝수 규칙)
 * - layer_counts·layer_items·dong_projects: 법정동별 고시 층(서울 전역·자치구·법정동) + 필지 층
 * - ref_zones: 참고 레이어 2종(ref_seoulplan·ref_uije, 같은 출처 정적 파일) 점 판정
 * 문구·판정은 원본 값을 그대로 쓰고 새 판단 문구를 만들지 않는다.
 */
import type { Geometry } from 'geojson'
import type { EvidenceItem, SourceRef } from '../api/feature'
import type { LayerItem, ParcelAt, ParcelProject, RefZone } from '../api/parcel'

// ---- 서버 함수 응답(api/_lib/parcelAt.ts ParcelAtBody와 같은 모양, src는 api/를 import하지 않는다) ----
export type ServerLand = {
  status: string
  jimok: string | null
  area_m2: number | null
  land_use_zone: string | null
  land_use_zone2: string | null
  zones: { name: string; relation: string | null }[] | null
  official_price: { won_per_m2: number | null; year: number | null; announced_on: string | null } | null
  use_situation?: string | null
  missing?: string[]
  source: string | null
  fetched_at?: string | null
  from_cache?: boolean
  cache?: string | null
  found?: boolean | null
  note: string | null
  location?: { lat: number; lon: number; source: string } | null
}
export type ServerParcel = {
  status: 'ok' | 'outside' | 'not_found' | 'unavailable' | 'timeout' | 'bad_request' | 'rate_limited'
  message: string | null
  pnu: string | null
  jibun_address: string | null
  boundary: Geometry | null
  centroid: { lat: number; lon: number; source: string } | null
  land: ServerLand | null
  as_of: string | null
  source: string | null
}

// ---- parcel-context.json ----
export type CtxProject = {
  project_id: number
  name: string
  short_name: string
  bjd_code: string | null
  center: { lat: number; lon: number; coord_source: string } | null
  stage: { code: string | null; title: string | null; seq: number | null }
  source: SourceRef | null
}
export type ParcelContext = {
  as_of: string | null
  disclaimer: string | null
  default_building_note: string | null
  documents: Record<string, { title: string | null; gosi_no: string | null }>
  dongs: Record<string, { dong_name: string; layer_items: { city: LayerItem[]; gu: LayerItem[]; dong: LayerItem[] }; dong_projects: { project_id: number; name: string }[] }>
  parcels: Record<
    string,
    {
      included_projects: (ParcelProject & { basis?: string; progress_url?: string | null; source?: SourceRef | null })[]
      land_use_documented: unknown
      parcel_items: LayerItem[]
      building: ParcelAt['building']
      building_note: string | null
    }
  >
  projects: CtxProject[]
}

// 원본 상수(core/lookup.py·core/map.py)
export const NEARBY_M = 500
export const NOTE_NO_ADDR_COORD = '좌표가 없어 주변 500m 사업 판정을 생략했습니다'
export const NOTE_NO_PROJECT_COORD = '사업 중심 좌표가 없어 주변 500m 사업 판정을 생략했습니다'
export const NEARBY_LABEL = '주변에서 진행 중인 사업'
export const BUILDING_NOT_FETCHED = '이 필지는 건축물대장을 조회하지 않았습니다 (빌드 때 시연 주소만 조회)'
export const DISCLAIMER = '공개된 고시·공식 데이터 기준 정보이며, 조합 공지와 다를 수 있습니다. 개별 권리 판단은 하지 않습니다.'
const LAND_KEYS = ['status', 'jimok', 'area_m2', 'land_use_zone', 'land_use_zone2', 'zones', 'official_price', 'use_situation', 'missing', 'source', 'fetched_at', 'from_cache', 'cache', 'found', 'note'] as const

export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371000
  const rad = Math.PI / 180
  const p1 = lat1 * rad
  const p2 = lat2 * rad
  const dp = p2 - p1
  const dl = (lon2 - lon1) * rad
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2
  return 2 * r * Math.asin(Math.sqrt(a))
}

/** 파이썬 round(x)(반올림 짝수 규칙) */
export function roundHalfEven(x: number): number {
  const f = Math.floor(x)
  const d = x - f
  if (d > 0.5) return f + 1
  if (d < 0.5) return f
  return f % 2 === 0 ? f : f + 1
}

/** 원본 distance_basis: 거리 옆 기준 문구 */
export function distanceBasis(addrCoord: string | null, projectCoord: string | null): string {
  let proj = projectCoord ?? ''
  if (proj.startsWith('근사')) {
    const where = proj.includes('인접 필지') ? (proj.split('인접 필지', 2)[1] ?? '').split('OSM', 1)[0]!.trim() : ''
    proj = `사업 중심 근사값: 인접 필지 OSM 좌표${where ? ` (${where})` : ''}`
  } else proj = `사업 중심 좌표 (${proj})`
  return `${proj} · 주소 좌표 (${addrCoord})`
}

/** 주변 500m 사업(원본 parcel_projects의 nearby 부분) */
export function nearbyProjects(
  point: { lat: number; lon: number; source: string } | null,
  projects: readonly CtxProject[],
  shown: ReadonlySet<number>,
): { nearby: ParcelProject[]; note: string | null } {
  if (!point) return { nearby: [], note: NOTE_NO_ADDR_COORD }
  let noCoord = false
  const nearby: (ParcelProject & { source: SourceRef | null; progress_url: null })[] = []
  for (const p of projects) {
    if (shown.has(p.project_id)) continue
    if (!p.center) {
      noCoord = true
      continue
    }
    const dist = haversineM(point.lat, point.lon, p.center.lat, p.center.lon)
    if (dist <= NEARBY_M)
      nearby.push({
        project_id: p.project_id,
        name: p.name,
        inclusion: 'nearby',
        inclusion_label: NEARBY_LABEL,
        distance_m: roundHalfEven(dist),
        distance_basis: distanceBasis(point.source, p.center.coord_source),
        stage: { code: p.stage.code ?? '', title: p.stage.title, seq: p.stage.seq },
        progress_url: null,
        source: p.source,
      })
  }
  nearby.sort((a, b) => (a.distance_m ?? 0) - (b.distance_m ?? 0))
  return { nearby, note: noCoord && !nearby.length ? NOTE_NO_PROJECT_COORD : null }
}

/** 원본 _Evidence: (문서, 쪽, 근거 문장)마다 한 번씩 */
export function evidenceList(
  docs: ParcelContext['documents'],
  entries: { source: SourceRef | null | undefined; evidence: string | null; label: string }[],
): EvidenceItem[] {
  const seen = new Set<string>()
  const out: EvidenceItem[] = []
  for (const e of entries) {
    const src = e.source
    if (!src) continue
    const k = `${src.doc_id}\u0000${src.pdf_page ?? ''}\u0000${e.evidence ?? ''}`
    if (seen.has(k)) continue
    seen.add(k)
    const d = docs[src.doc_id]
    out.push({
      doc_id: src.doc_id,
      short_title: src.short_title,
      title: d?.title ?? null,
      gosi_no: d?.gosi_no ?? null,
      published_at: src.published_at ?? null,
      pdf_page: src.pdf_page ?? null,
      page_label: src.page_label ?? null,
      evidence: e.evidence,
      page_image: src.page_image ?? null,
      docs_url: null, // 원본 docs.html은 이 앱에 없음(P13 map:export와 같음)
      label: e.label,
    })
  }
  return out
}

/** 참고 구역 색인(ref_seoulplan·ref_uije) */
export type RefIndexEntry = { bbox: [number, number, number, number]; geometry: Geometry; info: RefZone & { present_sn?: unknown } }
export const REF_LAYERS = ['ref_seoulplan', 'ref_uije'] as const
const KIND_FIELD: Record<string, string> = { ref_seoulplan: 'SCLAS_CL', ref_uije: 'ATRB_SE' }

type Ring = number[][]
function polys(g: Geometry): Ring[][] {
  if (g.type === 'Polygon') return [g.coordinates as Ring[]]
  if (g.type === 'MultiPolygon') return g.coordinates as Ring[][]
  return []
}
function inRing(ring: Ring, x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!
    const yi = ring[i]![1]!
    const xj = ring[j]![0]!
    const yj = ring[j]![1]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
/** 원본 core/geo.contains(짝홀 규칙, 구멍 처리) */
export function geoContains(g: Geometry, lon: number, lat: number): boolean {
  return polys(g).some((p) => p.length > 0 && inRing(p[0]!, lon, lat) && !p.slice(1).some((h) => inRing(h, lon, lat)))
}
function bboxOf(g: Geometry): [number, number, number, number] | null {
  let w = Infinity
  let s = Infinity
  let e = -Infinity
  let n = -Infinity
  for (const p of polys(g)) for (const r of p) for (const c of r) {
    w = Math.min(w, c[0]!)
    e = Math.max(e, c[0]!)
    s = Math.min(s, c[1]!)
    n = Math.max(n, c[1]!)
  }
  return w <= e ? [w, s, e, n] : null
}

export function buildRefIndex(layers: { name: (typeof REF_LAYERS)[number]; fc: { title?: string | null; features: { geometry: Geometry | null; properties: Record<string, unknown> | null }[] } }[]): RefIndexEntry[] {
  const out: RefIndexEntry[] = []
  for (const { name, fc } of layers)
    for (const f of fc.features) {
      if (!f.geometry) continue
      const b = bboxOf(f.geometry)
      if (!b) continue
      const p = f.properties ?? {}
      out.push({
        bbox: b,
        geometry: f.geometry,
        info: {
          layer: name,
          layer_title: fc.title ?? null,
          name: (p.DGM_NM as string) ?? null,
          kind_code: (p[KIND_FIELD[name]!] as string) ?? null,
          present_sn: p.PRESENT_SN,
          source: (p._source as string) ?? null,
          license: (p._license as string) ?? null,
          as_of: (p._as_of as string) ?? null,
          badge: '참고·비상업',
        },
      })
    }
  return out
}

/** 원본 refzones.zones_at */
export function zonesAt(index: readonly RefIndexEntry[], lat: number, lon: number): RefZone[] {
  const hits: RefZone[] = []
  for (const { bbox: [w, s, e, n], geometry, info } of index)
    if (w <= lon && lon <= e && s <= lat && lat <= n && geoContains(geometry, lon, lat)) hits.push({ ...info })
  const order = (l: string) => (REF_LAYERS as readonly string[]).indexOf(l)
  hits.sort((a, b) => order(a.layer) - order(b.layer) || (a.name ?? '').localeCompare(b.name ?? ''))
  return hits
}

function emptyResult(s: ServerParcel, ctx: ParcelContext | null): ParcelAt {
  return {
    status: (['ok', 'outside', 'not_found', 'unavailable', 'timeout'].includes(s.status) ? s.status : 'unavailable') as ParcelAt['status'],
    message: s.message,
    pnu: s.pnu,
    jibun_address: s.jibun_address,
    boundary: s.boundary,
    centroid: s.centroid,
    as_of: ctx?.as_of ?? null,
    land: null,
    building: null,
    building_note: null,
    layer_counts: null,
    layer_items: null,
    dong_projects: [],
    included_projects: [],
    nearby_projects: [],
    nearby_note: null,
    ref_zones: [],
    project_banner: [],
    evidence: [],
    disclaimer: ctx?.disclaimer ?? DISCLAIMER,
  }
}

/**
 * 서버 응답 + 정적 자료 → 원본 ParcelAt.
 * point = 지도에서 누른 점(참고 구역 판정에 쓴다, 원본과 같음). 주변 사업 거리는 필지 경계 중심점(서버 centroid) 기준.
 */
export function composeParcelAt(
  s: ServerParcel,
  ctx: ParcelContext,
  refIndex: readonly RefIndexEntry[],
  point: { lat: number; lon: number } | null,
): ParcelAt & { land_use_documented: unknown; coord_source: string | null; dong_name: string | null; source: string | null; addr_id: null } {
  // source = 필지 자료 출처(서버 응답 그대로), addr_id = 원본 시연 주소 id(이 앱에는 없어 늘 null)
  const base = { ...emptyResult(s, ctx), source: s.source, addr_id: null }
  if (s.status !== 'ok' || !s.pnu) return { ...base, land_use_documented: null, coord_source: null, dong_name: null }
  const pnu = s.pnu
  const bjd = pnu.slice(0, 10)
  const dong = ctx.dongs[bjd]
  const pc = ctx.parcels[pnu]
  const included = pc?.included_projects ?? []
  const loc = s.land?.location ?? s.centroid ?? null
  const { nearby, note } = nearbyProjects(loc, ctx.projects, new Set(included.map((p) => p.project_id)))
  const shown = new Set([...included, ...nearby].map((p) => p.project_id))
  const items = {
    city: dong?.layer_items.city ?? [],
    gu: dong?.layer_items.gu ?? [],
    dong: dong?.layer_items.dong ?? [],
    parcel: pc?.parcel_items ?? [],
  }
  const shortName = new Map(ctx.projects.map((p) => [p.project_id, p.short_name]))
  const banner = included.map((p) => ({
    project_id: p.project_id,
    short_name: shortName.get(p.project_id) ?? p.name,
    inclusion: p.inclusion,
    inclusion_label: p.inclusion_label,
    verified: p.inclusion === 'included',
    review_id: p.review_id ?? null,
    basis_label: p.basis_label ?? '',
    source: (p.source ?? null) as ParcelAt['project_banner'][number]['source'],
  }))
  const evidence = evidenceList(ctx.documents, [
    ...included.map((p) => ({ source: p.source, evidence: null, label: `사업 필지 · ${p.basis_label ?? ''}` })),
    ...[...items.city, ...items.gu, ...items.dong, ...items.parcel].map((it) => ({ source: it.source as SourceRef | null, evidence: it.evidence, label: it.title })),
  ])
  const at = point ?? (s.centroid ? { lat: s.centroid.lat, lon: s.centroid.lon } : null)
  const land = s.land ? (Object.fromEntries(LAND_KEYS.map((k) => [k, (s.land as Record<string, unknown>)[k] ?? null])) as unknown as ParcelAt['land']) : null
  return {
    ...base,
    jibun_address: s.jibun_address,
    dong_name: dong?.dong_name ?? null,
    coord_source: loc?.source ?? null,
    land,
    land_use_documented: pc?.land_use_documented ?? null,
    building: pc?.building ?? null,
    building_note: pc ? pc.building_note : (ctx.default_building_note ?? BUILDING_NOT_FETCHED),
    layer_counts: { city: items.city.length, gu: items.gu.length, dong: items.dong.length, parcel: items.parcel.length },
    layer_items: items,
    dong_projects: (dong?.dong_projects ?? []).filter((p) => !shown.has(p.project_id)),
    included_projects: included,
    nearby_projects: nearby,
    nearby_note: note,
    ref_zones: at ? zonesAt(refIndex, at.lat, at.lon) : [],
    project_banner: banner,
    evidence,
  }
}
