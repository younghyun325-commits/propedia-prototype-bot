/**
 * DS5-4 P0-1(D490) 위치 점이 없는 단지 → 연속지적도 필지 도형 중심(순수 함수, 네트워크 없음).
 * 검사 세 가지(하나라도 걸리면 넣지 않고 까닭만 남김):
 *  ① 강남구 경계 안 또는 경계에서 200m 안(FILL_RULE.guMarginM)
 *  ② 같은 필지(PNU)의 다른 자료 점(GIS 건물 중심점·중개사무소 원자료 좌표)이 있으면 모두 100m 안(FILL_RULE.otherMaxM)
 *  ③ 다른 단지 점(기존 점 + 이번에 채운 점)과 10m 안이면 겹침(FILL_RULE.overlapM) — 겹친 쪽 둘 다 넣지 않음
 */
import type { MultiPolygon, Polygon, Position } from 'geojson';
import { haversineM } from '../../src/engine/geoDistance';
import type { ComplexPointsFilled, FillRejectReason } from '../../src/data/complexPointsFilled';

export const FILL_RULE = { guMarginM: 200, otherMaxM: 100, overlapM: 10, grid: 40 } as const;

export interface ParcelIn {
  id: string;
  pnus: string[];
  geometry: Polygon | MultiPolygon;
}
export interface OtherPoint {
  kind: 'gis' | 'broker';
  pnu: string;
  lng: number;
  lat: number;
}
type Ring = Position[];

const ringArea = (r: Ring) => {
  let a = 0;
  for (let i = 0; i < r.length - 1; i++) a += r[i]![0]! * r[i + 1]![1]! - r[i + 1]![0]! * r[i]![1]!;
  return a / 2;
};
const inRing = (p: Position, r: Ring) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i] as [number, number];
    const [xj, yj] = r[j] as [number, number];
    if (yi > p[1]! !== yj > p[1]! && p[0]! < ((xj - xi) * (p[1]! - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export const inPolygon = (p: Position, poly: Ring[]) => inRing(p, poly[0]!) && !poly.slice(1).some((h) => inRing(p, h));
export const polysOf = (g: Polygon | MultiPolygon): Ring[][] => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

/** 가장 큰 덩어리의 면적 중심, 그 점이 도형 밖이면 도형 안 격자점 중 중심에 가장 가까운 점 */
export function parcelCenter(g: Polygon | MultiPolygon): { lng: number; lat: number; how: 'centroid' | 'inside_grid' } | null {
  let best: Ring[] | null = null;
  let ba = -1;
  for (const pl of polysOf(g)) {
    const a = Math.abs(ringArea(pl[0]!));
    if (a > ba) {
      ba = a;
      best = pl;
    }
  }
  if (!best) return null;
  const r = best[0]!;
  let A = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const f = r[i]![0]! * r[i + 1]![1]! - r[i + 1]![0]! * r[i]![1]!;
    A += f;
    cx += (r[i]![0]! + r[i + 1]![0]!) * f;
    cy += (r[i]![1]! + r[i + 1]![1]!) * f;
  }
  if (A === 0) return null;
  A /= 2;
  const c: Position = [cx / (6 * A), cy / (6 * A)];
  const round = (v: number) => Math.round(v * 1e6) / 1e6;
  if (inPolygon(c, best)) return { lng: round(c[0]!), lat: round(c[1]!), how: 'centroid' };
  const xs = r.map((v) => v[0]!);
  const ys = r.map((v) => v[1]!);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let pick: Position | null = null;
  let bd = Infinity;
  for (let i = 1; i < FILL_RULE.grid; i++)
    for (let j = 1; j < FILL_RULE.grid; j++) {
      const q: Position = [x0 + ((x1 - x0) * i) / FILL_RULE.grid, y0 + ((y1 - y0) * j) / FILL_RULE.grid];
      if (!inPolygon(q, best)) continue;
      const d = haversineM(q[0]!, q[1]!, c[0]!, c[1]!);
      if (d < bd) {
        bd = d;
        pick = q;
      }
    }
  return pick ? { lng: round(pick[0]!), lat: round(pick[1]!), how: 'inside_grid' } : null;
}

/** 점과 선분 사이 거리(m, 작은 범위 평면 근사) */
const segDistM = (p: Position, a: Position, b: Position) => {
  const kx = Math.cos((p[1]! * Math.PI) / 180) * 111320;
  const ky = 110540;
  const ax = (a[0]! - p[0]!) * kx;
  const ay = (a[1]! - p[1]!) * ky;
  const bx = (b[0]! - p[0]!) * kx;
  const by = (b[1]! - p[1]!) * ky;
  const dx = bx - ax;
  const dy = by - ay;
  let t = -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + t * dx, ay + t * dy);
};

/** 구 경계까지 거리(안이면 0) */
export function distToAreaM(p: Position, areas: readonly (Polygon | MultiPolygon)[]): number {
  if (areas.some((g) => polysOf(g).some((pl) => inPolygon(p, pl)))) return 0;
  let m = Infinity;
  for (const g of areas) for (const pl of polysOf(g)) for (const r of pl) for (let i = 0; i < r.length - 1; i++) m = Math.min(m, segDistM(p, r[i]!, r[i + 1]!));
  return m;
}

export function fillPoints(args: {
  targets: readonly string[];
  parcels: ReadonlyMap<string, ParcelIn>;
  existing: Readonly<Record<string, { lng: number; lat: number }>>;
  gu: readonly (Polygon | MultiPolygon)[];
  others: readonly OtherPoint[];
  source: ComplexPointsFilled['source'];
}): ComplexPointsFilled {
  const rejected: ComplexPointsFilled['rejected'] = [];
  const reject = (id: string, reason: FillRejectReason, detail: string) => rejected.push({ id, reason, detail });
  const cand: { id: string; lng: number; lat: number; how: 'centroid' | 'inside_grid' }[] = [];
  const othersBy = new Map<string, OtherPoint[]>();
  for (const o of args.others) (othersBy.get(o.pnu) ?? othersBy.set(o.pnu, []).get(o.pnu)!).push(o);
  for (const id of [...args.targets].sort()) {
    const par = args.parcels.get(id);
    const c = par ? parcelCenter(par.geometry) : null;
    if (!par || !c) {
      reject(id, 'no_parcel', '필지 도형이 없어요(PNU 없음 또는 연속지적도에 없음)');
      continue;
    }
    const dg = distToAreaM([c.lng, c.lat], args.gu);
    if (dg > FILL_RULE.guMarginM) {
      reject(id, 'outside_gu', `강남구 경계에서 ${Math.round(dg)}m`);
      continue;
    }
    const far = par.pnus.flatMap((p) => othersBy.get(p) ?? []).map((o) => ({ o, d: Math.round(haversineM(c.lng, c.lat, o.lng, o.lat)) })).filter((x) => x.d > FILL_RULE.otherMaxM);
    if (far.length) {
      reject(id, 'far_from_other_source', `같은 필지의 ${far[0]!.o.kind === 'gis' ? 'GIS 건물 중심점' : '중개사무소 원자료 점'}과 ${far[0]!.d}m`);
      continue;
    }
    cand.push({ id, ...c });
  }
  const overlap = new Set<string>();
  const exist = Object.entries(args.existing);
  for (const a of cand) {
    for (const [eid, e] of exist)
      if (eid !== a.id && haversineM(a.lng, a.lat, e.lng, e.lat) <= FILL_RULE.overlapM) {
        overlap.add(a.id);
        reject(a.id, 'overlaps_other_complex', `${eid} 점과 ${Math.round(haversineM(a.lng, a.lat, e.lng, e.lat))}m`);
        break;
      }
  }
  for (const a of cand)
    for (const b of cand)
      if (a.id < b.id && haversineM(a.lng, a.lat, b.lng, b.lat) <= FILL_RULE.overlapM) {
        const d = Math.round(haversineM(a.lng, a.lat, b.lng, b.lat));
        for (const [x, y] of [
          [a, b],
          [b, a],
        ] as const)
          if (!overlap.has(x.id)) {
            overlap.add(x.id);
            reject(x.id, 'overlaps_other_complex', `${y.id} 점과 ${d}m(둘 다 이번에 채우려던 단지)`);
          }
      }
  const points: ComplexPointsFilled['points'] = {};
  for (const a of cand) if (!overlap.has(a.id)) points[a.id] = { lng: a.lng, lat: a.lat, source: 'area_center', how: a.how };
  rejected.sort((x, y) => x.id.localeCompare(y.id));
  return {
    _note: 'npm run build:points-filled가 만든 파일(손으로 고치지 않음). 새 흐름 사실(마스터 center·생활·교통)에서만 complex-points.json과 합쳐 읽는다(D490).',
    basis: 'parcel_center',
    source: args.source,
    rule: `필지 도형(가장 큰 덩어리) 면적 중심 — 밖이면 도형 안 격자점 · 강남구 경계 ${FILL_RULE.guMarginM}m 안 · 같은 필지 다른 자료 점 ${FILL_RULE.otherMaxM}m 안 · 다른 단지 점 ${FILL_RULE.overlapM}m 안이면 겹침`,
    counts: { targets: args.targets.length, filled: Object.keys(points).length, rejected: rejected.length },
    points,
    rejected,
  };
}
