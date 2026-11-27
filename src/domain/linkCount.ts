/**
 * P41 D 링크 조건으로 신호등 단지 수 세기·단지 한 곳 사실 — 서버 함수(api/mcp)가 쓴다. 브라우저 전용 코드를 쓰지 않는다.
 *
 * 앱과 **같은 함수·같은 자료**만 쓴다(서버만의 계산·숫자 없음, D67):
 *   섹션 = 빈 섹션(store/sections emptySections)에 링크 항목을 엔진 필드 write로 씀 → 프로필(profileFromSections + 링크 출처) → 규칙표(applyDerive)
 *   → 자금 모델(lib/fundingModel computeFunding) → 판정 자료(domain/countData matchCountDataOf) → engine/fit classifyAll·engine/matchCount countMatchingComplexes.
 * 돈·대출 칸은 링크로 받지 않으므로(원칙 1 — 재산·소득은 브라우저 밖으로 보내지 않음) 보유 자산이 비어 대부분 노랑('예산' 미입력)이다.
 * 그 수를 "빈 칸 때문에 노랑이 된 수"로 따로 센다. 점수·순위·단지 목록은 내지 않는다.
 */
import type { Product, RatesFile, Rule } from '../data/types';
import type { IndicesFile } from '../data/indices';
import type { ComplexBuildingsFile } from '../data/buildings';
import { emptySections } from '../store/sections';
import type { AnalysisSections } from '../store/analysis';
import { fieldDef } from '../engine/conditions/fields';
import { profileFromSections } from '../engine/conditions/profile';
import type { ConditionProfile } from '../engine/conditions/types';
import { applyDerive } from './deriveConditions';
import { computeFunding } from '../lib/fundingModel';
import { matchCountDataOf, type CountFiles } from './countData';
import { classifyAll, countByStatus, FIT_STATUSES, FIT_TEXT, type FitData, type FitStatus } from '../engine/fit';
import { countMatchingComplexes } from '../engine/matchCount';
import { conditionLabel } from './conditionForm';
import type { LinkEntry } from './conditionLink';
import { dongCodeOf, dongNameOf, dongOptionList } from './dongNames';
import type { FutureProjectsFile } from '../data/future';
import type { ComplexAreasFile } from '../data/complexAreas';
import type { ComplexPointsFile } from '../data/complexPoints';
import { moneyFree, prosConsOf, type ProsConsLine } from './prosConsRules';
import { planOutlook } from './planOutlook';
import { areaSummary } from '../lib/areaInfoCopy';
import { FACTS_FOR_AI_NOTE, PLAN_OUTLOOK_COPY } from '../lib/prosConsCopy';
import { docIdForRegulation } from '../config/regulationLinks';
import type { PersonaRulesFile } from '../data/personaRules';
import type { FloorplansFile } from './media';
import type { LandPriceFile } from '../data/landPrice';
import type { TypeLensData } from '../engine/typeLens';
import { typeLensDataOf } from './typeLensData';
import type { FitResult } from '../engine/fit';
import type { ProsCons } from './prosConsRules';
import type { PlanOutlookItem } from './planOutlook';

/** 서버가 읽는 배포 자료(public/data — 앱이 받는 파일과 같다) */
export interface LinkCountData {
  rules: readonly Rule[];
  rates: RatesFile | null;
  products: readonly Product[];
  indices: IndicesFile | null;
  files: CountFiles;
  /** 준공 연도(get_complex). 없으면 실거래·단지 정보의 건축연도 */
  buildings: ComplexBuildingsFile | null;
  /** P49 D-2 미래 사업(계획대로 되면)·평형 정보(매매 건수). 없으면 facts_for_ai의 그 칸이 빈 값 */
  future?: FutureProjectsFile | null;
  areas?: ComplexAreasFile | null;
  /** P50 A(D146) 단지 대표점(앱 지도와 같은 점). 없으면 단지 GIS 건물 중심점 */
  points?: ComplexPointsFile | null;
  /** P54 목적별 규칙 자료(persona-rules.json — get_complex가 src/mcp/tools에서 씀). 판정에는 쓰지 않는다 */
  persona?: PersonaRulesFile | null;
  /** P57 평면도 출처 기록(complex-floorplans.json — get_complex facts_for_ai.media). 판정에는 쓰지 않는다 */
  floorplans?: FloorplansFile | null;
  /** P58 공시지가(complex-land-price.json — get_complex facts_for_ai.land_price는 유무·연도·출처만, 값 없음 D210). 판정에는 쓰지 않는다(D209) */
  landPrice?: LandPriceFile | null;
  /** 오늘(서울, YYYY-MM-DD) — 앱 화면이 쓰는 기준일과 같은 방식 */
  today: string;
}

/** 링크 항목 → 섹션(엔진 필드 write — 앱이 조건을 쓸 때와 같은 함수) */
export function sectionsFromEntries(entries: Readonly<Record<string, LinkEntry>>): AnalysisSections {
  let s = emptySections();
  for (const [key, e] of Object.entries(entries)) {
    const d = fieldDef(key);
    if (d) s = d.write(s, e.value);
  }
  return s;
}

/** 링크 항목 → 프로필(출처는 링크 그대로, user만 잠금) → 규칙표 */
export function profileFromEntries(entries: Readonly<Record<string, LinkEntry>>, s: AnalysisSections, now: string): ConditionProfile {
  const p = profileFromSections(s, { now, batchId: 'mcp', note: false });
  const fields = { ...p.fields };
  for (const [key, e] of Object.entries(entries)) {
    const f = fields[key];
    if (!f) continue;
    fields[key] = { ...f, source: e.s, locked: e.s === 'user', confirmed: e.s === 'user' };
  }
  return applyDerive({ ...p, fields }, { now }).profile;
}

/** 판정 자료(앱 S12·S13·지도와 같은 matchCountDataOf) */
export function fitDataOf(s: AnalysisSections, data: LinkCountData): FitData {
  const model = computeFunding(s, { rules: data.rules, asOf: data.today, rates: data.rates, products: data.products });
  return matchCountDataOf({
    sections: s,
    model,
    ctx: { rules: data.rules, asOf: data.today, rates: data.rates, indices: data.indices },
    // P55 유형 칩 '정비사업 진행 단지' 자료(앱과 같은 대표점 × 계획 사업 — 자료 묶음마다 한 번)
    files: { ...data.files, typeLens: typeLensOfData(data) },
    today: data.today,
  });
}

const lensMemo = new WeakMap<object, TypeLensData | null>();
function typeLensOfData(data: LinkCountData): TypeLensData | null {
  const key = data.points ?? null;
  if (!key) return null;
  if (!lensMemo.has(key)) lensMemo.set(key, typeLensDataOf(data.points, data.future ?? null));
  return lensMemo.get(key) ?? null;
}

export interface LinkCountResult {
  /** 'gu' = 강남구 전체, 그 밖 = 법정동 코드 */
  scope: 'gu' | string;
  scopeName: string;
  counts: Record<FitStatus, number>;
  /** 색 이름(신호등 화면 말 그대로) */
  labels: Record<FitStatus, string>;
  /** 판정에 필요한 빈 칸 때문에 노랑·회색이 된 단지 수(지금은 보유 자산이 비어 '예산' 항목이 노랑인 단지) */
  becauseOfEmpty: { yellow: number; gray: number; fields: string[] };
  /** 판정한 단지 수 */
  total: number;
  /** P46 D117 초록 + 파랑. MCP·링크에는 돈 정보가 없어 파랑은 늘 0 */
  countWithLoan: number;
}

const YELLOW_BY_BUDGET = (items: { key: string; verdict: string }[]) => items.some((i) => i.key === 'budget' && i.verdict === 'unknown');

/** 링크 조건으로 센 신호등 색별 단지 수(구 전체 또는 그 동). countMatchingComplexes와 같은 집합 */
export function countForEntries(
  entries: Readonly<Record<string, LinkEntry>>,
  data: LinkCountData,
  opts: { dong?: string | null; now?: string; stationM?: number } = {},
): LinkCountResult {
  const now = opts.now ?? `${data.today}T00:00:00.000Z`;
  const s0 = sectionsFromEntries(entries);
  // P48 D129 역 가까움 기준(m): 받았으면 그 값, 없으면 섹션 기본(500m — countData normalizeStationM)
  const s = typeof opts.stationM === 'number' ? { ...s0, preferences: { ...s0.preferences, stationM: opts.stationM } } : s0;
  const profile = profileFromEntries(entries, s, now);
  const fit = fitDataOf(s, data);
  const all = classifyAll(profile, fit).value;
  const dong = opts.dong ?? null;
  // 관심 동이 있으면 countMatchingComplexes는 그 동만 센다 — 구 전체를 볼 때는 관심 동으로 거른 결과와 같게
  const mc = countMatchingComplexes(profile, fit).value;
  const counts = dong ? countByStatus(all, [dong]) : mc.byStatus;
  let yellow = 0;
  const dongSet = dong ? new Set([dong]) : null;
  const interest = (profile.fields['conditions.dongs']?.value as string[] | null) ?? null;
  const interestSet = !dong && interest && interest.length ? new Set(interest) : null;
  for (const [id, r] of Object.entries(all.byId)) {
    const b = all.meta[id]?.bjd ?? '';
    if (dongSet && !dongSet.has(b)) continue;
    if (interestSet && !interestSet.has(b)) continue;
    if (r.status === 'yellow' && YELLOW_BY_BUDGET(r.items)) yellow++;
  }
  return {
    scope: dong ?? 'gu',
    scopeName: dong ? (dongNameOf(dong) ?? dong) : '강남구 전체',
    counts,
    labels: { ...FIT_TEXT },
    becauseOfEmpty: { yellow, gray: 0, fields: yellow ? [conditionLabel('funding.totalAssetsMan')] : [] },
    total: FIT_STATUSES.reduce((a, k) => a + counts[k], 0),
    countWithLoan: counts.green + counts.blue,
  };
}

/** P49 D-2 MCP get_complex facts_for_ai 줄 하나(돈 줄은 넣지 않음) */
export interface AiFactLine {
  text: string;
  source: string;
  as_of: string | null;
  must?: true;
  /** 규칙 확인 전 */
  badge?: string;
}
export interface AiPlanLine {
  name: string;
  kind: 'ready' | 'pending';
  project_kind?: string;
  inside: boolean;
  /** 단지 대표점(P50 complex-points.json — 앱 지도와 같은 점)에서 구역 경계까지 직선(m, 10m 단위), 안이면 0 */
  distance_m: number;
  stage?: string;
  numbers?: { text: string; page: number; source: string | null }[];
  note?: string;
}
export interface FactsForAi {
  good: AiFactLine[];
  short: AiFactLine[];
  rules: AiFactLine[];
  undetermined: string[];
  plan_outlook: AiPlanLine[];
  area_summary: string;
  /** 단지 위치 기준(P50: 앱 지도와 같은 complex-points.json — map_origin 원본 지도 단지 대표점 · gis_center GIS 건물 중심점) */
  point_basis: 'map_origin' | 'gis_center' | 'gis_building' | 'none';
  note: string;
}

/** P54 사실 묶음을 만든 재료(판정 결과·좋은 점 줄·계획 사업·섹션) — get_complex가 목적별 규칙을 더할 때 다시 계산하지 않게 넘긴다 */
export interface ComplexFactsContext {
  result: FitResult | undefined;
  prosCons: ProsCons;
  planItems: PlanOutlookItem[];
  sections: AnalysisSections;
}

const aiLine = (l: ProsConsLine): AiFactLine => ({ text: l.text, source: l.source, as_of: l.asOf, ...(l.must ? { must: true as const } : {}), ...(l.badge ? { badge: l.badge } : {}) });

/**
 * P49 D-2(D139) 단지 한 곳의 사실 묶음(판단은 사용자의 AI가 대화에서). 앱 단지 카드와 같은 함수(prosConsRules·planOutlook)·같은 판정(classifyAll)에
 * MCP로 받은 조건(돈 없음)을 넣는다 — 그래서 가격 줄은 없다(예산이 비어 있음). 돈 줄은 한 번 더 거른다(moneyFree).
 */
export function complexFactsForAi(
  id: string,
  entries: Readonly<Record<string, LinkEntry>>,
  data: LinkCountData,
  opts: { now?: string; stationM?: number } = {},
  onContext?: (ctx: ComplexFactsContext) => void,
): FactsForAi | null {
  const now = opts.now ?? `${data.today}T00:00:00.000Z`;
  const s0 = sectionsFromEntries(entries);
  const s = typeof opts.stationM === 'number' ? { ...s0, preferences: { ...s0.preferences, stationM: opts.stationM } } : s0;
  const profile = profileFromEntries(entries, s, now);
  const all = classifyAll(profile, fitDataOf(s, data)).value;
  const r = all.byId[id];
  const meta = all.meta[id];
  const apt = data.files.complexes.complexes.find((c) => c.complex_id === id);
  const off = data.files.officetel?.complexes.complexes.find((c) => c.officetel_id === id);
  if (!apt && !off) return null;
  const assetType = meta?.assetType ?? (apt ? 'apartment' : 'officetel');
  const band = r?.band ?? null;
  const areaRows = data.areas?.complexes[id]?.areas ?? null;
  const reg = data.files.regulations?.regulations.find((x) => x.id === LAND_PERMIT_REG) ?? null;
  const pc = prosConsOf(r, {
    assetType,
    estimateAsOf: data.files.estimates.base_month,
    bandSales: areaRows && band ? areaRows.filter((a) => a.band === band).reduce((n, a) => n + a.sale, 0) : null,
    tradeAsOf: data.areas?.period.to ?? null,
    educationSources: data.files.education?.sources ?? null,
    regulation: { docId: docIdForRegulation(LAND_PERMIT_REG), asOf: reg?.asOf ?? null },
  });
  // P50 A(D146) 앱 지도와 같은 대표점(complex-points.json). 파일이 없을 때만 단지 GIS 건물 중심점
  const pp = data.points?.points[id];
  const point = data.points
    ? pp
      ? ([pp.lng, pp.lat] as const)
      : null
    : apt && apt.lat !== null && apt.lon !== null
      ? ([apt.lon, apt.lat] as const)
      : null;
  const planItems = planOutlook(point, data.future ?? null);
  onContext?.({ result: r, prosCons: pc, planItems, sections: s });
  const plan = planItems.map((x): AiPlanLine =>
    x.kind === 'pending'
      ? { name: x.name, kind: 'pending', inside: x.inside, distance_m: x.distanceM, note: PLAN_OUTLOOK_COPY.pending }
      : {
          name: x.name,
          kind: 'ready',
          project_kind: x.projectKind,
          inside: x.inside,
          distance_m: x.distanceM,
          ...(x.stage ? { stage: `${x.stage.current}/${x.stage.total}단계 ${x.stage.name}` } : {}),
          numbers: x.numbers.map((n) => ({ text: n.text, page: n.page, source: x.sources.find((q) => q.id === n.source)?.gosiNo ?? null })),
        },
  );
  return {
    good: moneyFree(pc.good).map(aiLine),
    short: moneyFree(pc.short).map(aiLine),
    rules: pc.rules.map(aiLine),
    undetermined: pc.undetermined,
    plan_outlook: plan,
    area_summary: (apt ? areaSummary({ bands: apt.area_bands ?? [], kapt: apt.source === 'kapt' }) : null) ?? '평형 정보 없음',
    point_basis: point ? (data.points ? (data.points.points[id]?.source ?? 'none') : 'gis_building') : 'none',
    note: FACTS_FOR_AI_NOTE,
  };
}

const LAND_PERMIT_REG = 'land-permit-seoul-apt' as const;

/** 법정동 이름·코드 목록(관심 동 선택지). P42 A-4: 자료를 기다리지 않고 동 이름 표(domain/dongNames)에서 */
export function dongOptions(): { value: string; label: string }[] {
  return dongOptionList();
}

/** 동 이름("역삼동"·"역삼"·"역삼 1동") 또는 코드 → 코드. P42 A-4: 동 이름 표 하나 */
export function dongResolverOf(): (x: string) => string | null {
  return dongCodeOf;
}

export interface ComplexFacts {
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

/**
 * 단지 한 곳(앱 단지 카드 기본 상태의 사실 값: 이름·동·집 종류·준공 연도·세대수·동 수)과 출처. 카드에 없는 숫자·비교·순위는 내지 않는다.
 */
export function complexFacts(id: string, data: LinkCountData): ComplexFacts | null {
  const b = data.buildings?.complexes.find((x) => x.complexId === id) ?? null;
  const bSrc = data.buildings ? [{ title: '건물 나이(complex-buildings.json)', url: null, asOf: data.buildings.as_of }] : [];
  const apt = data.files.complexes.complexes.find((c) => c.complex_id === id);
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
      sources: [...data.files.complexes.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc],
    };
  }
  const off = data.files.officetel?.complexes.complexes.find((c) => c.officetel_id === id);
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
      sources: [...data.files.officetel!.complexes.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc],
    };
  }
  return null;
}
