/**
 * DS5-3 B 생활 시설 → 단지별 직선거리 사실(순수 함수 — 시험은 가짜 행으로). 거리 = engine/geoDistance haversineM 반올림(앱 전체의 직선거리 함수 하나).
 *
 * 고르는 규칙(D483):
 *  - 버스 정류장: 서울 버스정류소 위치정보 전체(구 경계 밖 포함) · 한강선착장 뺌 · 가장 가까운 정류장 + 300m 안 정류장 수.
 *  - 대형마트: 대규모점포 인허가 중 영업 상태 '영업/정상' · 업태 '대형마트' · 점포 구분 '준대규모점포'(기업형 슈퍼) 뺌 → 가장 가까운 곳.
 *  - 병원: 병원 인허가 중 '영업/정상' · 종합병원·병원·치과병원·한방병원(요양병원·정신병원 뺌) → 1km 안 수, 종합병원만 → 가장 가까운 곳.
 *  - 공원: 전국도시공원정보표준데이터 중 근린공원 이상(근린·체육·수변·역사·문화·도시농업, 소공원·어린이공원·가로공원·기타·묘지공원 뺌) → 가장 가까운 곳.
 *  폐업·휴업·말소 행은 모두 뺀다. 같은 거리는 이름 가나다.
 * 대규모점포·병원 좌표는 EPSG:5174(Bessel 중부원점) — 이 파일의 변환식, build-life-near가 상가정보 병원·의원 점과 대조해 중앙값을 출력한다.
 */
import proj4 from 'proj4';
import { haversineM } from '../../src/engine/geoDistance';

export const EPSG_5174 =
  '+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +no_defs +towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43';
const conv5174 = proj4(EPSG_5174, 'WGS84');

export interface Place {
  name: string;
  lat: number;
  lon: number;
  kind?: string;
}

const num = (v: unknown) => Number(String(v ?? '').trim());
const str = (v: unknown) => String(v ?? '').trim();
const ok = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && lat > 33 && lat < 39 && lon > 124 && lon < 132;

/** EPSG:5174 X·Y → 경위도(숫자가 아니거나 0이면 null) */
export function tm5174ToWgs84(x: unknown, y: unknown): { lon: number; lat: number } | null {
  const X = num(x);
  const Y = num(y);
  if (!Number.isFinite(X) || !Number.isFinite(Y) || X === 0 || Y === 0) return null;
  const [lon, lat] = conv5174.forward([X, Y]) as [number, number];
  return ok(lat, lon) ? { lon: Math.round(lon * 1e6) / 1e6, lat: Math.round(lat * 1e6) / 1e6 } : null;
}

export const BUS_EXCLUDE_TYPES = new Set(['한강선착장']);
export function busPlaces(rows: readonly Record<string, unknown>[]): Place[] {
  const out: Place[] = [];
  for (const r of rows) {
    if (BUS_EXCLUDE_TYPES.has(str(r.STOPS_TYPE))) continue;
    const lat = num(r.YCRD);
    const lon = num(r.XCRD);
    const name = str(r.STOPS_NM);
    if (name && ok(lat, lon)) out.push({ name, lat, lon });
  }
  return out;
}

export function martPlaces(rows: readonly Record<string, unknown>[]): Place[] {
  const out: Place[] = [];
  for (const r of rows) {
    if (str(r.SALS_STTS_CD) !== '01') continue;
    if (str(r.BZSTAT_SE_NM) !== '대형마트') continue;
    if (str(r.STOR_SE_NM) === '준대규모점포') continue;
    const p = tm5174ToWgs84(r.XCRD, r.YCRD);
    const name = str(r.BPLC_NM);
    if (p && name) out.push({ name, ...p });
  }
  return out;
}

export const HOSPITAL_KINDS = new Set(['종합병원', '병원', '치과병원', '한방병원']);
export function hospitalPlaces(rows: readonly Record<string, unknown>[]): Place[] {
  const out: Place[] = [];
  for (const r of rows) {
    if (str(r.TRDSTATEGBN) !== '01') continue;
    const kind = str(r.UPTAENM);
    if (!HOSPITAL_KINDS.has(kind)) continue;
    const p = tm5174ToWgs84(r.X, r.Y);
    const name = str(r.BPLCNM);
    if (p && name) out.push({ name, kind, ...p });
  }
  return out;
}

export const PARK_KINDS = new Set(['근린공원', '체육공원', '수변공원', '역사공원', '문화공원', '문화공원수변공원', '도시농업공원']);
export function parkPlaces(rows: readonly Record<string, unknown>[]): Place[] {
  const out: Place[] = [];
  for (const r of rows) {
    const kind = str(r['공원구분']);
    if (!PARK_KINDS.has(kind)) continue;
    const lat = num(r['위도']);
    const lon = num(r['경도']);
    const name = str(r['공원명']);
    if (name && ok(lat, lon)) out.push({ name, kind, lat, lon });
  }
  return out;
}

export interface Near {
  name: string;
  m: number;
}
/** 묶음이 null = 그 자료를 받지 못함(확인 불가). 묶음은 있는데 nearest가 null = 자료에 그런 시설이 하나도 없음 */
export interface LifeNear {
  bus: { nearest: Near | null; r300: number } | null;
  mart: { nearest: Near | null } | null;
  hospital: { r1km: number; general: Near | null } | null;
  park: { nearest: (Near & { kind: string }) | null } | null;
}

export const BUS_RADIUS_M = 300;
export const HOSPITAL_RADIUS_M = 1000;

function nearest<T extends Place>(p: { lat: number; lng: number }, list: readonly T[]): (T & { m: number }) | null {
  let best: (T & { m: number }) | null = null;
  for (const x of list) {
    const m = Math.round(haversineM(p.lng, p.lat, x.lon, x.lat));
    if (!best || m < best.m || (m === best.m && x.name.localeCompare(best.name, 'ko') < 0)) best = { ...x, m };
  }
  return best;
}
const within = (p: { lat: number; lng: number }, list: readonly Place[], r: number) =>
  list.reduce((n, x) => n + (Math.round(haversineM(p.lng, p.lat, x.lon, x.lat)) <= r ? 1 : 0), 0);

/** 자료를 받지 못한 묶음은 null */
export interface LifePlaces {
  bus: Place[] | null;
  mart: Place[] | null;
  hospital: Place[] | null;
  park: Place[] | null;
}

const nm = (x: { name: string; m: number } | null): Near | null => (x ? { name: x.name, m: x.m } : null);

/** 한 단지 점 → 생활 사실 */
export function lifeNearOf(p: { lat: number; lng: number }, pl: LifePlaces): LifeNear {
  const np = pl.park ? nearest(p, pl.park) : null;
  return {
    bus: pl.bus ? { nearest: nm(nearest(p, pl.bus)), r300: within(p, pl.bus, BUS_RADIUS_M) } : null,
    mart: pl.mart ? { nearest: nm(nearest(p, pl.mart)) } : null,
    hospital: pl.hospital
      ? { r1km: within(p, pl.hospital, HOSPITAL_RADIUS_M), general: nm(nearest(p, pl.hospital.filter((h) => h.kind === '종합병원'))) }
      : null,
    park: pl.park ? { nearest: np ? { name: np.name, m: np.m, kind: np.kind ?? '' } : null } : null,
  };
}
