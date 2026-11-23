/**
 * P44 평형 정보 계산(순수, D98·D99·D101). build:areas(scripts/build-areas.ts)가 파일 읽기·쓰기만 하고 계산은 여기서 한다.
 *  - ① 거래된 전용면적: 단지 연결된 매매·전월세 거래(기간 안, 해제 제외)를 전용면적마다 센다.
 *    면적은 원자료 값을 소수 둘째 자리로 반올림한 값이 같은 것끼리만 합친다(비슷한 면적을 묶는 허용 오차를 만들지 않는다, D99).
 *    평형대는 areaBand()(경계 숫자를 다시 쓰지 않는다).
 *  - ② 전용면적별 세대수: K-apt 기본 정보 네 칸(config/areaInfo.ts KAPT_BUCKETS) 그대로. 네 칸 합 ≠ 세대수면 값은 두고 sum_mismatch.
 *  - ③ 공급면적: 건축물대장이 available일 때만(지금은 unavailable — 이유만 옮긴다).
 * 가격·층·거래 방식은 넣지 않는다. 실행 시각을 넣지 않아 같은 입력이면 같은 결과(키 순서 고정).
 */
import { areaBand, AREA_BANDS, type AreaBand } from './areaBand';
import { KAPT_BUCKETS, type KaptBucketKey } from '../config/areaInfo';
import type { AreaRow, ComplexAreasEntry, ComplexAreasFile, KaptAreas } from '../data/complexAreas';

export interface AreaTradeIn {
  complex_id: string | null;
  area_m2: number;
  contract_date: string;
  cancelled?: boolean;
}

/** K-apt 기본 정보 원본 item에서 쓰는 칸만 */
export interface KaptBasisIn {
  kaptdaCnt?: unknown;
  kaptMparea60?: unknown;
  kaptMparea85?: unknown;
  kaptMparea135?: unknown;
  kaptMparea136?: unknown;
}

export interface AreaSourceIn {
  title: string;
  url: string;
  fetched_at: string;
}

export interface BuildAreasInput {
  /** complexes.json 단지 id(이 목록 밖 단지의 거래는 뺀다) */
  complexIds: readonly string[];
  period: { from: string; to: string };
  sales: readonly AreaTradeIn[];
  rents: readonly AreaTradeIn[];
  /** 단지 id → K-apt 기본 정보 item(K-apt 단지·캐시가 있을 때만) */
  kapt: ReadonlyMap<string, KaptBasisIn>;
  sources: readonly AreaSourceIn[];
  supply: { status: 'available' | 'unavailable'; reason: string | null };
  /** 원자료 수집 단계에서 이미 뺀 해제 건수(derived 파일 머리 cancelled_excluded) */
  cancelledBefore: { sale: number; rent: number };
}

/** D99 원자료 전용면적 → 소수 둘째 자리(같은 값이 셋째 자리에서 다르게 와도 한 줄) */
export function roundArea(m2: number): number {
  return Math.round(m2 * 100) / 100;
}

const monthOf = (d: string) => d.slice(0, 7);
const later = (a: string | null, b: string) => (a === null || b > a ? b : a);

interface Acc {
  sale: number;
  rent: number;
  last_sale: string | null;
  last_rent: string | null;
}

/** K-apt 네 칸 → 결과 칸(하나라도 숫자가 아니면 null — 지어내지 않는다) */
export function kaptAreasOf(item: KaptBasisIn | undefined): KaptAreasRaw | null {
  if (!item) return null;
  const vals = KAPT_BUCKETS.map((b) => item[b.field]);
  const hh = item.kaptdaCnt;
  if (!vals.every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 0)) return null;
  if (typeof hh !== 'number' || !Number.isInteger(hh) || hh < 0) return null;
  const [le60, le85, le135, gt135] = vals as number[];
  const sum = le60! + le85! + le135! + gt135!;
  return { le60: le60!, le85: le85!, le135: le135!, gt135: gt135!, households: hh, sum_mismatch: sum !== hh };
}

/** K-apt 네 칸 원자료(맞춰 보기 전) */
export type KaptAreasRaw = Omit<KaptAreas, 'check' | 'reason'>;

/** 네 칸이 모두 0인지(세대수도 0으로 오는 자료 — 화면은 값 그대로 + 안내) */
export const kaptAllZero = (k: Pick<KaptAreas, KaptBucketKey>): boolean => k.le60 + k.le85 + k.le135 + k.gt135 === 0;

/** P44R D104 전용면적이 들어가는 K-apt 칸(경계값은 아래 칸, KAPT_BUCKETS.max만 읽는다) */
export function kaptBucketOf(m2: number): KaptBucketKey {
  for (const b of KAPT_BUCKETS) if (b.max === null || m2 <= b.max) return b.key;
  return KAPT_BUCKETS[KAPT_BUCKETS.length - 1]!.key;
}

export type KaptCheck = 'match' | 'mismatch' | 'unchecked' | 'empty';
export type KaptCheckReason = 'zero_bucket' | 'largest_bucket_untraded';
export interface KaptCheckResult {
  check: KaptCheck;
  /** mismatch일 때만 */
  reason?: KaptCheckReason;
  /** mismatch일 때 문제 칸: zero_bucket = 거래가 있는데 0세대인 칸, largest_bucket_untraded = 세대수가 가장 많은 칸(같으면 모두) */
  buckets: KaptBucketKey[];
}

/**
 * P44R D104 K-apt 네 칸이 거래된 전용면적과 맞는지(순수). 숫자 문턱을 새로 만들지 않고 두 가지 사실만 본다.
 *  empty: 네 칸 합 0 · unchecked: 거래된 전용면적이 없음(매매·전월세 합쳐 1건 이상인 줄)
 *  mismatch (가) 거래된 면적이 0세대 칸에 들어감 → zero_bucket(둘 다면 이쪽)
 *           (나) 세대수가 가장 많은 칸(같으면 그 칸들 어느 것에도)에 거래된 면적이 없음 → largest_bucket_untraded
 *  match: 그 밖
 */
export function kaptCheck(kapt: Pick<KaptAreas, KaptBucketKey>, areas: readonly Pick<AreaRow, 'm2' | 'sale' | 'rent'>[]): KaptCheckResult {
  if (kaptAllZero(kapt)) return { check: 'empty', buckets: [] };
  const traded = areas.filter((a) => a.sale + a.rent > 0);
  if (!traded.length) return { check: 'unchecked', buckets: [] };
  const used = new Set(traded.map((a) => kaptBucketOf(a.m2)));
  const keys = KAPT_BUCKETS.map((b) => b.key);
  const zero = keys.filter((k) => used.has(k) && kapt[k] === 0);
  if (zero.length) return { check: 'mismatch', reason: 'zero_bucket', buckets: zero };
  const max = Math.max(...keys.map((k) => kapt[k]));
  const top = keys.filter((k) => kapt[k] === max);
  if (!top.some((k) => used.has(k))) return { check: 'mismatch', reason: 'largest_bucket_untraded', buckets: top };
  return { check: 'match', buckets: [] };
}

export function buildComplexAreas(inp: BuildAreasInput): ComplexAreasFile {
  const ids = new Set(inp.complexIds);
  const inPeriod = (d: string) => {
    const m = monthOf(d);
    return m >= inp.period.from && m <= inp.period.to;
  };
  const per = new Map<string, Map<number, Acc>>();
  const cancelled = { sale: inp.cancelledBefore.sale, rent: inp.cancelledBefore.rent };
  const add = (rows: readonly AreaTradeIn[], kind: 'sale' | 'rent') => {
    for (const r of rows) {
      if (!r.complex_id || !ids.has(r.complex_id) || !inPeriod(r.contract_date)) continue;
      if (r.cancelled) {
        cancelled[kind] += 1;
        continue;
      }
      if (!(r.area_m2 > 0)) continue;
      const m2 = roundArea(r.area_m2);
      let byArea = per.get(r.complex_id);
      if (!byArea) per.set(r.complex_id, (byArea = new Map()));
      let a = byArea.get(m2);
      if (!a) byArea.set(m2, (a = { sale: 0, rent: 0, last_sale: null, last_rent: null }));
      const mon = monthOf(r.contract_date);
      if (kind === 'sale') {
        a.sale += 1;
        a.last_sale = later(a.last_sale, mon);
      } else {
        a.rent += 1;
        a.last_rent = later(a.last_rent, mon);
      }
    }
  };
  add(inp.sales, 'sale');
  add(inp.rents, 'rent');

  const complexes: Record<string, ComplexAreasEntry> = {};
  let withAreas = 0;
  let withKapt = 0;
  let mismatch = 0;
  let allZero = 0;
  let rows = 0;
  const kaptChecks: Record<KaptCheck, number> = { match: 0, mismatch: 0, unchecked: 0, empty: 0 };
  for (const id of [...ids].sort()) {
    const byArea = per.get(id);
    const areas: AreaRow[] = byArea
      ? [...byArea.entries()]
          .sort((x, y) => x[0] - y[0])
          .map(([m2, a]) => ({ m2, band: areaBand(m2), sale: a.sale, rent: a.rent, last_sale: a.last_sale, last_rent: a.last_rent }))
      : [];
    const kaptRaw = kaptAreasOf(inp.kapt.get(id));
    let kapt: KaptAreas | null = null;
    if (kaptRaw) {
      const r = kaptCheck(kaptRaw, areas);
      kapt = r.reason ? { ...kaptRaw, check: r.check, reason: r.reason } : { ...kaptRaw, check: r.check };
      kaptChecks[r.check] += 1;
    }
    if (!areas.length && !kapt) continue;
    const entry: ComplexAreasEntry = kapt ? { areas, kapt } : { areas };
    complexes[id] = entry;
    if (areas.length) withAreas += 1;
    rows += areas.length;
    if (kapt) {
      withKapt += 1;
      if (kapt.sum_mismatch) mismatch += 1;
      if (kaptAllZero(kapt)) allZero += 1;
    }
  }
  return {
    basis: 'exclusive_area',
    period: { from: inp.period.from, to: inp.period.to },
    sources: inp.sources.map((s) => ({ title: s.title, url: s.url, fetched_at: s.fetched_at })),
    supply: { status: inp.supply.status, reason: inp.supply.reason },
    kapt_buckets: KAPT_BUCKETS.map((b) => ({ key: b.key, field: b.field })),
    complexes,
    stats: {
      complexes_with_areas: withAreas,
      complexes_with_kapt: withKapt,
      kapt_sum_mismatch: mismatch,
      kapt_all_zero: allZero,
      kapt_check: kaptChecks,
      rows,
      cancelled_excluded: cancelled,
    },
  };
}

/** C-3 맞춰 볼 단지(complexes.json에서 쓰는 칸만) */
export interface ComplexCheckIn {
  complex_id: string;
  source: string;
  households: number | null;
  trade_count_36m: number;
  area_bands: readonly string[];
}

/**
 * C-3 맞춰 볼 숫자 4가지(다르면 문제 문장). 1·2는 complexes.json과 같은 정의(매매, 기간 안, 해제 제외)로 비교한다.
 *  1. 단지마다 sale 합 = trade_count_36m
 *  2. sale이 있는 줄의 평형대 집합 ⊇ area_bands
 *  3. K-apt 단지의 households = complexes.json households
 *  4. m2 > 0이고 areaBand(m2) === band
 */
export function checkComplexAreas(file: ComplexAreasFile, complexes: readonly ComplexCheckIn[]): string[] {
  const out: string[] = [];
  const bad2: string[] = [];
  for (const c of complexes) {
    const e = file.complexes[c.complex_id];
    const areas = e?.areas ?? [];
    const sale = areas.reduce((s, a) => s + a.sale, 0);
    if (sale !== c.trade_count_36m) out.push(`1 매매 합 다름: ${c.complex_id} ${sale} ≠ trade_count_36m ${c.trade_count_36m}`);
    const bands = new Set(areas.filter((a) => a.sale > 0).map((a) => a.band));
    if (!c.area_bands.every((b) => bands.has(b as AreaBand))) bad2.push(c.complex_id);
    if (e?.kapt && c.households !== null && e.kapt.households !== c.households)
      out.push(`3 세대수 다름: ${c.complex_id} ${e.kapt.households} ≠ ${c.households}`);
    for (const a of areas) if (!(a.m2 > 0) || areaBand(a.m2) !== a.band) out.push(`4 면적·평형대 다름: ${c.complex_id} ${a.m2} ${a.band}`);
  }
  if (bad2.length) out.push(`2 평형대 집합이 area_bands를 덮지 못함: ${bad2.join(', ')}`);
  const known = new Set(complexes.map((c) => c.complex_id));
  for (const id of Object.keys(file.complexes)) if (!known.has(id)) out.push(`complexes.json에 없는 단지: ${id}`);
  return out;
}

/** 결과 표(스크립트 출력·문서) */
export function areaStatsTable(file: ComplexAreasFile, complexes: readonly ComplexCheckIn[]) {
  const ents = complexes.map((c) => file.complexes[c.complex_id]);
  const has = (e: ComplexAreasEntry | undefined) => !!e && e.areas.length > 0;
  const counts = ents.filter(has).map((e) => e!.areas.length).sort((a, b) => a - b);
  const median = counts.length ? (counts.length % 2 ? counts[(counts.length - 1) / 2]! : (counts[counts.length / 2 - 1]! + counts[counts.length / 2]!) / 2) : 0;
  return {
    complexes: complexes.length,
    withAreas: ents.filter(has).length,
    withKapt: ents.filter((e) => !!e?.kapt).length,
    both: ents.filter((e) => has(e) && !!e?.kapt).length,
    neither: ents.filter((e) => !e).length,
    rows: file.stats.rows,
    rowsMedian: median,
    rowsMax: counts.length ? counts[counts.length - 1]! : 0,
    sumMismatch: file.stats.kapt_sum_mismatch,
    allZero: file.stats.kapt_all_zero,
  };
}

/** 화면용: 평형대 목록을 작은 것부터(AREA_BANDS 순서) */
export function sortBands(bands: readonly string[]): AreaBand[] {
  const set = new Set(bands);
  return AREA_BANDS.filter((b) => set.has(b));
}
