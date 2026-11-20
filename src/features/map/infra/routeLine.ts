/**
 * P33 F 버스 노선 선(요청 10, 계획 D20). 순수 함수 — tests/p33-bus.test.ts.
 *
 * 자료: 원본 지도 스냅샷 bus_routes.json(노선별 강남구 정류장 ARS 번호 배열, 배열 순서 = 원자료 순번, seq 필드 없음, 경로 좌표 없음)과
 * bus_stops.geojson(정류장 좌표). 서울 열린데이터 OA-1095(노선별 경유 정류소·노선 경로)는 지금 키로 받지 못해(401 등록되지 않은 서비스키,
 * 2026-11-20) 쓰지 않는다 → D20 (a) 정류장 순서대로 직선 연결 + "실제 도로와 다를 수 있어요".
 *
 * - 순번 정렬: 배열 순서를 순번(seq = 1, 2, …)으로 붙이고 seq로 정렬(`sortBySeq`, 같은 seq는 들어온 순서 유지)
 * - 끊기: 이웃 정류장이 `ROUTE_GAP_M`보다 멀면 강남구 밖을 돌아온 구간으로 보고 잇지 않는다(선이 여러 조각)
 * - 회차 지점(`turnIndex`): 첫 정류장에서 직선거리가 가장 먼 정류장. 그 뒤 마지막 정류장이 그보다 첫 정류장에 가까우면(돌아오면) 회차,
 *   아니면 회차 없음(한 방향만 강남구를 지남). 강남구를 지나가는 노선은 실제 회차가 강남구 밖일 수 있어 범례에 '강남구 안 정류장 기준'으로 적는다
 * - 좌표가 없는 정류장은 건너뛰고 missing에 남긴다
 */
import type { Feature, FeatureCollection, LineString, Point } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import { INFRA_GROUP_COLOR } from '../../../config/infraColors'
import { haversine } from './radius'

export const ROUTE_GAP_M = 1500
export const ROUTE_LINE_SOURCE = 'infra-route-line'
export const ROUTE_TURN_SOURCE = 'infra-route-turn'
export const ROUTE_ARROW_IMAGE = 'bus-route-arrow'

/** 선 모양(범례 BusRouteLegendRow와 지도가 같이 씀): 노선 색 4px + 흰 외곽선, 방향 화살표 반복, 회차 지점 흰 원 */
export const BUS_ROUTE_STYLE = {
  color: INFRA_GROUP_COLOR.bus.fill,
  casing: '#ffffff',
  width: 4,
  casingWidth: 1.5,
  arrowSpacing: 90,
  turnRadius: 6,
  turnStroke: 3,
} as const

/** 지금 그리는 방식(경로 좌표가 생기면 'path') */
export const ROUTE_BASIS = {
  current: 'straight' as 'straight' | 'path',
  straightNote: '정류장을 순서대로 직선으로 이었어요. 실제 도로와 다를 수 있어요. 강남구 밖 구간은 그리지 않아 실제 회차가 강남구 밖일 수 있어요',
}

export type SeqStop = { seq: number; ars: string }
/** 배열 순서 → 순번 */
export function routeStops(ids: readonly string[]): SeqStop[] {
  return ids.map((ars, i) => ({ seq: i + 1, ars }))
}
/** 순번 정렬(같은 순번은 들어온 순서 유지) */
export function sortBySeq<T extends { seq: number }>(xs: readonly T[]): T[] {
  return xs
    .map((x, i) => ({ x, i }))
    .sort((a, b) => a.x.seq - b.x.seq || a.i - b.i)
    .map((v) => v.x)
}

type Pt = { lon: number; lat: number }
/** 회차 지점 순번 위치(0부터). 없으면 null */
export function turnIndex(pts: readonly Pt[]): number | null {
  if (pts.length < 3) return null
  const first = pts[0]!
  let far = 0
  let farD = -1
  pts.forEach((p, i) => {
    const d = haversine(first.lon, first.lat, p.lon, p.lat)
    if (d > farD) {
      farD = d
      far = i
    }
  })
  if (far === 0 || far === pts.length - 1) return null
  const last = pts[pts.length - 1]!
  return haversine(first.lon, first.lat, last.lon, last.lat) < farD ? far : null
}

export type RouteGeometry = {
  lines: FeatureCollection<LineString, { route_id: string; part: number }>
  turn: FeatureCollection<Point, { route_id: string; ars: string }>
  /** 좌표가 없어 건너뛴 정류장 ARS */
  missing: string[]
  /** 끊긴 곳 수(강남구 밖 구간) */
  gaps: number
  stops: number
}

/** 노선 하나의 선·회차 지점 */
export function routeGeometry(routeId: string, ids: readonly string[], stopAt: (ars: string) => Pt | null): RouteGeometry {
  const ordered = sortBySeq(routeStops(ids))
  const pts: (Pt & { ars: string })[] = []
  const missing: string[] = []
  for (const s of ordered) {
    const p = stopAt(s.ars)
    if (p) pts.push({ ...p, ars: s.ars })
    else missing.push(s.ars)
  }
  const parts: Pt[][] = []
  let cur: Pt[] = []
  let gaps = 0
  pts.forEach((p, i) => {
    const prev = pts[i - 1]
    if (prev && haversine(prev.lon, prev.lat, p.lon, p.lat) > ROUTE_GAP_M) {
      if (cur.length >= 2) parts.push(cur)
      cur = []
      gaps++
    }
    cur.push(p)
  })
  if (cur.length >= 2) parts.push(cur)
  const t = turnIndex(pts)
  return {
    lines: {
      type: 'FeatureCollection',
      features: parts.map((ps, part) => ({
        type: 'Feature',
        properties: { route_id: routeId, part },
        geometry: { type: 'LineString', coordinates: ps.map((p) => [p.lon, p.lat]) },
      })),
    },
    turn: {
      type: 'FeatureCollection',
      features:
        t === null
          ? []
          : [{ type: 'Feature', properties: { route_id: routeId, ars: pts[t]!.ars }, geometry: { type: 'Point', coordinates: [pts[t]!.lon, pts[t]!.lat] } } as Feature<Point, { route_id: string; ars: string }>],
    },
    missing,
    gaps,
    stops: pts.length,
  }
}

export const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] }

/** 방향 화살표 그림(RGBA, 오른쪽을 가리키는 삼각형 — 선 방향으로 돌아간다). 흰 바탕 + 노선 색 테두리 */
export function arrowImage(size = 14, fill: string = BUS_ROUTE_STYLE.casing): { width: number; height: number; data: Uint8Array } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16)) as [number, number, number]
  const data = new Uint8Array(size * size * 4)
  const h = size / 2
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      // 왼쪽 위·아래 꼭짓점 → 오른쪽 가운데 꼭짓점
      const inside = x >= 2 && x <= size - 3 && Math.abs(y + 0.5 - h) <= ((size - 3 - x) / (size - 5)) * (h - 2)
      if (!inside) continue
      const i = (y * size + x) * 4
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
      data[i + 3] = 255
    }
  return { width: size, height: size, data }
}

/** 지도 레이어(아래 → 위): 흰 외곽 → 노선 색 선 → 화살표 → 회차 지점. 정류장 칩(bus-route)은 이 위에 그린다 */
export function routeLineLayers(): LayerSpecification[] {
  const st = BUS_ROUTE_STYLE
  return [
    { id: 'route-line-casing', type: 'line', source: ROUTE_LINE_SOURCE, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': st.casing, 'line-width': st.width + 2 * st.casingWidth } },
    { id: 'route-line', type: 'line', source: ROUTE_LINE_SOURCE, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': st.color, 'line-width': st.width } },
    { id: 'route-arrow', type: 'symbol', source: ROUTE_LINE_SOURCE,
      layout: { 'symbol-placement': 'line', 'symbol-spacing': st.arrowSpacing, 'icon-image': ROUTE_ARROW_IMAGE, 'icon-size': 0.7,
        'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
    { id: 'route-turn', type: 'circle', source: ROUTE_TURN_SOURCE,
      paint: { 'circle-radius': st.turnRadius, 'circle-color': st.casing, 'circle-stroke-color': st.color, 'circle-stroke-width': st.turnStroke } },
  ]
}
