/**
 * P63-1 결정 C: 필지 실시간 조회(/api/parcel-at → 브이월드)가 실패할 때 쓰는 **저장된 자료** 대체 경로(순수 함수).
 *
 * 새 자료를 모으지 않는다. 저장소에 이미 있는 것만:
 *   - 필지 경계: public/data/gangnam/complex-parcels.json(P50 단지 필지, 연속지적도 LP_PA_CBND_BUBUN를 2026-11-25에 한 번 받음 — 단지 땅만)
 *     → 누른 점이 든 필지(또는 PNU) → 지번(PNU에서), 면적(도형으로 잰 값, 원자료 면적 아님), 지목은 자료에 없어 비움
 *   - 공시지가: public/data/gangnam/complex-land-price.json(P58 OA-1180) → 그 필지의 가장 최근 연도 값(원/㎡)·기준일
 *   - 건물: 동별 3D 건물 파일(P34, GIS건물통합정보)에 그 필지 위 건물이 있으면 동 수·최고 층수·사용승인 연도(있는 것만)
 * 실시간 값과 섞지 않는다(실시간이 되면 실시간만). 단지 땅이 아닌 곳(도로·주택·상가)은 저장된 경계가 없어 "불러오지 못했어요".
 */
import type { MultiPolygon, Polygon, Position } from 'geojson'
import type { ServerParcel } from './compose'

export interface StoredParcelFile {
  source?: { fetched_on?: string | null } | null
  features: { properties: { id: string; pnus: string[] }; geometry: MultiPolygon | Polygon }[]
}
export interface StoredLandPriceFile {
  parcels: Record<string, { year: number; price_per_m2: number; base_date: string }[]>
}
export interface StoredBuilding {
  pnu: string
  floors?: number
  h?: number
  approved_year?: number
  stale?: true
}

export interface StoredHit {
  pnu: string
  complexId: string
  rings: Position[][]
}

/** 점이 고리 안에 있는지(짝수-홀수 규칙, 경위도 평면) */
function inRing(ring: Position[], lon: number, lat: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!, yi = ring[i]![1]!
    const xj = ring[j]![0]!, yj = ring[j]![1]!
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const inPolygon = (rings: Position[][], lon: number, lat: number) => !!rings[0] && inRing(rings[0], lon, lat) && !rings.slice(1).some((h) => inRing(h, lon, lat))

const polygonsOf = (g: MultiPolygon | Polygon): Position[][][] => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)

/**
 * 누른 점(또는 PNU)의 저장된 필지. 여러 필지 단지는 도형 수 = PNU 수일 때만 도형마다 PNU를 붙인다(P50 build:parcels가 같은 순서로 씀).
 * 맞지 않으면 그 단지는 건너뛴다(PNU를 지어내지 않음).
 */
export function findStoredParcel(file: StoredParcelFile, q: { lon: number; lat: number } | { pnu: string }): StoredHit | null {
  for (const f of file.features) {
    const polys = polygonsOf(f.geometry)
    const pnus = f.properties.pnus
    if (polys.length !== pnus.length) continue
    for (let i = 0; i < polys.length; i++) {
      const hit = 'pnu' in q ? pnus[i] === q.pnu : inPolygon(polys[i]!, q.lon, q.lat)
      if (hit) return { pnu: pnus[i]!, complexId: f.properties.id, rings: polys[i]! }
    }
  }
  return null
}

const R = 6371008.8
/** 고리 면적(㎡) — 위도 가운데에서 경위도를 미터로 바꾼 평면 면적(작은 필지용 어림) */
export function ringsAreaM2(rings: Position[][]): number {
  const outer = rings[0] ?? []
  if (outer.length < 3) return 0
  const lat0 = (outer.reduce((s, p) => s + p[1]!, 0) / outer.length) * (Math.PI / 180)
  const area = (ring: Position[]) => {
    let a = 0
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i]![0]! * (Math.PI / 180) * R * Math.cos(lat0), yi = ring[i]![1]! * (Math.PI / 180) * R
      const xj = ring[j]![0]! * (Math.PI / 180) * R * Math.cos(lat0), yj = ring[j]![1]! * (Math.PI / 180) * R
      a += xj * yi - xi * yj
    }
    return Math.abs(a / 2)
  }
  return Math.max(0, area(outer) - rings.slice(1).reduce((s, h) => s + area(h), 0))
}

/** 그 필지의 가장 최근 공시지가 */
export function latestLandPrice(file: StoredLandPriceFile | null, pnu: string): { won_per_m2: number; year: number; base_date: string } | null {
  const rows = file?.parcels[pnu]
  if (!rows?.length) return null
  const last = rows.reduce((a, b) => (b.year > a.year ? b : a))
  return { won_per_m2: last.price_per_m2, year: last.year, base_date: last.base_date }
}

/** 필지 위 건물 요약(철거 전 건물 stale은 뺌) */
export function buildingsOn(list: readonly StoredBuilding[] | null, pnu: string): { count: number; floorsMax: number | null; years: [number, number] | null } | null {
  const on = (list ?? []).filter((b) => b.pnu === pnu && !b.stale)
  if (!on.length) return null
  const floors = on.map((b) => b.floors).filter((x): x is number => typeof x === 'number' && x > 0)
  const ys = on.map((b) => b.approved_year).filter((x): x is number => typeof x === 'number' && x > 0)
  return { count: on.length, floorsMax: floors.length ? Math.max(...floors) : null, years: ys.length ? [Math.min(...ys), Math.max(...ys)] : null }
}

/** PNU → "서울특별시 강남구 {동} {산 }{본번}{-부번}"(동 이름은 넘겨받음, 없으면 null) */
export function jibunFromPnu(pnu: string, dongName: string | null): string | null {
  if (!/^\d{19}$/.test(pnu) || !dongName) return null
  const san = pnu[10] === '2' ? '산 ' : ''
  const main = Number(pnu.slice(11, 15))
  const sub = Number(pnu.slice(15, 19))
  return `서울특별시 강남구 ${dongName} ${san}${main}${sub ? `-${sub}` : ''}`
}

export const STORED_SOURCE = '저장된 자료(연속지적도 단지 필지 · 개별공시지가)'

/** 대체 경로 기준 한 줄(기준일을 모르면 "기준일 확인 전") */
export function storedBasisText(parcelsOn: string | null | undefined, price: { base_date: string } | null): string {
  const parts = [parcelsOn ? `필지 경계 ${parcelsOn}` : null, price ? `공시지가 ${price.base_date}` : null].filter(Boolean)
  return parts.length ? parts.join(' · ') : '기준일 확인 전'
}

/** 저장된 자료 → 서버 응답 모양(브라우저 조합 composeParcelAt에 그대로 넣는다) */
export function storedServerParcel(
  hit: StoredHit,
  opts: { dongName: string | null; price: { won_per_m2: number; year: number; base_date: string } | null; parcelsOn: string | null },
): ServerParcel {
  const outer = hit.rings[0] ?? []
  const lon = outer.reduce((s, p) => s + p[0]!, 0) / Math.max(1, outer.length)
  const lat = outer.reduce((s, p) => s + p[1]!, 0) / Math.max(1, outer.length)
  return {
    status: 'ok',
    message: null,
    pnu: hit.pnu,
    jibun_address: jibunFromPnu(hit.pnu, opts.dongName),
    boundary: { type: 'Polygon', coordinates: hit.rings },
    centroid: { lat, lon, source: 'stored:complex-parcels' },
    land: {
      status: 'ok',
      jimok: null,
      area_m2: Math.round(ringsAreaM2(hit.rings)),
      land_use_zone: null,
      land_use_zone2: null,
      zones: null,
      official_price: opts.price ? { won_per_m2: opts.price.won_per_m2, year: opts.price.year, announced_on: null } : null,
      source: STORED_SOURCE,
      fetched_at: opts.parcelsOn,
      note: null,
      location: { lat, lon, source: 'stored:complex-parcels' },
    },
    as_of: opts.parcelsOn,
    source: STORED_SOURCE,
  }
}
