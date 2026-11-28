/**
 * P62 §2 D236·D237 역까지 걷는 시간: 거리 계산(알려진 두 점, 1m 안) · 가까운 역 2곳은 서로 다른 역(환승역·같은 이름 중복 제거) ·
 * 첫 역 = "역 가까움" 칩의 역·거리(단지 931곳 전부) · 2 km 밖 · 걷는 분 = 거리 ÷ 80 올림(우회 계수 없음) · 결과 파일 = 다시 만든 글 · MCP transit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { haversineM } from '../src/engine/geoDistance';
import { TRANSIT_COPY, TRANSIT_MAX_M, WALK_M_PER_MIN, walkMinutes } from '../src/config/station';
import { ComplexTransitFileSchema, type ComplexTransitFile } from '../src/data/transit';
import type { ComplexStationFile } from '../src/data/station';
import { transitRows, type StationPoint } from '../scripts/station/compute';
import { TRANSIT_COMPLEX_LINE, TOOL_TEXT, getComplex, mcpForbiddenIn, type FactsForAiOut } from '../src/mcp/tools';
import type { McpData } from '../src/mcp/data';
import { readLocalData } from '../scripts/mcp/appCount';
import { forbiddenIn } from '../src/lib/wording';
import { complexCounts } from './helpers/dataCounts';

const ROOT = path.resolve(__dirname, '..');
const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;
const transit = ComplexTransitFileSchema.parse(read<ComplexTransitFile>('public/data/gangnam/complex-transit.json'));
const station = read<ComplexStationFile>('public/data/gangnam/complex-station.json');

describe('P62 거리·걷는 시간 계산', () => {
  it('알려진 두 점: 같은 경도 위도 0.01° = 1,111.95m(평균 지구 반지름 6,371,008.8m) — 1m 안', () => {
    expect(Math.abs(haversineM(127, 37.5, 127, 37.51) - 1111.95)).toBeLessThan(1);
    expect(Math.abs(haversineM(127.063642, 37.494612, 127.063642, 37.494612))).toBeLessThan(1e-6);
  });
  it('걷는 분 = 거리 ÷ 분당 80m 올림(우회 계수 없음), 0m도 1분', () => {
    expect(WALK_M_PER_MIN).toBe(80);
    expect(walkMinutes(80)).toBe(1);
    expect(walkMinutes(81)).toBe(2);
    expect(walkMinutes(420)).toBe(6);
    expect(walkMinutes(0)).toBe(1);
    for (const r of Object.values(transit.complexes)) for (const s of r.stations) expect(s.min).toBe(walkMinutes(s.m));
  });
  it('가까운 역 2곳은 서로 다른 역(같은 이름이 두 점이어도 한 역)·가까운 순', () => {
    const st: StationPoint[] = [
      { id: 's1', name: '가', lines: ['1호선'], lon: 127.0, lat: 37.5 },
      { id: 's2', name: '가', lines: ['2호선'], lon: 127.0001, lat: 37.5 },
      { id: 's3', name: '나', lines: ['3호선'], lon: 127.003, lat: 37.5 },
    ];
    const r = transitRows([{ complexId: 'x', lon: 127.0, lat: 37.5 }], st).x!;
    expect(r.stations.map((s) => s.name)).toEqual(['가', '나']);
    for (const row of Object.values(transit.complexes)) {
      const names = row.stations.map((s) => s.name);
      expect(new Set(names).size).toBe(names.length);
      if (row.stations.length === 2) expect(row.stations[0]!.m).toBeLessThanOrEqual(row.stations[1]!.m);
    }
  });
  it('2 km 밖: 첫 역부터 밖이면 역 없이 beyond_2km, 두 번째 역만 밖이면 한 곳만', () => {
    const st: StationPoint[] = [
      { id: 'a', name: '가', lines: [], lon: 127.0, lat: 37.52 },
      { id: 'b', name: '나', lines: [], lon: 127.0, lat: 37.6 },
    ];
    expect(transitRows([{ complexId: 'x', lon: 127.0, lat: 37.5 }], st).x).toEqual({ stations: [], beyond_2km: true });
    const one = transitRows([{ complexId: 'y', lon: 127.0, lat: 37.515 }], st).y!;
    expect(one.stations.map((s) => s.name)).toEqual(['가']);
    expect(one.beyond_2km).toBe(false);
    for (const r of Object.values(transit.complexes)) for (const s of r.stations) expect(s.m).toBeLessThanOrEqual(TRANSIT_MAX_M);
    expect(TRANSIT_COPY.beyond).toBe('가까운 역 2 km 밖');
  });
});

describe('P62 D237 역 가까움 칩과 같은 기준점·같은 숫자(단지 전부)', () => {
  it('아파트·오피스텔 모든 단지: 칩 행이 있으면 걷는 시간 첫 역 = 같은 역·같은 m(2 km 안), 2 km 밖이면 beyond, 칩 행이 없으면(위치 없음) 걷는 시간도 없음', () => {
    const apt = read<{ complexes: { complex_id: string }[] }>('public/data/gangnam/complexes.json').complexes.map((c) => c.complex_id);
    const off = read<{ complexes: { officetel_id: string }[] }>('public/data/gangnam/officetels-complexes.json').complexes.map((c) => c.officetel_id);
    const ids = [...new Set([...apt, ...off])];
    expect(ids.length).toBe(complexCounts().total); // P63-1 §8-6 자료에서
    let checked = 0;
    for (const id of ids) {
      const s = station.complexes[id];
      const t = transit.complexes[id];
      if (!s) {
        expect(t, id).toBeUndefined();
        continue;
      }
      expect(t, id).toBeDefined();
      if (s.m <= TRANSIT_MAX_M) expect([t!.stations[0]!.station_id, t!.stations[0]!.m], id).toEqual([s.station_id, s.m]);
      else expect(t!.beyond_2km, id).toBe(true);
      checked++;
    }
    expect(checked).toBe(Object.keys(station.complexes).length);
    expect(transit.from).toBe('complex_point');
    expect(transit.to).toBe('station_center');
  });
  it('결과 파일 = 같은 입력으로 다시 만든 글(build:station)', () => {
    const fc = read<{ features: { properties: { id: string; name: string; lines?: string[]; lon: number; lat: number } }[] }>('public/data/map/layers/stations.geojson');
    const stations = fc.features.map((f) => ({ id: f.properties.id, name: f.properties.name, lines: f.properties.lines ?? [], lon: f.properties.lon, lat: f.properties.lat }));
    const pts = read<{ points: Record<string, { lng: number; lat: number }> }>('public/data/gangnam/complex-points.json').points;
    const rows = transitRows(
      Object.entries(pts).map(([complexId, p]) => ({ complexId, lon: p.lng, lat: p.lat })),
      stations,
    );
    expect(rows).toEqual(transit.complexes);
  });
  it('문구에 금지어·"역세권"·"도보 n분" 단정 없음', () => {
    const all = Object.values(TRANSIT_COPY)
      .map((v) => (typeof v === 'function' ? (v as (n: never) => string)(1 as never) : v))
      .join(' ');
    expect(forbiddenIn(all)).toEqual([]);
    expect(all).not.toMatch(/역세권|도보 \d/);
  });
});

describe('P62 MCP facts_for_ai.transit', () => {
  let data: McpData;
  beforeAll(async () => {
    data = (await readLocalData(process.cwd(), '2026-11-28')) as McpData;
  }, 60_000);
  it('은마: 대치역·학여울역, 직선 m·걷는 분·method·기준점, 도구 설명 한 문장', () => {
    const f = (getComplex('kapt:A13583507', data) as { facts_for_ai: FactsForAiOut }).facts_for_ai;
    expect(f.transit).toMatchObject({ available: true, method: 'straight_line', from: 'complex_point', to: 'station_center', walk_m_per_min: 80, beyond_2km: false });
    expect(f.transit!.stations.map((s) => [s.name, s.m, s.min])).toEqual([
      ['대치', 362, 5],
      ['학여울', 465, 6],
    ]);
    expect(TRANSIT_COMPLEX_LINE).toContain('걷는 시간은 직선 거리 기준 어림이므로 실제 경로 시간으로 단정하지 마세요.');
    expect(TOOL_TEXT.get_complex.description).toContain(TRANSIT_COMPLEX_LINE);
    expect(mcpForbiddenIn(JSON.stringify(f.transit))).toEqual([]);
  });
  it('위치 없는 단지는 available false · no_location', () => {
    const f = (getComplex('kapt:A10023132', data) as { facts_for_ai: FactsForAiOut | null }).facts_for_ai;
    if (f) expect(f.transit).toMatchObject({ available: false, reason: 'no_location', stations: [] });
  });
});
