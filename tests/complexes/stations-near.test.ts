/**
 * A07b B-1 2km 안 역 목록: 같은 역 여러 노선 합치기 · 2km 이하 · 가까운 순 · 5곳 상한 · 점 없는 단지 null(사실 unknown) ·
 * 기존 가까운 역 사실(transit.station.* — 리스트 조건 station_near가 쓰는 값)은 새 입력을 넣어도 전 단지 그대로 · 결과 파일 = 사실 파일.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { mergeStations, stationsNear, buildStationsNear } from '../../scripts/complexes/build-stations-near';
import type { StationRow } from '../../scripts/commute/hub-coords';
import type { StationsNearFile } from '../../src/data/stationsNear';
import type { ComplexPointsFile } from '../../src/data/complexPoints';
import { buildComplexFacts } from '../../src/engine/facts/build';
import type { ComplexFactsFile } from '../../src/engine/facts/types';
import { readFactInputs } from '../../scripts/complexes/inputs';
import { toUrlId } from '../../src/domain/complexId';

const ROOT = path.resolve(__dirname, '..', '..');
const row = (id: string, name: string, line: string, lat: number, lon: number): StationRow => ({ id, name, line, lat, lon });
// 위도 1도 ≈ 111km → 0.001도 ≈ 111m
const P = { lat: 37.5, lng: 127.05 };
const ROWS: StationRow[] = [
  row('0222', '강남', '2호선', 37.501, 127.05),
  row('4307', '강남', '신분당선', 37.5011, 127.0501),
  row('0330', '양재(서초구청)', '3호선', 37.502, 127.05),
  row('4308', '양재', '신분당선', 37.5021, 127.0501),
  row('1', 'A', 'x', 37.503, 127.05),
  row('2', 'B', 'x', 37.504, 127.05),
  row('3', 'C', 'x', 37.505, 127.05),
  row('4', 'D', 'x', 37.506, 127.05),
  row('5', '먼역', 'x', 37.53, 127.05),
];

describe('A07b 역 합치기·고르기 규칙', () => {
  it('같은 이름(괄호 앞부분)은 역 하나 · 노선 목록 = 역사_ID 작은 순 · 대표 좌표 = 역사_ID가 가장 작은 행', () => {
    const m = mergeStations(ROWS);
    const gn = m.find((s) => s.name === '강남')!;
    expect(gn.lines).toEqual(['2호선', '신분당선']);
    expect(gn.lat).toBe(37.501);
    const yj = m.find((s) => s.name === '양재')!;
    expect(yj.lines).toEqual(['3호선', '신분당선']);
    expect(m.filter((s) => s.name.startsWith('양재'))).toHaveLength(1);
  });
  it('가까운 순 · 최대 6곳(DS5-3 D485) · 2km 밖 제외', () => {
    const near = stationsNear(P, mergeStations(ROWS));
    expect(near.map((s) => s.name)).toEqual(['강남', '양재', 'A', 'B', 'C', 'D']);
    expect(near.every((s, i) => i === 0 || near[i - 1]!.m <= s.m)).toBe(true);
    expect(near.some((s) => s.name === '먼역')).toBe(false);
  });
  it('점이 없는 단지는 null', () => {
    const pts = { basis: 'join_complexes', sources: [], counts: { map_origin: 0, gis_center: 1, none: 1 }, points: { 'kapt:A': { ...P, source: 'gis_center' } }, no_location: ['kapt:B'] } as unknown as ComplexPointsFile;
    const f = buildStationsNear(ROWS, pts, ['kapt:A', 'kapt:B'], { title: 't', dataset_id: 'd', url: 'u', license: 'l', file: 'f', sha256: 's', fetched_on: '2026-12-01' });
    expect(f.complexes['kapt:B']).toBeNull();
    expect(f.complexes['kapt:A']).toHaveLength(6);
  });
});

describe('A07b 실제 자료', () => {
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'stations-near.json'), 'utf8')) as StationsNearFile;
  it('단지마다 0~6곳, 가까운 순, 2km 이하', () => {
    for (const v of Object.values(file.complexes)) {
      if (v === null) continue;
      expect(v.length).toBeLessThanOrEqual(6);
      for (let i = 0; i < v.length; i++) {
        expect(v[i]!.m).toBeLessThanOrEqual(2000);
        if (i) expect(v[i - 1]!.m).toBeLessThanOrEqual(v[i]!.m);
      }
    }
  });
  it('기존 가까운 역 사실(station_near가 쓰는 값)은 새 입력과 상관없이 전 단지 같음 · 새 사실은 결과 파일 그대로', async () => {
    const { inputs } = await readFactInputs(ROOT);
    const ids = [...inputs.complexes.complexes.map((c) => c.complex_id), ...(inputs.officetels?.complexes ?? []).map((o) => o.officetel_id)];
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const a = buildComplexFacts(id, inputs)!;
      const b = buildComplexFacts(id, { ...inputs, stationsNear: null })!;
      const old = (f: ComplexFactsFile) => f.facts.filter((x) => x.id.startsWith('transit.station.'));
      expect(old(a)).toEqual(old(b));
      const near = a.facts.find((x) => x.id === 'transit.stations.r2km')!;
      const want = file.complexes[id] ?? null;
      expect(near.value).toEqual(want);
      expect(near.status).toBe(want === null ? 'unknown' : 'ok');
      expect(a.facts.find((x) => x.id === 'transit.stations.r2km.count')!.value).toBe(want === null ? null : want.length);
      // 단지별 사실 파일에 들어 있음
      const disk = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts', `${toUrlId(id)}.json`), 'utf8')) as ComplexFactsFile;
      expect(disk.facts.find((x) => x.id === 'transit.stations.r2km')?.value).toEqual(want);
    }
  }, 120_000);
  it('단지 마스터에는 넣지 않는다(/list 크기)', () => {
    const txt = fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8');
    expect(txt.includes('r2km')).toBe(false);
  });
});
