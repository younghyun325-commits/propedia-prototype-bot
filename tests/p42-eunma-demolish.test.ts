/**
 * P42 A-0 은마 철거 건물(고시 seoul-2025-655 8쪽: 계 31동, 존치 0, 철거 후 신축 31동).
 * - demolish 건물마다 바닥 면적 50% 이상이 구역 안(철거 후보 파일의 겹친 비율 — 정밀 표본으로는 모두 100%), 고른 수 ≥ 31
 * - 근거 demolish_basis = { source: s1(gosi_ref seoul-2025-655), page: 8 }
 * - review 줄·숫자 6개·도형은 그대로(P41-B와 같음)
 * - 결과(future-projects.json)에 들어가고, 계획 보기 지도 bld-demolish(사람이 확인한 demolish만)에 나온다
 * 큰 건물 파일은 읽지 않는다(후보 파일·사업 파일·결과 파일만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { FutureProjectSchema } from '../scripts/future/schema';
import { demolishIds } from '../src/features/map/future/model';
import { dongFilters } from '../src/features/map/three/layers';
import type { FutureProjectsFile } from '../src/data/future';

const ROOT = process.cwd();
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const y = FutureProjectSchema.parse(parse(read('data-src/future/daechi-eunma.yaml')));
// P42d A-2: 겹친 비율 이름 overlap → inside_ratio(후보는 실제 겹침 + 구역 안 비율로 고른다)
const cand = JSON.parse(read('data-src/future/daechi-eunma.demolish-candidates.json')) as { candidates: { id: string; inside_ratio: number; complex_id: string | null }[] };
const out = JSON.parse(read('public/data/gangnam/future-projects.json')) as FutureProjectsFile;

describe('P42 A-0 은마 철거 건물', () => {
  it('고른 수 ≥ 31(고시 31동), 같은 건물 두 번 없음', () => {
    expect(y.demolish.length).toBeGreaterThanOrEqual(31);
    // P43 A-1(D90): 35동 + 구역 안 작은 건물 13개 = 48동(tests/p43-eunma-demolish-48)
    expect(y.demolish.length).toBe(48);
    expect(new Set(y.demolish).size).toBe(y.demolish.length);
  });
  it('모두 철거 후보 안에 있고, 바닥 면적 50% 이상이 구역 안', () => {
    const byId = new Map(cand.candidates.map((c) => [c.id, c]));
    for (const id of y.demolish) {
      const c = byId.get(id);
      expect(c, id).toBeTruthy();
      expect(c!.inside_ratio, id).toBeGreaterThanOrEqual(0.5);
    }
    // 경계에 걸쳐 1.6%만 안인 건물은 넣지 않았다
    expect(y.demolish).not.toContain('b2006206014404439305200000000');
    // 은마아파트(kapt:A13583507) 후보 28동은 모두 들어간다
    const eunma = cand.candidates.filter((c) => c.complex_id === 'kapt:A13583507').map((c) => c.id);
    expect(eunma.length).toBe(28);
    for (const id of eunma) expect(y.demolish).toContain(id);
  });
  it('건물 id는 b{A1} 규칙', () => {
    for (const id of y.demolish) expect(id).toMatch(/^b\d{28}$/);
  });
  it('근거 = s1(seoul-2025-655) 8쪽', () => {
    expect(y.demolish_basis).toEqual({ source: 's1', page: 8 });
    expect(y.sources.find((s) => s.id === 's1')!.gosi_ref).toBe('seoul-2025-655');
  });
  it('review·숫자 6개·도형은 P41-B 그대로', () => {
    expect(y.review).toEqual({ status: '검토 끝', by: '영현', on: '2026-11-21' });
    expect(y.envelope.max_floors!.value).toBe(49);
    expect(y.envelope.height_m!.value).toBe(183);
    expect(y.envelope.far_percent!.value).toBe(331.94);
    expect(y.envelope.bcr_percent!.value).toBe(50);
    expect(y.envelope.households!.value).toBe(5893);
    expect(y.envelope.area_m2!.value).toBe(243552.6);
    expect(y.geometry.file).toBe('geometry/daechi-eunma.geojson');
    const g = JSON.parse(read('data-src/future/geometry/daechi-eunma.geojson')) as { coordinates: number[][][] };
    expect(g.coordinates[0]!.length).toBe(10);
  });
  it('결과 파일에 들어가고 지도 bld-demolish 대상이다(지금 건물 레이어에서 뺌)', () => {
    const p = out.projects.find((x) => x.id === 'daechi-eunma')!;
    expect(p.demolish).toEqual([...y.demolish].sort());
    expect(p.demolish_basis).toEqual({ source: 's1', page: 8 });
    const ids = demolishIds(out.projects);
    for (const id of y.demolish) expect(ids).toContain(id);
    const f = JSON.stringify(dongFilters('1168010600', ids));
    expect(f).toContain(y.demolish[0]!);
  });
});
