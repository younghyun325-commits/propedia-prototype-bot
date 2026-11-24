/**
 * P47 A-1 실제 public/data/gangnam/complex-station.json: 신호등 대상 단지 중 위치 있는 단지 모두, 거리 ≥ 0, 출처·기준일, gzip 크기 한도.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ComplexStationFileSchema } from '../src/data/station';
import { loadComplexPoints } from '../scripts/lib/complexPoints';

const FILE = path.join(process.cwd(), 'public', 'data', 'gangnam', 'complex-station.json');
const raw = fs.readFileSync(FILE, 'utf8');
const file = ComplexStationFileSchema.parse(JSON.parse(raw));

describe('P47 complex-station.json', () => {
  it('위치 있는 단지(S13 지도와 같은 위치) 모두 있고, 위치 없는 단지는 없다', () => {
    const { points, noLocation } = loadComplexPoints(process.cwd());
    for (const p of points) expect(file.complexes[p.complexId], p.complexId).toBeDefined();
    for (const n of noLocation) expect(file.complexes[n.complexId], n.complexId).toBeUndefined();
    expect(Object.keys(file.complexes).length).toBe(points.length);
  });
  it('거리 > 0, 역 이름 있음', () => {
    for (const r of Object.values(file.complexes)) {
      expect(r.m).toBeGreaterThan(0);
      expect(r.name.length).toBeGreaterThan(0);
    }
  });
  it('출처·기준일·직선거리·역 대표점 기록', () => {
    expect(file.basis).toBe('straight_line');
    expect(file.point).toBe('station_center');
    expect(file.source.title.length).toBeGreaterThan(0);
    expect(file.source.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(file.station_count).toBeGreaterThan(0);
  });
  it('gzip 10KB 이하(첫 화면 자료와 같이 받는다 — 넘으면 지연 받기로 바꿔야 함), 실행 시각 칸 없음', () => {
    expect(zlib.gzipSync(Buffer.from(raw), { level: 9 }).length).toBeLessThanOrEqual(10_000);
    expect(raw).not.toMatch(/generated_at/);
  });
});
