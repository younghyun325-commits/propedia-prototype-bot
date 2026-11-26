/**
 * P36 D 미래 자료 결과 만들기(순수 함수, tests/p36-future-build). 읽기·쓰기는 build.ts.
 *  - futureProjectsFile: 사업 목록(숫자마다 값·출처·쪽·원문 주소, 검토 상태, 조감도 기록, 확인된 철거 id, 자료 기준일)
 *  - futureBuildingsGeojson: A = 구역 도형 하나, B = 동마다 하나. 높이 = 고시 높이(m) → 없으면 층수 × future.floor_height_m(코드에 숫자를 쓰지 않음)
 *  - demolishCandidates: 바닥이 구역과 실제로 겹치는 지금 건물(stale 제외), 건물마다 구역 안 비율 inside_ratio(P42d). 20~80%는 경계에 걸친 건물, 50% 이상은 철거 제안. yaml에는 넣지 않는다.
 */
import { canonicalStage, stageIndex } from '../../src/domain/projectStages';
import {
  futureFid, type FutureBuildingProps, type FutureHeightOut, type FutureNumber, type FutureNumberNote, type FutureProjectOut, type FutureProjectsFile, type FutureReviewStatus,
} from '../../src/data/future';
import { bbox, bboxOverlap, overlapRatio, polysIntersect, roundPolys, type Poly } from './geo';
import { ENVELOPE_FIELDS, type FutureProject, type InboxEntry, type Rendering } from './schema';
import type { ValidateResult } from './validate';

/** 경계에 걸친 건물(겹친 비율이 이 범위 안) */
export const BOUNDARY_OVERLAP: readonly [number, number] = [0.2, 0.8];

export interface BuildOptions {
  /** future.floor_height_m 값(m). 규칙 값이 없으면 null — 고시 높이가 없는 사업은 실패 */
  floorHeightM: number | null;
  floorHeightVerified: boolean;
  /** H-06(공식 참고 레이어 이용 조건)이 confirmed인가 */
  h06Confirmed: boolean;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

export function heightOf(floors: number, gosiHeight: number | null, floorHeightM: number | null): { height_m: number; height_basis: FutureBuildingProps['height_basis'] } | null {
  if (gosiHeight !== null) return { height_m: r1(gosiHeight), height_basis: 'gosi_m' };
  if (floorHeightM === null) return null;
  return { height_m: r1(floors * floorHeightM), height_basis: 'floors_x_rule' };
}

export const rightsHold = (p: FutureProject, o: BuildOptions) => p.geometry.rights === '공공누리 4유형' && !o.h06Confirmed;

function numberOut(p: FutureProject, n: { value: number; source: string; page: number; kind?: string; note?: string } | null | undefined): FutureNumber | null {
  if (!n) return null;
  const s = p.sources.find((x) => x.id === n.source)!;
  const out: FutureNumber = { value: n.value, source: n.source, page: n.page, url: s.url };
  if (n.kind) out.kind = n.kind;
  // P41 A-3 메모는 있을 때만(없으면 결과 파일 모양 그대로)
  if (n.note) out.note = n.note;
  return out;
}

/**
 * P41 A-3 등록함 고시 id → 그 고시를 출처로 쓰는 숫자 중 메모가 있는 것(고시 피드 항목에 붙인다 — 자료 대기 사업도 포함).
 * 사업 파일의 값·쪽·메모 그대로, 새 숫자를 만들지 않는다.
 */
export function numberNotesByGosi(projects: readonly FutureProject[]): Map<string, FutureNumberNote[]> {
  const out = new Map<string, FutureNumberNote[]>();
  for (const p of [...projects].sort((a, b) => (a.id < b.id ? -1 : 1)))
    for (const f of ENVELOPE_FIELDS) {
      const n = p.envelope[f];
      if (!n?.note) continue;
      const g = p.sources.find((s) => s.id === n.source)?.gosi_ref;
      if (!g) continue;
      const list = out.get(g) ?? [];
      list.push({ field: f, value: n.value, page: n.page, note: n.note });
      out.set(g, list);
    }
  return out;
}

/** P37 높이 목록(A = 구역 하나, B = 동마다). 정할 수 없는 것은 뺀다(도형 파일 쪽에서 실패로 잡힘) */
export function heightsOf(p: FutureProject, o: BuildOptions): FutureHeightOut[] {
  const out: FutureHeightOut[] = [];
  if (p.precision === 'A') {
    const f = numberOut(p, p.envelope.max_floors);
    const h = f ? heightOf(f.value, p.envelope.height_m?.value ?? null, o.floorHeightM) : null;
    if (f && h) out.push({ building_id: null, floors: f, ...h });
  } else
    for (const b of p.buildings) {
      const f = numberOut(p, b.floors)!;
      const h = heightOf(f.value, b.height_m?.value ?? null, o.floorHeightM);
      if (h) out.push({ building_id: b.id, floors: f, ...h });
    }
  return out;
}

export function futureProjectsFile(
  v: Pick<ValidateResult, 'ready' | 'pending' | 'inbox' | 'renderings'> & Partial<Pick<ValidateResult, 'parsed' | 'zones'>>,
  o: BuildOptions,
): FutureProjectsFile {
  const inboxById = new Map<string, InboxEntry>(v.inbox.map((g) => [g.id, g]));
  const rendById = new Map<string, Rendering>(v.renderings.map((r) => [r.id, r]));
  const parsedById = new Map<string, FutureProject>((v.parsed ?? v.ready).map((p) => [p.id, p]));
  const projects: FutureProjectOut[] = [...v.ready]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      stage: canonicalStage(p.kind, p.stage)!,
      stage_index: stageIndex(p.kind, p.stage)!,
      precision: p.precision as 'A' | 'B',
      dong_codes: [...p.dong_codes],
      numbers: Object.fromEntries(ENVELOPE_FIELDS.map((f) => [f, numberOut(p, p.envelope[f])])) as FutureProjectOut['numbers'],
      sources: p.sources.map((s) => ({ id: s.id, type: s.type, title: s.title, date: s.date, url: s.url, gosi_no: s.gosi_ref ? (inboxById.get(s.gosi_ref)?.gosi_no ?? null) : null })),
      review: { status: p.review.status, by: p.review.by, on: p.review.on },
      // P57 사업 파일 renderings 목록 + renderings.yaml에서 project가 이 사업인 기록(등록 도우미·Claude 기록은 사업 파일을 고치지 않는다). 겹치면 한 번
      renderings: [...new Set([...p.renderings, ...v.renderings.filter((r) => r.project === p.id).map((r) => r.id)])].map((id) => {
        const r = rendById.get(id)!;
        return {
          id: r.id,
          title: r.title,
          publisher: r.publisher,
          url: r.url,
          date: r.date,
          rights: r.rights,
          image: r.rights === 'link_only' ? null : r.image,
          permission_scope: r.permission?.scope ?? null,
          caption_note: r.caption_note,
          added_by: r.added_by,
          confirmed: r.confirmed,
        };
      }),
      demolish: [...p.demolish].sort(),
      demolish_basis: p.demolish_basis ? { source: p.demolish_basis.source, page: p.demolish_basis.page } : null,
      heights: heightsOf(p, o),
      zone: v.zones?.get(p.id) ? roundPolys(v.zones.get(p.id)!) : [],
      geometry_source: p.geometry.source,
      geometry_rights: p.geometry.rights,
      rights_hold: rightsHold(p, o),
      as_of: p.sources.map((s) => s.date).sort().at(-1)!,
    }));
  return {
    source: 'data-src/future',
    floor_height_rule: { rule_key: 'future.floor_height_m', m: o.floorHeightM, verified: o.floorHeightVerified },
    counts: {
      projects: projects.length,
      pending: v.pending.length,
      review_pending: projects.filter((p) => p.review.status === '검토 전').length,
      rights_hold: projects.filter((p) => p.rights_hold).length,
    },
    pending: v.pending.map((x) => {
      const p = parsedById.get(x.id);
      return { id: x.id, missing: [...x.missing], name: p?.name ?? x.id, geometry_source: p?.geometry.source ?? '' };
    }),
    projects,
  };
}

export interface FutureFeature {
  type: 'Feature';
  properties: FutureBuildingProps;
  geometry: { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };
}

const geomOf = (polys: Poly[]): FutureFeature['geometry'] => {
  const r = roundPolys(polys);
  return r.length === 1 ? { type: 'Polygon', coordinates: r[0]! } : { type: 'MultiPolygon', coordinates: r };
};

/** 결과 도형. 높이를 정할 수 없으면(규칙 값 없음 + 고시 높이 없음) errors에 적고 그 도형은 뺀다 */
export function futureBuildingsGeojson(
  v: Pick<ValidateResult, 'ready' | 'zones' | 'footprints'>,
  o: BuildOptions,
  errors: string[],
): { type: 'FeatureCollection'; features: FutureFeature[] } {
  const features: FutureFeature[] = [];
  for (const p of [...v.ready].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const common = { project_id: p.id, review_status: p.review.status as FutureReviewStatus, rights_hold: rightsHold(p, o) };
    if (p.precision === 'A') {
      const floors = p.envelope.max_floors!.value;
      const h = heightOf(floors, p.envelope.height_m?.value ?? null, o.floorHeightM);
      const z = v.zones.get(p.id);
      if (!h) errors.push(`future/${p.id}.yaml: 고시 높이도 future.floor_height_m 규칙 값도 없어 높이를 정할 수 없어요`);
      else if (z) features.push({ type: 'Feature', properties: { fid: futureFid(p.id), ...common, precision: 'A', floors, ...h }, geometry: geomOf(z) });
    } else {
      for (const b of p.buildings) {
        const h = heightOf(b.floors.value, b.height_m?.value ?? null, o.floorHeightM);
        const fp = v.footprints.get(`${p.id}/${b.id}`);
        if (!h) errors.push(`future/${p.id}.yaml ${b.id}: 높이를 정할 수 없어요(규칙 값 없음)`);
        else if (fp)
          features.push({ type: 'Feature', properties: { fid: futureFid(p.id, b.id), ...common, precision: 'B', building_id: b.id, floors: b.floors.value, ...h }, geometry: geomOf(fp) });
      }
    }
  }
  return { type: 'FeatureCollection', features };
}

export interface ExistingBuilding {
  id: string;
  bjd: string;
  h: number | null;
  floors: number | null;
  approved_year: number | null;
  complex_id: string | null;
  stale: boolean;
  polys: Poly[];
}

export interface DemolishCandidate {
  id: string;
  bjd: string;
  h: number | null;
  floors: number | null;
  approved_year: number | null;
  complex_id: string | null;
  /** P42d 건물 바닥 면적 중 구역 안 비율(0~1, 소수 셋째 자리, 60×60 표본 — 0보다 크면 0.001 이상) */
  inside_ratio: number;
  /** 구역 안 비율 20~80%: 구역 경계에 걸친 건물 */
  boundary: boolean;
  /** 구역 안 비율 50% 이상: 자동 철거 제안(사업 파일 demolish에는 사람이 옮긴다) */
  suggest: boolean;
}

/** P42d 자동 철거 제안 기준(P42 은마 기준과 같음) */
export const DEMOLISH_SUGGEST_RATIO = 0.5;
/** 구역 안 비율 표본(한 변 점 수) */
export const INSIDE_SAMPLES = 60;
/** 겹치는데 표본에 안 잡힌 아주 얇은 겹침을 다시 재는 표본 */
const INSIDE_SAMPLES_FINE = 240;

export const DEMOLISH_RULE = '바닥과 구역이 실제로 겹치는 건물 · stale 제외 · 구역 안 비율(inside_ratio, 60×60 표본) > 0 · 20~80%면 경계에 걸침 · 50% 이상이면 철거 제안';

/**
 * P42d A-2 철거 후보: 상자가 겹치는 건물 → 바닥과 구역이 실제로 겹치는지 → 바닥 면적 중 구역 안 비율(inside_ratio)로 정한다.
 * 중심점만으로 고르지 않는다(D73 — 작은 건물의 중심이 틀려 겹치지 않는 건물이 들어가고 구역 안 작은 건물이 빠졌다).
 */
export function demolishCandidates(zone: readonly Poly[], buildings: readonly ExistingBuilding[]): DemolishCandidate[] {
  const zb = bbox(zone);
  const out: DemolishCandidate[] = [];
  for (const b of buildings) {
    if (b.stale) continue;
    if (!bboxOverlap(bbox(b.polys), zb) || !polysIntersect(b.polys, zone)) continue;
    let ratio = overlapRatio(b.polys, zone, INSIDE_SAMPLES);
    if (ratio <= 0) ratio = overlapRatio(b.polys, zone, INSIDE_SAMPLES_FINE);
    if (ratio <= 0) continue;
    const inside_ratio = Math.max(0.001, Math.round(ratio * 1000) / 1000);
    out.push({
      id: b.id,
      bjd: b.bjd,
      h: b.h,
      floors: b.floors,
      approved_year: b.approved_year,
      complex_id: b.complex_id,
      inside_ratio,
      boundary: inside_ratio >= BOUNDARY_OVERLAP[0] && inside_ratio <= BOUNDARY_OVERLAP[1],
      suggest: inside_ratio >= DEMOLISH_SUGGEST_RATIO,
    });
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}
