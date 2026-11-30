/**
 * A03 F-1 `npm run build:hub-coords` — 통근 목적지(data-src/commute-hubs.yaml) 역 좌표를 서울시 역사마스터 정보(OA-21232, 공공누리 1유형)
 * 원본 CSV에서 찾아 data-src/derived/commute-hub-coords.json(커밋)에 쓴다. 지오코더 없음, 네트워크 없음.
 *
 * 원본: data-src/raw/stations/서울시 역사마스터 정보.csv(git 제외, CP949) — 기존 '가까운 역' 자료(public/data/map/layers/stations.geojson)를 만든 원본과 같은 데이터셋.
 *   없으면 아무것도 쓰지 않고 필요한 파일 이름을 알린다(영현 님이 data.seoul.go.kr OA-21232를 내려받아 넣으면 같은 명령으로 채워짐).
 * 대표 좌표 고르는 규칙(commute-hubs.yaml 머리에도 적음): 역사명이 station 값과 같거나 괄호 앞부분이 같은 행만 →
 *   여러 노선 행이면 역사_ID가 가장 작은 행 하나(서울 1~9호선 번호가 작음). 좌표는 그 행의 위도·경도 그대로(평균 내지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';

export const STATION_CSV = (root: string) => path.join(root, 'data-src', 'raw', 'stations', '서울시 역사마스터 정보.csv');
export const HUB_COORDS_OUT = (root: string) => path.join(root, 'data-src', 'derived', 'commute-hub-coords.json');
export const STATION_SOURCE = { title: '서울시 역사마스터 정보(서울특별시)', dataset_id: 'OA-21232', url: 'https://data.seoul.go.kr/dataList/OA-21232/S/1/datasetView.do', license: '공공누리 1유형' } as const;

export interface StationRow {
  id: string;
  name: string;
  line: string;
  lat: number;
  lon: number;
}

/** CSV 글(따옴표로 감싼 칸) → 행. 헤더 "역사_ID","역사명","호선","위도","경도" */
export function parseStationCsv(text: string): StationRow[] {
  const lines = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(/\r?\n/).filter((l) => l.trim());
  const head = lines.shift()?.split(',').map((h) => h.replace(/"/g, '').trim()) ?? [];
  const ix = (k: string) => head.indexOf(k);
  const [iId, iName, iLine, iLat, iLon] = [ix('역사_ID'), ix('역사명'), ix('호선'), ix('위도'), ix('경도')];
  if ([iId, iName, iLine, iLat, iLon].some((i) => i < 0)) throw new Error(`역사마스터 CSV 머리가 달라요: ${head.join(',')}`);
  return lines.map((l) => {
    const c = l.split(',').map((x) => x.replace(/^"|"$/g, '').trim());
    return { id: c[iId]!, name: c[iName]!, line: c[iLine]!, lat: Number(c[iLat]), lon: Number(c[iLon]) };
  });
}

/** 목적지 역 이름 → 대표 행(규칙은 파일 머리 주석) */
export function pickStation(rows: readonly StationRow[], station: string): StationRow | null {
  const hits = rows.filter((r) => r.name === station || r.name.split('(')[0]!.trim() === station).filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lon));
  if (!hits.length) return null;
  return [...hits].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0]!;
}

export interface HubCoordsFile {
  _note: string;
  source: typeof STATION_SOURCE & { file: string; sha256: string | null };
  rule: string;
  hubs: { id: string; name: string; station: string; lat: number | null; lon: number | null; station_id: string | null; line: string | null; rows: number }[];
}

export const PICK_RULE = '역사명이 station과 같거나 괄호 앞부분이 같은 행 중 역사_ID가 가장 작은 행 하나의 위도·경도 그대로(평균 내지 않음, 지오코더 없음)';

export function hubCoords(rows: readonly StationRow[], hubs: readonly { id: string; name: string; station: string }[], sha256: string | null): HubCoordsFile {
  return {
    _note: 'npm run build:hub-coords가 만든 파일(손으로 고치지 않음). 원본 data-src/raw/stations/(git 제외)·data-src/commute-hubs.yaml',
    source: { ...STATION_SOURCE, file: 'data-src/raw/stations/서울시 역사마스터 정보.csv', sha256 },
    rule: PICK_RULE,
    hubs: hubs.map((h) => {
      const r = pickStation(rows, h.station);
      const n = rows.filter((x) => x.name === h.station || x.name.split('(')[0]!.trim() === h.station).length;
      return { id: h.id, name: h.name, station: h.station, lat: r ? r.lat : null, lon: r ? r.lon : null, station_id: r?.id ?? null, line: r?.line ?? null, rows: n };
    }),
  };
}

async function main(): Promise<void> {
  const csv = STATION_CSV(ROOT);
  if (!fs.existsSync(csv)) {
    console.log(
      'build:hub-coords: 원본이 없어요 — 서울 열린데이터광장 "서울시 역사마스터 정보"(OA-21232) CSV를 data-src/raw/stations/서울시 역사마스터 정보.csv로 넣어 주세요. 결과 파일은 그대로 둡니다.',
    );
    return;
  }
  const buf = fs.readFileSync(csv);
  const text = new TextDecoder(buf[0] === 0xef ? 'utf-8' : 'euc-kr').decode(buf);
  const { createHash } = await import('node:crypto');
  const hubs = (YAML.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'commute-hubs.yaml'), 'utf8')) as { hubs: { id: string; name: string; station: string }[] }).hubs;
  const out = hubCoords(parseStationCsv(text), hubs, createHash('sha256').update(buf).digest('hex'));
  fs.writeFileSync(HUB_COORDS_OUT(ROOT), `${JSON.stringify(out, null, 1)}\n`);
  const miss = out.hubs.filter((h) => h.lat === null);
  console.log(`build:hub-coords: 목적지 ${out.hubs.length}곳 · 좌표 있음 ${out.hubs.length - miss.length} · 없음 ${miss.length}(${miss.map((h) => h.name).join('·') || '없음'})`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) void main();
