/**
 * P50 D142 단지마다 영역 원천 하나 고르기(한 곳): 필지 경계(검사 ok·제외 목록 밖) → 건물 윤곽 → 없음(핀 그대로).
 * 화면 출처 줄 문구도 여기 한 곳(범례·인스펙터).
 */
export type AreaSource = 'parcel' | 'building'

export interface ParcelFileLite {
  source?: { fetched_on?: string | null }
  excluded?: { id: string }[]
  features: { properties: { id: string; pnus: string[]; check: string } }[]
}
export interface FootprintFileLite {
  source?: { as_of?: string }
  features: { properties: { id: string; buildings: number } }[]
}

export interface AreaPick {
  source: AreaSource
  /** 필지 원천이면 필지 수, 건물 원천이면 건물 수 */
  n: number
}

export function pickAreaSources(parcels: ParcelFileLite | null, footprints: FootprintFileLite | null): Map<string, AreaPick> {
  const out = new Map<string, AreaPick>()
  const excluded = new Set((parcels?.excluded ?? []).map((x) => x.id))
  for (const f of parcels?.features ?? [])
    if (f.properties.check === 'ok' && !excluded.has(f.properties.id)) out.set(f.properties.id, { source: 'parcel', n: f.properties.pnus.length })
  for (const f of footprints?.features ?? [])
    if (!out.has(f.properties.id) && f.properties.buildings > 0) out.set(f.properties.id, { source: 'building', n: f.properties.buildings })
  return out
}

export const AREA_SOURCE_TEXT = {
  parcel: (asOf: string | null) => `단지 영역은 연속지적도 필지 기준이에요${asOf ? `(기준일 ${asOf})` : ''}`,
  building: '단지 영역은 건물 윤곽 기준이에요(필지 경계 아님)',
  mixed: (p: number, b: number) => `단지 영역: 필지 ${p.toLocaleString('ko-KR')}곳 · 건물 윤곽 ${b.toLocaleString('ko-KR')}곳`,
  parcelSource: (asOf: string | null) => `필지 경계: 국토교통부 브이월드 연속지적도${asOf ? `(받은 날 ${asOf})` : ''}`,
  buildingSource: (asOf: string | null) => `건물 윤곽: 국토교통부 GIS건물통합정보${asOf ? `(기준일 ${asOf})` : ''}`,
  /** 인스펙터 단지 카드 한 줄 */
  inspector: (p: AreaPick | undefined) =>
    !p ? '지도 영역 자료가 없어 점으로 보여요' : p.source === 'parcel' ? `지도 영역: 연속지적도 필지 ${p.n}개 기준` : `지도 영역: 건물 윤곽 ${p.n}동 기준(필지 경계 아님)`,
} as const

/** 범례 출처 줄(지금 그려진 단지 중 원천별 수) */
export function areaSourceLine(counts: { parcel: number; building: number }, dates: { parcel: string | null; building: string | null }): string[] {
  if (!counts.parcel && !counts.building) return []
  const lines: string[] = []
  if (counts.parcel && counts.building) lines.push(AREA_SOURCE_TEXT.mixed(counts.parcel, counts.building))
  else if (counts.parcel) lines.push(AREA_SOURCE_TEXT.parcel(dates.parcel))
  else lines.push(AREA_SOURCE_TEXT.building)
  if (counts.parcel) lines.push(AREA_SOURCE_TEXT.parcelSource(dates.parcel))
  if (counts.building) lines.push(AREA_SOURCE_TEXT.buildingSource(dates.building))
  return lines
}
