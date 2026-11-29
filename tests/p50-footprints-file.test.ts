/**
 * P50 C-1 실제 파일 complex-footprints.json: 건물 이어진 단지 수 = 조사(699 = 아파트 598 + 오피스텔 101), gzip ≤ 400KB, 출처 칸, 모든 id가 신호등 대상, 실행 시각 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';

const G = path.resolve(__dirname, '..', 'public', 'data', 'gangnam');
const raw = fs.readFileSync(path.join(G, 'complex-footprints.json'), 'utf8');
const f = JSON.parse(raw) as {
  basis: string;
  source: { title: string; as_of: string };
  counts: { complexes: number; apt: number; officetel: number; buildings: number };
  features: { properties: { id: string; kind: string; buildings: number }; geometry: { type: string; coordinates: number[][][][] } }[];
};
const targets = new Set((JSON.parse(fs.readFileSync(path.join(G, 'complex-buildings.json'), 'utf8')) as { complexes: { complexId: string }[] }).complexes.map((c) => c.complexId));

describe('P50 complex-footprints.json', () => {
  it('건물 이어진 단지 699(아파트 598 · 오피스텔 101) — P50 조사 B-1과 같음', () => {
    expect(f.counts).toMatchObject({ complexes: 699, apt: 598, officetel: 101 });
    expect(f.features).toHaveLength(699); // 고정 의도: build:footprints 결과 회귀 값 — HARDCODED_COUNTS.md §6
    expect(f.counts.buildings).toBe(f.features.reduce((s, x) => s + x.properties.buildings, 0));
  });
  it('gzip 400KB 이하', () => {
    expect(zlib.gzipSync(raw, { level: 9 }).length).toBeLessThanOrEqual(400 * 1024);
  });
  it('출처 칸(GIS건물통합정보 이름·기준일), 실행 시각 없음', () => {
    expect(f.basis).toBe('building_footprints');
    expect(f.source.title).toContain('GIS건물통합정보');
    expect(f.source.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(raw).not.toMatch(/generated_at/);
  });
  it('모든 id가 신호등 대상, 도형은 MultiPolygon, 좌표 소수 6자리 이하', () => {
    for (const x of f.features) {
      expect(targets.has(x.properties.id), x.properties.id).toBe(true);
      expect(x.geometry.type).toBe('MultiPolygon');
      // 건물 하나가 여러 면이면 그만큼 늘어난다(합치지 않음)
      expect(x.geometry.coordinates.length).toBeGreaterThanOrEqual(x.properties.buildings);
    }
    expect(raw).not.toMatch(/\d\.\d{7,}/);
  });
});
