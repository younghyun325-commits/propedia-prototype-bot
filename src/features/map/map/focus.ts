/**
 * P13 D-3 동 강조(순수 함수, 테스트: focus.test.ts).
 * - buildFocusMask: 바깥 = 강남구(법정동 전체) bbox를 5km 넓힌 사각형, 구멍 = 고른 동의 외곽 고리. 동 안의 구멍(다른 땅)은
 *   덮개 조각으로 다시 덮는다 → MultiPolygon. 흰색 fill-opacity 0.6으로 그린다.
 * - pointInFeature: 홀짝 규칙(구멍 포함) 점-면 판정. pointFocus: 안 / 경계 100m 안 / 밖.
 * - tagBjd: bjd_code가 없는 도형(사업·영향권·규제)에 대표점이 든 동을, 사업 필지는 PNU 앞 10자리를 붙인다.
 * - maxBoundsFor: 고른 동 bbox + 500m(이동 범위).
 * 좌표는 [경도, 위도](EPSG:4326). 거리는 위도 보정 평면 근사(동 크기에서 충분).
 */
import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon, Position } from 'geojson';

export type Area = Polygon | MultiPolygon;
export type Bounds = [[number, number], [number, number]];
export type DongProps = { bjd_code?: string; name?: string };

const M_PER_DEG_LAT = 111_320;
export const FOCUS = {
  /** 덮개 바깥 사각형: 구 bbox + 5km */
  maskPadM: 5000,
  /** 이동 범위: 동 bbox + 500m */
  boundsPadM: 500,
  /** 경계에서 이 거리 안의 점은 흐리게 남긴다 */
  nearM: 100,
  /** 경계 근처 점의 투명도 */
  nearOpacity: 0.4,
  maskOpacity: 0.6,
  lineWidth: 2.5,
} as const;

export function polygonsOf(g: Area): Position[][][] {
  return g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
}

export function bboxOfAreas(geoms: Area[]): Bounds | null {
  let w = Infinity,
    s = Infinity,
    e = -Infinity,
    n = -Infinity;
  for (const g of geoms)
    for (const poly of polygonsOf(g))
      for (const ring of poly)
        for (const p of ring) {
          const x = p[0]!,
            y = p[1]!;
          if (x < w) w = x;
          if (x > e) e = x;
          if (y < s) s = y;
          if (y > n) n = y;
        }
  return Number.isFinite(w) ? [[w, s], [e, n]] : null;
}

/** bbox를 m만큼 넓힌다(위도 보정) */
export function padBoundsM(b: Bounds, m: number): Bounds {
  const [[w, s], [e, n]] = b;
  const lat = (s + n) / 2;
  const dLat = m / M_PER_DEG_LAT;
  const dLon = m / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
  return [
    [w - dLon, s - dLat],
    [e + dLon, n + dLat],
  ];
}

const reversed = (r: Position[]) => [...r].reverse();

export function findDong<P extends DongProps>(
  fc: FeatureCollection<Area, P>,
  code: string,
): Feature<Area, P> | null {
  return fc.features.find((f) => f.properties?.bjd_code === code) ?? null;
}

/**
 * 고른 동만 뚫린 덮개. 동이 없으면 null.
 * 첫 폴리곤 = [바깥 사각형, 동 외곽 고리들(반대 방향)], 나머지 = 동 안 구멍 고리(그 자리는 다시 덮는다).
 */
export function buildFocusMask(
  bjdFc: FeatureCollection<Area, DongProps>,
  code: string,
): Feature<MultiPolygon, { bjd_code: string }> | null {
  const dong = findDong(bjdFc, code);
  const all = bboxOfAreas(bjdFc.features.map((f) => f.geometry));
  if (!dong || !all) return null;
  const [[w, s], [e, n]] = padBoundsM(all, FOCUS.maskPadM);
  const outer: Position[] = [
    [w, s],
    [e, s],
    [e, n],
    [w, n],
    [w, s],
  ];
  const holes: Position[][] = [];
  const refill: Position[][][] = [];
  for (const poly of polygonsOf(dong.geometry)) {
    const [ring, ...inner] = poly;
    if (ring) holes.push(reversed(ring));
    for (const h of inner) refill.push([reversed(h)]);
  }
  return {
    type: 'Feature',
    properties: { bjd_code: code },
    geometry: { type: 'MultiPolygon', coordinates: [[outer, ...holes], ...refill] },
  };
}

function inRing(x: number, y: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!,
      yi = ring[i]![1]!,
      xj = ring[j]![0]!,
      yj = ring[j]![1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 점이 면 안에 있는지(구멍 안이면 밖). 경계 위 점은 어느 쪽이든 될 수 있다 */
export function pointInFeature(pt: [number, number], f: Feature<Area> | Area): boolean {
  const g = 'type' in f && f.type === 'Feature' ? f.geometry : (f as Area);
  const [x, y] = pt;
  return polygonsOf(g).some(
    ([outer, ...inner]) => !!outer && inRing(x, y, outer) && !inner.some((h) => inRing(x, y, h)),
  );
}

/** 점에서 면 경계(모든 고리)까지 최단 거리(m) */
export function distanceToBoundaryM(pt: [number, number], f: Feature<Area> | Area): number {
  const g = 'type' in f && f.type === 'Feature' ? f.geometry : (f as Area);
  const kx = M_PER_DEG_LAT * Math.cos((pt[1] * Math.PI) / 180);
  const ky = M_PER_DEG_LAT;
  let best = Infinity;
  for (const poly of polygonsOf(g))
    for (const ring of poly)
      for (let i = 1; i < ring.length; i++) {
        const ax = (ring[i - 1]![0]! - pt[0]) * kx,
          ay = (ring[i - 1]![1]! - pt[1]) * ky;
        const bx = (ring[i]![0]! - pt[0]) * kx,
          by = (ring[i]![1]! - pt[1]) * ky;
        const dx = bx - ax,
          dy = by - ay;
        const L = dx * dx + dy * dy;
        const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
        best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
      }
  return best;
}

export type PointFocus = 'in' | 'near' | 'out';

/** 안 → 'in', 밖이지만 경계 nearM 안 → 'near', 그 밖 → 'out' */
export function pointFocus(pt: [number, number], dong: Feature<Area>, nearM: number = FOCUS.nearM): PointFocus {
  if (pointInFeature(pt, dong)) return 'in';
  return distanceToBoundaryM(pt, dong) <= nearM ? 'near' : 'out';
}

/** 점 레이어를 고른 동 기준으로 거른다: 'out'은 빼고, 남긴 점에 focus 속성('in'·'near')을 붙인다 */
export function focusPoints<P extends object>(
  fc: FeatureCollection<Point, P>,
  dong: Feature<Area> | null,
  nearM: number = FOCUS.nearM,
): FeatureCollection<Point, P & { focus: PointFocus }> {
  const features: Feature<Point, P & { focus: PointFocus }>[] = [];
  for (const f of fc.features) {
    const c = f.geometry.coordinates;
    const focus: PointFocus = dong ? pointFocus([c[0]!, c[1]!], dong, nearM) : 'in';
    if (focus !== 'out') features.push({ ...f, properties: { ...f.properties, focus } });
  }
  return { ...fc, features };
}

/** 면의 대표점: 가장 큰 외곽 고리 꼭짓점 평균(동 판정용) */
function roughCenter(g: Area): [number, number] | null {
  let best: Position[] | null = null;
  let bestN = -1;
  for (const poly of polygonsOf(g)) {
    const r = poly[0];
    if (r && r.length > bestN) {
      best = r;
      bestN = r.length;
    }
  }
  if (!best || !best.length) return null;
  const n = best.length - (best.length > 1 ? 1 : 0);
  let x = 0,
    y = 0;
  for (let i = 0; i < n; i++) {
    x += best[i]![0]!;
    y += best[i]![1]!;
  }
  return [x / n, y / n];
}

/**
 * bjd_code가 없는 도형에 동 코드를 붙인다. pnu가 있으면 앞 10자리, 아니면 대표점이 든 동(없으면 null).
 * 이미 bjd_code가 있으면 그대로 둔다.
 */
export function tagBjd<G extends Area, P extends { bjd_code?: string | null; pnu?: string | null }>(
  fc: FeatureCollection<G, P>,
  dongs: FeatureCollection<Area, DongProps>,
): FeatureCollection<G, P & { bjd_code: string | null }> {
  return {
    ...fc,
    features: fc.features.map((f) => {
      const p = f.properties ?? ({} as P);
      if (p.bjd_code) return f as Feature<G, P & { bjd_code: string | null }>;
      let code: string | null = p.pnu && /^\d{19}$/.test(p.pnu) ? p.pnu.slice(0, 10) : null;
      if (!code && f.geometry) {
        const c = roughCenter(f.geometry);
        code = c ? (dongs.features.find((d) => pointInFeature(c, d))?.properties?.bjd_code ?? null) : null;
      }
      return { ...f, properties: { ...p, bjd_code: code } };
    }),
  };
}

/** 지도 레이어 필터: 그 동의 도형만 */
export function dongFilter(code: string | null): unknown[] | null {
  return code ? ['==', ['get', 'bjd_code'], code] : null;
}

/** 이동 범위(maxBounds): 고른 동 bbox + 500m. 동이 없으면 null */
export function maxBoundsFor(
  bjdFc: FeatureCollection<Area, DongProps>,
  code: string,
  padM: number = FOCUS.boundsPadM,
): Bounds | null {
  const d = findDong(bjdFc, code);
  const b = d ? bboxOfAreas([d.geometry]) : null;
  return b ? padBoundsM(b, padM) : null;
}
