/**
 * P17 B-2 단지별 교육 시설 거리·개수(순수 함수). build:education과 테스트가 쓴다.
 * - 거리: 하버사인 직선거리 정수 m(src/engine/geoDistance.ts, 지도 반경 보기와 같은 식). 반경 개수는 경계 포함.
 * - 통학구역: 단지 위치 점이 들어간 구역(pointInFeature, 구멍 포함). 여러 구역에 걸리면 구역 id 순 첫 구역 하나만.
 * - 위치: S13과 같은 규칙(joinComplexes: 원본 단지 대표점 → GIS 건물 중심점 → 위치 없음).
 * 점수·순위를 만들지 않는다.
 */
import type { Feature, MultiPolygon, Polygon, Position } from 'geojson';
import { countWithin, distanceMInt, nearestOf } from '../../src/engine/geoDistance';
import { ACADEMY_OUTSIDE_SEOUL_LABEL } from '../../src/engine/education';
import { pointInFeature } from '../../src/features/map/map/focus';
import type { AppPoint } from '../../src/features/map/state/appLayer';
import type { ComplexEducation, DongEducation, SchoolRef } from '../../src/data/education';
import type { AcademyPoint, LibraryPoint, SchoolPoint } from './parse';
import { ACADEMY_RADII_M, CHILDCARE_RADIUS_M } from './parse';

export type Ring = [number, number][];

/** 고리 부호 면적(신발끈, x·y 그대로). 반시계 양수 */
export function signedArea(r: readonly [number, number][]): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    a += (r[j]![0] - r[i]![0]) * (r[j]![1] + r[i]![1]);
  return a / 2;
}

function inRing(x: number, y: number, ring: readonly [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * SHP 고리 목록 → MultiPolygon 좌표. SHP 규칙: 바깥 고리 시계 방향, 구멍 반시계 방향.
 * 구멍은 첫 점을 품는 바깥 고리에 붙인다(못 찾으면 버리지 않고 바깥 고리로 본다).
 */
export function ringsToMultiPolygon(rings: readonly Ring[]): Position[][][] {
  const outers: Ring[] = [];
  const holes: Ring[] = [];
  for (const r of rings) {
    if (r.length < 4) continue;
    // y가 위로 커지는 좌표계에서 시계 방향 = 음수 면적
    (signedArea(r) <= 0 ? outers : holes).push(r);
  }
  if (!outers.length) return holes.map((h) => [h]);
  const polys: Ring[][] = outers.map((o) => [o]);
  for (const h of holes) {
    const [x, y] = h[0]!;
    const host = polys.find((p) => inRing(x, y, p[0]!));
    if (host) host.push(h);
    else polys.push([h]);
  }
  return polys;
}

export interface Zone {
  zone_id: string;
  name: string;
  school_ids: string[];
  feature: Feature<MultiPolygon>;
  bbox: [number, number, number, number];
}

export function bboxOf(coords: Position[][][]): [number, number, number, number] {
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity;
  for (const p of coords)
    for (const r of p)
      for (const [x, y] of r) {
        a = Math.min(a, x!);
        b = Math.min(b, y!);
        c = Math.max(c, x!);
        d = Math.max(d, y!);
      }
  return [a, b, c, d];
}

/** 점이 든 통학구역(구역 id 순 첫 구역). 없으면 null. 여럿이면 overlap에 수를 남긴다 */
export function zoneAt(
  lon: number,
  lat: number,
  zones: readonly Zone[],
): { zone: Zone; overlap: number } | null {
  const hits = zones.filter(
    (z) =>
      lon >= z.bbox[0] &&
      lon <= z.bbox[2] &&
      lat >= z.bbox[1] &&
      lat <= z.bbox[3] &&
      pointInFeature([lon, lat], z.feature),
  );
  if (!hits.length) return null;
  hits.sort((a, b) => a.zone_id.localeCompare(b.zone_id));
  return { zone: hits[0]!, overlap: hits.length };
}

export interface Facilities {
  elem: SchoolPoint[];
  middle: SchoolPoint[];
  /** 전국 학교 id → 학교(통학구역 학교 이름·좌표) */
  schoolById: Map<string, SchoolPoint>;
  academies: AcademyPoint[];
  libraries: LibraryPoint[];
  zones: Zone[] | null;
  /** 어린이집·유치원 자료를 확보하지 못했으면 null */
  daycare: { lon: number; lat: number }[] | null;
  kindergarten: { lon: number; lat: number }[] | null;
}

/**
 * P19 A-3 학원 분야 이름: 1순위(서울시 학원 교습소정보, id 'seoul:')는 원자료 분야(FLD_NM) 그대로,
 * 2순위(상가정보, 서울 밖 조사 범위)는 하나로 묶는다.
 */
export function academyFieldOf(a: Pick<AcademyPoint, 'id' | 'code'>): string {
  return a.id.startsWith('seoul:') ? a.code || '분야 없음' : ACADEMY_OUTSIDE_SEOUL_LABEL;
}

/** 반경 안 학원 분야별 건수(분야 이름 순). 합은 countWithin과 같다 */
export function academyFieldsWithin(
  at: { lon: number; lat: number },
  list: readonly AcademyPoint[],
  radiusM: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of list) {
    if (countWithin(at, [a], radiusM) === 0) continue;
    const k = academyFieldOf(a);
    out[k] = (out[k] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).sort((x, y) => x[0].localeCompare(y[0])));
}

const ref = (s: SchoolPoint, dist_m: number): SchoolRef => ({
  school_id: s.id,
  name: s.name,
  dist_m,
});

/** 단지 하나의 교육 시설 거리·개수 */
export function complexEducation(
  p: Pick<AppPoint, 'complexId' | 'assetType' | 'bjd' | 'lon' | 'lat' | 'coord'>,
  f: Facilities,
): { row: ComplexEducation; zoneOverlap: number } {
  const at = { lon: p.lon, lat: p.lat };
  const ne = nearestOf(at, f.elem);
  const nm = nearestOf(at, f.middle);
  let zone: SchoolRef | null = null;
  let overlap = 0;
  if (f.zones) {
    const z = zoneAt(p.lon, p.lat, f.zones);
    if (z) {
      overlap = z.overlap;
      // 구역에 학교가 여럿(공동학구)이면 가장 가까운 학교
      const cands = z.zone.school_ids
        .map((id) => f.schoolById.get(id))
        .filter((s): s is SchoolPoint => !!s);
      const best = nearestOf(at, cands);
      if (best) zone = ref(best.item, best.dist_m);
    }
  }
  const nl = nearestOf(at, f.libraries);
  return {
    zoneOverlap: overlap,
    row: {
      id: p.complexId,
      asset: p.assetType,
      bjd_code: p.bjd,
      loc_basis: p.coord === 'origin' ? 'origin_point' : 'gis_centroid',
      elem: {
        zone,
        nearest: ne ? ref(ne.item, ne.dist_m) : null,
        zone_basis: zone ? 'school_zone' : 'none',
      },
      middle: { nearest: nm ? ref(nm.item, nm.dist_m) : null },
      academies: {
        r500: countWithin(at, f.academies, ACADEMY_RADII_M[0]),
        r1000: countWithin(at, f.academies, ACADEMY_RADII_M[1]),
        basis: 'point',
        r1000_fields: academyFieldsWithin(at, f.academies, ACADEMY_RADII_M[1]),
      },
      library: { nearest: nl ? { name: nl.item.name, dist_m: nl.dist_m } : null },
      childcare:
        f.daycare && f.kindergarten
          ? {
              daycare_r500: countWithin(at, f.daycare, CHILDCARE_RADIUS_M),
              kindergarten_r500: countWithin(at, f.kindergarten, CHILDCARE_RADIUS_M),
              nearest_daycare_m: nearestOf(at, f.daycare)?.dist_m ?? null,
              nearest_kindergarten_m: nearestOf(at, f.kindergarten)?.dist_m ?? null,
            }
          : null,
    },
  };
}

type DongFeature = Feature<Polygon | MultiPolygon, { bjd_code: string; name: string }>;

/** 법정동 경계 안 시설 수(동 칸 하나에 한 번만 센다) */
export function dongEducation(dongs: readonly DongFeature[], f: Facilities): DongEducation[] {
  const count = (list: readonly { lon: number; lat: number }[], d: DongFeature) =>
    list.filter((x) => pointInFeature([x.lon, x.lat], d)).length;
  return dongs
    .map((d) => ({
      bjd_code: d.properties.bjd_code,
      dong_name: d.properties.name,
      elem_schools: count(f.elem, d),
      middle_schools: count(f.middle, d),
      academies: count(f.academies, d),
      libraries: count(f.libraries, d),
      daycare: f.daycare ? count(f.daycare, d) : null,
      kindergarten: f.kindergarten ? count(f.kindergarten, d) : null,
    }))
    .sort((a, b) => a.bjd_code.localeCompare(b.bjd_code));
}

/** 표시용 도형 줄이기(Douglas–Peucker, 허용 오차 m). 판정은 줄이기 전 도형으로 한다 */
export function simplifyRing(ring: Position[], tolM: number): Position[] {
  if (ring.length <= 4) return ring;
  const lat0 = (ring[0]![1]! * Math.PI) / 180;
  const kx = 111320 * Math.cos(lat0);
  const ky = 110574;
  const keep = new Array<boolean>(ring.length).fill(false);
  keep[0] = keep[ring.length - 1] = true;
  const stack: [number, number][] = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = [ring[a]![0]! * kx, ring[a]![1]! * ky];
    const [bx, by] = [ring[b]![0]! * kx, ring[b]![1]! * ky];
    let best = -1;
    let bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [ring[i]![0]! * kx, ring[i]![1]! * ky];
      const dx = bx - ax,
        dy = by - ay;
      const L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > best) {
        best = d;
        bi = i;
      }
    }
    if (best > tolM && bi > 0) {
      keep[bi] = true;
      stack.push([a, bi], [bi, b]);
    }
  }
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : ring;
}

export const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** 소수 자리 다시 확인용(정수 m) */
export const distM = distanceMInt;
