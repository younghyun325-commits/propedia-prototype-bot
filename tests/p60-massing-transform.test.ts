/**
 * P60 §3 그림 픽셀 → 경위도 변환: 알려진 변환으로 만든 점을 다시 풀면 같은 좌표(오차 0), 닮음 변환 기본,
 * 점 6개 이상 + affine 오차가 30% 넘게 작을 때만 affine, 그림 y는 아래로 커짐(뒤집기), 점 4개 미만이면 오류.
 */
import { describe, expect, it } from 'vitest';
import { AFFINE_GAIN, AFFINE_MIN_POINTS, fromLocal, localFrame, pxToLngLat, solveGeoref } from '../scripts/massing/transform';

const ORIGIN: [number, number] = [127.0634, 37.4985];
/** 시험용 변환: 1px = 0.2m, 30° 회전, 원점 = 그림 (500, 400) */
function knownPoint(px: [number, number], scaleX = 0.2, scaleY = 0.2): [number, number] {
  const f = localFrame([ORIGIN]);
  const x = (px[0] - 500) * scaleX;
  const y = -(px[1] - 400) * scaleY;
  const a = Math.PI / 6;
  return fromLocal(f, [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
}

describe('P60 변환', () => {
  it('닮음 변환: 알려진 점 → 좌표(오차 0, 새 점도 같은 자리)', () => {
    const pxs: [number, number][] = [[100, 100], [900, 120], [880, 700], [120, 680]];
    const g = solveGeoref(pxs.map((px) => ({ px, lnglat: knownPoint(px) })));
    expect(g.transform).toBe('similarity');
    expect(g.rms_m).toBeLessThan(0.05);
    const q = pxToLngLat(g, [500, 400]);
    expect(q[0]).toBeCloseTo(ORIGIN[0], 6);
    expect(q[1]).toBeCloseTo(ORIGIN[1], 6);
    const r = pxToLngLat(g, [640, 250]);
    const want = knownPoint([640, 250]);
    expect(r[0]).toBeCloseTo(want[0], 6);
    expect(r[1]).toBeCloseTo(want[1], 6);
  });
  it('그림 y는 아래로 커진다: 그림에서 아래쪽 점이 지도에서 남쪽', () => {
    const pts = [
      { px: [0, 0] as [number, number], lnglat: [127.0, 37.501] as [number, number] },
      { px: [100, 0] as [number, number], lnglat: [127.00113, 37.501] as [number, number] },
      { px: [100, 100] as [number, number], lnglat: [127.00113, 37.5001] as [number, number] },
      { px: [0, 100] as [number, number], lnglat: [127.0, 37.5001] as [number, number] },
    ];
    const g = solveGeoref(pts);
    expect(pxToLngLat(g, [50, 90])[1]).toBeLessThan(pxToLngLat(g, [50, 10])[1]);
  });
  it('가로·세로 축척이 다르면: 점 6개 이상일 때만 affine(오차가 30% 넘게 줄어서)', () => {
    const six: [number, number][] = [[100, 100], [900, 120], [880, 700], [120, 680], [500, 100], [500, 700]];
    const stretched = six.map((px) => ({ px, lnglat: knownPoint(px, 0.2, 0.3) }));
    const g6 = solveGeoref(stretched);
    expect(AFFINE_MIN_POINTS).toBe(6);
    expect(AFFINE_GAIN).toBe(0.3);
    expect(g6.transform).toBe('affine');
    expect(g6.rms_m).toBeLessThan(0.05);
    expect(g6.rms_similarity_m).toBeGreaterThan(1);
    const g4 = solveGeoref(stretched.slice(0, 4));
    expect(g4.transform).toBe('similarity');
    expect(g4.rms_m).toBeGreaterThan(1);
  });
  it('점마다 오차(m)를 남긴다, 점 4개 미만은 오류', () => {
    const pxs: [number, number][] = [[100, 100], [900, 120], [880, 700], [120, 680]];
    const pts = pxs.map((px) => ({ px, lnglat: knownPoint(px) }));
    pts[0] = { ...pts[0]!, lnglat: [pts[0]!.lnglat[0] + 0.0001, pts[0]!.lnglat[1]] };
    const g = solveGeoref(pts);
    expect(g.residuals_m).toHaveLength(4);
    expect(Math.max(...g.residuals_m)).toBeGreaterThan(3);
    expect(() => solveGeoref(pts.slice(0, 3))).toThrow('4개 이상');
  });
});
