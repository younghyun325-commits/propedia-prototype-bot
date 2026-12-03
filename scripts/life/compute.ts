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

// ── DS5-5 B(D506): 서울 밖(성남 등) 생활 시설 — 전국 파일 2종, 강남구 경계 2km 안만 ──

/** CSV 한 줄 → 칸(큰따옴표 안 쉼표·"" 처리) */
export function splitCsvQuoted(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/** CSV 글 → 머리 이름을 키로 한 행 */
export function csvRows(text: string): Record<string, string>[] {
  const lines = text.replace(/^\u{FEFF}/u, '').split(/\r?\n/).filter((l) => l.length > 0);
  const head = splitCsvQuoted(lines[0] ?? '');
  return lines.slice(1).map((l) => {
    const c = splitCsvQuoted(l);
    return Object.fromEntries(head.map((h, i) => [h, c[i] ?? '']));
  });
}

/**
 * 국토교통부 전국 버스정류장 위치정보(15067528) — 경기도 행만(서울은 OA-15067이 맡음). 인천·경북 등 먼 지역 BIS가
 * 서울 안 정류장을 다시 적은 행·이름 '테스트'는 실제 경계 밖 정류장이 아니라 뺀다.
 */
export function busKrPlaces(rows: readonly Record<string, unknown>[]): Place[] {
  const out: Place[] = [];
  for (const r of rows) {
    if (!str(r['도시명']).startsWith('경기도')) continue;
    if (str(r['정류장명']).includes('테스트')) continue;
    const lat = num(r['위도']);
    const lon = num(r['경도']);
    const name = str(r['정류장명']);
    if (name && ok(lat, lon)) out.push({ name, lat, lon });
  }
  return out;
}

/** 심평원 종별 → 서울 인허가 업태와 같은 이름('상급종합'은 서울 인허가에서 종합병원) */
const HIRA_KIND: Record<string, string> = { 상급종합: '종합병원', 종합병원: '종합병원', 병원: '병원', 치과병원: '치과병원', 한방병원: '한방병원' };
/** 건강보험심사평가원 전국 병의원 및 약국 현황(15051059) 병원정보 — 운영 중인 요양기관만 들어 있는 자료, 서울 행은 뺀다 */
export function hospitalKrPlaces(rows: readonly Record<string, unknown>[]): Place[] {
  const out: Place[] = [];
  for (const r of rows) {
    if (str(r['시도코드명']).startsWith('서울')) continue;
    const kind = HIRA_KIND[str(r['종별코드명'])];
    if (!kind) continue;
    const lon = num(r['좌표(X)']);
    const lat = num(r['좌표(Y)']);
    const name = str(r['요양기관명']);
    if (name && ok(lat, lon)) out.push({ name, kind, lat, lon });
  }
  return out;
}

type Ring = readonly (readonly [number, number])[];
/** 점(경위도)이 고리 안인지(짝홀) */
function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** 점 → 구 경계 거리(m, 안이면 0). 짧은 거리라 위도 기준 평면 근사(직선거리 셈과 2km에서 수 m 안) */
export function distToBoundaryM(lon: number, lat: number, polys: readonly (readonly Ring[])[]): number {
  for (const p of polys) if (p[0] && inRing(lon, lat, p[0]) && !p.slice(1).some((h) => inRing(lon, lat, h))) return 0;
  const kx = 111_320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110_574;
  let best = Infinity;
  for (const p of polys)
    for (const ring of p)
      for (let i = 1; i < ring.length; i++) {
        const ax = (ring[i - 1]![0] - lon) * kx;
        const ay = (ring[i - 1]![1] - lat) * ky;
        const bx = (ring[i]![0] - lon) * kx;
        const by = (ring[i]![1] - lat) * ky;
        const dx = bx - ax;
        const dy = by - ay;
        const len = dx * dx + dy * dy;
        const t = len > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
        best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
      }
  return best;
}

export const EXTRA_BOUNDARY_M = 2000;
export const EXTRA_DEDUPE_M = 50;
/** 이름이 달라도 이 거리 안에 이미 점이 있으면 같은 시설로 본다(다른 기관이 같은 정류장을 다른 이름으로 적은 경우) */
export const EXTRA_SAME_SPOT_M = 30;
/**
 * 서울 자료에 서울 밖 시설을 더한다: 강남구 밖 · 구 경계 2km 안만 · 같은 이름 점이 50m 안 또는 아무 점이 30m 안에 이미 있으면 뺀다(서울 자료·앞서 더한 점 모두).
 * 서울 자료가 없으면(null) 더하지 않는다(서울 자료를 받지 못한 묶음은 '확인 불가'가 그대로).
 */
export function mergeOutside(base: Place[] | null, extra: readonly Place[] | null, polys: readonly (readonly Ring[])[]): { list: Place[] | null; added: number } {
  if (!base || !extra) return { list: base, added: 0 };
  const list = [...base];
  let added = 0;
  for (const x of extra) {
    const d = distToBoundaryM(x.lon, x.lat, polys);
    if (d === 0 || d > EXTRA_BOUNDARY_M) continue;
    if (list.some((y) => { const m = haversineM(x.lon, x.lat, y.lon, y.lat); return m <= EXTRA_SAME_SPOT_M || (y.name === x.name && m <= EXTRA_DEDUPE_M); })) continue;
    list.push(x);
    added++;
  }
  return { list, added };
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
