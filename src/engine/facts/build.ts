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
import type { StationsNearFile } from '../../data/stationsNear';
import type { LifeNearFile } from '../../data/lifeNear';
import type { RedevFile } from '../../data/redev';
import { isOfficialUrl } from '../../domain/officialUrl';
import { stageByCode } from '../../domain/redevelopmentStages';
import type { PointsWithFilled } from '../../data/complexPointsFilled';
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
import { pubPriceFactsFromSummary, type PubPriceSummary } from './pubprice';
import { areaBand, officetelBand } from '../areaBand';

/** 공동주택 공시가격 요약(data-src/derived/pubprice.json — build:pubprice, A03b D289). 호 단위 값 없음 */
export interface PubPriceFile {
  base_year: number;
  source: string;
  as_of: string;
  /** 단지 id → 평형대 → { 중앙값(원, 만 원 반올림 — 5호 미만이면 null), 호 수 } */
  complexes: Record<string, PubPriceSummary>;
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
  /** 단지 점(DS5-4 D490: 사실 묶음은 지도 점 + 채운 점 — 출처 area_center 포함) */
  points: PointsWithFilled | null;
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
  pubPrice: PubPriceFile | null;
  /** A03b 관리비(없으면 모든 fee 사실 unknown, reason not_fetched) */
  fees?: KaptFeesLite | null;
  /** A04 D293 36개월 매매 기록(data-src/derived/trades-matched.json·officetel-trades-matched.json). 없으면 trade.{band}.sales_36m 없음 */
  sales?: { apt: SalesHistoryLite | null; officetel: SalesHistoryLite | null } | null;
  /** A07b 2km 안 역 목록(data-src/derived/stations-near.json). 없으면 transit.stations.* 없음 */
  stationsNear?: StationsNearFile | null;
  /** DS5-3 생활 시설 직선거리(data-src/derived/life-near.json). 없으면 life.* 없음 */
  lifeNear?: LifeNearFile | null;
  /** DS5-4 A 정비사업(data-src/derived/redev-projects.json, OA-22856). 없으면 redev.* 없음 */
  redev?: RedevFile | null;
}

/** A04 매칭된 매매 기록(필요한 칸만) */
export interface SalesHistoryLite {
  period: { from: string; to: string };
  records: { complex_id?: string; building_id?: string; area_m2: number; floor?: number | null; price_man: number; contract_date: string; deal_type: string; cancelled: boolean }[];
}

/** DS5-2 D466 그래프 점 하나 [계약일, 가격(만 원), 전용면적(㎡), 층(없으면 null), 직거래 1·0] */
export type TradePoint = [string, number, number, number | null, 0 | 1];

/**
 * DS5-2 D466 상세 가격 흐름 그래프용 36개월 매매 점 — salesOf와 같은 기록·같은 단지 연결·같은 평형대, 해제는 빼고 직거래는 표시(1)만 한다.
 * 리스트업 가격 기준(sales_36m — 직거래 뺌)은 그대로 두고 화면 전용으로 따로 낸다. 계약일 늦은 순.
 */
export function tradePointsOf(cxId: string, isApt: boolean, officetelPnu: string | null, d: Pick<FactInputs, 'sales'>): Map<string, TradePoint[]> {
  const out = new Map<string, TradePoint[]>();
  const src = isApt ? d.sales?.apt : d.sales?.officetel;
  if (!src) return out;
  for (const r of src.records) {
    if (r.cancelled) continue;
    if (isApt ? r.complex_id !== cxId : !officetelPnu || r.building_id !== `offi:${officetelPnu}`) continue;
    if (!Number.isFinite(r.price_man) || r.price_man <= 0) continue;
    const k = bandKey(isApt ? areaBand(r.area_m2) : officetelBand(r.area_m2));
    const list = out.get(k) ?? [];
    list.push([r.contract_date, r.price_man, r.area_m2, typeof r.floor === 'number' ? r.floor : null, r.deal_type === '직거래' ? 1 : 0]);
    out.set(k, list);
  }
  for (const list of out.values()) list.sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : b[1] - a[1]));
  return out;
}

/**
 * DS5-1 D461 · DS5-2 D468 세대당 주차 = 주차 대수(K-apt 상세 정보 지상 + 지하, 한 출처) ÷ 세대수(K-apt 기본 정보), 소수 첫째 자리 반올림.
 * 주차 대수나 세대수가 없거나 0 이하면 null(0대로 보이지 않게 — 자료가 빈 것으로 본다).
 */
export function parkingPerHousehold(parking: number | null | undefined, households: number | null | undefined): number | null {
  if (typeof parking !== 'number' || !Number.isFinite(parking) || parking <= 0) return null;
  if (typeof households !== 'number' || !Number.isFinite(households) || households <= 0) return null;
  return Math.round((parking / households) * 10) / 10;
}

/**
 * A04 D293 실거래 대체 가격 기준용 36개월 매매 기록 [계약일, 가격(만 원)] — 해제·직거래는 뺀다(추정 비교 사례와 같은 규칙, P6). 계약일 늦은 순.
 * 아파트는 매칭 단지 id, 오피스텔은 대표 PNU 건물(offi:<PNU> — 사실 trade.* 와 같은 방식).
 */
export function salesOf(cxId: string, isApt: boolean, officetelPnu: string | null, d: Pick<FactInputs, 'sales'>): Map<string, [string, number][]> {
  const out = new Map<string, [string, number][]>();
  const src = isApt ? d.sales?.apt : d.sales?.officetel;
  if (!src) return out;
  for (const r of src.records) {
    if (r.cancelled || r.deal_type === '직거래') continue;
    if (isApt ? r.complex_id !== cxId : !officetelPnu || r.building_id !== `offi:${officetelPnu}`) continue;
    const k = bandKey(isApt ? areaBand(r.area_m2) : officetelBand(r.area_m2));
    const list = out.get(k) ?? [];
    list.push([r.contract_date, r.price_man]);
    out.set(k, list);
  }
  for (const list of out.values()) list.sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : b[1] - a[1]));
  return out;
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
  salesApt: '국토교통부 아파트 매매 실거래가 36개월(data-src/derived/trades-matched.json, 해제·직거래 제외)',
  salesOff: '국토교통부 오피스텔 매매 실거래가 36개월(data-src/derived/officetel-trades-matched.json, 해제·직거래 제외)',
  rents: '국토교통부 아파트 전월세 실거래가(rent-compare.json)',
  offRents: '국토교통부 오피스텔 전월세 실거래가(officetel-rent-compare.json)',
  pubPrice: '국토교통부 공동주택가격(브이월드 — 받기 전, H-67)',
  education: '교육 시설(complex-education.json)',
  transit: '가까운 역(complex-transit.json)',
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
  L.push('complex.approved_date', b?.approvedDate ?? null, 'YYYY-MM-DD', SRC.buildings, asOf.buildings);
  L.push('complex.approved_year', b?.approvedYear ?? null, '년', SRC.buildings, asOf.buildings);
  L.push('complex.dong_count', apt?.buildings ?? null, '동', SRC.kapt, kaptAsOf);
  L.push('complex.top_floor', apt?.top_floor ?? null, '층', SRC.kapt, kaptAsOf);
  const park = apt?.kapt_code ? (d.kaptDetail?.complexes[apt.kapt_code]?.parking_total ?? null) : null;
  L.push('complex.parking', park, '대', SRC.kaptDetail, asOf.kapt_detail);
  // DS5-1 F(D461) 세대당 주차 = 주차 대수 ÷ 세대수(소수 첫째 자리 반올림, 둘 다 있을 때만 — 화면은 다시 계산하지 않음)
  const hh = apt?.households ?? null;
  L.push('complex.parking_per_household', parkingPerHousehold(park, hh), '대', SRC.kaptDetail, asOf.kapt_detail);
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
    // DS5-1(D448): 최근 12개월 매매 가격 범위(같은 목록의 가장 낮은·높은 값) — 카드 "11억 8천~12억 5천"(화면은 다시 계산하지 않음)
    const ps = v.trades.map((t) => t.price_man).filter((p) => Number.isFinite(p) && p > 0);
    if (ps.length >= 2) L.push(`trade.${k}.range_12m`, { low: Math.min(...ps), high: Math.max(...ps), n: ps.length }, '만원', trSrc, trAsOf);
  }
  // A04 D293 36개월 매매 기록(해제·직거래 뺌) — 리스트업 실거래 대체 가격 기준(마스터는 추정이 없는 평형대만 옮김)
  const offPnu = isApt ? null : (d.officetels?.complexes.find((o) => o.officetel_id === cxId)?.pnu ?? null);
  const salesSrc = isApt ? SRC.salesApt : SRC.salesOff;
  const salesAsOf = (isApt ? d.sales?.apt : d.sales?.officetel)?.period.to ?? null;
  for (const [k, list] of [...salesOf(cxId, isApt, offPnu, d)].sort((a, c) => (a[0] < c[0] ? -1 : 1))) L.push(`trade.${k}.sales_36m`, list, '만원', salesSrc, salesAsOf);
  for (const [k, list] of [...tradePointsOf(cxId, isApt, offPnu, d)].sort((a, c) => (a[0] < c[0] ? -1 : 1))) L.push(`trade.${k}.points_36m`, list, '만원', salesSrc, salesAsOf);
  const rentRows = isApt ? (d.rents?.rows ?? []).filter((r) => r.complex_id === cxId) : (d.officetelRents?.rows ?? []).filter((r) => r.complex_id === cxId);
  const rSrc = isApt ? SRC.rents : SRC.offRents;
  const rAsOf = isApt ? asOf.rents : asOf.officetel_rents;
  for (const r of rentRows) {
    const k = bandKey(r.area_band);
    L.push(`rent.${k}.jeonse_median`, r.jeonse_median_man ?? null, '만원', rSrc, rAsOf);
    const jn = (r as { jeonse_n?: unknown }).jeonse_n;
    L.push(`rent.${k}.jeonse_n`, typeof jn === 'number' && Number.isFinite(jn) ? jn : null, '건', rSrc, rAsOf);
    const w = r.wolse_recent?.[0] ?? null;
    L.push(`rent.${k}.recent`, w ? { contract_date: w.contract_date, deposit_man: w.deposit_man, monthly_man: w.monthly_man, floor: w.floor, area_m2: w.area_m2 } : null, '만원', rSrc, rAsOf);
  }
  // 공시가격(A03b D289 — pubprice.ts 한 곳): 평형대별 중앙값·호 수(5호 미만 값 없음), 받은 자료가 없는 평형대는 추정이 있는 평형대마다 unknown. 오피스텔은 공동주택가격 대상이 아님
  if (isApt) {
    const pp = d.pubPrice?.complexes[cxId] ?? null;
    const facts = pubPriceFactsFromSummary(pp, pp ? (d.pubPrice?.base_year ?? null) : null, d.pubPrice ? `${d.pubPrice.source}(data-src/derived/pubprice.json)` : SRC.pubPrice);
    const missing = !d.pubPrice ? 'not_fetched' : 'no_data';
    for (const k of [...new Set(estRows.map((r) => bandKey(r.area_band)))].sort())
      if (!pp?.[k]) facts.push({ id: `pub_price.${k}`, value: null, unit: '원', source: SRC.pubPrice, as_of: null, status: 'unknown', reason: missing });
    L.add(facts.map((x) => (x.id === 'pub_price.year' && x.value === null ? { ...x, reason: missing } : x)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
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
  // 2km 안 역 목록(A07b — 서울시 역사마스터 정보 전체 역, 기존 가까운 역 자료와 따로. 리스트 조건 station_near는 위 기존 값을 그대로 쓴다)
  if (d.stationsNear) {
    const sn = d.stationsNear;
    const near = sn.complexes[cxId] ?? null;
    const srcNear = `${sn.source.title} ${sn.source.dataset_id}(data-src/derived/stations-near.json)`;
    L.push('transit.stations.r2km', near ? near.map((s) => ({ name: s.name, lines: [...s.lines], m: s.m })) : null, '역(이름·노선·m 직선)', srcNear, sn.source.fetched_on);
    L.push('transit.stations.r2km.count', near ? near.length : null, '곳', srcNear, sn.source.fetched_on);
  }
  // 생활(DS5-3 B — 버스·대형마트·병원·공원 직선거리, 원자료를 받지 못한 묶음은 값 없음)
  if (d.lifeNear) {
    const ln = d.lifeNear;
    const row = ln.complexes[cxId] ?? null;
    const src = (k: 'bus' | 'mart' | 'hospital' | 'park') => {
      const s = ln.sources.find((x) => x.key === k);
      // DS5-5 B(D506): 서울 밖 시설을 더한 묶음은 그 자료 이름도 함께
      const ex = (s?.extra ?? []).map((e) => ` + ${e.title} ${e.dataset_id}`).join('');
      return { src: `${s?.title ?? k} ${s?.dataset_id ?? ''}${ex}(data-src/derived/life-near.json)`, at: s?.fetched_on ?? null };
    };
    const b = src('bus');
    const m = src('mart');
    const h = src('hospital');
    const p = src('park');
    L.push('life.bus.nearest', row?.bus?.nearest ? { ...row.bus.nearest } : null, '정류장(이름·m 직선)', b.src, b.at);
    L.push('life.bus.r300.count', row?.bus ? row.bus.r300 : null, '곳', b.src, b.at);
    L.push('life.mart.nearest', row?.mart?.nearest ? { ...row.mart.nearest } : null, '점포(이름·m 직선)', m.src, m.at);
    L.push('life.hospital.r1km.count', row?.hospital ? row.hospital.r1km : null, '곳', h.src, h.at);
    L.push('life.hospital.general_nearest', row?.hospital?.general ? { ...row.hospital.general } : null, '병원(이름·m 직선)', h.src, h.at);
    L.push('life.park.nearest', row?.park?.nearest ? { ...row.park.nearest } : null, '공원(이름·종류·m 직선)', p.src, p.at);
  }
  // 정비사업(DS5-4 A — 원자료 사실만: 이름·종류·단계·그 단계 날짜·직선거리. 이 단지의 사업 · 1km 안 근처 최대 3개)
  if (d.redev) {
    const rv = d.redev;
    const by = new Map(rv.projects.map((p) => [p.id, p]));
    const srcR = `${rv.source.title} ${rv.source.dataset_id}(data-src/derived/redev-projects.json)`;
    const atR = rv.source.as_of ?? rv.source.fetched_on;
    const sid = rv.self[cxId];
    const sp = sid ? by.get(sid) : undefined;
    const st = sp?.stage_known && sp.stage_code ? stageByCode(sp.stage_code) : null;
    L.push(
      'redev.self',
      sp ? { id: sp.id, name: sp.name, kind: sp.kind, stage_code: st?.code ?? null, stage: st?.plain ?? null, bar: st?.bar ?? null, date: st ? sp.stage_date : null, url: isOfficialUrl(sp.official_url) ? sp.official_url : null } : null,
      '사업(이름·종류·단계·날짜)',
      srcR,
      atR,
      sp ? 'ok' : 'unknown',
    );
    const nearList = (rv.near[cxId] ?? []).flatMap((n) => {
      const p = by.get(n.id);
      if (!p) return [];
      const s = p.stage_known && p.stage_code ? stageByCode(p.stage_code) : null;
      return [{ id: p.id, name: p.name, kind: p.kind, stage: s?.plain ?? null, m: n.m, url: isOfficialUrl(p.official_url) ? p.official_url : null }];
    });
    // 점이 없는 단지는 '근처 없음'을 말할 수 없어 값 없음(점이 있으면 빈 목록 = 1km 안에 없음)
    const hasPoint = !!d.points?.points[cxId];
    L.push('redev.near', hasPoint ? nearList : null, '사업(이름·종류·단계·m 직선)', srcR, atR, hasPoint ? 'ok' : 'unknown');
  }
  // 통근(transit.commute.*)은 단지별 파일에 넣지 않는다 — 목적지별 파일 commute/<hub_id>.json을 commute.ts commuteFact로 읽는다(A03b I, 파일 크기)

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
