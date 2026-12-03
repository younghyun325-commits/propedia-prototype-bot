/**
 * P43 A-1(D90) 은마 철거 48동: P42 35동 + 구역 안 작은 건물 13개(고시 seoul-2025-655 8쪽 "존치 0동").
 * - 13개 모두 inside_ratio ≥ 0.97(대치동 1020-1번지 1개 포함), 근거 칸은 그대로 8쪽
 * - 13개는 높이·층수 자료가 없어 3D 계획 보기 bld-demolish에서 바닥 도형(높이 0)으로만 — 높이를 지어내지 않는다
 * - review 줄·숫자 6개·도형 파일은 바뀌지 않는다. 모아타운 demolish는 비운 채로.
 * 큰 건물 파일은 읽지 않는다(후보 파일·사업 파일·결과 파일만).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { FutureProjectSchema } from '../scripts/future/schema';
import { demolishLayer } from '../src/features/map/three/layers';
import { demolishIds } from '../src/features/map/future/model';
import type { FutureProjectsFile } from '../src/data/future';

const ROOT = process.cwd();
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const y = FutureProjectSchema.parse(parse(read('data-src/future/daechi-eunma.yaml')));
const cand = JSON.parse(read('data-src/future/daechi-eunma.demolish-candidates.json')) as {
  candidates: { id: string; inside_ratio: number; h: number | null; floors: number | null; complex_id: string | null; suggest: boolean }[];
};
const out = JSON.parse(read('public/data/gangnam/future-projects.json')) as FutureProjectsFile;

/** P42에서 넣은 35동 밖의 13개(바닥 도형만, 높이 자료 없음) */
const SMALL13 = [
  'b0000205367604440190700000000', // 대치동 1020-1번지
  'b0000205496454440707900000000',
  'b0000205520934437562100000000',
  'b0000205545694437414600000000',
  'b0000205575384436353200000000',
  'b0000205614044437114300000000',
  'b0000205652624436637000000000',
  'b0000205655064436657800000000',
  'b0000205869464439543300000000',
  'b0000205924854437657300000000',
  'b0000205925474439766100000000',
  'b0000205949794439224400000000',
  'b0000205951994440201000000000',
];

/** 이 함수로 MapLibre 식 ['coalesce', ['get', 'h'], 0]을 계산한다(레이어 식이 바뀌면 실패) */
function evalHeight(expr: unknown, props: Record<string, unknown>): number {
  const e = expr as unknown[];
  if (e[0] === 'coalesce') {
    for (const x of e.slice(1)) {
      const v = Array.isArray(x) && x[0] === 'get' ? props[x[1] as string] : x;
      if (v !== undefined && v !== null) return v as number;
    }
  }
  throw new Error(`알 수 없는 높이 식 ${JSON.stringify(expr)}`);
}

describe('P43 A-1 은마 철거 48동', () => {
  it('48동, 같은 건물 두 번 없음, 13개 모두 들어감', () => {
    expect(y.demolish).toHaveLength(48); // 고정 의도: 사람이 옮긴 은마 철거 목록(D90) 회귀 값 — HARDCODED_COUNTS.md §6
    expect(new Set(y.demolish).size).toBe(48);
    for (const id of SMALL13) expect(y.demolish, id).toContain(id);
  });
  it('13개는 모두 구역 안 비율 ≥ 0.97, 높이·층수 자료 없음', () => {
    const byId = new Map(cand.candidates.map((c) => [c.id, c]));
    for (const id of SMALL13) {
      const c = byId.get(id)!;
      expect(c, id).toBeTruthy();
      expect(c.inside_ratio, id).toBeGreaterThanOrEqual(0.97);
      expect(c.h, id).toBeNull();
      expect(c.floors, id).toBeNull();
    }
  });
  it('근거 칸은 그대로 고시 8쪽', () => {
    expect(y.demolish_basis).toEqual({ source: 's1', page: 8 });
    expect(out.projects.find((p) => p.id === 'daechi-eunma')!.demolish_basis).toEqual({ source: 's1', page: 8 });
  });
  it('높이 없는 건물은 bld-demolish에서 높이 0(바닥 도형만), 높이 있는 건물은 그 높이', () => {
    const layer = demolishLayer(y.demolish) as unknown as { paint: Record<string, unknown> };
    const hExpr = layer.paint['fill-extrusion-height'];
    expect(evalHeight(hExpr, { id: SMALL13[0] })).toBe(0);
    expect(evalHeight(hExpr, { id: 'x', h: 12.5 })).toBe(12.5);
    expect(layer.paint['fill-extrusion-base']).toBe(0);
  });
  it('결과 파일·지도 철거 목록에 48동', () => {
    const p = out.projects.find((x) => x.id === 'daechi-eunma')!;
    expect(p.demolish).toEqual([...y.demolish].sort());
    const ids = demolishIds(out.projects);
    for (const id of SMALL13) expect(ids).toContain(id);
  });
  it('review·숫자 6개·도형 파일·모아타운 demolish는 그대로', () => {
    expect(y.review).toEqual({ status: '검토 끝', by: '영현', on: '2026-11-21' });
    const e = y.envelope;
    expect(e.max_floors).toEqual({ value: 49, source: 's1', page: 10 });
    expect(e.height_m).toEqual({ value: 183.0, source: 's1', page: 10 });
    expect(e.far_percent).toEqual({ value: 331.94, source: 's1', page: 10 });
    expect(e.bcr_percent).toEqual({ value: 50, source: 's1', page: 10 });
    expect(e.households).toEqual({ value: 5893, source: 's1', page: 10, note: '건축위원회 심의에서 최종 결정' });
    expect(e.area_m2).toEqual({ value: 243552.6, source: 's1', page: 1 });
    const geo = read('data-src/future/geometry/daechi-eunma.geojson').replace(/\r\n/g, '\n');
    expect(crypto.createHash('sha256').update(geo).digest('hex')).toBe('18ca116a9f685158ba1700ebb4ae74066448c69edcee8a6a70faa319459973ec');
    expect(FutureProjectSchema.parse(parse(read('data-src/future/ilwon-daecheong-north-moatown.yaml'))).demolish).toEqual([]);
  });
});
