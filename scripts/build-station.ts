/**
 * P47 A-1 `npm run build:station` — 단지마다 가장 가까운 지하철역까지 직선거리 → public/data/gangnam/complex-station.json.
 * 네트워크 없음, 새 자료를 받지 않는다(D120): 저장소의 원본 지도 스냅샷 지하철역 점(public/data/map/layers/stations.geojson,
 * 서울시 역사마스터 OA-21232, 역 대표점 — 출입구 자료는 저장소에 없음)과 S13 지도와 같은 단지 위치(scripts/lib/complexPoints)를 읽기만 한다.
 * 실행 시각 칸 없음(같은 입력이면 같은 sha256). predev·prebuild에서 돈다.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { ComplexStationFileSchema } from '../src/data/station';
import { pointInFeature } from '../src/features/map/map/focus';
import { loadComplexPoints } from './lib/complexPoints';
import { ComplexPointsFileSchema } from '../src/data/complexPoints';
import { stationFile, transitFile, type StationPoint } from './station/compute';
import { STATION_CHIPS } from '../src/config/station';
import { ComplexTransitFileSchema } from '../src/data/transit';

const ROOT = process.cwd();
const STATIONS_REL = 'public/data/map/layers/stations.geojson';
const OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-station.json');
const TRANSIT_OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-transit.json');
const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

function main() {
  const fc = readJson<{ features: { properties: { id: string; name: string; lines?: string[]; lon: number; lat: number } }[] }>(path.join(ROOT, STATIONS_REL));
  const man = readJson<{ layers: Record<string, { title?: string; source?: string; dataset_id?: string; as_of?: string; license?: string }> }>(path.join(ROOT, 'public', 'data', 'map', 'layers', 'manifest.json'));
  const meta = man.layers.stations ?? {};
  const stations: StationPoint[] = fc.features.map((f) => ({ id: f.properties.id, name: f.properties.name, lines: f.properties.lines ?? [], lon: f.properties.lon, lat: f.properties.lat }));
  const gu = readJson<{ features: Feature<Polygon | MultiPolygon>[] }>(path.join(ROOT, 'public', 'data', 'map', 'base', 'gangnam.geojson')).features;
  const inGu = (s: StationPoint) => gu.some((g) => pointInFeature([s.lon, s.lat], g));
  const outside = stations.filter((s) => !inGu(s));
  // P50 A(D146) 단지 대표점은 build:points 결과(complex-points.json — 앱·MCP와 같은 점)를 읽는다. 파일이 없으면 같은 함수로 계산
  const PTS = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-points.json');
  const pts = fs.existsSync(PTS) ? ComplexPointsFileSchema.parse(readJson(PTS)) : null;
  const fromJoin = pts ? null : loadComplexPoints(ROOT);
  const points = pts
    ? Object.entries(pts.points).map(([complexId, p]) => ({ complexId, lon: p.lng, lat: p.lat }))
    : fromJoin!.points.map((p) => ({ complexId: p.complexId, lon: p.lon, lat: p.lat }));
  const noLocation = pts ? pts.no_location : fromJoin!.noLocation;
  const file = stationFile({
    points,
    stations,
    outsideGu: outside.length > 0,
    source: {
      file: STATIONS_REL,
      // 자료 이름(manifest source, 없으면 레이어 이름)
      title: meta.source ?? meta.title ?? '지하철역',
      dataset_id: meta.dataset_id ?? null,
      as_of: meta.as_of ?? '',
      license: meta.license ?? null,
    },
  });
  const parsed = ComplexStationFileSchema.safeParse(file);
  if (!parsed.success) {
    console.error('build:station: 형식 검사 실패', parsed.error.issues.slice(0, 5));
    process.exit(1);
  }
  const body = JSON.stringify(file) + '\n';
  const gz = zlib.gzipSync(Buffer.from(body), { level: 9 }).length;
  const rows = Object.values(file.complexes);
  const ms = rows.map((r) => r.m).sort((a, b) => a - b);
  const med = ms.length ? ms[Math.floor((ms.length - 1) / 2)]! : 0;
  const outsideIds = new Set(outside.map((s) => s.id));
  const border = Object.entries(file.complexes).filter(([, r]) => outsideIds.has(r.station_id));
  console.log('build:station 결과');
  console.log('| 항목 | 값 |\n|---|---:|');
  console.log(`| 역(자료) · 강남구 밖 | ${stations.length} · ${outside.length}(${outside.map((s) => s.name).join('·') || '없음'}) |`);
  console.log(`| 단지(위치 있음) · 위치 없음(넣지 않음) | ${rows.length} · ${noLocation.length} |`);
  console.log(`| 거리 최소 · 중앙 · 최대(m) | ${ms[0] ?? '-'} · ${med} · ${ms[ms.length - 1] ?? '-'} |`);
  for (const c of STATION_CHIPS) console.log(`| ${c}m 안 단지 | ${ms.filter((m) => m <= c).length} |`);
  console.log(`| 가장 가까운 역이 강남구 밖인 단지 | ${border.length} |`);
  console.log(`| 크기 원본 · gzip -9 | ${(Buffer.byteLength(body) / 1000).toFixed(1)}KB · ${(gz / 1000).toFixed(1)}KB |`);
  if (process.argv.includes('--border')) for (const [id, r] of border) console.log(`  ${id} → ${r.name} ${r.m}m`);
  const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (prev !== body) fs.writeFileSync(OUT, body);
  console.log(prev === body ? '같음(쓰지 않음)' : `씀: ${path.relative(ROOT, OUT)}`);

  // P62 D236·D237 가까운 역 최대 2곳 + 걷는 시간(같은 점·같은 역 목록) → complex-transit.json(단지 카드를 열 때 받음)
  const transit = transitFile({ points, stations, source: file.source });
  const tp = ComplexTransitFileSchema.safeParse(transit);
  if (!tp.success) {
    console.error('build:station: complex-transit.json 형식 검사 실패', tp.error.issues.slice(0, 5));
    process.exit(1);
  }
  for (const [id, r] of Object.entries(transit.complexes)) {
    const s = file.complexes[id];
    const first = r.stations[0];
    // 첫 역 = 역 가까움 칩의 역·거리(2 km 안일 때) — 어긋나면 쓰지 않는다
    if (s && first && (s.station_id !== first.station_id || s.m !== first.m)) {
      console.error(`build:station: ${id} 걷는 시간 첫 역이 역 가까움과 달라요(${s.name} ${s.m}m ≠ ${first.name} ${first.m}m)`);
      process.exit(1);
    }
  }
  const tBody = JSON.stringify(transit) + '\n';
  const tGz = zlib.gzipSync(Buffer.from(tBody), { level: 9 }).length;
  const tRows = Object.values(transit.complexes);
  const mins = tRows.filter((r) => r.stations[0]).map((r) => r.stations[0]!.min);
  console.log('complex-transit.json(걷는 시간, 첫 역 기준)');
  console.log('| 5분 이하 | 5~10분 | 10분 초과 | 2 km 밖 | 역 2곳 | 크기 원본 · gzip -9 |\n|---:|---:|---:|---:|---:|---|');
  console.log(
    `| ${mins.filter((m) => m <= 5).length} | ${mins.filter((m) => m > 5 && m <= 10).length} | ${mins.filter((m) => m > 10).length} | ${tRows.filter((r) => r.beyond_2km).length} | ${tRows.filter((r) => r.stations.length === 2).length} | ${(Buffer.byteLength(tBody) / 1000).toFixed(1)}KB · ${(tGz / 1000).toFixed(1)}KB |`,
  );
  const tPrev = fs.existsSync(TRANSIT_OUT) ? fs.readFileSync(TRANSIT_OUT, 'utf8') : null;
  if (tPrev !== tBody) fs.writeFileSync(TRANSIT_OUT, tBody);
  console.log(tPrev === tBody ? '같음(쓰지 않음)' : `씀: ${path.relative(ROOT, TRANSIT_OUT)}`);
}

main();
