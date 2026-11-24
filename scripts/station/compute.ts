/**
 * P47 A-1 단지 → 가장 가까운 지하철역(순수 함수). 거리는 교육 판정과 같은 함수(engine/geoDistance nearestOf — 하버사인, 정수 m 반올림).
 * 좌표 없는 단지는 넣지 않는다(판정 못함). 같은 거리면 앞의 역(역 id 순으로 정렬한 목록).
 */
import { nearestOf } from '../../src/engine/geoDistance';
import type { ComplexStationFile, ComplexStationRow } from '../../src/data/station';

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
