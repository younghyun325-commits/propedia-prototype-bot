/**
 * A07b B-1 `npm run build:stations-near` — 단지마다 직선거리 2km 안 역을 가까운 순 최대 5곳 → data-src/derived/stations-near.json(커밋, 원본 CSV는 git 밖).
 * 원본: data-src/raw/stations/서울시 역사마스터 정보.csv(A03 build:hub-coords와 같은 파일·같은 읽기 parseStationCsv, 새로 받지 않음). 없으면 아무것도 쓰지 않는다.
 * 규칙:
 *  - 역 = 역사명 괄호 앞부분이 같은 행을 하나로 합침(노선 목록), 대표 좌표는 역사_ID가 가장 작은 행(A03 pickStation과 같은 비교) — 평균 내지 않음.
 *  - 단지 점 = public/data/gangnam/complex-points.json(앱 지도·사실 complex.center와 같은 점, 지오코더 아님). 점이 없는 단지는 null.
 *  - 거리 = engine/geoDistance haversineM 반올림(기존 가까운 역과 같은 함수), 2km 이하만, 같은 거리는 역 이름 가나다.
 *  - 원본에 있는 서울 밖 역(수도권 광역급행철도 등)도 거리 기준만으로 넣는다.
 * 네트워크 없음, 실행 시각 없음(fetched_on = 원본 파일을 받은 날, 파일 수정일). `-- --check`면 쓰지 않고 같은지만.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { readPointsWithFilled } from '../lib/pointsWithFilled';
import { STATION_CSV, STATION_SOURCE, parseStationCsv, type StationRow } from '../commute/hub-coords';
import { haversineM } from '../../src/engine/geoDistance';
import type { PointsWithFilled } from '../../src/data/complexPointsFilled';
import { STATIONS_NEAR_MAX, STATIONS_NEAR_RADIUS_M, type NearStation, type StationsNearFile } from '../../src/data/stationsNear';

export const STATIONS_NEAR_OUT = (root: string) => path.join(root, 'data-src', 'derived', 'stations-near.json');
export const STATIONS_NEAR_RULE =
  '역사명 괄호 앞부분이 같은 행을 한 역으로(노선 목록), 대표 좌표는 역사_ID가 가장 작은 행 · 단지 점은 complex-points.json · 직선거리(하버사인) 반올림 2km 이하 · 가까운 순 최대 6곳(같으면 이름 가나다)';

export interface MergedStation {
  name: string;
  lines: string[];
  lat: number;
  lon: number;
}

const byId = (a: StationRow, b: StationRow) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const stationKey = (name: string) => name.split('(')[0]!.trim();

/** 같은 역 이름(괄호 앞부분) 행 → 역 하나(노선 목록 = 역사_ID 작은 순, 겹치는 노선은 한 번) */
export function mergeStations(rows: readonly StationRow[]): MergedStation[] {
  const groups = new Map<string, StationRow[]>();
  for (const r of rows) {
    if (!Number.isFinite(r.lat) || !Number.isFinite(r.lon)) continue;
    const k = stationKey(r.name);
    if (!k) continue;
    const g = groups.get(k);
    if (g) g.push(r);
    else groups.set(k, [r]);
  }
  const out: MergedStation[] = [];
  for (const [name, g] of groups) {
    const sorted = [...g].sort(byId);
    const rep = sorted[0]!;
    const lines: string[] = [];
    for (const r of sorted) if (r.line && !lines.includes(r.line)) lines.push(r.line);
    out.push({ name, lines, lat: rep.lat, lon: rep.lon });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

/** 한 점 → 2km 안 역 가까운 순 최대 5곳 */
export function stationsNear(p: { lat: number; lng: number }, stations: readonly MergedStation[]): NearStation[] {
  return stations
    .map((s) => ({ name: s.name, lines: [...s.lines], m: Math.round(haversineM(p.lng, p.lat, s.lon, s.lat)) }))
    .filter((s) => s.m <= STATIONS_NEAR_RADIUS_M)
    .sort((a, b) => a.m - b.m || a.name.localeCompare(b.name, 'ko'))
    .slice(0, STATIONS_NEAR_MAX);
}

export function buildStationsNear(rows: readonly StationRow[], points: Pick<PointsWithFilled, 'points'>, ids: readonly string[], source: StationsNearFile['source']): StationsNearFile {
  const stations = mergeStations(rows);
  const complexes: StationsNearFile['complexes'] = {};
  for (const id of ids) {
    const p = points.points[id];
    complexes[id] = p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? stationsNear(p, stations) : null;
  }
  return {
    _note: 'npm run build:stations-near가 만든 파일(손으로 고치지 않음). 원본 data-src/raw/stations/(git 제외)·complex-points.json',
    source,
    rule: STATIONS_NEAR_RULE,
    stations: stations.length,
    complexes,
  };
}

async function main(): Promise<void> {
  const csv = STATION_CSV(ROOT);
  if (!fs.existsSync(csv)) {
    console.log('build:stations-near: 원본이 없어요 — data-src/raw/stations/서울시 역사마스터 정보.csv(OA-21232)가 있어야 해요. 결과 파일은 그대로 둡니다.');
    return;
  }
  const buf = fs.readFileSync(csv);
  const text = new TextDecoder(buf[0] === 0xef ? 'utf-8' : 'euc-kr').decode(buf);
  const gz = (f: string) => path.join(ROOT, 'public', 'data', 'gangnam', f);
  // DS5-4 D490: 새 흐름 사실이라 채운 점(complex-points-filled.json)도 합쳐 읽는다
  const points = readPointsWithFilled(ROOT);
  const apt = (JSON.parse(fs.readFileSync(gz('complexes.json'), 'utf8')) as { complexes: { complex_id: string }[] }).complexes.map((c) => c.complex_id);
  const off = (JSON.parse(fs.readFileSync(gz('officetels-complexes.json'), 'utf8')) as { complexes: { officetel_id: string }[] }).complexes.map((c) => c.officetel_id);
  const mtime = fs.statSync(csv).mtime;
  const fetched = `${mtime.getFullYear()}-${String(mtime.getMonth() + 1).padStart(2, '0')}-${String(mtime.getDate()).padStart(2, '0')}`;
  const out = buildStationsNear(parseStationCsv(text), points, [...apt, ...off], {
    ...STATION_SOURCE,
    file: 'data-src/raw/stations/서울시 역사마스터 정보.csv',
    sha256: createHash('sha256').update(buf).digest('hex'),
    fetched_on: fetched,
  });
  const json = `${JSON.stringify(out)}\n`;
  const file = STATIONS_NEAR_OUT(ROOT);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== json) {
      console.error('build:stations-near --check: 결과 파일이 원본과 달라요 — npm run build:stations-near');
      process.exit(1);
    }
    console.log('build:stations-near --check 통과');
    return;
  }
  fs.writeFileSync(file, json);
  const dist = [0, 0, 0, 0, 0, 0, 0];
  let none = 0;
  for (const v of Object.values(out.complexes)) {
    if (v === null) none++;
    else dist[v.length]!++;
  }
  console.log(`build:stations-near: 역 ${out.stations}곳(원본 행 합침) · 단지 ${Object.keys(out.complexes).length}곳 · 2km 안 역 수 0~6곳 ${dist.join('·')} · 점 없음 ${none}`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) void main();
