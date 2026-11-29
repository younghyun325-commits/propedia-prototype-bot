/**
 * P60 계획 모형 만들기·검사(순수 함수, 파일을 읽고 쓰지 않음 — io.ts·build.ts·check.ts가 쓴다).
 *
 * buildMassing: YAML 기록 + 구역 도형 + 지금 건물 → 결과 파일(MassingFile)·목록 한 줄·메타(오차).
 *   동 높이 = (base_floors + floors) × floor_height_m, 바닥 높이 = base_floors × floor_height_m. 좌표는 소수 6자리.
 *   hide_existing = 구역과 실제로 겹치고 바닥의 절반 이상이 구역 안인 지금 건물 id(stale 제외 — 3D에서 이미 빠짐).
 * checkMassing: §4 규칙(실패 fail / 경고 warn). 실패가 하나라도 있으면 build:massing은 아무것도 쓰지 않는다.
 */
import { areaM2, bbox as bboxOf, overlapRatio, polysIntersect, ringProblems, round6, type Poly, type Pos } from '../future/geo';
import type { FloorHeightBasis, FloorsSource, MassingFile, MassingIndexEntry } from '../../src/data/massing';
import type { MassingYaml } from './schema';
import { pxToLngLat, solveGeoref, type Georef } from './transform';

/** 검사 기준(표시·검사 상수 — 규제 값이 아님, D225~D227) */
export const MASSING_RULES = {
  /** 동 바닥 중 구역 안 비율 하한 */
  insideZoneMin: 0.95,
  /** 동끼리 겹친 비율 상한(포디움-탑 짝은 예외) */
  overlapMax: 0.05,
  /** 바닥 면적 합 ÷ 구역 면적 범위(획지 면적을 모를 때만, 벗어나면 경고) */
  coverageRange: [0.05, 0.6] as const,
  /** P60-2 D232 획지 기준 건폐율: 바닥 면적 합 ÷ 획지 면적 ≤ 고시 상한 + 이 값(따라 그린 오차) — 넘으면 실패 */
  coverageTolerance: 0.03,
  /** P60-2 D231 동 높이가 고시 최고 높이를 넘는지(반올림 허용 m) · 최고층 동 높이와 고시 최고 높이 차(m) */
  heightTolM: 0.5,
  topHeightTolM: 1,
  /** 층 높이 기본값(고시 높이·층수가 둘 다 있지 않고 기록에도 없을 때) */
  defaultFloorHeightM: 3.0,
  /** 위치 맞추기 오차(m): 이하 통과 · 사이 경고(draft만) · 넘으면 실패 */
  rmsPassM: 5,
  rmsFailM: 10,
  /** 구역 안 지금 건물로 보는 바닥 비율 */
  hideExistingMin: 0.5,
  /** 표본 격자(겹침 비율) */
  sampleN: 24,
} as const;

export interface ExistingBuilding {
  id: string;
  stale?: boolean;
  polys: Poly[];
}

export interface MassingContext {
  /** future-projects.json의 그 사업 구역(없으면 null — 실패) */
  zone: Poly[] | null;
  existing: readonly ExistingBuilding[];
}

export interface MassingProblem {
  level: 'fail' | 'warn';
  rule: string;
  message: string;
}

export interface MassingMeta {
  project: string;
  transform: 'similarity' | 'affine';
  rms_m: number;
  rms_similarity_m: number;
  residuals_m: number[];
  /** 바닥 면적 합 ÷ 정비구역 면적 */
  coverage: number | null;
  /** P60-2 D232 바닥 면적 합 ÷ 획지(대지) 면적(획지 면적을 알 때) */
  coverage_lot: number | null;
  footprint_m2: number;
  floor_height_m: number;
  floor_height_basis: FloorHeightBasis;
  floor_height_note: string;
}

/** P60-2 D231 층 높이: 고시 최고 높이·최고 층수가 둘 다 있으면 높이 ÷ 층수, 아니면 기록 값, 없으면 3.0m */
export function resolveFloorHeight(y: Pick<MassingYaml, 'floor_height_m' | 'notice'>): { m: number; basis: FloorHeightBasis; note: string } {
  const { max_height_m: h, max_floors: n } = y.notice;
  if (h && n) return { m: Math.round((h / n) * 10000) / 10000, basis: 'notice_height', note: `고시 최고 높이로 맞춘 층 높이(${h}m ÷ ${n}층)` };
  if (y.floor_height_m) return { m: y.floor_height_m, basis: 'record', note: '기록에 적은 층 높이' };
  return { m: MASSING_RULES.defaultFloorHeightM, basis: 'default', note: `기본 층 높이 ${MASSING_RULES.defaultFloorHeightM}m` };
}

export interface MassingBuilt {
  file: MassingFile;
  index: MassingIndexEntry;
  meta: MassingMeta;
}

const closeRing = (r: Pos[]): Pos[] => (r.length && (r[0]![0] !== r[r.length - 1]![0] || r[0]![1] !== r[r.length - 1]![1]) ? [...r, r[0]!] : r);

export function footprintLngLat(g: Georef, px: readonly (readonly [number, number])[]): Poly {
  return [closeRing(px.map((p) => pxToLngLat(g, p).map(round6) as Pos))];
}

export function buildMassing(y: MassingYaml, ctx: MassingContext): MassingBuilt {
  const g = solveGeoref(y.georef.control_points, y.georef.transform);
  const fhr = resolveFloorHeight(y);
  const fh = fhr.m;
  const features = y.buildings.map((b) => {
    const poly = footprintLngLat(g, b.footprint_px);
    const base = b.base_floors ?? 0;
    return {
      type: 'Feature' as const,
      properties: {
        fid: `${y.project}/${b.id}`,
        project_id: y.project,
        id: b.id,
        ...(b.label ? { label: b.label } : {}),
        part: b.part,
        floors: b.floors,
        floors_source: b.floors_source,
        base_floors: base,
        height: Math.round((base + b.floors) * fh * 10) / 10,
        base_height: Math.round(base * fh * 10) / 10,
      },
      geometry: { type: 'Polygon' as const, coordinates: poly as number[][][] },
    };
  });
  const allPolys = features.map((f) => f.geometry.coordinates as Poly);
  const bb = bboxOf(allPolys).map(round6) as [number, number, number, number];
  const zone = ctx.zone;
  const hide = zone
    ? ctx.existing
        .filter((e) => !e.stale && polysIntersect(e.polys, zone) && overlapRatio(e.polys, zone, MASSING_RULES.sampleN) >= MASSING_RULES.hideExistingMin)
        .map((e) => e.id)
        .sort()
    : [];
  const ground = features.filter((f) => f.properties.base_floors === 0).map((f) => f.geometry.coordinates as Poly);
  const footprint = areaM2(ground);
  const coverage = zone ? Math.round((footprint / areaM2(zone)) * 1000) / 1000 : null;
  const lot = y.notice.lot_area_m2 ?? null;
  const coverageLot = lot ? Math.round((footprint / lot) * 1000) / 1000 : null;
  const bySource: Record<FloorsSource, number> = { notice: 0, site_plan: 0, rendering_estimate: 0, unknown: 0 };
  for (const b of y.buildings) bySource[b.floors_source]++;
  const sources = y.sources.map((s) => ({ id: s.id, kind: s.kind, title: s.title, publisher: s.publisher, url: s.url, date: s.date, ...(s.pre_notice ? { pre_notice: true } : {}) }));
  const file: MassingFile = {
    type: 'FeatureCollection',
    project: y.project,
    lod: y.lod,
    plan_stage: y.plan_stage,
    status: y.status,
    confirmed: y.confirmed,
    traced_by: y.traced_by,
    traced_on: y.traced_on,
    floor_height_m: fh,
    floor_height_basis: fhr.basis,
    notice: { max_floors: y.notice.max_floors, max_height_m: y.notice.max_height_m ?? null, building_count: y.notice.building_count, households: y.notice.households ?? null },
    georef: { transform: g.transform, rms_m: g.rms_m, points: y.georef.control_points.length },
    sources,
    hide_existing: hide,
    bbox: bb,
    features,
  };
  const index: MassingIndexEntry = {
    project: y.project,
    lod: y.lod,
    plan_stage: y.plan_stage,
    confirmed: y.confirmed,
    building_count: y.buildings.length,
    tower_count: y.buildings.filter((b) => b.part === 'tower').length,
    max_floors: y.notice.max_floors,
    floors_by_source: bySource,
    bbox: bb,
    sources: sources.map((s) => ({ title: s.title, url: s.url })),
  };
  return {
    file,
    index,
    meta: {
      project: y.project,
      transform: g.transform,
      rms_m: g.rms_m,
      rms_similarity_m: g.rms_similarity_m,
      residuals_m: g.residuals_m,
      coverage,
      coverage_lot: coverageLot,
      footprint_m2: Math.round(footprint),
      floor_height_m: fh,
      floor_height_basis: fhr.basis,
      floor_height_note: fhr.note,
    },
  };
}

const pairOk = (a: string, b: string) => (a === 'podium' && b === 'tower') || (a === 'tower' && b === 'podium');

/** §4 검사(빌드 결과와 YAML을 함께 본다) */
export function checkMassing(y: MassingYaml, built: MassingBuilt, ctx: MassingContext): MassingProblem[] {
  const out: MassingProblem[] = [];
  const fail = (rule: string, message: string) => out.push({ level: 'fail', rule, message });
  const warn = (rule: string, message: string) => out.push({ level: 'warn', rule, message });
  const srcIds = new Map(y.sources.map((s) => [s.id, s.kind]));
  if (!srcIds.has(y.georef.source)) fail('georef_source', `맞추기 출처 ${y.georef.source}가 sources에 없어요`);
  if (y.notice.source && !srcIds.has(y.notice.source)) fail('notice_source', `고시 값 출처 ${y.notice.source}가 sources에 없어요`);
  const ids = new Set<string>();
  for (const b of y.buildings) {
    if (ids.has(b.id)) fail('dup_id', `동 번호 ${b.id}가 두 번 있어요`);
    ids.add(b.id);
  }
  const feats = built.file.features;
  for (const f of feats) {
    const p = f.properties;
    const ring = f.geometry.coordinates[0] as Pos[];
    const distinct = new Set(ring.slice(0, -1).map((q) => q.join(','))).size;
    if (distinct < 4) fail('polygon', `${p.id}동 바닥 점이 4개보다 적어요`);
    for (const m of ringProblems(ring)) fail('polygon', `${p.id}동 바닥: ${m}`);
    if (ctx.zone) {
      const r = overlapRatio([f.geometry.coordinates as Poly], ctx.zone, MASSING_RULES.sampleN);
      if (r < MASSING_RULES.insideZoneMin) fail('inside_zone', `${p.id}동 바닥 중 구역 안이 ${Math.round(r * 100)}%예요(${MASSING_RULES.insideZoneMin * 100}% 이상이어야 해요)`);
    }
    if (y.notice.max_floors !== null && p.base_floors + p.floors > y.notice.max_floors)
      fail('max_floors', `${p.id}동 ${p.base_floors + p.floors}층이 고시 최고층수 ${y.notice.max_floors}층보다 높아요`);
    const b = y.buildings.find((x) => x.id === p.id)!;
    if (b.floors_source === 'notice' && !(y.notice.source && srcIds.get(y.notice.source) === 'notice_table'))
      fail('floors_source', `${p.id}동 층수 출처가 고시인데 고시 표(notice_table) 출처가 없어요`);
    if (b.floors_source === 'site_plan' && srcIds.get(y.georef.source) !== 'site_plan')
      fail('floors_source', `${p.id}동 층수 출처가 배치도 표기인데 맞추기 출처(${y.georef.source})가 배치도(site_plan)가 아니에요`);
    if (b.floors_source === 'rendering_estimate' && ![...srcIds.values()].includes('rendering'))
      fail('floors_source', `${p.id}동 층수를 조감도로 어림했는데 조감도(rendering) 출처가 없어요`);
    if (b.floors_source === 'unknown' && y.notice.max_floors !== null && b.floors !== y.notice.max_floors)
      fail('floors_source', `${p.id}동 층수 자료가 없으면 고시 최고층수(${y.notice.max_floors})로 통일해요(지금 ${b.floors})`);
  }
  if (!ctx.zone) fail('zone', '이 사업의 구역 도형이 없어요(future-projects.json에 그려지는 사업이어야 해요)');
  for (let i = 0; i < feats.length; i++)
    for (let j = i + 1; j < feats.length; j++) {
      const a = feats[i]!;
      const b = feats[j]!;
      if (pairOk(a.properties.part, b.properties.part)) continue;
      const pa = [a.geometry.coordinates as Poly];
      const pb = [b.geometry.coordinates as Poly];
      if (!polysIntersect(pa, pb)) continue;
      const r = Math.max(overlapRatio(pa, pb, MASSING_RULES.sampleN), overlapRatio(pb, pa, MASSING_RULES.sampleN));
      if (r > MASSING_RULES.overlapMax) fail('overlap', `${a.properties.id}동과 ${b.properties.id}동이 ${Math.round(r * 100)}% 겹쳐요(${MASSING_RULES.overlapMax * 100}% 이하)`);
    }
  // P60-2 D232 건폐율은 상한이고 기준 면적은 획지(대지): 획지 면적을 알면 바닥 합 ÷ 획지 ≤ 상한 + 0.03(넘으면 실패), 모르면 구역 기준 비율만 경고
  const covLot = built.meta.coverage_lot;
  const cratio = y.notice.coverage_ratio ?? null;
  if (covLot !== null && cratio !== null) {
    if (covLot > cratio + MASSING_RULES.coverageTolerance)
      fail('coverage_lot', `바닥 면적 합 ÷ 획지 면적 ${covLot}가 고시 건폐율 상한 ${cratio}(+${MASSING_RULES.coverageTolerance})을 넘어요`);
  } else {
    const cov = built.meta.coverage;
    if (cov !== null) {
      const [lo, hi] = MASSING_RULES.coverageRange;
      if (cov < lo || cov > hi) warn('coverage', `바닥 면적 합 ÷ 구역 면적 ${cov}가 ${lo}~${hi} 밖이에요(획지 면적을 모름)`);
    }
  }
  // P60-2 D231 높이: 어떤 동도 고시 최고 높이를 넘지 않음(0.5m 허용) · 최고층 동이 있으면 그 높이 = 고시 최고 높이(1m 안)
  const maxH = y.notice.max_height_m ?? null;
  if (maxH !== null) {
    for (const f of feats)
      if (f.properties.height > maxH + MASSING_RULES.heightTolM) fail('max_height', `${f.properties.id}동 높이 ${f.properties.height}m가 고시 최고 높이 ${maxH}m를 넘어요`);
    const top = y.notice.max_floors !== null ? feats.filter((f) => f.properties.base_floors + f.properties.floors === y.notice.max_floors) : [];
    for (const f of top)
      if (Math.abs(f.properties.height - maxH) > MASSING_RULES.topHeightTolM)
        fail('top_height', `최고층 ${f.properties.id}동 높이 ${f.properties.height}m가 고시 최고 높이 ${maxH}m와 ${MASSING_RULES.topHeightTolM}m 넘게 달라요`);
  }
  // P61-1 D234 구상 단계(예시 배치)인데 층수를 고시 값이라 적은 동 — 구상안의 층수는 고시가 아닐 수 있어 경고
  if (y.plan_stage === 'concept') {
    const nb = y.buildings.filter((b) => b.floors_source === 'notice').map((b) => b.id);
    if (nb.length) warn('plan_stage', `계획 단계가 구상(concept)인데 층수 출처가 고시인 동이 ${nb.length}개 있어요(${nb.join(', ')})`);
  }
  const towers = y.buildings.filter((b) => b.part === 'tower').length;
  if (y.notice.building_count !== null && towers !== y.notice.building_count) fail('building_count', `탑 동 수 ${towers}가 고시 동 수 ${y.notice.building_count}와 달라요`);
  const rms = built.meta.rms_m;
  if (rms > MASSING_RULES.rmsFailM) fail('rms', `위치 맞추기 오차 ${rms}m가 ${MASSING_RULES.rmsFailM}m를 넘어요`);
  else if (rms > MASSING_RULES.rmsPassM) {
    if (y.status === 'draft') warn('rms', `위치 맞추기 오차 ${rms}m(${MASSING_RULES.rmsPassM}~${MASSING_RULES.rmsFailM}m — draft만 허용)`);
    else fail('rms', `위치 맞추기 오차 ${rms}m — 확정(confirmed)은 ${MASSING_RULES.rmsPassM}m 이하여야 해요`);
  }
  if (y.confirmed && y.status !== 'confirmed') fail('confirmed', 'confirmed: true면 status도 confirmed여야 해요');
  if (y.confirmed && (!y.checked_on || !y.checked_by)) fail('confirmed', 'confirmed: true인데 H-61 확인 기록(checked_on·checked_by)이 없어요');
  if (y.confirmed && y.traced_by === 'claude' && y.checked_by === 'claude') fail('confirmed', 'Claude가 따라 그린 모형은 Claude가 확인할 수 없어요(H-61은 영현)');
  return out;
}

/** 결과 파일 글(JSON, 끝 줄바꿈) — build와 --check가 같은 글을 쓴다 */
export const massingJson = (x: unknown): string => JSON.stringify(x) + '\n';
export const massingIndexJson = (entries: readonly MassingIndexEntry[]): string =>
  JSON.stringify({ projects: [...entries].sort((a, b) => (a.project < b.project ? -1 : 1)) }, null, 2) + '\n';
export const massingMetaJson = (m: MassingMeta): string => JSON.stringify(m, null, 2) + '\n';
