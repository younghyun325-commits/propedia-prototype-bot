/**
 * A03 E 단지 사실 묶음 만들기 — **사실 묶음은 이 함수 한 곳에서 만든다(D283).** 단지별 파일·단지 마스터 요약 칸·MCP(records.ts 함수)가 같은 값을 쓴다.
 *
 * 원칙: 지금 파일을 읽기만 한다(새로 계산하는 숫자 없음 — 추정·거리·건수는 원래 파일 값 그대로). 값이 없으면 value null + status unknown(0이나 빈 글자로 채우지 않음).
 * 규칙(rules.json) 사실은 verified가 아니면 unverified. 금액 사실은 data-src/fact-ids.yaml의 money: true(MCP facts_for_ai에는 넣지 않음).
 * 평형 자리 {band}: 아파트 10·20·30·40p(=40평대 이상), 오피스텔 O1~O4 — 지금 추정 단위가 평형대라 계획서 예시의 ㎡(84)가 아니다.
 */
import type { ComplexesFile, SalesFile } from '../../data/gangnam';
import type { OfficetelComplexesFile, OfficetelEstimatesFile } from '../../data/officetel';
import type { EstimatesFile } from '../../data/estimates';
import type { OfficetelRentFile, RentCompareFile } from '../../data/rentCompare';
import type { ComplexEducationFile } from '../../data/education';
import type { ComplexTransitFile } from '../../data/transit';
import type { ComplexPointsFile } from '../../data/complexPoints';
import type { ComplexAreasFile } from '../../data/complexAreas';
import type { LandPriceFile } from '../../data/landPrice';
import type { ComplexBuildingsFile } from '../../data/buildings';
import type { GosiFile } from '../../data/gosi';
import type { FutureProjectsFile } from '../../data/future';
import type { RegulationsFile } from '../../data/regulations';
import type { Rule } from '../../data/types';
import type { MassingIndex } from '../../data/massing';
import type { FloorplansFile } from '../../domain/media';
import { planOutlook, type PlanOutlookItem } from '../../domain/planOutlook';
import { toUrlId } from '../../domain/complexId';
import type { ComplexFactsFile, Fact, FactStatus, FactValue } from './types';
import { basicRecord, landPriceLatest, landPriceRecord, mediaRecord, planMassingRecords, transitRecord } from './records';
import { buildFeeFacts, type FeeMonth, type FeeUnitMode } from './fees';

/** 통근 시간 행렬(public/data/gangnam/commute.json — scripts/commute/build-matrix). 경로 API 결과가 없으면 칸이 null */
export interface CommuteFile {
  version: 1;
  method: string;
  source: string | null;
  as_of: string | null;
  hubs: { id: string; name: string }[];
  /** 단지 id → 목적지 id → 분(모르면 null) */
  complexes: Record<string, Record<string, number | null>>;
}
/** 공동주택 공시가격 요약(data-src/derived/pubprice.json — fetch:pubprice). 지금은 받지 않아 없음 */
export interface PubPriceFile {
  base_year: number;
  source: string;
  as_of: string;
  /** 단지 id → 평형 → { 중앙값(원), 호 수 } */
  complexes: Record<string, Record<string, { median_won: number; units: number }>>;
}
/** K-apt 상세 정보 요약(data-src/derived/kapt-detail.json — fetch:kapt) */
export interface KaptDetailLite {
  generated_at: string;
  fee: { status: 'available' | 'unavailable' };
  complexes: Record<string, { parking_total: number | null }>;
}

/** 관리비 요약(data-src/derived/kapt-fees.json — build:kapt-fees, A03b) */
export interface KaptFeesLite {
  status: 'not_fetched' | 'not_parsed' | 'ok';
  unit_mode: FeeUnitMode;
  source: string;
  months: { from: string | null; to: string | null };
  complexes: Record<string, FeeMonth[]>;
  area_m2: Record<string, number | null>;
}

export interface FactInputs {
  complexes: ComplexesFile;
  officetels: OfficetelComplexesFile | null;
  estimates: EstimatesFile | null;
  officetelEstimates: OfficetelEstimatesFile | null;
  trades: SalesFile | null;
  officetelTrades: SalesFile | null;
  rents: RentCompareFile | null;
  officetelRents: OfficetelRentFile | null;
  education: ComplexEducationFile | null;
  transit: ComplexTransitFile | null;
  points: ComplexPointsFile | null;
  areas: ComplexAreasFile | null;
  landPrice: LandPriceFile | null;
  buildings: ComplexBuildingsFile | null;
  gosi: GosiFile | null;
  future: FutureProjectsFile | null;
  regulations: RegulationsFile | null;
  rules: readonly Rule[];
  floorplans: FloorplansFile | null;
  planModels: MassingIndex | null;
  kaptDetail: KaptDetailLite | null;
  commute: CommuteFile | null;
  pubPrice: PubPriceFile | null;
  /** A03b 관리비(없으면 모든 fee 사실 unknown, reason not_fetched) */
  fees?: KaptFeesLite | null;
}

/** 평형대 코드 → 사실 id 자리(40+ → 40p) */
export const bandKey = (band: string): string => band.replace('+', 'p');

/** 아파트에 붙이는 규칙(rules.json) — 강남구 단지에 늘 걸리는 대출·가격 구간·건물 연한·취득세 규칙 */
export const APT_RULE_KEYS = [
  'region.regulated',
  'ltv.regulated.no_home',
  'ltv.regulated.first_buyer',
  'ltv.regulated.multi_home',
  'cap.price_band',
  'tax.acquisition.rate',
  'building.remodel_age_years',
  'building.rebuild_age_years',
] as const;
/** 오피스텔에 붙이는 규칙(비주택 담보대출·주택 수·취득세) */
export const OFFICETEL_RULE_KEYS = [
  'region.regulated',
  'ltv.non_housing.regulated',
  'housing_count.officetel_residential',
  'officetel.tax.acquisition.rate',
  'officetel.housing_count',
  'officetel.loan.ltv',
] as const;

const SRC = {
  kapt: '국토교통부_공동주택 기본 정보제공 서비스(complexes.json)',
  kaptDetail: '국토교통부_공동주택 기본 정보제공 서비스 상세 정보(data-src/derived/kapt-detail.json)',
  kaptFee: '국토교통부_공동주택 공용관리비 정보제공 서비스(받지 않음 — H-65)',
  buildings: '건물 나이(complex-buildings.json)',
  points: '단지 대표점(complex-points.json)',
  areas: '거래된 전용면적(complex-areas.json)',
  estimates: '시세 추정(estimates.json)',
  offEstimates: '오피스텔 시세 추정(officetel-estimates.json)',
  trades: '국토교통부 아파트 매매 실거래가(trades.json)',
  offTrades: '국토교통부 오피스텔 매매 실거래가(officetel-trades.json)',
  rents: '국토교통부 아파트 전월세 실거래가(rent-compare.json)',
  offRents: '국토교통부 오피스텔 전월세 실거래가(officetel-rent-compare.json)',
  pubPrice: '공동주택 공시가격(받지 않음 — H-67)',
  education: '교육 시설(complex-education.json)',
  transit: '가까운 역(complex-transit.json)',
  commute: '통근 시간(commute.json — 경로 결과 없음, H-66)',
  gosi: '계획·사업 고시(gosi.json)',
  future: '미래 사업(future-projects.json)',
  regulations: '규제 지정 정보(regulations.json)',
  rules: '규칙(rules.json)',
  landPrice: '서울시 개별공시지가(complex-land-price.json)',
  floorplans: '평면도 출처 기록(complex-floorplans.json)',
  massing: '계획 모형 목록(massing/index.json)',
} as const;

const day = (s: string | null | undefined): string | null => (s ? s.slice(0, 10) : null);

/** 자료 기준일(파일 머리 값) — 단지별 파일 머리 data_as_of와 사실 as_of가 같다 */
export function dataAsOf(d: FactInputs) {
  const kaptSrc = d.complexes.sources.find((s) => s.title.includes('기본 정보'));
  const asOf: Record<DataKey, string | null> = {
    kapt: day(kaptSrc?.fetched_at),
    kapt_detail: d.kaptDetail ? day(d.kaptDetail.generated_at) : null,
    buildings: d.buildings?.as_of ?? null,
    points: d.complexes.coord?.base_date ?? null,
    estimates: d.estimates?.base_month ?? null,
    officetel_estimates: d.officetelEstimates?.base_month ?? null,
    trades: d.trades?.period.to ?? null,
    officetel_trades: d.officetelTrades?.period.to ?? null,
    rents: d.rents?.period.to ?? null,
    officetel_rents: d.officetelRents?.period.to ?? null,
    areas: d.areas?.period.to ?? null,
    education: d.education?.sources.schools.as_of ?? null,
    academies: d.education?.sources.academies.as_of ?? null,
    transit: d.transit?.source.as_of ?? null,
    commute: d.commute?.as_of ?? null,
    pub_price: d.pubPrice?.as_of ?? null,
    gosi: d.gosi?.built_on ?? null,
    regulations: d.regulations ? (d.regulations.regulations.map((r) => r.asOf).sort().at(-1) ?? null) : null,
    land_price: d.landPrice?.source.fetched_on ?? null,
    future: d.future ? (d.future.projects.map((p) => p.as_of).sort().at(-1) ?? null) : null,
    fees: d.fees?.months.to ? `${d.fees.months.to.slice(0, 4)}-${d.fees.months.to.slice(4, 6)}` : null,
  };
  return asOf;
}
export const DATA_KEYS = [
  'kapt',
  'kapt_detail',
  'buildings',
  'points',
  'estimates',
  'officetel_estimates',
  'trades',
  'officetel_trades',
  'rents',
  'officetel_rents',
  'areas',
  'education',
  'academies',
  'transit',
  'commute',
  'pub_price',
  'gosi',
  'regulations',
  'land_price',
  'future',
  'fees',
] as const;
export type DataKey = (typeof DATA_KEYS)[number];

/** 입력 자료 기준일 중 가장 늦은 날(YYYY-MM-DD로 맞춤) */
export function builtAtOf(asOf: Record<string, string | null>): string {
  const days = Object.values(asOf)
    .filter((x): x is string => !!x)
    .map((x) => (x.length === 7 ? `${x}-01` : x.slice(0, 10)));
  return days.sort().at(-1) ?? '1970-01-01';
}

/** 단지 대표점(앱 지도와 같은 점, complex-points.json) */
export function pointOf(id: string, d: Pick<FactInputs, 'points'>): readonly [number, number] | null {
  const p = d.points?.points[id];
  return p ? ([p.lng, p.lat] as const) : null;
}

/** 계획대로 되면 목록(앱 카드·MCP와 같은 planOutlook) */
export function planItemsOf(id: string, d: Pick<FactInputs, 'points' | 'future'>): PlanOutlookItem[] {
  return planOutlook(pointOf(id, d), d.future);
}

/** 이 단지 법정동이 고시를 모은 동인지(강남구 전체·서울 전체 항목만 있는 동은 모은 동이 아님) */
export function gosiCoveredDong(bjd: string, gosi: GosiFile | null): boolean | null {
  if (!gosi) return null;
  const e = gosi.by_bjd[bjd];
  if (!e) return false;
  if (e.project_keys.length) return true;
  return e.item_keys.some((k) => {
    const it = gosi.items.find((i) => i.item_key === k);
    return !!it && it.scope_type !== 'SGG' && it.scope_type !== 'SIDO';
  });
}

class FactList {
  readonly facts: Fact[] = [];
  push(id: string, value: FactValue | undefined, unit: string, source: string, asOf: string | null, status?: FactStatus, ruleId?: string): void {
    const v = value === undefined ? null : value;
    const st: FactStatus = status ?? (v === null ? 'unknown' : 'ok');
    this.facts.push({ id, value: v, unit, source, as_of: asOf, status: v === null && st !== 'unverified' ? 'unknown' : st, ...(ruleId ? { rule_id: ruleId } : {}) });
  }
  /** 다른 순수 함수(fees.ts 등)가 만든 사실을 그대로 */
  add(fs: readonly Fact[]): void {
    this.facts.push(...fs);
  }
}

/** 관리비 사실 입력(단지 하나) — K-apt 코드가 없거나 자료가 없으면 그 까닭 */
function feeInputOf(apt: { kapt_code: string | null; households: number | null } | null, d: FactInputs, today: string) {
  const code = apt?.kapt_code ?? null;
  const f = d.fees ?? null;
  const missingReason = !code ? 'not_kapt' : !f || f.status === 'not_fetched' ? 'not_fetched' : f.status === 'not_parsed' ? 'not_parsed' : 'no_data';
  return {
    months: code && f?.status === 'ok' ? (f.complexes[code] ?? []) : [],
    householdCount: apt?.households ?? null,
    feeAreaM2: code ? (f?.area_m2[code] ?? null) : null,
    unitMode: f?.unit_mode ?? ('unknown' as FeeUnitMode),
    today,
    missingReason,
    ...(f ? { source: `${f.source}(data-src/derived/kapt-fees.json)` } : {}),
  };
}

const feeMedianCache = new WeakMap<object, number | null>();
/** 강남구 ㎡당 관리비 중앙값(이상치 표시용 — 같은 함수로 모든 단지를 한 번 계산) */
export function feePerM2MedianOf(d: FactInputs, today: string): number | null {
  if (!d.fees || d.fees.status !== 'ok') return null;
  const hit = feeMedianCache.get(d.fees);
  if (hit !== undefined) return hit;
  const xs: number[] = [];
  for (const c of d.complexes.complexes) {
    const v = buildFeeFacts({ ...feeInputOf(c, d, today), perM2Median: null }).find((x) => x.id === 'fee.per_m2')?.value;
    if (typeof v === 'number' && v > 0) xs.push(v);
  }
  xs.sort((a, b) => a - b);
  const med = xs.length ? (xs.length % 2 ? xs[(xs.length - 1) / 2]! : (xs[xs.length / 2 - 1]! + xs[xs.length / 2]!) / 2) : null;
  feeMedianCache.set(d.fees, med);
  return med;
}

/** 단지 한 곳의 사실 묶음. 모르는 단지 id면 null */
export function buildComplexFacts(cxId: string, d: FactInputs): ComplexFactsFile | null {
  const base = basicRecord(cxId, { complexes: d.complexes, officetels: d.officetels, buildings: d.buildings });
  const urlId = toUrlId(cxId);
  if (!base || !urlId) return null;
  const apt = d.complexes.complexes.find((c) => c.complex_id === cxId) ?? null;
  const isApt = base.kind === '아파트';
  const asOf = dataAsOf(d);
  const L = new FactList();

  // ── 단지 ──
  const kaptAsOf = asOf.kapt;
  L.push('complex.households', apt?.households ?? null, '세대', SRC.kapt, kaptAsOf);
  const b = d.buildings?.complexes.find((x) => x.complexId === cxId) ?? null;
  L.push('complex.approved_ym', b?.approvedDate ? b.approvedDate.slice(0, 7) : null, 'YYYY-MM', SRC.buildings, asOf.buildings);
  L.push('complex.approved_year', b?.approvedYear ?? null, '년', SRC.buildings, asOf.buildings);
  L.push('complex.dong_count', apt?.buildings ?? null, '동', SRC.kapt, kaptAsOf);
  L.push('complex.top_floor', apt?.top_floor ?? null, '층', SRC.kapt, kaptAsOf);
  const park = apt?.kapt_code ? (d.kaptDetail?.complexes[apt.kapt_code]?.parking_total ?? null) : null;
  L.push('complex.parking', park, '대', SRC.kaptDetail, asOf.kapt_detail);
  const pt = d.points?.points[cxId] ?? null;
  L.push('complex.center', pt ? { lat: pt.lat, lng: pt.lng, basis: pt.source } : null, 'WGS84', SRC.points, asOf.points);
  const areaRows = d.areas?.complexes[cxId]?.areas ?? null;
  L.push('complex.area_types_m2', areaRows && areaRows.length ? areaRows.map((a) => a.m2) : null, '㎡', SRC.areas, asOf.areas);
  // 관리비(A03b — fees.ts 한 곳, 오늘 = 입력 자료 기준일 중 가장 늦은 날이라 같은 입력이면 같은 결과)
  const today = builtAtOf(asOf);
  L.add(buildFeeFacts({ ...feeInputOf(apt ? { kapt_code: apt.kapt_code ?? null, households: apt.households ?? null } : null, d, today), perM2Median: feePerM2MedianOf(d, today) }).map((x) => (x.status === 'unknown' && !d.fees ? { ...x, source: SRC.kaptFee } : x)));

  // ── 시세 추정·실거래·전월세(평형대별) ──
  const estRows = isApt ? (d.estimates?.rows ?? []).filter((r) => r.complex_id === cxId) : (d.officetelEstimates?.rows ?? []).filter((r) => r.complex_id === cxId);
  const estSrc = isApt ? SRC.estimates : SRC.offEstimates;
  const estAsOf = isApt ? asOf.estimates : asOf.officetel_estimates;
  for (const r of estRows) {
    const k = bandKey(r.area_band);
    L.push(`price.est.${k}.p50`, r.mid_man ?? null, '만원', estSrc, estAsOf);
    L.push(`price.est.${k}.range80`, r.low_man !== null && r.high_man !== null ? { low: r.low_man, high: r.high_man } : null, '만원', estSrc, estAsOf);
    L.push(`price.est.${k}.grade`, r.mid_man !== null ? r.grade : null, '등급', estSrc, estAsOf);
  }
  const groups = isApt
    ? (d.trades?.groups ?? []).filter((g) => g.id === cxId)
    : (d.officetelTrades?.groups ?? []).filter((g) => {
        const off = d.officetels?.complexes.find((o) => o.officetel_id === cxId);
        const pnu = off?.pnu ?? null;
        return !!pnu && (g.id === `offi:${pnu}` || g.id.startsWith(`offi:${pnu}:`));
      });
  const trSrc = isApt ? SRC.trades : SRC.offTrades;
  const trAsOf = isApt ? asOf.trades : asOf.officetel_trades;
  const byBand = new Map<string, { count: number; trades: { contract_date: string; area_m2: number; floor: number | null; price_man: number }[] }>();
  for (const g of groups) {
    const cur = byBand.get(g.band) ?? { count: 0, trades: [] };
    cur.count += g.count_12m;
    cur.trades.push(...g.trades.map((t) => ({ contract_date: t.contract_date, area_m2: t.area_m2, floor: t.floor, price_man: t.price_man })));
    byBand.set(g.band, cur);
  }
  for (const [band, v] of [...byBand].sort((a, c) => (a[0] < c[0] ? -1 : 1))) {
    const k = bandKey(band);
    L.push(`trade.${k}.count_12m`, v.count, '건', trSrc, trAsOf);
    const recent = [...v.trades].sort((a, c) => (a.contract_date < c.contract_date ? 1 : a.contract_date > c.contract_date ? -1 : 0)).slice(0, 3);
    recent.forEach((t, i) => L.push(`trade.${k}.recent.${i + 1}`, t, '만원', trSrc, trAsOf));
  }
  const rentRows = isApt ? (d.rents?.rows ?? []).filter((r) => r.complex_id === cxId) : (d.officetelRents?.rows ?? []).filter((r) => r.complex_id === cxId);
  const rSrc = isApt ? SRC.rents : SRC.offRents;
  const rAsOf = isApt ? asOf.rents : asOf.officetel_rents;
  for (const r of rentRows) {
    const k = bandKey(r.area_band);
    L.push(`rent.${k}.jeonse_median`, r.jeonse_median_man ?? null, '만원', rSrc, rAsOf);
    const w = r.wolse_recent?.[0] ?? null;
    L.push(`rent.${k}.recent`, w ? { contract_date: w.contract_date, deposit_man: w.deposit_man, monthly_man: w.monthly_man, floor: w.floor, area_m2: w.area_m2 } : null, '만원', rSrc, rAsOf);
  }
  // 공시가격: 평형대별(받은 자료가 있을 때만), 없으면 추정이 있는 평형대마다 unknown
  const pp = d.pubPrice?.complexes[cxId] ?? null;
  const ppBands = new Set<string>([...estRows.map((r) => bandKey(r.area_band)), ...Object.keys(pp ?? {})]);
  for (const k of [...ppBands].sort()) {
    const v = pp?.[k] ?? null;
    L.push(`pub_price.${k}`, v ? { median_won: v.median_won, units: v.units } : null, '원', d.pubPrice ? d.pubPrice.source : SRC.pubPrice, d.pubPrice?.as_of ?? null);
  }

  // ── 교육 ──
  const e = d.education?.complexes.find((x) => x.id === cxId) ?? null;
  const eAsOf = asOf.education;
  const zoneSchool = e?.elem.zone ?? null;
  L.push('edu.school.assigned', zoneSchool?.name ?? null, '학교', SRC.education, eAsOf);
  L.push('edu.school.dist_m', zoneSchool?.dist_m ?? null, 'm(직선)', SRC.education, eAsOf);
  L.push('edu.school.zone_basis', e ? e.elem.zone_basis : null, '근거', SRC.education, asOf.education);
  L.push('edu.middle.nearest', e?.middle.nearest?.name ?? null, '학교', SRC.education, eAsOf);
  L.push('edu.middle.dist_m', e?.middle.nearest?.dist_m ?? null, 'm(직선)', SRC.education, eAsOf);
  L.push('edu.academy.r500m', e ? e.academies.r500 : null, '곳', SRC.education, asOf.academies);
  L.push('edu.academy.r1km', e ? e.academies.r1000 : null, '곳', SRC.education, asOf.academies);
  L.push('edu.library.nearest', e?.library.nearest?.name ?? null, '도서관', SRC.education, eAsOf);
  L.push('edu.library.dist_m', e?.library.nearest?.dist_m ?? null, 'm(직선)', SRC.education, eAsOf);

  // ── 교통(가까운 역: MCP transit과 같은 함수) ──
  const tr = transitRecord(cxId, d.transit);
  const s1 = tr?.stations[0] ?? null;
  const s2 = tr?.stations[1] ?? null;
  L.push('transit.station.nearest', s1?.name ?? null, '역', SRC.transit, asOf.transit);
  L.push('transit.station.line', s1?.line ?? null, '노선', SRC.transit, asOf.transit);
  L.push('transit.station.dist_m', s1?.m ?? null, 'm(직선)', SRC.transit, asOf.transit);
  L.push('transit.station.walk_min', s1?.min ?? null, '분(직선 ÷ 분당 80m)', SRC.transit, asOf.transit);
  L.push('transit.station.second', s2?.name ?? null, '역', SRC.transit, asOf.transit);
  L.push('transit.station.second_dist_m', s2?.m ?? null, 'm(직선)', SRC.transit, asOf.transit);
  L.push('transit.station.beyond_2km', tr && tr.available ? tr.beyond_2km : null, '참/거짓', SRC.transit, asOf.transit);
  for (const hub of d.commute?.hubs ?? []) {
    L.push(`transit.commute.${hub.id}`, d.commute?.complexes[cxId]?.[hub.id] ?? null, '분', d.commute?.source ?? SRC.commute, d.commute?.as_of ?? null);
  }

  // ── 고시·사업 ──
  const covered = gosiCoveredDong(base.dongCode, d.gosi);
  L.push('gosi.coverage', covered === null ? null : covered ? 'in' : 'out', 'in/out', SRC.gosi, asOf.gosi);
  const plan = planItemsOf(cxId, d);
  for (const x of plan) {
    if (!x.inside || x.kind !== 'ready') continue;
    L.push(`gosi.${x.id}.stage`, x.stage ? `${x.stage.current}/${x.stage.total}단계 ${x.stage.name}` : null, '단계', SRC.future, asOf.future);
  }

  // ── 규제(regulations.json)·규칙(rules.json) ──
  for (const r of d.regulations?.regulations ?? []) {
    let applies: boolean | null;
    if (r.id === 'land-permit-seoul-apt') applies = isApt ? (apt?.pnu ? true : null) : false;
    else applies = r.scope.gangnamIncluded;
    L.push(`reg.${r.id}`, applies, '적용', SRC.regulations, r.asOf, applies === null ? 'unknown' : r.verified ? 'ok' : 'unverified', r.id);
  }
  for (const key of isApt ? APT_RULE_KEYS : OFFICETEL_RULE_KEYS) {
    const rule = d.rules.find((x) => x.rule_key === key && x.effective_to === null) ?? d.rules.find((x) => x.rule_key === key) ?? null;
    L.push(`rule.${key}`, (rule?.value as FactValue | undefined) ?? null, rule?.unit ?? '규칙', SRC.rules, rule?.checked_on ?? rule?.effective_from ?? null, rule?.verified ? 'ok' : 'unverified', key);
  }

  // ── 그 밖(지금 MCP facts_for_ai와 같은 함수) ──
  const lp = landPriceRecord(cxId, d.landPrice);
  const lpLast = landPriceLatest(cxId, d.landPrice);
  const lpStatus: FactStatus = lp?.verified === false ? 'unverified' : 'ok';
  L.push('land_price.latest', lpLast ? { year: lpLast.year, price_per_m2: lpLast.price_per_m2 } : null, '원/㎡', SRC.landPrice, asOf.land_price, lpLast ? lpStatus : 'unknown');
  L.push('land_price.years', lp?.years ?? null, '년', SRC.landPrice, asOf.land_price, lp?.years ? lpStatus : 'unknown');
  const media = mediaRecord(cxId, d.floorplans, d.future, plan);
  L.push('media.floorplans', media.floorplans, '링크', SRC.floorplans, asOf.gosi);
  L.push('media.nearby_renderings', media.nearby_renderings, '링크', SRC.future, asOf.future);
  for (const m of planMassingRecords(plan, d.planModels)) {
    L.push(`plan.${m.project_id}.massing`, m as unknown as FactValue, '모형 요약', SRC.massing, asOf.future);
  }

  return { cx_id: cxId, url_id: urlId, built_at: builtAtOf(asOf), data_as_of: asOf, facts: L.facts };
}

/** 사실 하나 찾기(없으면 undefined) */
export const factOf = (f: ComplexFactsFile | null, id: string): Fact | undefined => f?.facts.find((x) => x.id === id);
