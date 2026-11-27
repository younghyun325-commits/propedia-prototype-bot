/**
 * P60 §3 그림 픽셀 → 경도·위도 변환(순수 함수).
 *
 * - 경위도는 맞춘 점들의 평균 위도에서 평면(m)으로 편 뒤 푼다(구역 수백 m라 오차 0.1% 안팎).
 * - 그림의 y는 아래로 커지고 지도 북쪽은 위라 y를 뒤집어(−y) 푼다(닮음 변환은 뒤집기를 못 하므로).
 * - 닮음 변환(이동·회전·확대 4개 값, 최소제곱)이 기본. 점이 6개 이상이고 affine의 오차가 닮음보다 30% 넘게 작으면 affine(AFFINE_GAIN).
 * - rms_m = 맞춘 점마다 (변환한 점 − 지도 점) 거리의 제곱평균제곱근(m).
 */
export type Px = readonly [number, number];
export type LngLat = readonly [number, number];

const M_PER_DEG_LAT = 111_320;
/** affine을 고르는 기준: 점 6개 이상 + 오차가 닮음보다 30% 넘게 줄 때 */
export const AFFINE_MIN_POINTS = 6;
export const AFFINE_GAIN = 0.3;

export interface LocalFrame {
  lat0: number;
  lng0: number;
  kx: number;
  ky: number;
}
export function localFrame(points: readonly LngLat[]): LocalFrame {
  const lat0 = points.reduce((s, p) => s + p[1], 0) / points.length;
  const lng0 = points.reduce((s, p) => s + p[0], 0) / points.length;
  return { lat0, lng0, kx: M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180), ky: M_PER_DEG_LAT };
}
export const toLocal = (f: LocalFrame, p: LngLat): [number, number] => [(p[0] - f.lng0) * f.kx, (p[1] - f.lat0) * f.ky];
export const fromLocal = (f: LocalFrame, p: readonly [number, number]): [number, number] => [p[0] / f.kx + f.lng0, p[1] / f.ky + f.lat0];

/** 2×3 행렬 [a, b, c, d, e, f]: X = a·x + b·y + c, Y = d·x + e·y + f (x, y = 그림 픽셀, y는 뒤집은 값) */
export type Mat = [number, number, number, number, number, number];

export function fitSimilarity(src: readonly (readonly [number, number])[], dst: readonly (readonly [number, number])[]): Mat {
  const n = src.length;
  const sx = src.reduce((s, p) => s + p[0], 0) / n;
  const sy = src.reduce((s, p) => s + p[1], 0) / n;
  const dx = dst.reduce((s, p) => s + p[0], 0) / n;
  const dy = dst.reduce((s, p) => s + p[1], 0) / n;
  let num1 = 0;
  let num2 = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const x = src[i]![0] - sx;
    const y = src[i]![1] - sy;
    const X = dst[i]![0] - dx;
    const Y = dst[i]![1] - dy;
    num1 += x * X + y * Y;
    num2 += x * Y - y * X;
    den += x * x + y * y;
  }
  if (den === 0) throw new Error('맞춘 점이 모두 같은 자리예요');
  const a = num1 / den;
  const b = num2 / den;
  // X = a x − b y + tx, Y = b x + a y + ty
  return [a, -b, dx - a * sx + b * sy, b, a, dy - b * sx - a * sy];
}

function solve3(m: number[][], v: number[]): [number, number, number] {
  // 크라머 공식(3×3)
  const det = (a: number[][]) =>
    a[0]![0]! * (a[1]![1]! * a[2]![2]! - a[1]![2]! * a[2]![1]!) - a[0]![1]! * (a[1]![0]! * a[2]![2]! - a[1]![2]! * a[2]![0]!) + a[0]![2]! * (a[1]![0]! * a[2]![1]! - a[1]![1]! * a[2]![0]!);
  const d = det(m);
  if (Math.abs(d) < 1e-12) throw new Error('맞춘 점이 한 줄에 있어 affine을 풀 수 없어요');
  const col = (k: number) => m.map((row, i) => row.map((x, j) => (j === k ? v[i]! : x)));
  return [det(col(0)) / d, det(col(1)) / d, det(col(2)) / d];
}

export function fitAffine(src: readonly (readonly [number, number])[], dst: readonly (readonly [number, number])[]): Mat {
  let sxx = 0, sxy = 0, sx = 0, syy = 0, sy = 0;
  let bxX = 0, byX = 0, bX = 0, bxY = 0, byY = 0, bY = 0;
  const n = src.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = src[i]!;
    const [X, Y] = dst[i]!;
    sxx += x * x; sxy += x * y; sx += x; syy += y * y; sy += y;
    bxX += x * X; byX += y * X; bX += X; bxY += x * Y; byY += y * Y; bY += Y;
  }
  const N = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const [a, b, c] = solve3(N, [bxX, byX, bX]);
  const [d, e, f] = solve3(N, [bxY, byY, bY]);
  return [a, b, c, d, e, f];
}

export const applyMat = (m: Mat, p: readonly [number, number]): [number, number] => [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]];

export interface Georef {
  transform: 'similarity' | 'affine';
  mat: Mat;
  frame: LocalFrame;
  rms_m: number;
  /** 점마다 오차(m, 소수 둘째 자리) */
  residuals_m: number[];
  /** 닮음 변환 오차(affine을 골랐을 때 비교용) */
  rms_similarity_m: number;
}

const flip = (p: Px): [number, number] => [p[0], -p[1]];

function rmsOf(mat: Mat, src: (readonly [number, number])[], dst: (readonly [number, number])[]): { rms: number; res: number[] } {
  const res = src.map((p, i) => {
    const q = applyMat(mat, p);
    return Math.hypot(q[0] - dst[i]![0], q[1] - dst[i]![1]);
  });
  return { rms: Math.sqrt(res.reduce((s, r) => s + r * r, 0) / res.length), res };
}

export const round2 = (x: number) => Math.round(x * 100) / 100;

/** 맞춘 점(그림 픽셀 ↔ 경위도)으로 변환을 푼다. prefer = YAML의 transform(similarity면 위 규칙으로 affine을 고를 수 있음, affine이면 affine) */
export function solveGeoref(points: readonly { px: Px; lnglat: LngLat }[], prefer: 'similarity' | 'affine' = 'similarity'): Georef {
  if (points.length < 4) throw new Error('맞춘 점은 4개 이상이어야 해요');
  const frame = localFrame(points.map((p) => p.lnglat));
  const src = points.map((p) => flip(p.px));
  const dst = points.map((p) => toLocal(frame, p.lnglat));
  const sim = fitSimilarity(src, dst);
  const s = rmsOf(sim, src, dst);
  let pick: { mat: Mat; rms: number; res: number[]; transform: 'similarity' | 'affine' } = { mat: sim, ...s, transform: 'similarity' };
  if (points.length >= AFFINE_MIN_POINTS || prefer === 'affine') {
    const aff = fitAffine(src, dst);
    const a = rmsOf(aff, src, dst);
    if (prefer === 'affine' || (points.length >= AFFINE_MIN_POINTS && a.rms < s.rms * (1 - AFFINE_GAIN))) pick = { mat: aff, ...a, transform: 'affine' };
  }
  return { transform: pick.transform, mat: pick.mat, frame, rms_m: round2(pick.rms), residuals_m: pick.res.map(round2), rms_similarity_m: round2(s.rms) };
}

/** 그림 픽셀 한 점 → [경도, 위도] */
export const pxToLngLat = (g: Georef, p: Px): [number, number] => fromLocal(g.frame, applyMat(g.mat, flip(p)));
