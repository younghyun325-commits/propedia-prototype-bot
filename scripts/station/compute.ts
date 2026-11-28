/**
 * P47 A-1 단지 → 가장 가까운 지하철역(순수 함수). 거리는 교육 판정과 같은 함수(engine/geoDistance nearestOf — 하버사인, 정수 m 반올림).
 * 좌표 없는 단지는 넣지 않는다(판정 못함). 같은 거리면 앞의 역(역 id 순으로 정렬한 목록).
 */
import { haversineM, nearestOf } from '../../src/engine/geoDistance';
import type { ComplexStationFile, ComplexStationRow } from '../../src/data/station';
import type { ComplexTransitFile, TransitRow, TransitStation } from '../../src/data/transit';
import { TRANSIT_MAX_M, TRANSIT_MAX_STATIONS, WALK_M_PER_MIN, walkMinutes } from '../../src/config/station';

export interface StationPoint {
  id: string;
  name: string;
  lines: string[];
  lon: number;
  lat: number;
}
export interface ComplexPointIn {
  complexId: string;
  lon: number | null;
  lat: number | null;
}

export function stationRows(points: readonly ComplexPointIn[], stations: readonly StationPoint[]): Record<string, ComplexStationRow> {
  const sorted = [...stations].sort((a, b) => a.id.localeCompare(b.id));
  const out: Record<string, ComplexStationRow> = {};
  for (const p of [...points].sort((a, b) => a.complexId.localeCompare(b.complexId))) {
    if (p.lon === null || p.lat === null || !Number.isFinite(p.lon) || !Number.isFinite(p.lat)) continue;
    const n = nearestOf({ lon: p.lon, lat: p.lat }, sorted);
    if (!n) continue;
    out[p.complexId] = { station_id: n.item.id, name: n.item.name, line: n.item.lines.join('·'), m: n.dist_m };
  }
  return out;
}

/**
 * P62 D236·D237 단지 → 가까운 역 최대 2곳(서로 다른 역, 같은 이름은 한 역 — 환승역 중복 제거). 거리·정렬은 stationRows와 같은 하버사인·역 id 순 목록이라
 * 첫 역은 complex-station.json의 역과 같다(같은 거리면 앞의 역 — 안정 정렬). 2 km 밖 역은 빼고, 첫 역부터 밖이면 beyond_2km.
 */
export function transitRows(points: readonly ComplexPointIn[], stations: readonly StationPoint[]): Record<string, TransitRow> {
  const sorted = [...stations].sort((a, b) => a.id.localeCompare(b.id));
  const out: Record<string, TransitRow> = {};
  for (const p of [...points].sort((a, b) => a.complexId.localeCompare(b.complexId))) {
    if (p.lon === null || p.lat === null || !Number.isFinite(p.lon) || !Number.isFinite(p.lat)) continue;
    const byDist = sorted
      .map((s, i) => ({ s, i, d: haversineM(p.lon!, p.lat!, s.lon, s.lat) }))
      .sort((a, b) => a.d - b.d || a.i - b.i);
    const seen = new Set<string>();
    const picked: TransitStation[] = [];
    for (const { s, d } of byDist) {
      if (picked.length >= TRANSIT_MAX_STATIONS) break;
      if (seen.has(s.name)) continue;
      seen.add(s.name);
      const m = Math.round(d);
      picked.push({ station_id: s.id, name: s.name, line: s.lines.join('·'), m, min: walkMinutes(m) });
    }
    const within = picked.filter((x) => x.m <= TRANSIT_MAX_M);
    out[p.complexId] = { stations: within, beyond_2km: within.length === 0 };
  }
  return out;
}

export function transitFile(args: { points: readonly ComplexPointIn[]; stations: readonly StationPoint[]; source: ComplexTransitFile['source'] }): ComplexTransitFile {
  return {
    method: 'straight_line',
    from: 'complex_point',
    to: 'station_center',
    walk_m_per_min: WALK_M_PER_MIN,
    max_m: TRANSIT_MAX_M,
    source: args.source,
    complexes: transitRows(args.points, args.stations),
  };
}

export function stationFile(args: {
  points: readonly ComplexPointIn[];
  stations: readonly StationPoint[];
  source: ComplexStationFile['source'];
  outsideGu: boolean;
}): ComplexStationFile {
  return {
    basis: 'straight_line',
    point: 'station_center',
    source: args.source,
    outside_gu_stations: args.outsideGu,
    station_count: args.stations.length,
    complexes: stationRows(args.points, args.stations),
  };
}
