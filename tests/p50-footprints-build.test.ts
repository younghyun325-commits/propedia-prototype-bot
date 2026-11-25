/**
 * P50 C-1 건물 윤곽 모으기(순수): 건물을 합치지 않고 그대로 모음(감싸는 외곽선 계산 없음), stale 제외, 좌표 자릿수·단순화, 멱등.
 */
import { describe, expect, it } from 'vitest';
import { AREA_GEOM, footprintFeatures, prepPolys, simplifyLonLatRing, type BuildingIn } from '../scripts/areas/compute';

const sq = (x: number, y: number, d = 0.0003) => ({ type: 'Polygon', coordinates: [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]] });
const B: BuildingIn[] = [
  { id: 'b2', complexId: 'kapt:A', geometry: sq(127.0, 37.5) },
  { id: 'b1', complexId: 'kapt:A', geometry: sq(127.001, 37.5) },
  { id: 'b3', complexId: 'kapt:B', geometry: sq(127.01, 37.51) },
  { id: 'b4', complexId: 'kapt:B', stale: true, geometry: sq(127.011, 37.51) },
  { id: 'b5', complexId: 'OF-x', geometry: sq(127.02, 37.52) },
];
const KINDS = [
  { complexId: 'kapt:A', assetType: 'apartment' as const },
  { complexId: 'kapt:B', assetType: 'apartment' as const },
  { complexId: 'OF-x', assetType: 'officetel' as const },
];

describe('P50 footprintFeatures', () => {
  it('단지 하나 = feature 하나, 건물 고리를 그대로 모은 MultiPolygon(건물 수 = 다각형 수)', () => {
    const f = footprintFeatures(B, KINDS);
    expect(f.map((x) => x.properties.id)).toEqual(['OF-x', 'kapt:A', 'kapt:B']);
    const a = f.find((x) => x.properties.id === 'kapt:A')!;
    expect(a.properties).toEqual({ id: 'kapt:A', kind: 'apt', buildings: 2 });
    expect(a.geometry.type).toBe('MultiPolygon');
    expect(a.geometry.coordinates).toHaveLength(2);
    // 새 꼭짓점 없음: 모든 좌표가 원래 건물 꼭짓점
    const orig = new Set(B.flatMap((b) => (b.geometry.coordinates as number[][][])[0]!.map((p) => p.join(','))));
    for (const poly of a.geometry.coordinates) for (const p of poly[0]!) expect(orig.has(p.join(','))).toBe(true);
    expect(f.find((x) => x.properties.id === 'OF-x')!.properties.kind).toBe('officetel');
  });
  it('철거 전 건물(stale)·대상 밖 단지는 뺀다', () => {
    const f = footprintFeatures([...B, { id: 'b9', complexId: 'kapt:Z', geometry: sq(1, 1) }], KINDS);
    expect(f.find((x) => x.properties.id === 'kapt:B')!.properties.buildings).toBe(1);
    expect(f.some((x) => x.properties.id === 'kapt:Z')).toBe(false);
  });
  it('좌표 소수 6자리(기본), 자릿수를 바꾸면 그만큼', () => {
    const p = prepPolys([[[[127.1234567891, 37.9876543219], [1, 1], [2, 2], [127.1234567891, 37.9876543219]]]]);
    expect(p[0]![0]![0]).toEqual([127.123457, 37.987654]);
    expect(prepPolys([[[[127.1234567891, 37.5], [127.1234567891, 37.5]]]], 0, 5)[0]![0]![0]).toEqual([127.12346, 37.5]);
    expect(AREA_GEOM.DECIMALS).toBe(6);
  });
  it('단순화는 원래 꼭짓점의 부분집합(허용 오차 0이면 그대로)', () => {
    const ring = [[127, 37.5], [127.00001, 37.5], [127.00002, 37.500000001], [127.0003, 37.5], [127.0003, 37.5003], [127, 37.5003], [127, 37.5]] as [number, number][];
    expect(simplifyLonLatRing(ring, 0)).toEqual(ring);
    const s = simplifyLonLatRing(ring, 2);
    expect(s.length).toBeLessThan(ring.length);
    for (const p of s) expect(ring.some((q) => Math.abs(q[0] - p[0]) < 1e-9 && Math.abs(q[1] - p[1]) < 1e-9)).toBe(true);
  });
  it('멱등: 입력 순서가 달라도 같은 결과(건물 id 순)', () => {
    expect(JSON.stringify(footprintFeatures([...B].reverse(), KINDS))).toBe(JSON.stringify(footprintFeatures(B, KINDS)));
  });
});
