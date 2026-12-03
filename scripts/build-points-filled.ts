/**
 * DS5-4 P0-1(D490) `npm run build:points-filled` — 위치 점이 없는 단지(complex-points.json no_location)를
 * 연속지적도 필지 도형 중심으로 채운다 → public/data/gangnam/complex-points-filled.json + docs/data/POINTS_FILLED.md(목록).
 * 네트워크 없음(지오코더 없음), 실행 시각 없음. 입력: complex-points.json · complex-parcels.json · map/base/gangnam.geojson ·
 * data-src/derived/pnu-centroids.json(GIS 건물 중심점) · brokers.json(중개사무소 원자료 좌표). 검사 규칙은 scripts/points/fill.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { MultiPolygon, Polygon } from 'geojson';
import { loadComplexPoints } from './lib/complexPoints';
import { pointsFile } from './build-points';
import { ComplexPointsFilledSchema, type ComplexPointsFilled } from '../src/data/complexPointsFilled';
import { fillPoints, type OtherPoint, type ParcelIn } from './points/fill';

const ROOT = process.cwd();
const G = (f: string) => path.join(ROOT, 'public', 'data', 'gangnam', f);
export const FILLED_OUT = G('complex-points-filled.json');
const DOC = path.join(ROOT, 'docs', 'data', 'POINTS_FILLED.md');
const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

const REASON_TEXT: Record<ComplexPointsFilled['rejected'][number]['reason'], string> = {
  no_parcel: '필지 도형 없음',
  outside_gu: '강남구 경계 밖',
  far_from_other_source: '같은 필지 다른 자료 점과 100m 넘게 차이',
  overlaps_other_complex: '다른 단지 점과 겹침(10m 안)',
};

export function docText(f: ComplexPointsFilled, names: ReadonlyMap<string, string>): string {
  const L: string[] = [];
  L.push('# 위치 점을 새로 채운 단지 (DS5-4 P0-1, D490)', '');
  L.push('`npm run build:points-filled`가 만든 목록입니다(손으로 고치지 않음). 점 = 연속지적도 필지 도형 중심(지오코더 아님).', '');
  L.push(`규칙: ${f.rule}`, '');
  L.push(`대상 ${f.counts.targets}곳 · 채움 ${f.counts.filled}곳 · 못 채움 ${f.counts.rejected}곳`, '');
  L.push('## 채운 단지', '', '| 단지 id | 이름 | 점 구하는 법 |', '|---|---|---|');
  for (const [id, p] of Object.entries(f.points)) L.push(`| ${id} | ${names.get(id) ?? ''} | ${p.how === 'centroid' ? '면적 중심' : '도형 안 격자점'} |`);
  L.push('', '## 못 채운 단지', '', '| 단지 id | 이름 | 까닭 | 자세히 |', '|---|---|---|---|');
  for (const r of f.rejected) L.push(`| ${r.id} | ${names.get(r.id) ?? ''} | ${REASON_TEXT[r.reason]} | ${r.detail} |`);
  L.push('');
  return L.join('\n');
}

function main(): void {
  // DS8(D521): complex-points.json에는 채운 점이 이미 합쳐져 있어(build:points) 대상은 지도 점만 계산한 결과(joinComplexes)에서 — 같은 대상·같은 결과
  const join = loadComplexPoints(ROOT);
  const pts = pointsFile(join.points, join.noLocation);
  const par = readJson<{ source: { title: string; fetched_on: string }; features: { properties: { id: string; pnus: string[] }; geometry: Polygon | MultiPolygon }[] }>(G('complex-parcels.json'));
  const parcels = new Map<string, ParcelIn>(par.features.map((f) => [f.properties.id, { id: f.properties.id, pnus: f.properties.pnus, geometry: f.geometry }]));
  const gu = readJson<{ features: { geometry: Polygon | MultiPolygon }[] }>(path.join(ROOT, 'public', 'data', 'map', 'base', 'gangnam.geojson')).features.map((f) => f.geometry);
  const targetPnus = new Set(pts.no_location.flatMap((id) => parcels.get(id)?.pnus ?? []));
  const others: OtherPoint[] = [];
  const cen = readJson<{ centroids: Record<string, { lon: number; lat: number }> }>(path.join(ROOT, 'data-src', 'derived', 'pnu-centroids.json')).centroids;
  for (const p of targetPnus) if (cen[p]) others.push({ kind: 'gis', pnu: p, lng: cen[p].lon, lat: cen[p].lat });
  for (const b of readJson<{ brokers: { pnu: string | null; lon: number | null; lat: number | null }[] }>(G('brokers.json')).brokers)
    if (b.pnu && targetPnus.has(b.pnu) && b.lon !== null && b.lat !== null) others.push({ kind: 'broker', pnu: b.pnu, lng: b.lon, lat: b.lat });
  const out = ComplexPointsFilledSchema.parse(
    fillPoints({
      targets: pts.no_location,
      parcels,
      existing: pts.points,
      gu,
      others,
      source: { title: par.source.title, file: 'public/data/gangnam/complex-parcels.json', fetched_on: par.source.fetched_on },
    }),
  );
  const names = new Map<string, string>();
  for (const c of readJson<{ complexes: { complex_id: string; name: string }[] }>(G('complexes.json')).complexes) names.set(c.complex_id, c.name);
  for (const o of readJson<{ complexes: { officetel_id: string; name_norm?: string; name?: string }[] }>(G('officetels-complexes.json')).complexes) names.set(o.officetel_id, o.name ?? o.name_norm ?? '');
  const body = JSON.stringify(out) + '\n';
  if (!fs.existsSync(FILLED_OUT) || fs.readFileSync(FILLED_OUT, 'utf8') !== body) fs.writeFileSync(FILLED_OUT, body);
  fs.writeFileSync(DOC, docText(out, names));
  const by: Record<string, number> = {};
  for (const r of out.rejected) by[r.reason] = (by[r.reason] ?? 0) + 1;
  console.log(`[points-filled] 대상 ${out.counts.targets} · 채움 ${out.counts.filled} · 못 채움 ${out.counts.rejected} ${JSON.stringify(by)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(ROOT, 'scripts', 'build-points-filled.ts'))) main();
