/**
 * P50 D-2 단지 영역 층(순수). 원천 두 개(필지·건물 윤곽), 단지마다 하나만 채우기·굵은 선에 쓴다(lib/areaSource pickAreaSources).
 *
 * 층(아래 → 위, 모두 'app-cx-cluster' 바로 아래 — 사업·규제·영향권 채우기 위, 핀·배지 아래):
 *   채우기 5 × 원천 2(fill-pattern 고정, filter = 단지 id 목록) → 고른 단지 강조선 → 흰 받침선 → 굵은 윤곽선 5 × 원천 2
 *   → 필지로 그린 단지의 건물 얇은 선 → 마우스를 올린 단지 선
 * fill-pattern은 feature-state를 받지 않아 신호등이 바뀌면 각 층의 filter(setFilter)만 바꾼다 — 원천 자료(setData)는 다시 넣지 않는다.
 */
import type { FeatureCollection, MultiPolygon } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import { FIT_STATUSES, type FitStatus } from '../../../engine/fit'
import { fitStyle } from '../../../lib/fitView'
import { FIT_AREA, fitAreaWidthExpr } from '../../../config/mapStyles'
import { GRAY_AREA, hasPattern, patternImageId } from '../../../config/fitPatterns'
import type { AreaPick, AreaSource } from '../../../lib/areaSource'
import type { AreaFiles } from './loader'

export const AREA_SOURCES: Readonly<Record<AreaSource, string>> = { parcel: 'fit-area-parcel', building: 'fit-area-building' }
const SRC_KEYS: readonly AreaSource[] = ['parcel', 'building']

export const areaFillLayer = (s: AreaSource, st: FitStatus) => `fit-area-${s}-fill-${st}`
export const areaLineLayer = (s: AreaSource, st: FitStatus) => `fit-area-${s}-line-${st}`
export const areaHaloLayer = (s: AreaSource) => `fit-area-${s}-halo`
export const areaSelectedLayer = (s: AreaSource) => `fit-area-${s}-selected`
export const areaHoverLayer = (s: AreaSource) => `fit-area-${s}-hover`
export const AREA_BLDLINE_LAYER = 'fit-area-bldline'
/** 누르기 대상(채우기 층 10개) */
export const AREA_HIT_LAYERS: readonly string[] = SRC_KEYS.flatMap((s) => FIT_STATUSES.map((st) => areaFillLayer(s, st)))
/** 넣는 자리(이 층 바로 아래) */
export const AREA_BEFORE = 'app-cx-cluster'

export interface AreaPointRef {
  /** 지도 도형 id(cx:… · apt:…) — 핀·선택과 같은 값 */
  fid: string
  name: string
}

const idIn = (ids: readonly string[]): unknown[] => ['in', ['get', 'id'], ['literal', [...ids]]]

/** 원천 자료(한 번만 만든다): 필지 = 검사 통과한 단지, 건물 = 건물 윤곽이 있는 모든 단지(필지로 그린 단지의 얇은 선도 여기서) */
export function areaSourceData(files: AreaFiles, picks: ReadonlyMap<string, AreaPick>, refs: ReadonlyMap<string, AreaPointRef>): Record<AreaSource, FeatureCollection<MultiPolygon>> {
  const fc = (feats: FeatureCollection<MultiPolygon>['features']): FeatureCollection<MultiPolygon> => ({ type: 'FeatureCollection', features: feats })
  const mk = (f: { properties: { id: string }; geometry: MultiPolygon }) => {
    const r = refs.get(f.properties.id)
    return r ? [{ type: 'Feature' as const, properties: { id: r.fid, cid: f.properties.id, kind: 'area', name: r.name }, geometry: f.geometry }] : []
  }
  return {
    parcel: fc((files.parcels?.features ?? []).filter((f) => picks.get(f.properties.id)?.source === 'parcel').flatMap(mk)),
    building: fc((files.footprints?.features ?? []).flatMap(mk)),
  }
}

export type AreaGroups = Record<AreaSource, Record<FitStatus, string[]>>
const emptyGroups = (): AreaGroups => ({
  parcel: { green: [], blue: [], yellow: [], red: [], gray: [] },
  building: { green: [], blue: [], yellow: [], red: [], gray: [] },
})

/**
 * 지금 지도에 보일 단지(핀과 같은 목록 — 범례 필터·관심 단지만 보기·범위를 거친 appCx 점) → 원천·신호등별 도형 id.
 * 영역이 있는 단지 id 집합(drawn)은 MapView가 핀에서 뺀다.
 */
export function areaGroups(shown: readonly { fid: string; cid: string; status: FitStatus }[], picks: ReadonlyMap<string, AreaPick>): { groups: AreaGroups; drawn: Set<string> } {
  const groups = emptyGroups()
  const drawn = new Set<string>()
  for (const s of shown) {
    const p = picks.get(s.cid)
    if (!p) continue
    groups[p.source][s.status].push(s.fid)
    drawn.add(s.fid)
  }
  for (const k of SRC_KEYS) for (const st of FIT_STATUSES) groups[k][st].sort()
  return { groups, drawn }
}

const colorCase = (g: AreaGroups): unknown[] => [
  'case',
  ...FIT_STATUSES.filter((st) => st !== 'gray').flatMap((st) => [idIn([...g.parcel[st], ...g.building[st]]), fitStyle(st).fill]),
  fitStyle('gray').fill,
]

/** 층 정의(처음엔 빈 목록 필터) */
export function areaLayers(selectedColor: string): LayerSpecification[] {
  const none = idIn([])
  const base = { minzoom: FIT_AREA.minZoom }
  const out: Record<string, unknown>[] = []
  for (const s of SRC_KEYS)
    for (const st of FIT_STATUSES)
      out.push({
        id: areaFillLayer(s, st), type: 'fill', source: AREA_SOURCES[s], filter: none, ...base,
        // P52 D173 회색은 무늬 없이 아주 옅은 회색 채움
        paint: hasPattern(st) ? { 'fill-pattern': patternImageId(st), 'fill-opacity': FIT_AREA.fillOpacity } : { 'fill-color': fitStyle(st).fill, 'fill-opacity': GRAY_AREA.fillOpacity },
      })
  for (const s of SRC_KEYS)
    out.push({ id: areaSelectedLayer(s), type: 'line', source: AREA_SOURCES[s], filter: none, ...base, paint: { 'line-color': selectedColor, 'line-width': fitAreaWidthExpr(FIT_AREA.selectedExtra) } })
  for (const s of SRC_KEYS)
    out.push({ id: areaHaloLayer(s), type: 'line', source: AREA_SOURCES[s], filter: none, ...base, paint: { 'line-color': '#ffffff', 'line-opacity': FIT_AREA.haloOpacity, 'line-width': fitAreaWidthExpr(FIT_AREA.haloExtra) } })
  for (const s of SRC_KEYS)
    for (const st of FIT_STATUSES)
      // P52 D173 회색 테두리는 같은 굵기의 점선
      out.push({ id: areaLineLayer(s, st), type: 'line', source: AREA_SOURCES[s], filter: none, ...base, paint: { 'line-color': fitStyle(st).fill, 'line-width': fitAreaWidthExpr(), ...(hasPattern(st) ? {} : { 'line-dasharray': [...GRAY_AREA.dash] }) } })
  out.push({ id: AREA_BLDLINE_LAYER, type: 'line', source: AREA_SOURCES.building, filter: none, ...base, paint: { 'line-color': fitStyle('gray').fill, 'line-width': FIT_AREA.buildingLineWidth } })
  for (const s of SRC_KEYS)
    out.push({ id: areaHoverLayer(s), type: 'line', source: AREA_SOURCES[s], filter: none, ...base, paint: { 'line-color': fitStyle('gray').fill, 'line-width': fitAreaWidthExpr(FIT_AREA.hoverExtra) } })
  return out as LayerSpecification[]
}

export type FilterPlan = { filters: [string, unknown[]][]; paints: [string, string, unknown][] }

/** 신호등·고르기·마우스가 바뀔 때 바꿀 filter·paint(원천 자료는 그대로) */
export function areaFilterPlan(g: AreaGroups, selectedFid: string | null, hoveredFid: string | null): FilterPlan {
  const filters: [string, unknown[]][] = []
  for (const s of SRC_KEYS) {
    const all = FIT_STATUSES.flatMap((st) => g[s][st])
    const has = (id: string | null) => !!id && all.includes(id)
    for (const st of FIT_STATUSES) {
      filters.push([areaFillLayer(s, st), idIn(g[s][st])])
      filters.push([areaLineLayer(s, st), idIn(g[s][st])])
    }
    filters.push([areaHaloLayer(s), idIn(all)])
    filters.push([areaSelectedLayer(s), idIn(has(selectedFid) ? [selectedFid!] : [])])
    filters.push([areaHoverLayer(s), idIn(has(hoveredFid) ? [hoveredFid!] : [])])
  }
  const parcelIds = FIT_STATUSES.flatMap((st) => g.parcel[st])
  filters.push([AREA_BLDLINE_LAYER, idIn(parcelIds)])
  const cc = colorCase(g)
  const paints: [string, string, unknown][] = [
    [AREA_BLDLINE_LAYER, 'line-color', cc],
    ...SRC_KEYS.map((s) => [areaHoverLayer(s), 'line-color', cc] as [string, string, unknown]),
  ]
  return { filters, paints }
}

/** 기호 배지 읽기 이름(핀과 같은 꼴 "○○아파트, 조건 밖이에요") */
export const areaBadgeLabel = (name: string, status: FitStatus, fav: boolean): string => `${name}, ${fitStyle(status).label}${fav ? ', 관심 단지' : ''}`

/** 기호 배지 그림 10개(신호등 5 × 관심 표시 유무) — 기호는 핀과 같은 fitStyle icon */
export const AREA_BADGE_VARIANTS: readonly { status: FitStatus; fav: boolean; icon: string }[] = FIT_STATUSES.flatMap((s) => [
  { status: s, fav: false, icon: fitStyle(s).icon },
  { status: s, fav: true, icon: `${fitStyle(s).icon}★` },
])

/** 모든 영역 층 id */
export const ALL_AREA_LAYERS: readonly string[] = areaLayers('#000000').map((l) => l.id)
