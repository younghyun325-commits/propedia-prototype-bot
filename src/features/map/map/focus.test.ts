import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import {
  FOCUS,
  buildFocusMask,
  distanceToBoundaryM,
  dongFilter,
  focusPoints,
  maxBoundsFor,
  pointFocus,
  pointInFeature,
  tagBjd,
  type Area,
  type DongProps,
} from './focus';

const sq = (x0: number, y0: number, x1: number, y1: number) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
  [x0, y0],
];
const dong = (code: string, geometry: Area): Feature<Area, DongProps> => ({
  type: 'Feature',
  properties: { bjd_code: code, name: code },
  geometry,
});
// A: 단일 폴리곤, B: MultiPolygon(조각 둘), C: 가운데 구멍 있는 동
const A = dong('A', { type: 'Polygon', coordinates: [sq(127.0, 37.5, 127.01, 37.51)] });
const B = dong('B', {
  type: 'MultiPolygon',
  coordinates: [[sq(127.02, 37.5, 127.03, 37.51)], [sq(127.04, 37.5, 127.05, 37.51)]],
});
const C = dong('C', {
  type: 'Polygon',
  coordinates: [sq(127.06, 37.5, 127.08, 37.52), sq(127.065, 37.505, 127.075, 37.515)],
});
const FC: FeatureCollection<Area, DongProps> = { type: 'FeatureCollection', features: [A, B, C] };

describe('buildFocusMask', () => {
  it('단일 폴리곤: 바깥 사각형 + 동 외곽 고리 하나를 구멍으로', () => {
    const m = buildFocusMask(FC, 'A')!;
    expect(m.geometry.type).toBe('MultiPolygon');
    expect(m.geometry.coordinates).toHaveLength(1);
    const [outer, hole] = m.geometry.coordinates[0]!;
    // 바깥 사각형은 구 bbox(127.0~127.08)보다 5km 넓다
    expect(outer![0]![0]).toBeLessThan(127.0 - 0.05);
    expect(outer![2]![0]).toBeGreaterThan(127.08 + 0.05);
    expect(hole).toHaveLength(5);
    // 감는 방향을 뒤집었다
    expect(hole![1]).toEqual([127.0, 37.51]);
  });
  it('MultiPolygon: 조각마다 구멍', () => {
    const m = buildFocusMask(FC, 'B')!;
    expect(m.geometry.coordinates[0]).toHaveLength(3);
  });
  it('구멍 있는 동: 동 안의 구멍은 다시 덮는다', () => {
    const m = buildFocusMask(FC, 'C')!;
    expect(m.geometry.coordinates).toHaveLength(2);
    expect(m.geometry.coordinates[1]![0]).toHaveLength(5);
  });
  it('없는 동은 null', () => {
    expect(buildFocusMask(FC, 'Z')).toBeNull();
  });
});

describe('pointInFeature·pointFocus', () => {
  it('안·밖·구멍', () => {
    expect(pointInFeature([127.005, 37.505], A)).toBe(true);
    expect(pointInFeature([127.015, 37.505], A)).toBe(false);
    expect(pointInFeature([127.045, 37.505], B)).toBe(true);
    expect(pointInFeature([127.035, 37.505], B)).toBe(false);
    expect(pointInFeature([127.07, 37.51], C)).toBe(false); // 구멍 안
    expect(pointInFeature([127.062, 37.51], C)).toBe(true);
  });
  it('경계 100m 안은 near, 그 밖은 out', () => {
    // 경도 0.001° ≈ 88m(위도 37.5)
    expect(distanceToBoundaryM([127.011, 37.505], A)).toBeGreaterThan(80);
    expect(distanceToBoundaryM([127.011, 37.505], A)).toBeLessThan(100);
    expect(pointFocus([127.011, 37.505], A)).toBe('near');
    expect(pointFocus([127.0125, 37.505], A)).toBe('out');
    expect(pointFocus([127.005, 37.505], A)).toBe('in');
  });
  it('focusPoints: out은 빼고 focus 속성을 붙인다', () => {
    const pts: FeatureCollection<Point, { id: string }> = {
      type: 'FeatureCollection',
      features: [
        [127.005, 37.505, 'in'],
        [127.011, 37.505, 'near'],
        [127.03, 37.505, 'out'],
      ].map(([x, y, id]) => ({
        type: 'Feature',
        properties: { id: String(id) },
        geometry: { type: 'Point', coordinates: [Number(x), Number(y)] },
      })),
    };
    const r = focusPoints(pts, A);
    expect(r.features.map((f) => [f.properties.id, f.properties.focus])).toEqual([
      ['in', 'in'],
      ['near', 'near'],
    ]);
    expect(FOCUS.nearOpacity).toBe(0.4);
  });
});

describe('동 필터·tagBjd·maxBounds', () => {
  it('다른 동의 bjd_code 도형은 필터를 통과하지 않는다', () => {
    const f = dongFilter('A')!;
    expect(f).toEqual(['==', ['get', 'bjd_code'], 'A']);
    const evalF = (p: { bjd_code: string | null }) => p.bjd_code === (f[2] as string);
    expect([{ bjd_code: 'A' }, { bjd_code: 'B' }, { bjd_code: null }].map(evalF)).toEqual([true, false, false]);
    expect(dongFilter(null)).toBeNull();
  });
  it('bjd_code가 없으면 대표점이 든 동, pnu가 있으면 앞 10자리', () => {
    const fc: FeatureCollection<Polygon | MultiPolygon, { id: string; pnu?: string | null }> = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { id: 'x' }, geometry: { type: 'Polygon', coordinates: [sq(127.001, 37.501, 127.002, 37.502)] } },
        { type: 'Feature', properties: { id: 'y', pnu: '1168010500105280000' }, geometry: { type: 'Polygon', coordinates: [sq(127.041, 37.501, 127.042, 37.502)] } },
        { type: 'Feature', properties: { id: 'z' }, geometry: { type: 'Polygon', coordinates: [sq(128, 38, 128.1, 38.1)] } },
      ],
    };
    expect(tagBjd(fc, FC).features.map((f) => f.properties.bjd_code)).toEqual(['A', '1168010500', null]);
  });
  it('maxBounds = 동 bbox + 500m', () => {
    const b = maxBoundsFor(FC, 'A')!;
    expect(b[0][0]).toBeCloseTo(127.0 - 500 / (111_320 * Math.cos((37.505 * Math.PI) / 180)), 6);
    expect(b[1][1]).toBeCloseTo(37.51 + 500 / 111_320, 6);
    expect(maxBoundsFor(FC, 'Z')).toBeNull();
  });
  it('실제 법정동 14개 모두 덮개를 만들 수 있다', () => {
    const fc = JSON.parse(
      readFileSync(path.join(process.cwd(), 'public', 'data', 'map', 'base', 'bjd.geojson'), 'utf8'),
    ) as FeatureCollection<Area, DongProps>;
    expect(fc.features).toHaveLength(14);
    for (const f of fc.features) expect(buildFocusMask(fc, f.properties.bjd_code!)).not.toBeNull();
  });
});
