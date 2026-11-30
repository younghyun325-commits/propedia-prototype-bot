/**
 * A03b K-4 공동주택 공시가격 사실(순수 함수, D289). 호 단위 값은 이 함수 안에서만 쓰고 밖으로 내보내지 않는다 —
 * 결과는 평형대(D286, 기존 areaBand 그대로)별 **중앙값(원, 만 원 단위 반올림)·호 수**뿐. 호 수 5 미만이면 값 없음(too_few_units — 소수 호 값이 드러나지 않게).
 * 동·호 이름, 호 단위 값, 최솟값·최댓값은 어디에도 넣지 않는다. 사실 묶음 한 곳(build.ts)은 요약(pubprice.json)을 같은 규칙으로 사실로 바꾼다.
 */
import { areaBand } from '../areaBand';
import type { Fact } from './types';

export const PUBPRICE_SOURCE = '국토교통부 공동주택가격(브이월드)';
/** 값을 보이는 최소 호 수 */
export const PUBPRICE_MIN_UNITS = 5;

const bandKeyOf = (band: string) => band.replace('+', 'p');
const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
export const roundMan = (won: number): number => Math.round(won / 10000) * 10000;

/** 평형대 → { 중앙값(만 원 반올림, 5호 미만이면 null), 호 수 } — 공개 요약(data-src/derived/pubprice.json)에 들어가는 모양 */
export type PubPriceSummary = Record<string, { median_won: number | null; units: number }>;

export function summarizePubPrice(units: ReadonlyArray<{ areaM2: number; price: number }>): PubPriceSummary {
  const by = new Map<string, number[]>();
  for (const u of units) {
    if (!Number.isFinite(u.areaM2) || u.areaM2 <= 0 || !Number.isFinite(u.price) || u.price <= 0) continue;
    const k = bandKeyOf(areaBand(u.areaM2));
    by.set(k, [...(by.get(k) ?? []), u.price]);
  }
  return Object.fromEntries(
    [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, { median_won: v.length >= PUBPRICE_MIN_UNITS ? roundMan(median(v)) : null, units: v.length }]),
  );
}

/** 요약 → 사실(pub_price.<평형대> + pub_price.year) */
export function pubPriceFactsFromSummary(summary: PubPriceSummary | null, year: number | null, source = PUBPRICE_SOURCE): Fact[] {
  const asOf = year ? `${year}-01-01` : null;
  const out: Fact[] = [];
  for (const [k, v] of Object.entries(summary ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (v.median_won === null || v.units < PUBPRICE_MIN_UNITS)
      out.push({ id: `pub_price.${k}`, value: null, unit: '원', source, as_of: null, status: 'unknown', reason: 'too_few_units', n: v.units });
    else out.push({ id: `pub_price.${k}`, value: v.median_won, unit: '원', source, as_of: asOf, status: 'ok', n: v.units });
  }
  out.push(year ? { id: 'pub_price.year', value: year, unit: '년', source, as_of: asOf, status: 'ok' } : { id: 'pub_price.year', value: null, unit: '년', source, as_of: null, status: 'unknown', reason: 'not_fetched' });
  return out;
}

/** 지시 K-4 함수: 호 단위 → 사실(요약을 거쳐 같은 규칙) */
export function buildPubPriceFacts(units: ReadonlyArray<{ areaM2: number; price: number }>, year: number): Fact[] {
  return pubPriceFactsFromSummary(summarizePubPrice(units), year);
}

/** 마스터 요약: 호가 가장 많은 평형대(값 있는 것 중)의 중앙값 */
export function mainBandMedian(summary: PubPriceSummary | null): number | null {
  const rows = Object.entries(summary ?? {}).filter(([, v]) => v.median_won !== null);
  rows.sort((a, b) => b[1].units - a[1].units || (a[0] < b[0] ? -1 : 1));
  return rows[0]?.[1].median_won ?? null;
}
