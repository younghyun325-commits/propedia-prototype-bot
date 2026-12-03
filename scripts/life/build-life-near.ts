/**
 * DS5-3 B `npm run build:life-near` — data-src/raw/life/(fetch:life, git 밖) + 단지 점(complex-points.json) → data-src/derived/life-near.json(커밋).
 * 네트워크 없음, 실행 시각 없음(fetched_on = 원자료 파일 안의 받은 날). 원자료가 없는 묶음은 null(화면 '확인 불가 ?').
 * 대규모점포·병원 좌표 변환(EPSG:5174) 확인: 병원 이름이 같은 상가정보 병원·의원 점(public/data/map/layers/pois_medical.geojson)과 거리 중앙값을 출력하고 50m 넘으면 멈춘다.
 * `-- --check`면 쓰지 않고 같은지만.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { readPointsWithFilled } from '../lib/pointsWithFilled';
import { haversineM } from '../../src/engine/geoDistance';
import type { PointsWithFilled } from '../../src/data/complexPointsFilled';
import type { LifeNearFile, LifeNearSource } from '../../src/data/lifeNear';
import { busKrPlaces, busPlaces, hospitalKrPlaces, hospitalPlaces, lifeNearOf, martPlaces, mergeOutside, parkPlaces, type LifePlaces, type Place } from './compute';
import { LIFE_EXTRA_SOURCES, LIFE_RAW_DIR, LIFE_SOURCES, type LifeExtraKey, type LifeRawFile, type LifeSourceKey } from './sources';

export const LIFE_NEAR_OUT = (root: string) => path.join(root, 'data-src', 'derived', 'life-near.json');
export const LIFE_NEAR_RULE =
  '단지 점은 complex-points.json · 직선거리(하버사인) 반올림 · 버스 정류장(한강선착장 뺌) 가장 가까운 곳·300m 안 수 · 대형마트(영업 중·업태 대형마트·준대규모점포 뺌) 가장 가까운 곳 · ' +
  '병원(영업 중·종합병원·병원·치과병원·한방병원) 1km 안 수와 가장 가까운 종합병원 · 공원(근린공원 이상) 가장 가까운 곳 · 구 경계 밖 시설도 포함 · 같은 거리는 이름 가나다 · ' +
  '서울 밖 버스 정류장·병원은 전국 파일에서 강남구 경계 2km 안만, 같은 이름 점이 50m 안에 있으면 뺌';

/** 강남구 둘레(구 경계 + 약 10km) 밖 점은 미리 뺀다(전국 공원 자료 계산을 줄이려고 — 결과는 같음) */
const NEAR_BOX = { lat0: 37.38, lat1: 37.62, lon0: 126.9, lon1: 127.25 };
const inBox = (p: Place) => p.lat >= NEAR_BOX.lat0 && p.lat <= NEAR_BOX.lat1 && p.lon >= NEAR_BOX.lon0 && p.lon <= NEAR_BOX.lon1;

function readRaw(key: LifeSourceKey): LifeRawFile | null {
  const f = path.join(LIFE_RAW_DIR(ROOT), LIFE_SOURCES[key].file);
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as LifeRawFile) : null;
}

/** 지도 레이어용 상자(강남구 + 약 1km) — 이 밖 점은 레이어 파일에 넣지 않는다(사실 계산은 NEAR_BOX 전체) */
const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
export const POINTS_BOX ={ lat0: 37.445, lat1: 37.55, lon0: 127.0, lon1: 127.14 };
export function lifePointsGeoJson(list: readonly Place[]) {
  const features = list
    .filter((p) => p.lat >= POINTS_BOX.lat0 && p.lat <= POINTS_BOX.lat1 && p.lon >= POINTS_BOX.lon0 && p.lon <= POINTS_BOX.lon1)
    .sort((a, b) => a.name.localeCompare(b.name, 'ko') || a.lat - b.lat || a.lon - b.lon)
    .map((p) => ({ type: 'Feature' as const, properties: { name: p.name, ...(p.kind ? { kind: p.kind } : {}) }, geometry: { type: 'Point' as const, coordinates: [r6(p.lon), r6(p.lat)] } }));
  return { type: 'FeatureCollection' as const, features };
}

/** 병원 좌표 변환 대조 — 같은 이름 상가정보 점과 거리 중앙값(m) */
export function hospitalCheckMedian(hospitals: readonly Place[], pois: readonly { name: string; lat: number; lon: number }[]): { n: number; median: number | null } {
  const byName = new Map(pois.map((p) => [p.name, p]));
  const ds: number[] = [];
  for (const h of hospitals) {
    const p = byName.get(h.name);
    if (p) ds.push(haversineM(h.lon, h.lat, p.lon, p.lat));
  }
  ds.sort((a, b) => a - b);
  return { n: ds.length, median: ds.length ? Math.round(ds[ds.length >> 1]!) : null };
}

/** DS5-5 B(D506) 서울 밖 시설 원자료 + 강남구 경계(public/data/map/base/gangnam.geojson 다각형 목록) */
export interface LifeExtraInput {
  raw: Partial<Record<LifeExtraKey, LifeRawFile | null>>;
  polys: readonly (readonly (readonly (readonly [number, number])[])[])[];
}
const EXTRA_PICK: Record<LifeExtraKey, (rows: readonly Record<string, unknown>[]) => Place[]> = { bus_kr: busKrPlaces, hospital_kr: hospitalKrPlaces };

export function buildLifeNear(
  raw: Record<LifeSourceKey, LifeRawFile | null>,
  points: Pick<PointsWithFilled, 'points'>,
  ids: readonly string[],
  extra?: LifeExtraInput,
): { file: LifeNearFile; places: LifePlaces } {
  const pick: Record<LifeSourceKey, (rows: readonly Record<string, unknown>[]) => Place[]> = { bus: busPlaces, mart: martPlaces, hospital: hospitalPlaces, park: parkPlaces };
  const places = {} as LifePlaces;
  const sources: LifeNearSource[] = [];
  for (const key of ['bus', 'mart', 'hospital', 'park'] as const) {
    const r = raw[key];
    const s = LIFE_SOURCES[key];
    let list = r ? pick[key](r.rows).filter(inBox) : null;
    const src: LifeNearSource = { key, title: s.title, dataset_id: s.dataset_id, url: s.url, license: r?.source.license ?? s.license, fetched_on: r?.fetched_on ?? null, rows: r ? r.total : null, used: list ? list.length : null };
    for (const ek of ['bus_kr', 'hospital_kr'] as const) {
      const es = LIFE_EXTRA_SOURCES[ek];
      const er = extra?.raw[ek];
      if (es.adds !== key || !er || !extra) continue;
      const m = mergeOutside(list, EXTRA_PICK[ek](er.rows), extra.polys);
      list = m.list;
      (src.extra ??= []).push({ title: es.title, dataset_id: es.dataset_id, url: es.url, license: er.source.license ?? es.license, fetched_on: er.fetched_on, rows: er.total, used: m.added });
    }
    places[key] = list;
    sources.push(src);
  }
  const complexes: LifeNearFile['complexes'] = {};
  for (const id of ids) {
    const p = points.points[id];
    complexes[id] = p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? lifeNearOf(p, places) : null;
  }
  return {
    file: { _note: 'npm run build:life-near가 만든 파일(손으로 고치지 않음). 원자료 data-src/raw/life/(git 제외, npm run fetch:life)·complex-points.json', rule: LIFE_NEAR_RULE, sources, complexes },
    places,
  };
}

async function main(): Promise<void> {
  const raw = { bus: readRaw('bus'), mart: readRaw('mart'), hospital: readRaw('hospital'), park: readRaw('park') };
  const gz = (f: string) => path.join(ROOT, 'public', 'data', 'gangnam', f);
  // DS5-4 D490: 새 흐름 사실이라 채운 점(complex-points-filled.json)도 합쳐 읽는다
  const points = readPointsWithFilled(ROOT);
  const apt = (JSON.parse(fs.readFileSync(gz('complexes.json'), 'utf8')) as { complexes: { complex_id: string }[] }).complexes.map((c) => c.complex_id);
  const off = (JSON.parse(fs.readFileSync(gz('officetels-complexes.json'), 'utf8')) as { complexes: { officetel_id: string }[] }).complexes.map((c) => c.officetel_id);
  // DS5-5 B(D506) 서울 밖 시설 + 강남구 경계(2km 거르기)
  const readExtra = (k: LifeExtraKey): LifeRawFile | null => {
    const f = path.join(LIFE_RAW_DIR(ROOT), LIFE_EXTRA_SOURCES[k].file);
    return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as LifeRawFile) : null;
  };
  const gu = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'map', 'base', 'gangnam.geojson'), 'utf8')) as {
    features: { geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown } }[];
  };
  const polys = gu.features.flatMap((f) =>
    f.geometry.type === 'Polygon' ? [f.geometry.coordinates as [number, number][][]] : (f.geometry.coordinates as [number, number][][][]),
  );
  const { file: out, places } = buildLifeNear(raw, points, [...apt, ...off], { raw: { bus_kr: readExtra('bus_kr'), hospital_kr: readExtra('hospital_kr') }, polys });
  for (const s of out.sources) for (const e of s.extra ?? []) console.log(`build:life-near: ${s.key} + ${e.title} ${e.used}곳(경계 2km 안·중복 뺌)`);
  if (places.hospital) {
    const pois = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'map', 'layers', 'pois_medical.geojson'), 'utf8')) as { features: { properties: { name: string; lat: number; lon: number } }[] }).features.map((f) => f.properties);
    const c = hospitalCheckMedian(places.hospital, pois);
    console.log(`build:life-near: 병원 좌표 대조(같은 이름 상가정보 점 ${c.n}곳) 거리 중앙값 ${c.median ?? '–'}m`);
    if (c.median !== null && c.median > 50) {
      console.error('build:life-near: 병원 좌표 변환이 맞지 않아요(중앙값 50m 넘음) — 아무것도 쓰지 않아요');
      process.exit(1);
    }
  }
  const json = `${JSON.stringify(out)}\n`;
  const file = LIFE_NEAR_OUT(ROOT);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== json) {
      console.error('build:life-near --check: 결과 파일이 원자료와 달라요 — npm run build:life-near');
      process.exit(1);
    }
    console.log('build:life-near --check 통과');
    return;
  }
  if (!raw.bus && !raw.mart && !raw.hospital && !raw.park) {
    console.log('build:life-near: 원자료가 없어요(npm run fetch:life) — 결과 파일은 그대로 둡니다.');
    return;
  }
  fs.writeFileSync(file, json);
  // 지도 레이어 점(버스·대형마트·병원·공원) — 강남구 둘레만, 이름·종류·좌표만(받는 때: 레이어를 켤 때만)
  const ptDir = path.join(ROOT, 'public', 'data', 'gangnam', 'life');
  fs.mkdirSync(ptDir, { recursive: true });
  for (const key of ['bus', 'mart', 'hospital', 'park'] as const) {
    const list = places[key];
    if (!list) continue;
    const g = lifePointsGeoJson(list);
    fs.writeFileSync(path.join(ptDir, `${key}.geojson`), `${JSON.stringify(g)}\n`);
  }
  const rows = Object.values(out.complexes);
  const has = (f: (r: NonNullable<(typeof rows)[number]>) => boolean) => rows.filter((r) => r && f(r)).length;
  console.log(
    `build:life-near: 단지 ${rows.length}곳(점 없음 ${rows.filter((r) => !r).length}) · 시설 ${out.sources.map((s) => `${s.key} ${s.used ?? '없음'}`).join(' · ')} · ` +
      `값 있음 버스 ${has((r) => !!r.bus?.nearest)} · 마트 ${has((r) => !!r.mart?.nearest)} · 종합병원 ${has((r) => !!r.hospital?.general)} · 공원 ${has((r) => !!r.park?.nearest)}`,
  );
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) void main();
