/**
 * P36 미래 구역 도형 검사·철거 후보용 작은 기하 함수(순수, 경위도 EPSG:4326).
 * 면적은 도형 가운데 위도에서 평면으로 펴서 잰다(구역 수백 m 크기라 오차는 0.1% 안팎 — 경고 문턱 10%보다 훨씬 작다).
 */
export type Pos = [number, number];
export type Ring = Pos[];
export type Poly = Ring[];

const M_PER_DEG_LAT = 111_320;

/** GeoJSON(도형·Feature·FeatureCollection) → 다각형 목록. 면이 아닌 도형이 있으면 null */
export function polygonsOf(geo: unknown): Poly[] | null {
  const out: Poly[] = [];
  const walk = (g: unknown): boolean => {
    if (!g || typeof g !== 'object') return false;
    const o = g as { type?: string; coordinates?: unknown; geometry?: unknown; features?: unknown[] };
    if (o.type === 'FeatureCollection') return Array.isArray(o.features) && o.features.length > 0 && o.features.every(walk);
    if (o.type === 'Feature') return walk(o.geometry);
    if (o.type === 'Polygon' && Array.isArray(o.coordinates)) {
      out.push(o.coordinates as Poly);
      return true;
    }
    if (o.type === 'MultiPolygon' && Array.isArray(o.coordinates)) {
      out.push(...(o.coordinates as Poly[]));
      return true;
    }
    return false;
  };
  return walk(geo) && out.length ? out : null;
}

const isPos = (p: unknown): p is Pos => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);

function segCross(a: Pos, b: Pos, c: Pos, d: Pos): boolean {
  const o = (p: Pos, q: Pos, r: Pos) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  const o1 = o(a, b, c);
  const o2 = o(a, b, d);
  const o3 = o(c, d, a);
  const o4 = o(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** 고리 문제: 닫히지 않음·점 4개 미만·숫자 아님·자기 교차(이웃하지 않은 두 변이 엇갈림) */
export function ringProblems(ring: unknown): string[] {
  if (!Array.isArray(ring) || !ring.every(isPos)) return ['좌표가 [경도, 위도] 숫자가 아니에요'];
  const r = ring as Ring;
  if (r.length < 4) return ['고리의 점이 4개보다 적어요'];
  const [f, l] = [r[0]!, r[r.length - 1]!];
  if (f[0] !== l[0] || f[1] !== l[1]) return ['고리가 닫히지 않았어요(첫 점 ≠ 끝 점)'];
  const n = r.length - 1;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segCross(r[i]!, r[i + 1]!, r[j]!, r[j + 1]!)) return ['자기 교차가 있어요(변이 서로 엇갈림)'];
    }
  return [];
}

export function inRing(p: Pos, r: Ring): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i]!;
    const [xj, yj] = r[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export const inPoly = (p: Pos, poly: Poly): boolean => inRing(p, poly[0]!) && !poly.slice(1).some((h) => inRing(p, h));
export const inPolys = (p: Pos, polys: readonly Poly[]): boolean => polys.some((q) => inPoly(p, q));

function ringAreaM2(r: Ring, lat0: number): number {
  const kx = M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180);
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j]![0] * kx) * (r[i]![1] * M_PER_DEG_LAT) - (r[i]![0] * kx) * (r[j]![1] * M_PER_DEG_LAT);
  return Math.abs(a) / 2;
}
export function midLat(polys: readonly Poly[]): number {
  const ys = polys.flatMap((p) => p[0]!.map((q) => q[1]));
  return (Math.min(...ys) + Math.max(...ys)) / 2;
}
/** 면적(㎡, 구멍 뺌) */
export function areaM2(polys: readonly Poly[]): number {
  const lat0 = midLat(polys);
  return polys.reduce((s, p) => s + ringAreaM2(p[0]!, lat0) - p.slice(1).reduce((h, r) => h + ringAreaM2(r, lat0), 0), 0);
}

/** 면 중심(바깥 고리 꼭짓점 평균이 아니라 면적 가중 중심, 가장 큰 다각형 기준) */
export function centroid(polys: readonly Poly[]): Pos {
  let best: Poly = polys[0]!;
  let bestA = -1;
  for (const p of polys) {
    const a = areaM2([p]);
    if (a > bestA) [best, bestA] = [p, a];
  }
  const r = best[0]!;
  // P42d A-2: 첫 꼭짓점을 원점으로 옮겨 계산한다(경위도 큰 값끼리 곱하면 작은 건물에서 자릿수가 상쇄돼 중심이 틀렸다 — D73)
  const [ox, oy] = r[0]!;
  let cx = 0;
  let cy = 0;
  let a2 = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xj = r[j]![0] - ox;
    const yj = r[j]![1] - oy;
    const xi = r[i]![0] - ox;
    const yi = r[i]![1] - oy;
    const f = xj * yi - xi * yj;
    cx += (xj + xi) * f;
    cy += (yj + yi) * f;
    a2 += f;
  }
  if (!a2) return [ox, oy];
  return [ox + cx / (3 * a2), oy + cy / (3 * a2)];
}

/** 두 상자가 겹치는가 */
export const bboxOverlap = (a: readonly number[], b: readonly number[]): boolean => a[0]! <= b[2]! && b[0]! <= a[2]! && a[1]! <= b[3]! && b[1]! <= a[3]!;

/**
 * P42d A-2 두 다각형 묶음이 실제로 겹치는가(넓이가 있는 겹침): 한쪽 꼭짓점이 다른 쪽 안 · 다른 쪽 꼭짓점이 이쪽 안 · 변이 엇갈림.
 * 변이 맞닿기만 한 경우는 겹침으로 보지 않는다(엇갈림 판정이 엄격).
 */
export function polysIntersect(a: readonly Poly[], b: readonly Poly[]): boolean {
  if (!bboxOverlap(bbox(a), bbox(b))) return false;
  if (a.some((p) => p[0]!.some((q) => inPolys(q, b)))) return true;
  if (b.some((p) => p[0]!.some((q) => inPolys(q, a)))) return true;
  for (const pa of a)
    for (const ra of pa)
      for (const pb of b)
        for (const rb of pb)
          for (let i = 0; i + 1 < ra.length; i++) for (let j = 0; j + 1 < rb.length; j++) if (segCross(ra[i]!, ra[i + 1]!, rb[j]!, rb[j + 1]!)) return true;
  return false;
}

export function bbox(polys: readonly Poly[]): [number, number, number, number] {
  const pts = polys.flatMap((p) => p[0]!);
  return [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
}

/**
 * 건물이 구역과 겹친 비율(0~1): 건물 상자 안 격자 점 중 건물 안에 든 점을 세고, 그중 구역 안에도 든 점의 비율(n×n 표본, 기본 12).
 * 정확한 다각형 자르기 대신 표본 비율이라 경계 근처 건물을 가려내는 데만 쓴다.
 */
export function overlapRatio(building: readonly Poly[], zone: readonly Poly[], n = 12): number {
  const [x0, y0, x1, y1] = bbox(building);
  let inB = 0;
  let inBoth = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const p: Pos = [x0 + ((i + 0.5) / n) * (x1 - x0), y0 + ((j + 0.5) / n) * (y1 - y0)];
      if (!inPolys(p, building)) continue;
      inB++;
      if (inPolys(p, zone)) inBoth++;
    }
  return inB ? inBoth / inB : 0;
}

export const round6 = (x: number) => Math.round(x * 1e6) / 1e6;
/** 좌표를 소수 6자리로 */
export function roundPolys(polys: readonly Poly[]): Poly[] {
  return polys.map((p) => p.map((r) => r.map(([x, y]) => [round6(x), round6(y)] as Pos)));
}
