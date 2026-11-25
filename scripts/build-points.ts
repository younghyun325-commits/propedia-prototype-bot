/**
 * P50 A(D146) `npm run build:points` — 단지 대표점 → public/data/gangnam/complex-points.json(앱·MCP·build:station이 같은 점을 읽는다).
 * 점은 S13 지도와 같은 joinComplexes(scripts/lib/complexPoints): 원본 지도 단지 대표점(map_origin) → GIS 건물 중심점(gis_center). 새 규칙 없음.
 * 네트워크 없음, 실행 시각 없음(같은 입력이면 같은 sha256), 좌표는 계산한 값 그대로(반올림하지 않음 — 앱 점과 같게). predev·prebuild에서 돈다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadComplexPoints } from './lib/complexPoints';
import { ComplexPointsFileSchema, type ComplexPointsFile } from '../src/data/complexPoints';
import type { AppPoint, NoLocation } from '../src/features/map/state/appLayer';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-points.json');

/** 순수: 지도 점 목록 → 파일 내용(id 순) */
export function pointsFile(points: readonly AppPoint[], noLocation: readonly NoLocation[]): ComplexPointsFile {
  const sorted = [...points].sort((a, b) => a.complexId.localeCompare(b.complexId));
  const counts = { map_origin: 0, gis_center: 0, none: noLocation.length };
  const out: ComplexPointsFile['points'] = {};
  for (const p of sorted) {
    const source = p.coord === 'origin' ? 'map_origin' : 'gis_center';
    counts[source]++;
    out[p.complexId] = { lng: p.lon, lat: p.lat, source };
  }
  return ComplexPointsFileSchema.parse({
    basis: 'join_complexes',
    sources: [
      { title: '원본 지도 단지 대표점(필지 경계 대표점)', file: 'public/data/map/layers/apartments.geojson' },
      { title: '국토교통부_일별GIS건물통합정보 건물 중심점', file: 'public/data/gangnam/complexes.json · officetels.json' },
    ],
    counts,
    points: out,
    no_location: noLocation.map((n) => n.complexId).sort(),
  });
}

function main() {
  const { points, noLocation } = loadComplexPoints(ROOT);
  const f = pointsFile(points, noLocation);
  fs.writeFileSync(OUT, JSON.stringify(f) + '\n');
  console.log(`[points] 단지 ${Object.keys(f.points).length + f.no_location.length}곳 · 원본 지도 점 ${f.counts.map_origin} · GIS 중심 ${f.counts.gis_center} · 위치 없음 ${f.counts.none}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(ROOT, 'scripts', 'build-points.ts'))) main();
