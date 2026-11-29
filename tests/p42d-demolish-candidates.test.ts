/**
 * P42d A-2 철거 후보(D73 후속): 중심점이 아니라 실제 겹침 + 바닥 면적 중 구역 안 비율(inside_ratio)로 고른다.
 * - 겹치지 않는 건물은 후보에 없다(작은 건물의 중심이 틀려 들어가던 것)
 * - 구역 안 작은 건물(2~125㎡)도 후보에 있다
 * - inside_ratio 계산(표본 도형) · 50% 이상이면 철거 제안(suggest)
 * - 은마 사업 파일 demolish는 모두 새 후보의 철거 제안 안에 있다(P43 A-1에서 작은 건물 13개를 더해 48동).
 * 큰 건물 파일은 읽지 않는다(후보 파일·사업 파일만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { DEMOLISH_SUGGEST_RATIO, demolishCandidates, type ExistingBuilding } from '../scripts/future/build-core';
import { centroid, polygonsOf, polysIntersect, type Poly } from '../scripts/future/geo';
import { FutureProjectSchema } from '../scripts/future/schema';

const zone: Poly[] = polygonsOf({
  type: 'Polygon',
  coordinates: [[[127.056, 37.5], [127.057, 37.5], [127.057, 37.501], [127.056, 37.501], [127.056, 37.5]]],
})!;
const rect = (id: string, x0: number, y0: number, x1: number, y1: number): ExistingBuilding => ({
  id,
  bjd: '1168010600',
  h: null,
  floors: null,
  approved_year: null,
  complex_id: null,
  stale: false,
  polys: polygonsOf({ type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] })!,
});
// 약 1m(경도 0.0000113°, 위도 0.000009°) 단위
const M_X = 0.0000113;
const M_Y = 0.000009;

describe('P42d A-2 후보 고르기(표본 도형)', () => {
  it('겹치지 않는 건물은 없고, 구역 안 2㎡ 작은 건물은 있다', () => {
    const c = demolishCandidates(zone, [
      rect('tiny-in', 127.0565, 37.5005, 127.0565 + 1.4 * M_X, 37.5005 + 1.4 * M_Y), // 약 2㎡, 구역 안
      rect('near-out', 127.0571, 37.5005, 127.0571 + 5 * M_X, 37.5005 + 5 * M_Y), // 구역 오른쪽 밖(약 9m)
      rect('touch', 127.057, 37.5005, 127.0571, 37.5006), // 구역 경계에 변이 맞닿기만
    ]);
    expect(c.map((x) => x.id)).toEqual(['tiny-in']);
    expect(c[0]!.inside_ratio).toBe(1);
    expect(c[0]!.suggest).toBe(true);
  });
  it('inside_ratio = 바닥 면적 중 구역 안 비율(소수 셋째 자리), 20~80%면 경계, 50% 이상이면 제안', () => {
    const c = demolishCandidates(zone, [
      rect('quarter', 127.0569, 37.5005, 127.0573, 37.5006), // 가로 1/4만 안
      rect('three-q', 127.0567, 37.5005, 127.0571, 37.5006), // 3/4 안
      rect('all', 127.0562, 37.5002, 127.0564, 37.5004),
    ]);
    const by = new Map(c.map((x) => [x.id, x]));
    expect(by.get('quarter')!.inside_ratio).toBeCloseTo(0.25, 2);
    expect(by.get('three-q')!.inside_ratio).toBeCloseTo(0.75, 2);
    expect(by.get('all')!.inside_ratio).toBe(1);
    for (const x of c) expect(Math.round(x.inside_ratio * 1000) / 1000).toBe(x.inside_ratio);
    expect(by.get('quarter')!.boundary).toBe(true);
    expect(by.get('quarter')!.suggest).toBe(false);
    expect(by.get('three-q')!.suggest).toBe(true);
    expect(by.get('all')!.boundary).toBe(false);
    expect(DEMOLISH_SUGGEST_RATIO).toBe(0.5);
  });
  it('stale 건물은 겹쳐도 없다', () => {
    const b = { ...rect('old', 127.0562, 37.5002, 127.0564, 37.5004), stale: true };
    expect(demolishCandidates(zone, [b])).toEqual([]);
  });
  it('작은 건물 중심점이 경위도 큰 값에서도 건물 안에 있다(자릿수 상쇄를 고침)', () => {
    const b = rect('t', 127.05612345, 37.50012345, 127.05612345 + 1.4 * M_X, 37.50012345 + 1.4 * M_Y);
    const [cx, cy] = centroid(b.polys);
    expect(cx).toBeGreaterThan(127.05612345);
    expect(cx).toBeLessThan(127.05612345 + 1.4 * M_X);
    expect(cy).toBeGreaterThan(37.50012345);
    expect(cy).toBeLessThan(37.50012345 + 1.4 * M_Y);
  });
  it('polysIntersect: 엇갈림·안에 듦·맞닿음', () => {
    expect(polysIntersect(rect('a', 127.0569, 37.5005, 127.0573, 37.5006).polys, zone)).toBe(true);
    expect(polysIntersect(rect('b', 127.0571, 37.5005, 127.0572, 37.5006).polys, zone)).toBe(false);
  });
});

const ROOT = process.cwd();
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('P42d A-2 은마 후보 파일·사업 파일', () => {
  const y = FutureProjectSchema.parse(parse(read('data-src/future/daechi-eunma.yaml')));
  const cand = JSON.parse(read('data-src/future/daechi-eunma.demolish-candidates.json')) as {
    rule: string;
    candidates: { id: string; inside_ratio: number; suggest: boolean; boundary: boolean }[];
  };
  it('후보 파일: 모든 후보에 inside_ratio(0 < x ≤ 1), 겹침 0 후보 없음', () => {
    expect(cand.rule).toContain('inside_ratio');
    for (const c of cand.candidates) {
      expect(c.inside_ratio).toBeGreaterThan(0);
      expect(c.inside_ratio).toBeLessThanOrEqual(1);
      expect(c.suggest).toBe(c.inside_ratio >= 0.5);
    }
  });
  it('demolish는 모두 철거 제안(≥ 0.5) 안에 있다(P43 A-1: 35동 + 작은 건물 13개 = 48동)', () => {
    expect(y.demolish).toHaveLength(48); // 고정 의도: 사람이 옮긴 은마 철거 목록(D90) 회귀 값 — HARDCODED_COUNTS.md §6
    const sug = new Set(cand.candidates.filter((c) => c.suggest).map((c) => c.id));
    for (const id of y.demolish) expect(sug.has(id), id).toBe(true);
  });
  it('P43 A-1(D90): 철거 제안은 모두 사업 파일에 들어갔다(남은 제안 0), 모아타운·한양7차 demolish는 그대로(빈 목록)', () => {
    const extra = cand.candidates.filter((c) => c.suggest && !y.demolish.includes(c.id));
    expect(extra.length).toBe(0);
    for (const id of ['apgujeong-6-1-hanyang7', 'ilwon-daecheong-north-moatown'])
      expect(FutureProjectSchema.parse(parse(read(`data-src/future/${id}.yaml`))).demolish).toEqual([]);
  });
});
