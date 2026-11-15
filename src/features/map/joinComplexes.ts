/**
 * P13 D-4 원본 지도 단지(apartments.geojson, 실거래 신고 단지 685)와 이 앱 단지(complexes.json)를 PNU로 잇는다(순수 함수).
 *
 * 연결 규칙
 * 1. 이 앱 단지의 대표 PNU(pnu)가 원본 단지의 신고 지번 PNU 목록(pnus)에 있으면 후보.
 * 2. 후보가 하나면 연결(rule 'pnu'). 여럿이면 aptSeq가 같은 후보 하나만 연결(rule 'pnu_aptseq'), 그래도 못 고르면 연결하지 않는다.
 * 3. 원본 단지 하나에는 이 앱 단지 하나만 잇는다(먼저 온 단지, 같은 aptSeq가 우선).
 * 4. (P14 A-3) 사람 결정(forced: complex_id → 원본 단지 id | null)이 있으면 위 규칙보다 먼저 그대로 따른다(rule 'override').
 * 오피스텔은 원본에 없으므로 이 앱 목록에서만 그린다.
 *
 * 위치: 원본 대표점(필지 경계 representative_point, 지오코더 아님 — docs/map-inventory.md 4절) → 이 앱 GIS 건물 중심점 → 없음.
 */
import type { AppPoint, AppPointStatus, NoLocation } from './state/appLayer'

export type OriginApt = { id: string; apt_seq: string | null; pnus: string[]; lat: number | null; lon: number | null; bjd_code: string | null }
export type AppApt = { complex_id: string; name: string; bjd_code: string; pnu: string | null; apt_seqs: string[]; lat: number | null; lon: number | null }
export type AppOfficetel = { officetel_id: string; name: string; bjd_code: string; pnu: string | null; lat: number | null; lon: number | null }

export type JoinRule = 'pnu' | 'pnu_aptseq' | 'override'
export type JoinStats = {
  linked: number
  byRule: Record<JoinRule, number>
  /** 같은 PNU 후보가 여럿이고 aptSeq로도 못 고름 */
  ambiguous: number
  originOnly: number
  appOnly: number
  officetels: number
  coord: { origin: number; gis_building: number; none: number }
}
export type JoinResult = {
  links: Map<string, { originId: string; rule: JoinRule }>
  points: AppPoint[]
  noLocation: NoLocation[]
  stats: JoinStats
}

const seqKey = (s: string) => s.replace(/^aptseq:/, '')

export function joinComplexes(
  origin: readonly OriginApt[],
  apts: readonly AppApt[],
  officetels: readonly AppOfficetel[],
  statusOf: (complexId: string) => AppPointStatus = () => 'other',
  forced: ReadonlyMap<string, string | null> = new Map(),
): JoinResult {
  const byPnu = new Map<string, OriginApt[]>()
  for (const o of origin) for (const p of o.pnus) byPnu.set(p, [...(byPnu.get(p) ?? []), o])
  const originById = new Map(origin.map((o) => [o.id, o]))
  const links = new Map<string, { originId: string; rule: JoinRule }>()
  const used = new Set<string>()
  const stats: JoinStats = {
    linked: 0,
    byRule: { pnu: 0, pnu_aptseq: 0, override: 0 },
    ambiguous: 0,
    originOnly: 0,
    appOnly: 0,
    officetels: officetels.length,
    coord: { origin: 0, gis_building: 0, none: 0 },
  }
  // aptSeq가 맞는 단지를 먼저 처리해 같은 원본 단지를 두고 겹칠 때 aptSeq 쪽이 이긴다
  const ordered = [...apts].sort((a, b) => {
    const hit = (x: AppApt) =>
      (x.pnu ? (byPnu.get(x.pnu) ?? []) : []).some((o) => o.apt_seq !== null && x.apt_seqs.map(seqKey).includes(o.apt_seq))
    return Number(hit(b)) - Number(hit(a)) || a.complex_id.localeCompare(b.complex_id)
  })
  // 사람 결정 먼저(원본 단지를 먼저 차지한다)
  for (const a of apts) {
    if (!forced.has(a.complex_id)) continue
    const id = forced.get(a.complex_id)
    if (id && originById.has(id) && !used.has(id)) {
      used.add(id)
      links.set(a.complex_id, { originId: id, rule: 'override' })
      stats.byRule.override++
    }
  }
  for (const a of ordered) {
    if (forced.has(a.complex_id)) continue
    const cands = (a.pnu ? (byPnu.get(a.pnu) ?? []) : []).filter((o) => !used.has(o.id))
    let pick: OriginApt | null = null
    let rule: JoinRule = 'pnu'
    if (cands.length === 1) pick = cands[0]!
    else if (cands.length > 1) {
      const seqs = a.apt_seqs.map(seqKey)
      const same = cands.filter((o) => o.apt_seq !== null && seqs.includes(o.apt_seq))
      if (same.length === 1) {
        pick = same[0]!
        rule = 'pnu_aptseq'
      } else stats.ambiguous++
    }
    if (pick) {
      used.add(pick.id)
      links.set(a.complex_id, { originId: pick.id, rule })
      stats.byRule[rule]++
    }
  }
  stats.linked = links.size
  stats.appOnly = apts.length - links.size
  stats.originOnly = origin.length - used.size

  const points: AppPoint[] = []
  const noLocation: NoLocation[] = []
  for (const a of apts) {
    const link = links.get(a.complex_id) ?? null
    const o = link ? originById.get(link.originId) : undefined
    const base = { complexId: a.complex_id, assetType: 'apartment' as const, name: a.name, bjd: a.bjd_code }
    if (o && o.lat !== null && o.lon !== null) {
      points.push({ ...base, lon: o.lon, lat: o.lat, coord: 'origin', originId: o.id, status: statusOf(a.complex_id) })
      stats.coord.origin++
    } else if (a.lat !== null && a.lon !== null) {
      points.push({ ...base, lon: a.lon, lat: a.lat, coord: 'gis_building', originId: link?.originId ?? null, status: statusOf(a.complex_id) })
      stats.coord.gis_building++
    } else {
      noLocation.push(base)
      stats.coord.none++
    }
  }
  for (const t of officetels) {
    const base = { complexId: t.officetel_id, assetType: 'officetel' as const, name: t.name, bjd: t.bjd_code }
    if (t.lat !== null && t.lon !== null) {
      points.push({ ...base, lon: t.lon, lat: t.lat, coord: 'gis_building', originId: null, status: statusOf(t.officetel_id) })
      stats.coord.gis_building++
    } else {
      noLocation.push(base)
      stats.coord.none++
    }
  }
  return { links, points, noLocation, stats }
}

/** 오피스텔 단지 좌표: 대표 PNU와 같은 오피스텔 건물(officetels.json, GIS 건물 중심점)의 좌표 */
export function officetelCoords(
  complexes: readonly { officetel_id: string; name: string; bjd_code: string; pnu: string | null }[],
  buildings: readonly { pnu: string; lat: number | null; lon: number | null }[],
): AppOfficetel[] {
  const at = new Map(buildings.filter((b) => b.lat !== null && b.lon !== null).map((b) => [b.pnu, b]))
  return complexes.map((c) => {
    const b = c.pnu ? at.get(c.pnu) : undefined
    return { ...c, lat: b?.lat ?? null, lon: b?.lon ?? null }
  })
}
