/**
 * P50 A(D146) `npm run build:points` — 단지 대표점 → public/data/gangnam/complex-points.json(앱·MCP·build:station이 같은 점을 읽는다).
 * 점은 S13 지도와 같은 joinComplexes(scripts/lib/complexPoints): 원본 지도 단지 대표점(map_origin) → GIS 건물 중심점(gis_center).
 * DS8(D521): 그래도 점이 없는 단지는 build:points-filled가 채운 필지 도형 중심(area_center, complex-points-filled.json)을 합친다 — MCP·신호등·새 화면이 한 파일을 읽는다.
 * 네트워크 없음, 실행 시각 없음(같은 입력이면 같은 sha256), 좌표는 계산한 값 그대로(반올림하지 않음 — 앱 점과 같게). predev·prebuild에서 돈다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadComplexPoints } from './lib/complexPoints';
import { ComplexPointsFileSchema, type ComplexPointsFile } from '../src/data/complexPoints';
import type { AppPoint, NoLocation } from '../src/features/map/state/appLayer';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-points.json');

/** 채운 점(complex-points-filled.json points) — 단지 id → 점 */
export type FilledPoints = Readonly<Record<string, { lng: number; lat: number }>>;

/**
 * 순수: 지도 점 목록(+ DS8 D521 채운 점) → 파일 내용(id 순). 채운 점은 지도 점이 없는 단지에만 들어간다(지도 점이 이김).
 * filled를 주지 않으면 지도 점만(build:points-filled가 채울 대상 = 이 결과의 no_location).
 */
export function pointsFile(points: readonly AppPoint[], noLocation: readonly NoLocation[], filled: FilledPoints = {}): ComplexPointsFile {
  const sorted = [...points].sort((a, b) => a.complexId.localeCompare(b.complexId));
  const counts = { map_origin: 0, gis_center: 0, area_center: 0, none: 0 };
  const out: ComplexPointsFile['points'] = {};
  for (const p of sorted) {
    const source = p.coord === 'origin' ? 'map_origin' : 'gis_center';
    counts[source]++;
    out[p.complexId] = { lng: p.lon, lat: p.lat, source };
  }
  const none: string[] = [];
  for (const id of noLocation.map((n) => n.complexId).sort()) {
    const f = filled[id];
    if (f && !out[id]) {
      out[id] = { lng: f.lng, lat: f.lat, source: 'area_center' };
      counts.area_center++;
    } else none.push(id);
  }
  counts.none = none.length;
  const sortedOut = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
  return ComplexPointsFileSchema.parse({
    basis: 'join_complexes',
    sources: [
      { title: '원본 지도 단지 대표점(필지 경계 대표점)', file: 'public/data/map/layers/apartments.geojson' },
      { title: '국토교통부_일별GIS건물통합정보 건물 중심점', file: 'public/data/gangnam/complexes.json · officetels.json' },
      ...(counts.area_center ? [{ title: '연속지적도 필지 도형 중심(위치 점이 없던 단지만, build:points-filled)', file: 'public/data/gangnam/complex-points-filled.json' }] : []),
    ],
    counts,
    points: sortedOut,
    no_location: none,
  });
}

const PREV_OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-previous.json');

/** 순수: 이전 단지 기록 파일(단지 id 순, 실행 시각 없음) */
export function previousFile(points: readonly AppPoint[]): { version: 1; basis: string; complexes: Record<string, { name: string; year: number }> } {
  const complexes: Record<string, { name: string; year: number }> = {};
  for (const p of [...points].sort((a, b) => a.complexId.localeCompare(b.complexId))) if (p.originPrevious) complexes[p.complexId] = { name: p.originPrevious.name, year: p.originPrevious.year };
  return { version: 1, basis: '원본 지도 단지 기록의 준공 연도가 이 단지보다 1년 넘게 이름(joinComplexes isPreviousOriginRecord)', complexes };
}

const ORIGIN_OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-origin-ids.json');

/**
 * DS14-A(D618) 순수: 단지 id → 원본 지도 단지 실거래 파일 이름(public/data/map/apartments/<이름>.json) — 단지 사이드바 실거래가 탭이 읽는다.
 * 같은 자리 이전 단지 기록(originPrevious — 재건축 전 단지의 거래)은 넣지 않는다. 단지 id 순, 실행 시각 없음.
 */
export function originIdsFile(points: readonly AppPoint[]): { version: 1; basis: string; ids: Record<string, string> } {
  const ids: Record<string, string> = {};
  for (const p of [...points].sort((a, b) => a.complexId.localeCompare(b.complexId))) if (p.originId && !p.originPrevious) ids[p.complexId] = p.originId.replace(':', '__');
  return { version: 1, basis: 'joinComplexes 원본 지도 단지 연결(같은 자리 이전 단지 기록 제외)', ids };
}

function main() {
  const { points, noLocation } = loadComplexPoints(ROOT);
  const filledPath = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-points-filled.json');
  const filled: FilledPoints = fs.existsSync(filledPath) ? (JSON.parse(fs.readFileSync(filledPath, 'utf8')) as { points: FilledPoints }).points : {};
  const f = pointsFile(points, noLocation, filled);
  fs.writeFileSync(OUT, JSON.stringify(f) + '\n');
  // DS10 S12(D550) 같은 자리 이전 단지 기록(P49 A-2 — 원본 지도 기록이 이 단지 준공 연도보다 1년 넘게 이르면) → 새 상세 "단지 정보" 접힌 한 줄
  const prev = previousFile(points);
  fs.writeFileSync(PREV_OUT, JSON.stringify(prev) + '\n');
  fs.writeFileSync(ORIGIN_OUT, JSON.stringify(originIdsFile(points)) + '\n');
  console.log(
    `[points] 단지 ${Object.keys(f.points).length + f.no_location.length}곳 · 원본 지도 점 ${f.counts.map_origin} · GIS 중심 ${f.counts.gis_center} · 채운 필지 중심 ${f.counts.area_center} · 위치 없음 ${f.counts.none}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(ROOT, 'scripts', 'build-points.ts'))) main();
