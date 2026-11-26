/**
 * P55 유형 칩 판정 자료(순수, 앱·MCP 공용): 단지 대표점(complex-points.json — 앱 지도와 같은 점, P50 D146) × 계획 사업(future-projects.json)
 * → 구역 안에 있는 단지 id. 판정은 P54 정비사업 규칙과 같은 함수(planOutlook → insideProjectOf, 지도에 그리는 사업만).
 * 칩 개수 세기(lensCountsOf)도 여기 — 다른 조건과 상관없이 그 유형에 해당하는 단지 수(순위가 아님).
 */
import type { ComplexPointsFile } from '../data/complexPoints';
import type { FutureProjectsFile } from '../data/future';
import { TYPE_LENS_IDS, judgeTypeLens, type LandPermitState, type TypeLensData, type TypeLensId, type TypeLensResult } from '../engine/typeLens';
import { insideProjectOf, planOutlook } from './planOutlook';
import type { ComplexesFile } from '../data/gangnam';
import type { OfficetelComplexesFile } from '../data/officetel';
import { regulationById, type RegulationsFile } from '../data/regulations';
import { landPermitStatus } from '../lib/landPermit';

export function typeLensDataOf(points: ComplexPointsFile | null | undefined, future: Pick<FutureProjectsFile, 'projects'> | null | undefined): TypeLensData | null {
  if (!points || !future) return null;
  const pointIds = new Set<string>();
  const redevelopment = new Set<string>();
  for (const [id, p] of Object.entries(points.points)) {
    if (!p) continue;
    pointIds.add(id);
    if (insideProjectOf(planOutlook([p.lng, p.lat], future))) redevelopment.add(id);
  }
  return { redevelopment, pointIds };
}

export interface LensComplex {
  id: string;
  assetType: 'apartment' | 'officetel';
  landPermit: LandPermitState | null;
}

/**
 * 판정 대상 단지 전체(아파트 complexes.json + 오피스텔 officetels-complexes.json)와 토지거래허가 상태 — countData regulationOfFor와 같은 규칙
 * (아파트는 대표 PNU가 있으면 단지 목록 필지 = 적용, 오피스텔은 대상 아님. 규제 자료가 없으면 null = 판단 못 함).
 */
export function lensComplexesOf(args: {
  complexes: Pick<ComplexesFile, 'complexes'>;
  officetels: Pick<OfficetelComplexesFile, 'complexes'> | null | undefined;
  regulations: Pick<RegulationsFile, 'regulations'> | null | undefined;
  today: string;
}): LensComplex[] {
  const reg = regulationById(args.regulations, 'land-permit-seoul-apt');
  const lp = (apt: boolean, hasPnu: boolean): LandPermitState | null =>
    reg ? landPermitStatus({ pnu: '', isApartmentComplexPnu: apt && hasPnu, isOfficetelPnu: !apt }, reg, args.today).status : null;
  return [
    ...args.complexes.complexes.map((c): LensComplex => ({ id: c.complex_id, assetType: 'apartment', landPermit: lp(true, !!c.pnu) })),
    ...(args.officetels?.complexes ?? []).map((c): LensComplex => ({ id: c.officetel_id, assetType: 'officetel', landPermit: lp(false, true) })),
  ];
}

/** D186 목적별 "목적별 유형" 묶음에 위쪽으로 보이는 칩(이 순서). 그 밖은 "더 보기" 안. 목적은 칩을 켜지 않는다 */
export const PURPOSE_LENS_GROUPS: Readonly<Record<string, readonly TypeLensId[]>> = {
  remote_investor: ['outside_land_permit', 'in_redevelopment', 'officetel_only'],
  move_up: ['in_redevelopment'],
  first_home: [],
  unset: [],
};

/** 칩마다 맞음·안 맞음·판단 못 함 단지 수(다른 조건 없이) */
export function lensCountsOf(complexes: readonly LensComplex[], data: TypeLensData | null): Record<TypeLensId, Record<TypeLensResult, number>> {
  const out = Object.fromEntries(TYPE_LENS_IDS.map((id) => [id, { pass: 0, fail: 0, unknown: 0 }])) as Record<TypeLensId, Record<TypeLensResult, number>>;
  for (const c of complexes) for (const id of TYPE_LENS_IDS) out[id][judgeTypeLens(id, c.id, c, data)]++;
  return out;
}
