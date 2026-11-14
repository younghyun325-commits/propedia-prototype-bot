/**
 * 추정 시세 화면 표기(S06 칩·범위, 검색 대화상자). 순수 함수.
 * "추정 시세 범위"와 "신뢰도"만 쓴다. 감정·평가 결과처럼 보이는 말은 쓰지 않는다.
 */
import type { EstimateRow } from '../data/estimates';
import type { Complex } from '../data/gangnam';
import { monthLabel } from '../engine/estimate';
import type { PriceSource } from '../store/analysis';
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
      return `추정 시세 · 신뢰도 ${src.grade} · ${monthLabel(src.baseMonth)} 기준`;
    case 'trade':
      return `실거래가 · ${src.contractDate}`;
    case 'manual':
      return '직접 입력';
    case 'no_estimate':
      return '추정 없음';
  }
}

export const GRADE_C_NOTE = '비교 사례가 적어 범위가 넓어요';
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
