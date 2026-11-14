/** 상품 표기 도우미(순수 함수) */
import type { CreditProduct, Product } from '../../data/types';

/** 금리(연 %) 범위 표기: 4.27 ~ 5.37 → "연 4.27~5.37%" */
export function rateRange(min: number | null, max: number | null): string {
  if (min === null && max === null) return '공시 없음';
  if (min === null || max === null || min === max) return `연 ${min ?? max}%`;
  return `연 ${min}~${max}%`;
}

/** 신용대출 금리 범위: 점수 구간별 공시 금리의 최저~최고 */
export function creditRange(p: CreditProduct): { min: number | null; max: number | null } {
  const v = Object.values(p.rate_by_score).filter((x): x is number => x !== null);
  return v.length ? { min: Math.min(...v), max: Math.max(...v) } : { min: null, max: null };
}

/** "영업점,인터넷,스마트폰" → ["영업점","인터넷","스마트폰"] */
export function joinWayTags(joinWay: string): string[] {
  return joinWay
    .split(/[,·]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** 공시월 중 가장 최근(YYYY-MM → YYYY.MM) */
export function latestDisclosed(products: readonly Product[]): string | null {
  let best: string | null = null;
  for (const p of products) if (!best || p.disclosed_month > best) best = p.disclosed_month;
  return best ? best.replace('-', '.') : null;
}

/** 주담대 금리 유형 표기 */
export function rateTypeLabel(t: string): string {
  if (t === 'fixed') return '고정금리';
  if (t === 'variable') return '변동금리';
  if (t === 'mixed') return '혼합형';
  if (t === 'periodic') return '주기형';
  return t;
}
