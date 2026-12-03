/**
 * P50 A(D146) 단지 대표점 파일 = S13 지도와 같은 점(joinComplexes), 멱등, build:station 결과 불변, 앱·MCP 계획대로 되면 목록 같음.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadComplexPoints } from '../scripts/lib/complexPoints';
import { pointsFile } from '../scripts/build-points';
import { ComplexPointsFileSchema } from '../src/data/complexPoints';
import { planOutlook } from '../src/domain/planOutlook';
import type { FutureProjectsFile } from '../src/data/future';
import { complexCounts } from './helpers/dataCounts';

const ROOT = path.resolve(__dirname, '..');
const G = path.join(ROOT, 'public', 'data', 'gangnam');
const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(G, f), 'utf8')) as T;

describe('P50 complex-points.json', () => {
  const file = ComplexPointsFileSchema.parse(read('complex-points.json'));
  const { points, noLocation } = loadComplexPoints(ROOT);

  const filled = read<{ points: Record<string, { lng: number; lat: number }> }>('complex-points-filled.json').points;
  it('신호등 대상 931곳: 점 + 위치 없음 = 931, 지도 점(joinComplexes)은 그대로 + DS8 D521 채운 점은 지도 점이 없던 단지에만', () => {
    // P63-1 §8-6: 단지 수는 자료에서(tests/helpers/dataCounts.ts complexCounts)
    expect(Object.keys(file.points).length + file.no_location.length).toBe(complexCounts().total);
    expect(Object.keys(file.points).length).toBe(points.length + Object.keys(filled).length);
    for (const p of points) {
      const q = file.points[p.complexId]!;
      expect(q, p.complexId).toBeTruthy();
      expect(q.lng).toBe(p.lon);
      expect(q.lat).toBe(p.lat);
      expect(q.source).toBe(p.coord === 'origin' ? 'map_origin' : 'gis_center');
    }
    const noLoc = new Set(noLocation.map((n) => n.complexId));
    for (const [id, f] of Object.entries(filled)) {
      expect(noLoc.has(id), id).toBe(true);
      expect(file.points[id]).toEqual({ lng: f.lng, lat: f.lat, source: 'area_center' });
    }
    expect(file.counts.area_center).toBe(Object.keys(filled).length);
    expect([...file.no_location].sort()).toEqual([...noLoc].filter((id) => !filled[id]).sort());
  });

  it('멱등: 같은 입력이면 같은 내용(실행 시각 없음)', () => {
    const a = JSON.stringify(pointsFile(points, noLocation, filled)) + '\n';
    const b = JSON.stringify(pointsFile([...points].reverse(), noLocation, filled)) + '\n';
    expect(a).toBe(b);
    expect(crypto.createHash('sha256').update(a).digest('hex')).toBe(crypto.createHash('sha256').update(fs.readFileSync(path.join(G, 'complex-points.json'), 'utf8')).digest('hex'));
    expect(a).not.toMatch(/generated_at|"20\d\d-\d\d-\d\dT/);
  });

  it('build:station이 이 파일의 점을 읽어도 complex-station.json 값이 같다(점이 같으므로)', () => {
    const st = read<{ complexes: Record<string, unknown> }>('complex-station.json');
    expect(Object.keys(st.complexes).sort()).toEqual(Object.keys(file.points).sort());
    expect(fs.readFileSync(path.join(ROOT, 'scripts', 'build-station.ts'), 'utf8')).toContain('complex-points.json');
  });

  it('앱(지도 점)과 MCP(파일 점)의 계획대로 되면 목록이 모든 단지에서 같다', () => {
    const future = read<FutureProjectsFile>('future-projects.json');
    for (const p of points) {
      const q = file.points[p.complexId]!;
      const app = planOutlook([p.lon, p.lat], future).map((x) => `${x.id}:${x.distanceM}`);
      const mcp = planOutlook([q.lng, q.lat], future).map((x) => `${x.id}:${x.distanceM}`);
      expect(mcp, p.complexId).toEqual(app);
    }
  });

  it('MCP는 이 파일을 읽는다(get_complex 위치)', () => {
    const data = fs.readFileSync(path.join(ROOT, 'src', 'mcp', 'data.ts'), 'utf8');
    expect(data).toContain("points: 'gangnam/complex-points.json'");
    const lc = fs.readFileSync(path.join(ROOT, 'src', 'domain', 'linkCount.ts'), 'utf8');
    expect(lc).toContain('data.points?.points[id]');
  });
});
