/**
 * P41-B 은마 구역 도형: 서울특별시고시 제2025-655호 "정비구역 결정도" 그림을 따라 그린 모양(꼭짓점 9개, 중심 기준 미터)을
 * 연속지적도(대치동 316 필지)·GIS 건물 기준으로 옮기고 돌리기만 해서 넣었다(늘리기·줄이기 없음).
 * 확인: 유효·강남구 안 · 면적이 고시값과 2% 이내 · 숫자 6개와 검토 상태 그대로 · rights·traced_by 있음 · 모양(꼭짓점 수·변 길이)이 입력과 같고 회전 3° 이내.
 * 작은 파일만 읽는다(사업 파일·도형·강남구 경계 — 건물 파일·GIS 원본은 읽지 않음, p35-verify-steps).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { areaM2, polygonsOf, ringProblems, type Pos } from '../scripts/future/geo';
import { readGangnamBoundary } from '../scripts/future/io';
import { FutureProjectSchema } from '../scripts/future/schema';
import { checkGeometry } from '../scripts/future/validate';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const project = FutureProjectSchema.parse(parse(read('data-src/future/daechi-eunma.yaml')));
const geo = JSON.parse(read('data-src/future/geometry/daechi-eunma.geojson')) as unknown;
const built = JSON.parse(read('public/data/gangnam/future-projects.json')) as { projects: { id: string }[]; pending: { id: string }[] };

/** 작업 지시의 입력 모양(중심 기준 미터, x = 동쪽, y = 북쪽) */
const TRACED: Pos[] = [
  [124.9, 296.0], [-345.0, 104.3], [-189.3, -259.8], [-158.0, -290.7], [353.7, -99.4],
  [361.3, -79.9], [329.1, -5.9], [316.2, -1.1], [225.1, 147.9],
];
const GOSI_AREA = 243552.6;

/** 경위도 → 그 자리 기준 미터(WGS84 위도별 1도 길이, 500m 규모에서 오차 0.01% 미만) */
function toMeters(ring: Pos[]): Pos[] {
  const lat0 = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const phi = (lat0 * Math.PI) / 180;
  const mLat = 111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
  const mLon = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);
  return ring.map(([x, y]) => [x * mLon, y * mLat]);
}
const sides = (r: Pos[]) => r.map((p, i) => Math.hypot(r[(i + 1) % r.length]![0] - p[0], r[(i + 1) % r.length]![1] - p[1]));
const angles = (r: Pos[]) => r.map((p, i) => Math.atan2(r[(i + 1) % r.length]![1] - p[1], r[(i + 1) % r.length]![0] - p[0]));

const ring = (geo as { coordinates: Pos[][] }).coordinates[0]!;
const open = ring.slice(0, -1);

describe('P41-B 은마 구역 도형', () => {
  it('Polygon 하나, 자기 교차 없음, 강남구 안(future:build 검사와 같은 함수)', () => {
    expect((geo as { type: string }).type).toBe('Polygon');
    expect(ringProblems(ring)).toEqual([]);
    const errors: string[] = [];
    const gangnam = readGangnamBoundary(path.join(ROOT, 'public', 'data', 'map', 'base', 'gangnam.geojson'));
    expect(checkGeometry(geo, 'daechi-eunma', gangnam, errors)).not.toBeNull();
    expect(errors).toEqual([]);
  });
  it('좌표 소수 6자리 이하', () => {
    for (const [x, y] of ring) {
      expect(Math.round(x * 1e6) / 1e6).toBe(x);
      expect(Math.round(y * 1e6) / 1e6).toBe(y);
    }
  });
  it('면적이 고시 구역 면적 243,552.6㎡와 2% 이내', () => {
    const a = areaM2(polygonsOf(geo)!);
    expect(Math.abs(a - GOSI_AREA) / GOSI_AREA).toBeLessThan(0.02);
  });
  it('모양 = 입력: 꼭짓점 9개, 변 길이 차이 1m 이내(늘리기·줄이기 없음), 회전 ±3° 이내', () => {
    expect(open).toHaveLength(TRACED.length);
    const m = toMeters(open);
    const a = sides(m);
    const b = sides(TRACED);
    a.forEach((len, i) => expect(Math.abs(len - b[i]!)).toBeLessThan(1));
    const da = angles(m).map((t, i) => {
      let d = t - angles(TRACED)[i]!;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      return (d * 180) / Math.PI;
    });
    const mean = da.reduce((s, d) => s + d, 0) / da.length;
    expect(Math.abs(mean)).toBeLessThanOrEqual(3);
    // 모든 변이 같은 각도로 돌아감(모양을 고치지 않음) — 짧은 변은 반올림 영향이 커 0.5° 여유
    for (const d of da) expect(Math.abs(d - mean)).toBeLessThan(0.5);
  });
  it('rights 직접 작성 · traced_by(누가·언제) · 출처 s1(서울특별시고시 제2025-655호)', () => {
    expect(project.geometry).toEqual({
      file: 'geometry/daechi-eunma.geojson',
      source: 's1',
      rights: '직접 작성',
      traced_by: { by: '영현 위임(고시 결정도 그림 기준, Claude Code)', on: '2026-11-22' },
    });
    expect(project.sources.find((s) => s.id === 's1')?.gosi_ref).toBe('seoul-2025-655');
    expect(read('data-src/future/daechi-eunma.yaml')).toMatch(/정비구역 결정도 그림을 따라 그림\. 위치는 연속지적도/);
  });
  it('숫자 6개·검토 상태는 바꾸지 않음(영현님 검토 끝 2026-11-21)', () => {
    const e = project.envelope;
    expect(e.max_floors).toEqual({ value: 49, source: 's1', page: 10 });
    expect(e.height_m).toEqual({ value: 183.0, source: 's1', page: 10 });
    expect(e.far_percent).toEqual({ value: 331.94, source: 's1', page: 10 });
    expect(e.bcr_percent).toEqual({ value: 50, source: 's1', page: 10 });
    expect(e.households).toEqual({ value: 5893, source: 's1', page: 10, note: '건축위원회 심의에서 최종 결정' });
    expect(e.area_m2).toEqual({ value: 243552.6, source: 's1', page: 1 });
    expect(project.review).toEqual({ status: '검토 끝', by: '영현', on: '2026-11-21' });
    // P42 A-0: 철거 목록은 고시 8쪽(존치 0·철거 후 신축 31동) 근거로 35개를 채웠다(자세한 검사는 tests/p42-eunma-demolish)
    // P43 A-1(D90): 구역 안 작은 건물 13개를 더해 48개
    expect(project.demolish.length).toBe(48);
  });
  it('결과 파일: 은마가 그려지는 사업(자료 대기에서 빠짐)', () => {
    expect(built.projects.map((p) => p.id)).toContain('daechi-eunma');
    expect(built.pending.map((p) => p.id)).not.toContain('daechi-eunma');
  });
});
