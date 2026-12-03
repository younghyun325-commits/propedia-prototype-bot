/**
 * 추정 시세 화면 표기(S06 칩·범위, 검색 대화상자). 순수 함수.
 * "추정 시세 범위"와 "신뢰도"만 쓴다. 감정·평가 결과처럼 보이는 말은 쓰지 않는다.
 */
import type { EstimateRow, EstimatesFile } from '../data/estimates';
import { officetelDisplayName } from './officetelNotes';
import type { Complex } from '../data/gangnam';
import type { OfficetelComplex } from '../data/officetel';
import { estimateUnit, floorBand, isNoEstimate, monthLabel } from '../engine/estimate';
import type { MortgageInfoInput, PriceSource } from '../store/analysis';
import { formatManShort } from './money';

const noWon = (s: string) => s.replace(/ 원$/, '');

/** 85000, 92000 → "8억 5천만~9억 2천만 원" */
export function formatRange(lowMan: number, highMan: number): string {
  return `${noWon(formatManShort(lowMan))}~${formatManShort(highMan)}`;
}

/** 칩 문구 */
export function priceSourceChip(src: PriceSource): string {
  switch (src.kind) {
    case 'estimate':
      return `추정 시세 · 신뢰도 ${src.grade} · ${monthLabel(src.baseMonth)} 기준 · ${
        src.floor !== undefined && src.floor !== null ? `${src.floor}층 반영` : '중간층 기준'
      }`;
    case 'trade':
      return `실거래가 · ${src.contractDate}`;
    case 'manual':
      return '직접 입력';
    case 'no_estimate':
      return '추정 없음';
  }
}

export const GRADE_C_NOTE = '비교 사례가 적어 범위가 넓어요';
/** 범위가 검증 구간 오차로 정해졌을 때 범위 아래 작은 글씨(P6.1 A-4) */
export const CALIBRATED_RANGE_NOTE =
  '검증 기간에 비슷한 등급의 실제 거래 약 80%가 이 범위 안이었어요';
export const NO_ESTIMATE_NOTE = '이 단지는 추정할 거래가 부족해요';

/** 검색용 정규화: 공백·특수문자 제거, 소문자 */
export const searchKey = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^0-9a-z가-힣]/g, '');

/** 단지 이름·법정동 검색(거래 많은 순, 최대 limit개) */
export function searchComplexes(list: readonly Complex[], query: string, limit = 20): Complex[] {
  const q = searchKey(query);
  if (!q) return [];
  return list
    .filter((c) => searchKey(c.name).includes(q) || searchKey(c.dong_name).includes(q))
    .sort((a, b) => {
      const an = searchKey(a.name).startsWith(q) ? 0 : 1;
      const bn = searchKey(b.name).startsWith(q) ? 0 : 1;
      return an - bn || b.trade_count_36m - a.trade_count_36m || (a.name < b.name ? -1 : 1);
    })
    .slice(0, limit);
}

/** 추정 행 → 칩용 PriceSource */
export function estimateSource(row: EstimateRow, baseMonth: string): PriceSource {
  if (row.mid_man === null || row.grade === null) return { kind: 'no_estimate' };
  return {
    kind: 'estimate',
    grade: row.grade,
    baseMonth,
    lowMan: row.low_man!,
    highMan: row.high_man!,
  };
}

/**
 * 층(선택)을 반영한 추정 시세로 시세 칸을 다시 채운다. 층이 비면 중간층 기준(행 값).
 * 시세 칸이 추정 값일 때만 바꾼다(실거래·직접 입력은 그대로 둔다).
 */
export function floorPatch(
  mi: MortgageInfoInput,
  floor: number | null,
  est: EstimatesFile | null,
): Partial<MortgageInfoInput> {
  const sel = mi.selectedComplex;
  const src = mi.priceSource;
  if (!sel || !est || src?.kind !== 'estimate') return { unitFloor: floor };
  const row = est.rows.find((r) => r.complex_id === sel.complexId && r.area_band === sel.band);
  if (!row || row.mid_man === null || row.grade === null) return { unitFloor: floor };
  if (floor === null)
    return {
      unitFloor: null,
      priceMan: row.mid_man,
      priceSource: { ...src, lowMan: row.low_man!, highMan: row.high_man!, floor: null },
    };
  const u = estimateUnit(
    { complexId: sel.complexId, areaM2: row.target_area_m2, floor },
    { estimates: est, official: null },
  );
  if (isNoEstimate(u) || u.value.floorApplied !== 'floor')
    return {
      unitFloor: floor,
      priceMan: row.mid_man,
      priceSource: { ...src, lowMan: row.low_man!, highMan: row.high_man!, floor: null },
    };
  return {
    unitFloor: floor,
    priceMan: u.value.mid,
    priceSource: { ...src, lowMan: u.value.low, highMan: u.value.high, floor },
  };
}

/** P8 A-2: 층 구간 검증 오차가 이 값을 넘고 건수가 FLOOR_CAUTION_MIN_N 이상이면 주의 문구(방법 설정, 규제 값 아님) */
export const FLOOR_CAUTION_MAPE = 0.1;
export const FLOOR_CAUTION_MIN_N = 10;

/**
 * 입력한 층의 구간이 검증 구간에서 오차가 컸으면 문구, 아니면 null.
 * 기준: estimates.json floor_caution(검증 구간 rolling, 최종 평가 아님). 오차 > 10% 그리고 n ≥ 10.
 */
export function floorCautionNote(
  floor: number | null | undefined,
  topFloor: number | null,
  est: Pick<EstimatesFile, 'floor_caution'> | null,
): string | null {
  if (floor === null || floor === undefined || !est?.floor_caution) return null;
  const band = floorBand(floor, topFloor);
  if (!band) return null;
  const c = est.floor_caution[band];
  if (!c || !(c.mape > FLOOR_CAUTION_MAPE) || c.n < FLOOR_CAUTION_MIN_N) return null;
  return `이 층 구간은 검증 기간 오차가 ${(c.mape * 100).toFixed(1)}%로 컸어요`;
}

/** P10 A-3 필요한 내 돈 범위: 32000, 28000, 36000 → "3억 2천만 원 (2.8~3.6억)" */
export function fundsRangeText(mid: number, low: number, high: number): string {
  const eok = (x: number) => (Math.round(x / 1000) / 10).toFixed(1);
  return `${formatManShort(mid)} (${eok(low)}~${eok(high)}억)`;
}

export const OVER_HIGH_NOTE = '범위 상한은 보유 자산을 넘어요';

/** P10 B-6 검색 결과(아파트·오피스텔). 유형을 함께 보인다. P12 B-3 법정동도 검색한다(동 전월세 범위) */
export type SearchHit =
  | {
      type: 'dong';
      id: string;
      name: string;
      /** 자치구 이름(목록 오른쪽) */
      dong_name: string;
      /** 그 동 단지 수(아파트 + 오피스텔) */
      trades: number;
      bjd_code: string;
    }
  | {
      type: 'apartment';
      id: string;
      name: string;
      dong_name: string;
      trades: number;
      complex: Complex;
    }
  | {
      type: 'officetel';
      id: string;
      name: string;
      dong_name: string;
      trades: number;
      officetel: OfficetelComplex;
    };

export function searchAll(
  apts: readonly Complex[],
  offis: readonly OfficetelComplex[],
  query: string,
  limit = 20,
): SearchHit[] {
  const q = searchKey(query);
  if (!q) return [];
  const dongCount = new Map<string, { name: string; n: number }>();
  for (const c of [...apts, ...offis]) {
    const cur = dongCount.get(c.bjd_code) ?? { name: c.dong_name, n: 0 };
    cur.n++;
    dongCount.set(c.bjd_code, cur);
  }
  const dongHits: SearchHit[] = [...dongCount.entries()]
    .filter(([, d]) => searchKey(d.name).includes(q))
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([bjd, d]) => ({
      type: 'dong' as const,
      id: `dong:${bjd}`,
      name: d.name,
      dong_name: '강남구',
      trades: d.n,
      bjd_code: bjd,
    }));
  const hits: SearchHit[] = [
    ...apts.map((c) => ({
      type: 'apartment' as const,
      id: c.complex_id,
      name: c.name,
      dong_name: c.dong_name,
      trades: c.trade_count_36m,
      complex: c,
    })),
    ...offis.map((o) => ({
      type: 'officetel' as const,
      id: o.officetel_id,
      // P11 A-3 지번만 있는 단지는 "이름 없음 · 지번 96"으로 보이고 "지번 96"으로도 찾는다
      name: officetelDisplayName(o),
      dong_name: o.dong_name,
      trades: o.trade_count_36m,
      officetel: o,
    })),
  ].filter(
    (h) =>
      searchKey(h.name).includes(q) ||
      searchKey(h.dong_name).includes(q) ||
      (h.type === 'officetel' && searchKey(h.officetel.name_norm).includes(q)),
  );
  const sorted = hits.sort((a, b) => {
    const an = searchKey(a.name).startsWith(q) ? 0 : 1;
    const bn = searchKey(b.name).startsWith(q) ? 0 : 1;
    return an - bn || b.trades - a.trades || (a.name < b.name ? -1 : 1);
  });
  // 법정동은 맨 위(단지 이름과 섞어 정렬하지 않는다)
  return [...dongHits, ...sorted].slice(0, limit);
}
