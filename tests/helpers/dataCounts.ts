/**
 * P63-0 §5 자료가 바뀌면 달라지는 개수를 테스트에 숫자로 박지 않고 자료 파일에서 읽는다(P61-2에서 사업 수 2를 박아 둔 검사 9건이 깨진 뒤).
 * 기대값을 "무엇을 세는지"로 다시 계산한다 — 검사 대상 함수 자체를 부르지 않는다(같은 함수면 검사가 아님).
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

const ROOT = process.cwd();
const readJson = <T>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8')) as T;
/** 모형 기록 폴더(작은 YAML — GIS 원본 아님) */
export const MASSING_RECORD_DIR = path.join(ROOT, 'data-src', 'manual', 'massing');

/** 결과 파일 future-projects.json에서 권리 보류가 아닌 사업 id(지도에 그리는 사업) */
export function drawnProjectIds(file: { projects: { id: string; rights_hold?: boolean }[] } = readJson('public', 'data', 'gangnam', 'future-projects.json')): string[] {
  return file.projects.filter((p) => !p.rights_hold).map((p) => p.id);
}

/** 모형 기록(<사업 id>.yaml)마다 [사업 id, lod] — 사람이 쓴 기록이 원본 */
export function massingRecords(dir = MASSING_RECORD_DIR): [string, number][] {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((f) => {
      const y = YAML.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { project: string; lod: number };
      return [y.project, y.lod];
    });
}

/**
 * P63-1 §8-6 단지 수 묶음(아파트·오피스텔·합·대표점 있음·위치 없음) — 단지 자료 파일에서 직접 센다.
 * 판정 함수를 부르지 않는다(신호등 대상 = 아파트 complexes.json + 오피스텔 officetels-complexes.json, 점 = complex-points.json).
 */
export function complexCounts(
  apt: { complexes: unknown[] } = readJson('public', 'data', 'gangnam', 'complexes.json'),
  of: { complexes: unknown[] } = readJson('public', 'data', 'gangnam', 'officetels-complexes.json'),
  pts: { points: Record<string, unknown>; no_location: unknown[] } = readJson('public', 'data', 'gangnam', 'complex-points.json'),
): { apartment: number; officetel: number; total: number; located: number; noLocation: number } {
  return {
    apartment: apt.complexes.length,
    officetel: of.complexes.length,
    total: apt.complexes.length + of.complexes.length,
    located: Object.keys(pts.points).length,
    noLocation: pts.no_location.length,
  };
}

/** 오피스텔 단지 수(officetels-complexes.json) */
export function officetelCount(): number {
  return readJson<{ complexes: unknown[] }>('public', 'data', 'gangnam', 'officetels-complexes.json').complexes.length;
}

/** 계획 사업 구역 안 대표점 단지 수 — 대표점(complex-points.json)·구역(future-projects.json zone)으로 직접(점이 다각형 안, 짝수-홀수 규칙) */
export function insideZoneCount(
  points: { points: Record<string, { lng: number; lat: number }> } = readJson('public', 'data', 'gangnam', 'complex-points.json'),
  future: { projects: { zone: unknown; rights_hold?: boolean }[] } = readJson('public', 'data', 'gangnam', 'future-projects.json'),
): number {
  const polys: number[][][][] = [];
  for (const p of future.projects) {
    if (p.rights_hold || !p.zone) continue;
    // 결과 파일의 zone = 다각형 목록(Poly[] — 다각형마다 [바깥 고리, 구멍…])
    polys.push(...(p.zone as number[][][][]));
  }
  const inRing = (x: number, y: number, r: number[][]) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i]!, [xj, yj] = r[j]!;
      if (yi! > y !== yj! > y && x < ((xj! - xi!) * (y - yi!)) / (yj! - yi!) + xi!) c = !c;
    }
    return c;
  };
  const inPoly = (x: number, y: number, poly: number[][][]) => inRing(x, y, poly[0]!) && !poly.slice(1).some((h) => inRing(x, y, h));
  return Object.values(points.points).filter((pt) => polys.some((poly) => inPoly(pt.lng, pt.lat, poly))).length;
}
