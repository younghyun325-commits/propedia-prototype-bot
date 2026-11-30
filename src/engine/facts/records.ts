/**
 * A03 D283 단지 한 곳의 사실 기록(기본 사실·가까운 역·공시지가 유무) — 사실 묶음(build.ts)과 MCP get_complex(domain/linkCount complexFacts,
 * mcp/tools transitOf·landPriceOf)가 **같은 이 함수**를 쓴다. 옮기기 전 MCP 코드와 결과(글자·칸 순서)가 같다(tests/mcp/facts-golden.test.ts).
 */
import type { ComplexesFile } from '../../data/gangnam';
import type { OfficetelComplexesFile } from '../../data/officetel';
import type { ComplexBuildingsFile } from '../../data/buildings';
import type { ComplexTransitFile } from '../../data/transit';
import type { LandPriceFile } from '../../data/landPrice';
import type { FutureProjectsFile } from '../../data/future';
import type { MassingIndex, PlanStage } from '../../data/massing';
import type { PlanOutlookItem } from '../../domain/planOutlook';
import { nearbyRenderingsOf, roundTo100m, type FloorplansFile } from '../../domain/media';

/** MCP get_complex 기본 사실(앱 단지 카드 기본 상태의 사실 값)과 출처 */
export interface BasicRecord {
  id: string;
  name: string;
  /** 법정동 이름·코드 */
  dong: string;
  dongCode: string;
  kind: '아파트' | '오피스텔';
  /** 대표 사용승인 연도(건물 나이 카드와 같은 자료), 없으면 실거래 건축연도. 모르면 null */
  builtYear: number | null;
  builtYearBasis: string | null;
  /** 세대수·동 수(공동주택 단지 정보). 오피스텔·실거래에만 있는 단지는 null */
  households: number | null;
  buildings: number | null;
  sources: { title: string; url: string | null; asOf: string | null }[];
}

export interface BasicInputs {
  complexes: ComplexesFile;
  officetels: OfficetelComplexesFile | null | undefined;
  buildings: ComplexBuildingsFile | null | undefined;
}

/** 단지 한 곳의 기본 사실. 카드에 없는 숫자·비교·순위는 내지 않는다 */
export function basicRecord(id: string, d: BasicInputs): BasicRecord | null {
  const b = d.buildings?.complexes.find((x) => x.complexId === id) ?? null;
  const bSrc = d.buildings ? [{ title: '건물 나이(complex-buildings.json)', url: null, asOf: d.buildings.as_of }] : [];
  const apt = d.complexes.complexes.find((c) => c.complex_id === id);
  if (apt) {
    const year = b?.approvedYear ?? apt.build_year ?? null;
    return {
      id,
      name: apt.name,
      dong: apt.dong_name,
      dongCode: apt.bjd_code,
      kind: '아파트',
      builtYear: year,
      builtYearBasis: b?.approvedYear ? '대표 사용승인일' : apt.build_year ? '실거래 건축연도' : null,
      households: apt.households,
      buildings: apt.buildings,
      sources: [...d.complexes.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc],
    };
  }
  const off = d.officetels?.complexes.find((c) => c.officetel_id === id);
  if (off) {
    const year = b?.approvedYear ?? off.build_year ?? null;
    return {
      id,
      name: off.name,
      dong: off.dong_name,
      dongCode: off.bjd_code,
      kind: '오피스텔',
      builtYear: year,
      builtYearBasis: b?.approvedYear ? '대표 사용승인일' : off.build_year ? '실거래 건축연도 최빈값' : null,
      households: null,
      buildings: null,
      sources: [...d.officetels!.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc],
    };
  }
  return null;
}

/**
 * P62 D236·D237 가까운 역(최대 2곳, 서로 다른 역)까지 직선거리(m)·걷는 시간(분 = 거리 ÷ 분당 m 올림, 우회 계수 없음).
 * 기준점 = 단지 대표점(역 가까움 판정과 같은 점), 역 쪽 = 역 대표점. 판정에는 쓰지 않는다(D171).
 */
export interface TransitRecord {
  available: boolean;
  method: 'straight_line';
  from: 'complex_point';
  to: 'station_center' | 'entrance';
  walk_m_per_min: number;
  stations: { name: string; line: string; m: number; min: number }[];
  beyond_2km: boolean;
  /** 위치가 없어 재지 못함 */
  reason?: 'no_location';
}
export function transitRecord(id: string, f: ComplexTransitFile | null | undefined): TransitRecord | null {
  if (!f) return null;
  const r = f.complexes[id];
  const head = { method: f.method, from: f.from, to: f.to, walk_m_per_min: f.walk_m_per_min } as const;
  if (!r) return { available: false, ...head, stations: [], beyond_2km: false, reason: 'no_location' };
  return { available: true, ...head, stations: r.stations.map((s) => ({ name: s.name, line: s.line, m: s.m, min: s.min })), beyond_2km: r.beyond_2km };
}

/**
 * P58 공시지가(D210) 유무·연도(시작·끝)·출처·원문 주소·확인 상태. 대표 필지(단지 자료의 대표 지번)에 값이 있을 때만 available.
 * MCP는 값을 넣지 않는다 — 값이 필요한 사실 묶음은 landPriceLatest로 따로 읽는다.
 */
export interface LandPriceRecord {
  available: boolean;
  years: { from: number; to: number } | null;
  source: { org: string; dataset_id: string };
  url: string;
  verified: boolean;
}
export function landPriceRecord(id: string, f: LandPriceFile | null | undefined): LandPriceRecord | null {
  if (!f) return null;
  const c = f.complexes[id];
  const pts = c?.rep_pnu ? (f.parcels[c.rep_pnu] ?? []) : [];
  return {
    available: pts.length > 0,
    years: pts.length ? { from: pts[0]!.year, to: pts[pts.length - 1]!.year } : null,
    source: { org: f.source.publisher, dataset_id: f.source.dataset_id },
    url: f.source.page_url,
    verified: f.source.verified,
  };
}

/** P57 5-5 조감도·평면도 출처 링크(이미지 없음, 기록이 없으면 빈 배열) */
export interface MediaRecord {
  floorplans: { exclusive_m2: number; source_org: string; source_url: string; confirmed: boolean }[];
  nearby_renderings: { project_id: string; project_name: string; distance_m: number; inside: boolean; source_org: string; source_url: string; confirmed: boolean }[];
}
/** 단지 한 곳의 media(앱 '평형 정보' [평면도]·"주변 사업 조감도"와 같은 자료·같은 함수) */
export function mediaRecord(
  id: string,
  floorplans: FloorplansFile | null | undefined,
  future: Pick<FutureProjectsFile, 'projects'> | null | undefined,
  planItems: readonly PlanOutlookItem[],
): MediaRecord {
  return {
    floorplans: (floorplans?.complexes[id] ?? []).map((f) => ({ exclusive_m2: f.exclusive_m2, source_org: f.source_org, source_url: f.source_url, confirmed: f.confirmed })),
    nearby_renderings: nearbyRenderingsOf(planItems, future?.projects ?? []).flatMap((n) =>
      n.renderings.map((r) => ({
        project_id: n.projectId,
        project_name: n.projectName,
        distance_m: n.inside ? 0 : roundTo100m(n.distanceM),
        inside: n.inside,
        source_org: r.publisher,
        source_url: r.url,
        confirmed: r.confirmed ?? true,
      })),
    ),
  };
}

/**
 * P60-2 D233 계획 모형(동별 3D) 요약: 단지 근처 계획 사업마다 모형이 있는지·상세 단계·동 수·고시 최고층·층수 출처별 동 수·확인 상태·출처.
 * **좌표·바닥 모양·동별 높이는 넣지 않는다**(D230). 모형이 없으면 available false · lod 0.
 */
export interface PlanMassingRecord {
  project_id: string;
  project_name: string;
  available: boolean;
  lod: 0 | 1 | 1.5;
  /** P61-1 D234 계획 단계(모형이 없으면 null) */
  plan_stage: PlanStage | null;
  building_count: number | null;
  tower_count: number | null;
  max_floors: number | null;
  floors_by_source: { notice: number; site_plan: number; rendering_estimate: number; unknown: number } | null;
  confirmed: boolean | null;
  sources: { title: string; url: string | null }[];
}
export function planMassingRecords(planItems: readonly PlanOutlookItem[], planModels: MassingIndex | null | undefined): PlanMassingRecord[] {
  const ix = new Map((planModels?.projects ?? []).map((e) => [e.project, e]));
  return planItems.map((p) => {
    const e = ix.get(p.id);
    return e
      ? { project_id: p.id, project_name: p.name, available: true, lod: e.lod, plan_stage: e.plan_stage, building_count: e.building_count, tower_count: e.tower_count, max_floors: e.max_floors, floors_by_source: e.floors_by_source, confirmed: e.confirmed, sources: e.sources }
      : { project_id: p.id, project_name: p.name, available: false, lod: 0, plan_stage: null, building_count: null, tower_count: null, max_floors: null, floors_by_source: null, confirmed: null, sources: [] };
  });
}

/** 대표 필지의 가장 최근 연도 공시지가(원/㎡). 없으면 null */
export function landPriceLatest(id: string, f: LandPriceFile | null | undefined): { year: number; price_per_m2: number; base_date: string } | null {
  const c = f?.complexes[id];
  const pts = c?.rep_pnu ? (f!.parcels[c.rep_pnu] ?? []) : [];
  const last = pts[pts.length - 1];
  return last ? { year: last.year, price_per_m2: last.price_per_m2, base_date: last.base_date } : null;
}
