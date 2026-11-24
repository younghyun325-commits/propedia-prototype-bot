/**
 * P47 A-1 build:station 순수 함수: 가장 가까운 역·거리(교육 거리 함수와 같은 값·반올림), 좌표 없는 단지 제외, 멱등, 실행 시각 칸 없음.
 */
import { describe, expect, it } from 'vitest';
import { stationFile, stationRows, type StationPoint } from '../scripts/station/compute';
import { nearestOf } from '../src/engine/geoDistance';
import { ComplexStationFileSchema } from '../src/data/station';

const STATIONS: StationPoint[] = [
  { id: 's1', name: '가', lines: ['2호선'], lon: 127.03, lat: 37.5 },
  { id: 's2', name: '나', lines: ['9호선', '신분당선'], lon: 127.05, lat: 37.51 },
  { id: 's3', name: '다', lines: [], lon: 127.07, lat: 37.49 },
  { id: 's4', name: '라', lines: ['수인분당선'], lon: 127.09, lat: 37.48 },
  { id: 's5', name: '마', lines: ['3호선'], lon: 127.02, lat: 37.52 },
];
const POINTS = [
  { complexId: 'c1', lon: 127.031, lat: 37.501 },
  { complexId: 'c2', lon: 127.049, lat: 37.509 },
  { complexId: 'c3', lon: 127.071, lat: 37.488 },
  { complexId: 'c4', lon: null, lat: null },
  { complexId: 'c5', lon: 127.021, lat: 37.523 },
];
const SRC = { file: 'x.geojson', title: '역', dataset_id: 'OA-1', as_of: '2026-11-11', license: null };

describe('P47 build:station 계산', () => {
  it('가장 가까운 역과 거리 = 교육 거리 함수(nearestOf) 값, 정수 m', () => {
    const rows = stationRows(POINTS, STATIONS);
    for (const p of POINTS.filter((x) => x.lon !== null)) {
      const n = nearestOf({ lon: p.lon!, lat: p.lat! }, STATIONS)!;
      expect(rows[p.complexId]).toEqual({ station_id: n.item.id, name: n.item.name, line: n.item.lines.join('·'), m: n.dist_m });
      expect(Number.isInteger(rows[p.complexId]!.m)).toBe(true);
    }
    expect(rows.c2!.line).toBe('9호선·신분당선');
  });
  it('좌표 없는 단지는 넣지 않는다(판정 못함)', () => {
    expect(stationRows(POINTS, STATIONS)).not.toHaveProperty('c4');
  });
  it('멱등(입력 순서가 달라도 같은 결과)·실행 시각 칸 없음·형식 검사 통과', () => {
    const a = JSON.stringify(stationFile({ points: POINTS, stations: STATIONS, source: SRC, outsideGu: false }));
    const b = JSON.stringify(stationFile({ points: [...POINTS].reverse(), stations: [...STATIONS].reverse(), source: SRC, outsideGu: false }));
    expect(a).toBe(b);
    expect(a).not.toMatch(/generated_at|fetched_at|"at"/);
    expect(ComplexStationFileSchema.safeParse(JSON.parse(a)).success).toBe(true);
  });
});
