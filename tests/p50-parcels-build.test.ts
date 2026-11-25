/**
 * P50 C-2 D148 필지 경계 검사(표본 필지·건물): ok · outside_buildings · too_large · shared, 제외 목록, 필지 합치지 않음, 실제 파일 모양·멱등.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { AREA_GEOM, checkParcels, sharedPnusOf } from '../scripts/areas/compute';
import { readExclude } from '../scripts/build-parcels';
import type { Poly } from '../scripts/future/geo';

const box = (x: number, y: number, d: number): Poly => [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]];
const parcel = (pnu: string, polys: Poly[]) => ({ pnu, polys });

describe('P50 checkParcels(D148)', () => {
  const bld = [[box(127.0002, 37.5002, 0.0004)]];
  it('ok: 건물이 필지 안, 면적 배수 20 이하', () => {
    const r = checkParcels({ complexId: 'a', pnus: ['1'], parcels: [parcel('1', [box(127, 37.5, 0.001)])], buildings: bld }, new Set());
    expect(r.check).toBe('ok');
    expect(r.insideRatio).toBeGreaterThanOrEqual(AREA_GEOM.PARCEL_MIN_BUILDING_INSIDE);
  });
  it('outside_buildings: 건물 면적 95% 미만이 필지 안', () => {
    const r = checkParcels({ complexId: 'a', pnus: ['1'], parcels: [parcel('1', [box(127.0004, 37.5, 0.001)])], buildings: bld }, new Set());
    expect(r.check).toBe('outside_buildings');
  });
  it('too_large: 필지 합이 건물 합의 20배 넘음(도로·공원 같은 큰 필지)', () => {
    const r = checkParcels({ complexId: 'a', pnus: ['1'], parcels: [parcel('1', [box(126.99, 37.49, 0.03)])], buildings: bld }, new Set());
    expect(r.check).toBe('too_large');
    expect(r.areaRatio).toBeGreaterThan(AREA_GEOM.PARCEL_MAX_AREA_RATIO);
  });
  it('shared: 같은 필지가 두 단지에 있으면 두 단지 모두', () => {
    const shared = sharedPnusOf([{ pnus: ['1', '2'] }, { pnus: ['2'] }, { pnus: ['3'] }]);
    expect([...shared]).toEqual(['2']);
    expect(checkParcels({ complexId: 'a', pnus: ['1', '2'], parcels: [parcel('1', [box(127, 37.5, 0.001)])], buildings: bld }, shared).check).toBe('shared');
  });
  it('건물 윤곽이 없으면 ①② 없이 ok(겹침 ③만)', () => {
    expect(checkParcels({ complexId: 'a', pnus: ['1'], parcels: [parcel('1', [box(126.99, 37.49, 0.03)])], buildings: [] }, new Set()).check).toBe('ok');
  });
  it('검사 상수: 95%·20배(표시용, 결과에 맞춰 고치지 않음)', () => {
    expect(AREA_GEOM.PARCEL_MIN_BUILDING_INSIDE).toBe(0.95);
    expect(AREA_GEOM.PARCEL_MAX_AREA_RATIO).toBe(20);
  });
});

describe('P50 제외 목록 읽기', () => {
  it('data-src/manual/parcel-exclude.yaml: 지금은 비어 있음(눈 대조 10곳 문제 없음), 형식 id·reason', () => {
    expect(readExclude()).toEqual([]);
  });
});

describe('P50 complex-parcels.json(실제 파일)', () => {
  const raw = fs.readFileSync(path.resolve(__dirname, '..', 'public', 'data', 'gangnam', 'complex-parcels.json'), 'utf8');
  const f = JSON.parse(raw) as {
    basis: string;
    source: { title: string; fetched_on: string | null; license: string };
    counts: Record<string, number>;
    features: { properties: { id: string; pnus: string[]; check: string }; geometry: { type: string; coordinates: unknown[] } }[];
  };
  it('출처(브이월드 연속지적도)·받은 날·이용 조건, 실행 시각 없음', () => {
    expect(f.basis).toBe('cadastral_parcels');
    expect(f.source.title).toContain('연속지적도');
    expect(f.source.fetched_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(f.source.license).toBeTruthy();
    expect(raw).not.toMatch(/generated_at/);
  });
  it('검사 분포 합 = 단지 수, 필지를 합치지 않음(다각형 수 ≥ 필지 수)', () => {
    const c = f.counts;
    expect(c.ok! + c.outside_buildings! + c.too_large! + c.shared!).toBe(f.features.length);
    for (const x of f.features) expect(x.geometry.coordinates.length).toBeGreaterThanOrEqual(x.properties.pnus.length);
  });
  it('개인정보 칸 없음(소유자 등), gzip 600KB 이하', () => {
    expect(raw).not.toMatch(/owner|소유|jiga|addr/);
    expect(zlib.gzipSync(raw, { level: 9 }).length).toBeLessThanOrEqual(600 * 1024);
  });
});
