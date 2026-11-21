/**
 * P34 C 강남구 동별 건물 파일 — 순수 함수(tests/p34-buildings-build.test.ts).
 * 높이 정하는 순서(C-3): ① 단지 건물이면 건축물대장 높이 ② GIS건물통합정보 높이 ③ 지상층수 × 층고 규칙(building.floor_height_m, 확인 전)
 *   ④ 둘 다 없으면 'none'(P35에서 그리지 않음). 값이 0이면 없는 것으로 본다(원자료는 고치지 않음, 높이 근거로 쓰지 않을 뿐).
 * 단지 연결(C-4): 건물 PNU가 단지 PNU 목록에 있으면 complex_id. 한 PNU에 용도가 섞이면 단지 용도(공동주택 02·업무시설 14)인 건물만,
 *   건축물대장이 있으면 동 이름이 대장에 있는 건물만 연결한다.
 */

export { HEIGHT_BASES, type HeightBasis } from '../../src/data/buildingFiles';
import type { HeightBasis } from '../../src/data/buildingFiles';
import { isStaleGisDate } from '../register/compute';
/**
 * 동별 건물 파일 속성(이 목록만 남긴다 — 테스트로 고정).
 * P35 B-1 stale: 단지 필지 위에서 그 단지 준공 연도보다 1년 넘게 이른 GIS 건물(철거 전 건물로 보임, P34 D24와 같은 함수 isStaleGisDate) → true. 아니면 속성 없음.
 */
export const BUILDING_PROPS = ['id', 'h', 'floors', 'height_basis', 'complex_id', 'pnu', 'approved_year', 'stale'] as const;

/**
 * P35 B-1 철거 전 건물로 보이는가. 이 PNU에 단지가 있을 때만 판단한다(단지가 아닌 필지의 옛 건물은 찾을 방법이 없어 그대로).
 * 기준 연도: 연결된 단지가 있으면 그 단지, 없으면 같은 PNU 단지 중 가장 이른 준공 연도(덜 빼는 쪽).
 */
export function staleOnComplexPnu(
  approvedDate: string | null,
  link: { complexId: string } | null,
  candidates: readonly { complexId: string }[],
  refYearOf: (complexId: string) => number | null,
): boolean {
  if (!candidates.length) return false;
  if (link) return isStaleGisDate(approvedDate, refYearOf(link.complexId));
  const years = candidates.map((c) => refYearOf(c.complexId)).filter((y): y is number => y !== null);
  return years.length ? isStaleGisDate(approvedDate, Math.min(...years)) : false;
}

/**
 * P36 A-2 건물 id: GIS건물통합식별번호(A1, 28자리)에 'b'를 붙인다(숫자만 있는 문자열은 MapLibre promoteId에서 숫자로 바뀔 수 있어 접두사).
 * 파일 안 순번(옛 `g{n}`)과 달리 원본 판이 바뀌어도 같은 건물이면 같은 값이다. 같은 식별번호가 강남구 안에 둘 이상이면(2026-11-09 파일 1쌍,
 * 한 건물의 도형 둘) 그 행들만 `-{원천도형ID(A0)}`를 더 붙인다. 식별번호가 비면 `s{A0}`. 미래 사업 철거 목록(demolish)이 이 id를 쓴다.
 */
export function stableBuildingIds(rows: readonly { gisId: string; srcId: string }[]): string[] {
  const count = new Map<string, number>();
  for (const r of rows) if (r.gisId) count.set(r.gisId, (count.get(r.gisId) ?? 0) + 1);
  const ids = rows.map((r) => (!r.gisId ? `s${r.srcId}` : (count.get(r.gisId) ?? 0) > 1 ? `b${r.gisId}-${r.srcId}` : `b${r.gisId}`));
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`건물 id가 겹쳐요: ${id}`);
    seen.add(id);
  }
  return ids;
}

export interface RawBuilding {
  id: string;
  pnu: string;
  bjd: string;
  purposeCode: string;
  dongName: string;
  approvedDate: string | null;
  heightM: number | null;
  groundFloors: number | null;
}

export interface ComplexPnuInfo {
  complexId: string;
  assetType: 'apartment' | 'officetel';
  /** 건축물대장 동 이름 → 높이(대장을 받았을 때만) */
  registerHeights: ReadonlyMap<string, number | null> | null;
}

const PURPOSE_PREFIX = { apartment: '02', officetel: '14' } as const;
const pos = (x: number | null): number | null => (x !== null && Number.isFinite(x) && x > 0 ? x : null);
const r1 = (x: number) => Math.round(x * 10) / 10;

/** 단지 연결: 이 PNU의 단지 후보 중 용도·동 이름이 맞는 단지 하나(없으면 null) */
export function linkComplex(b: RawBuilding, candidates: readonly ComplexPnuInfo[], pnuHasMatchingPurpose: (asset: 'apartment' | 'officetel') => boolean): ComplexPnuInfo | null {
  for (const c of candidates) {
    const purposeOk = b.purposeCode.startsWith(PURPOSE_PREFIX[c.assetType]);
    // 같은 PNU에 단지 용도 건물이 있으면 그 용도만 연결(상가·부속 건물은 빼기). 하나도 없으면(용도 비어 있음 등) 모두 연결
    if (!purposeOk && pnuHasMatchingPurpose(c.assetType)) continue;
    if (c.registerHeights && c.registerHeights.size && !c.registerHeights.has(b.dongName)) continue;
    return c;
  }
  return null;
}

export function heightOf(b: RawBuilding, link: ComplexPnuInfo | null, floorHeightM: number | null): { h: number | null; basis: HeightBasis } {
  const reg = link?.registerHeights ? pos(link.registerHeights.get(b.dongName) ?? null) : null;
  if (reg !== null) return { h: r1(reg), basis: 'register' };
  const gis = pos(b.heightM);
  if (gis !== null) return { h: r1(gis), basis: 'gis' };
  const fl = pos(b.groundFloors);
  if (fl !== null && floorHeightM !== null) return { h: r1(fl * floorHeightM), basis: 'floors' };
  return { h: null, basis: 'none' };
}

export function buildingProps(b: RawBuilding, link: ComplexPnuInfo | null, floorHeightM: number | null, stale = false): Record<string, string | number | boolean> {
  const { h, basis } = heightOf(b, link, floorHeightM);
  const out: Record<string, string | number | boolean> = { id: b.id, height_basis: basis, pnu: b.pnu };
  if (h !== null) out.h = h;
  if (b.groundFloors !== null && b.groundFloors > 0) out.floors = b.groundFloors;
  if (link) out.complex_id = link.complexId;
  if (b.approvedDate) out.approved_year = Number(b.approvedDate.slice(0, 4));
  if (stale) out.stale = true;
  return out;
}

// ── 도형 줄이기(평면 좌표 m, Douglas-Peucker) ─────────────
type Pt = [number, number];
function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function dp(pts: readonly Pt[], tol: number, out: Pt[], s: number, e: number) {
  let max = 0;
  let idx = -1;
  for (let i = s + 1; i < e; i++) {
    const d = segDist(pts[i]!, pts[s]!, pts[e]!);
    if (d > max) {
      max = d;
      idx = i;
    }
  }
  if (max > tol && idx > 0) {
    dp(pts, tol, out, s, idx);
    out.push(pts[idx]!);
    dp(pts, tol, out, idx, e);
  }
}
/** 닫힌 고리(첫 점 = 끝 점)를 tol(m) 안에서 줄인다. 4점(삼각형) 밑으로는 줄이지 않는다 */
export function simplifyRing(ring: readonly Pt[], tol: number): Pt[] {
  if (ring.length <= 5 || tol <= 0) return [...ring];
  // 고리를 가장 먼 두 점에서 나눠 두 줄로 줄인다(닫힌 고리 시작점 효과 줄이기)
  const a = 0;
  let b = 0;
  let far = -1;
  for (let i = 1; i < ring.length - 1; i++) {
    const d = Math.hypot(ring[i]![0] - ring[a]![0], ring[i]![1] - ring[a]![1]);
    if (d > far) {
      far = d;
      b = i;
    }
  }
  const out: Pt[] = [ring[a]!];
  dp(ring, tol, out, a, b);
  out.push(ring[b]!);
  dp(ring, tol, out, b, ring.length - 1);
  out.push(ring[ring.length - 1]!);
  return out.length >= 4 ? out : [...ring];
}

export const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** 높이 ÷ 층수 중앙값(열 해석 검사, 2.5~6m 밖이면 열을 잘못 본 것) */
export function medianStoreyHeight(rows: readonly { heightM: number | null; groundFloors: number | null }[]): number | null {
  const v = rows
    .filter((r) => pos(r.heightM) !== null && pos(r.groundFloors) !== null)
    .map((r) => r.heightM! / r.groundFloors!)
    .sort((x, y) => x - y);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}
