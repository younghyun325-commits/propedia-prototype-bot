/**
 * DS5-4 P0-1(D490) 위치 점 채우기 — 검사 세 가지(구 경계 200m·같은 필지 다른 자료 점 100m·다른 단지 점 10m 겹침)와 결과 파일.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Polygon } from 'geojson';
import { fillPoints, parcelCenter, FILL_RULE, inPolygon, polysOf, distToAreaM } from '../../scripts/points/fill';
import { ComplexPointsFilledSchema, withFilledPoints } from '../../src/data/complexPointsFilled';
import { ComplexPointsFileSchema } from '../../src/data/complexPoints';
import { haversineM } from '../../src/engine/geoDistance';

const ROOT = path.resolve(__dirname, '../..');
const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;

// 강남구 대신 쓰는 작은 상자(127.00~127.02, 37.50~37.52)
const GU: Polygon = { type: 'Polygon', coordinates: [[[127.0, 37.5], [127.02, 37.5], [127.02, 37.52], [127.0, 37.52], [127.0, 37.5]]] };
const sq = (x: number, y: number, d = 0.0005): Polygon => ({ type: 'Polygon', coordinates: [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]] });
const src = { title: 't', file: 'f', fetched_on: '2026-12-03' };
const parcels = (list: { id: string; g: Polygon; pnus?: string[] }[]) => new Map(list.map((p) => [p.id, { id: p.id, pnus: p.pnus ?? [`P${p.id}`], geometry: p.g }]));

describe('DS5-4 P0-1 fillPoints 규칙', () => {
  it('경계 안 필지는 채우고, 경계에서 200m 넘게 떨어지면 거절', () => {
    const r = fillPoints({ targets: ['a', 'b'], parcels: parcels([{ id: 'a', g: sq(127.01, 37.51) }, { id: 'b', g: sq(127.05, 37.51) }]), existing: {}, gu: [GU], others: [], source: src });
    expect(Object.keys(r.points)).toEqual(['a']);
    expect(r.rejected).toEqual([expect.objectContaining({ id: 'b', reason: 'outside_gu' })]);
    expect(FILL_RULE.guMarginM).toBe(200);
  });
  it('경계 밖이어도 200m 안이면 채움', () => {
    // 경계(127.02)에서 동쪽으로 약 100m
    const r = fillPoints({ targets: ['a'], parcels: parcels([{ id: 'a', g: sq(127.0209, 37.51, 0.0002) }]), existing: {}, gu: [GU], others: [], source: src });
    expect(Object.keys(r.points)).toEqual(['a']);
  });
  it('같은 필지의 다른 자료 점과 100m 넘게 다르면 거절, 100m 안이면 채움', () => {
    const far = fillPoints({ targets: ['a'], parcels: parcels([{ id: 'a', g: sq(127.01, 37.51) }]), existing: {}, gu: [GU], others: [{ kind: 'broker', pnu: 'Pa', lng: 127.012, lat: 37.51 }], source: src });
    expect(far.rejected[0]).toEqual(expect.objectContaining({ reason: 'far_from_other_source' }));
    const near = fillPoints({ targets: ['a'], parcels: parcels([{ id: 'a', g: sq(127.01, 37.51) }]), existing: {}, gu: [GU], others: [{ kind: 'gis', pnu: 'Pa', lng: 127.0103, lat: 37.5103 }], source: src });
    expect(Object.keys(near.points)).toEqual(['a']);
  });
  it('다른 단지 점과 10m 안이면 겹침으로 거절(이번에 채우던 두 단지가 겹치면 둘 다)', () => {
    const c = parcelCenter(sq(127.01, 37.51))!;
    const r1 = fillPoints({ targets: ['a'], parcels: parcels([{ id: 'a', g: sq(127.01, 37.51) }]), existing: { x: { lng: c.lng, lat: c.lat } }, gu: [GU], others: [], source: src });
    expect(r1.rejected[0]).toEqual(expect.objectContaining({ reason: 'overlaps_other_complex' }));
    const r2 = fillPoints({ targets: ['a', 'b'], parcels: parcels([{ id: 'a', g: sq(127.01, 37.51) }, { id: 'b', g: sq(127.01, 37.51) }]), existing: {}, gu: [GU], others: [], source: src });
    expect(Object.keys(r2.points)).toEqual([]);
    expect(r2.rejected.map((x) => x.reason)).toEqual(['overlaps_other_complex', 'overlaps_other_complex']);
  });
  it('필지가 없으면 no_parcel', () => {
    const r = fillPoints({ targets: ['z'], parcels: parcels([]), existing: {}, gu: [GU], others: [], source: src });
    expect(r.rejected).toEqual([expect.objectContaining({ id: 'z', reason: 'no_parcel' })]);
  });
  it('ㄷ자 필지(면적 중심이 도형 밖)는 도형 안 격자점', () => {
    const u: Polygon = { type: 'Polygon', coordinates: [[[127.01, 37.51], [127.013, 37.51], [127.013, 37.513], [127.012, 37.513], [127.012, 37.511], [127.011, 37.511], [127.011, 37.513], [127.01, 37.513], [127.01, 37.51]]] };
    const c = parcelCenter(u)!;
    expect(c.how).toBe('inside_grid');
    expect(polysOf(u).some((pl) => inPolygon([c.lng, c.lat], pl))).toBe(true);
  });
});

describe('DS5-4 P0-1 결과 파일', () => {
  const f = ComplexPointsFilledSchema.parse(read('public/data/gangnam/complex-points-filled.json'));
  const base = ComplexPointsFileSchema.parse(read('public/data/gangnam/complex-points.json'));
  const gu = read<{ features: { geometry: Polygon }[] }>('public/data/map/base/gangnam.geojson').features.map((x) => x.geometry);
  // DS8(D521): complex-points.json에 채운 점이 합쳐져 대상(지도 점이 없던 단지) = 채운 점 출처 area_center + 아직 위치 없음
  it('대상 = 지도 점이 없던 단지 전부, 채움 + 못 채움 = 대상', () => {
    const areaIds = Object.entries(base.points).filter(([, p]) => p.source === 'area_center').map(([id]) => id);
    expect(f.counts.targets).toBe(areaIds.length + base.no_location.length);
    expect(f.counts.filled + f.counts.rejected).toBe(f.counts.targets);
    expect(Object.keys(f.points).sort()).toEqual(areaIds.sort());
    expect(f.rejected.map((r) => r.id).sort()).toEqual([...base.no_location].sort());
  });
  it('채운 점은 모두 강남구 경계 200m 안 · 다른 단지 점과 10m 넘게 떨어짐', () => {
    const all = { ...base.points, ...f.points };
    for (const [id, p] of Object.entries(f.points)) {
      expect(distToAreaM([p.lng, p.lat], gu), id).toBeLessThanOrEqual(FILL_RULE.guMarginM);
      for (const [oid, o] of Object.entries(all)) if (oid !== id) expect(haversineM(p.lng, p.lat, o.lng, o.lat), `${id}↔${oid}`).toBeGreaterThan(FILL_RULE.overlapM);
    }
  });
  it('DS8(D521): 점 파일(complex-points.json — MCP·신호등·새 화면)에 채운 점이 합쳐져 있고, 다시 합쳐도 같다', () => {
    for (const [id, p] of Object.entries(f.points)) expect(base.points[id], id).toEqual({ lng: p.lng, lat: p.lat, source: 'area_center' });
    const merged = withFilledPoints(base, f);
    expect(merged.points).toEqual(base.points);
    expect(merged.no_location.length).toBe(f.counts.rejected);
  });
});
