/**
 * P63-0 §5-4 자료에서 개수를 읽게 고친 검사(tests/helpers/dataCounts.ts)가
 *  (가) 자료를 바꿔도(사업·단지를 더해도) 따라가 통과하고
 *  (나) 일부러 틀리게 한 시험 자료(결과가 자료와 어긋남)·옛 고정 숫자로는 실패하는지.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { drawableProjects } from '../src/features/map/future/model';
import { drawnProjectIds, insideZoneCount } from './helpers/dataCounts';

const real = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8'));
const points = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'gangnam', 'complex-points.json'), 'utf8'));
const square = (lng: number, lat: number, d = 0.001) => [[[[lng - d, lat - d], [lng + d, lat - d], [lng + d, lat + d], [lng - d, lat + d], [lng - d, lat - d]]]];

describe('P63-0 하드코딩 숫자 고친 검사', () => {
  it('(가) 사업을 하나 더한 시험 자료 — 기대값이 따라와 통과', () => {
    const more = { ...real, projects: [...real.projects, { ...real.projects[0], id: 'zz-test', rights_hold: false }] };
    expect(drawableProjects(more).map((p: { id: string }) => p.id)).toEqual(drawnProjectIds(more));
    expect(drawnProjectIds(more).length).toBe(drawnProjectIds(real).length + 1);
  });
  it('(가) 단지 점을 둔 새 구역을 더하면 구역 안 단지 수가 하나 는다', () => {
    const [id, p] = Object.entries(points.points as Record<string, { lng: number; lat: number }>).find(([, q]) => insideZoneCount({ points: { x: q } }, real) === 0)!;
    const withZone = { ...real, projects: [...real.projects, { id: 'zz', zone: square(p.lng, p.lat) }] };
    expect(insideZoneCount({ points: { [id]: p } }, withZone)).toBe(1);
    expect(insideZoneCount(points, withZone)).toBeGreaterThan(insideZoneCount(points, real));
  });
  it('(나) 결과가 자료와 어긋난 시험 자료·옛 고정 숫자는 실패', () => {
    // 그린 결과에서 사업 하나가 빠진 경우(자료는 그대로) — 자료에서 읽은 기대값과 다르다
    const shown = drawableProjects(real).slice(1).map((p) => p.id);
    expect(() => expect(shown).toEqual(drawnProjectIds(real))).toThrow();
    // P61-1까지의 고정 숫자 2는 지금 자료에서 실패한다(P61-2에서 실제로 깨진 종류)
    expect(() => expect(drawableProjects(real).length).toBe(2)).toThrow();
  });
});
