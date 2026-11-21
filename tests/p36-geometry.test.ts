// P36 B-1 구역 도형 검사: 자기 교차·강남구 밖 → 실패, 면적 10% 넘게 다름 → 경고
import { describe, expect, it } from 'vitest';
import { areaM2, overlapRatio, polygonsOf, ringProblems, type Poly } from '../scripts/future/geo';
import { validateFuture } from '../scripts/future/validate';
import { fixtureInput } from './helpers/futureFixture';

const withGeometry = (geo: unknown) =>
  validateFuture(fixtureInput({ readGeometry: (rel) => (rel === 'geometry/fixture-sample.geojson' ? geo : fixtureInput().readGeometry(rel)) }));
const square = (x0: number, y0: number, x1: number, y1: number) => ({
  type: 'Polygon',
  coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]],
});

describe('P36 구역 도형', () => {
  it('자기 교차(나비 모양) → 실패', () => {
    const bow = { type: 'Polygon', coordinates: [[[127.056, 37.5], [127.0571, 37.5009], [127.0571, 37.5], [127.056, 37.5009], [127.056, 37.5]]] };
    expect(ringProblems(bow.coordinates[0])).toEqual(['자기 교차가 있어요(변이 서로 엇갈림)']);
    expect(withGeometry(bow).errors.join('\n')).toMatch(/유효하지 않은 도형 — 자기 교차/);
  });
  it('닫히지 않은 고리 → 실패', () => {
    expect(ringProblems([[0, 0], [1, 0], [1, 1], [0, 1]])).toEqual(['고리가 닫히지 않았어요(첫 점 ≠ 끝 점)']);
  });
  it('강남구 밖(서초구 쪽) → 실패', () => {
    expect(withGeometry(square(127.0, 37.48, 127.001, 37.481)).errors.join('\n')).toMatch(/강남구 경계 밖이에요/);
  });
  it('면이 아닌 도형·파일 없음 → 실패', () => {
    expect(withGeometry({ type: 'Point', coordinates: [127.056, 37.5] }).errors.join('\n')).toMatch(/면\(Polygon·MultiPolygon\) 도형이 아니에요/);
    expect(withGeometry(undefined).errors.join('\n')).toMatch(/도형 파일이 없어요/);
  });
  it('도형 면적과 고시 면적이 10% 넘게 다르면 경고(실패 아님)', () => {
    const r = withGeometry(square(127.056, 37.5, 127.0582, 37.5009)); // 약 2배
    expect(r.errors).toEqual([]);
    expect(r.warnings.join('\n')).toMatch(/고시 구역 면적 9,800㎡와 \d+% 달라요/);
    expect(validateFuture(fixtureInput()).warnings.join('\n')).not.toMatch(/고시 구역 면적/);
  });
  it('면적·겹친 비율 계산', () => {
    const z = polygonsOf(square(127.056, 37.5, 127.0571, 37.5009))!;
    expect(areaM2(z)).toBeGreaterThan(9600);
    expect(areaM2(z)).toBeLessThan(9850);
    const half: Poly[] = polygonsOf(square(127.0565, 37.5004, 127.0577, 37.5006))!; // 절반쯤 걸침
    const r = overlapRatio(half, z);
    expect(r).toBeGreaterThan(0.4);
    expect(r).toBeLessThan(0.6);
  });
});
