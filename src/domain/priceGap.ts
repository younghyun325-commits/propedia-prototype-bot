/**
 * DS5-3 A 가격 공백 줄이기(순수 함수 — 마스터 만들기 build-master와 시험이 같이 쓴다. 화면은 마스터 값을 읽기만).
 *
 * 1) 오래된 실거래(D486): 최근 1년 매매가 없는 단지는 36개월 거래 점(사실 trade.{band}.points_36m, 해제 뺌)에서
 *    직거래를 뺀 가장 최근 거래 하나를 첫 줄에 쓴다. 고른 평형 우선은 화면(priceView)이 정한다 — 여기서는 평형대마다 가장 최근 하나.
 *    "n년 전" = 자료 끝 달(사실 data_as_of)과 계약 달의 차이 개월 ÷ 12 내림(1보다 작으면 1).
 * 2) 공백 까닭(D487): 첫 줄에 쓸 매매(직거래 뺀)가 36개월 안에 하나도 없을 때만.
 *    direct_only 36개월 안 매매가 직거래뿐 — "최근 3년 동안 직거래만 있었어요"(직거래 가격은 첫 줄에 쓰지 않음, D486)
 *    new       사용승인(준공) 달이 자료 끝 달 기준 36개월 안(또는 그 뒤) — "새로 지은 단지라 아직 거래가 없어요"
 *    no_sale_3y 실거래 신고와 이어진 단지(오피스텔 건물·실거래 단지 번호 aptseq·K-apt 단지 중 단지 번호가 이어진 곳) — "최근 3년 동안 거래가 없었어요"
 *    no_data    그 밖(실거래와 이어지지 않은 K-apt 단지 — 같은 지번 후보가 여럿이라 잇지 않은 곳 포함) — "가격 자료를 아직 모으지 못했어요"
 * 새 매칭은 만들지 않는다(같은 지번 두 단지·이름만 같은 후보는 목록만 — docs/review/DS5_3_REPORT.md).
 */
export type PriceGap = 'direct_only' | 'new' | 'no_sale_3y' | 'no_data';

/** [계약일, 가격(만 원), 전용면적, 층, 직거래 1·0] — 사실 trade.{band}.points_36m 한 줄 */
export type GapPoint = readonly [string, number, number, number | null, 0 | 1];

export interface TradeLast {
  /** 계약일(YYYY-MM-DD) */
  d: string;
  /** 가격(만 원) */
  p: number;
  m2: number;
  /** 자료 끝 달 기준 몇 년 전(1 이상 정수) */
  y: number;
}

export const NEW_COMPLEX_MONTHS = 36;

const ymIndex = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;

/** 자료 끝 달 − 계약 달(개월) */
export const monthsBetween = (fromYm: string, toYm: string) => ymIndex(toYm) - ymIndex(fromYm);

/** 평형대 하나의 거래 점 → 직거래 뺀 가장 최근 거래(같은 날이면 높은 값 — priceView recentTrade와 같은 비교). 없으면 null */
export function lastTradeOf(points: readonly GapPoint[], asOfYm: string): TradeLast | null {
  let best: GapPoint | null = null;
  for (const x of points) {
    if (x[4] === 1) continue;
    if (!best || x[0] > best[0] || (x[0] === best[0] && x[1] > best[1])) best = x;
  }
  if (!best) return null;
  const y = Math.max(1, Math.floor(monthsBetween(best[0].slice(0, 7), asOfYm) / 12));
  return { d: best[0], p: best[1], m2: best[2], y };
}

export interface GapInput {
  type: 'apt' | 'officetel';
  cxId: string;
  /** 사용승인(준공) 달 YYYY-MM(모르면 null) */
  approvedYm: string | null;
  /** 이어진 실거래 단지 번호(aptSeq) */
  aptSeqs: readonly string[];
  /** 자료 끝 달(YYYY-MM) */
  asOfYm: string;
  /** 36개월 안 매매가 직거래만 있음 */
  directOnly?: boolean;
}

export function priceGapOf(g: GapInput): PriceGap {
  if (g.directOnly) return 'direct_only';
  if (g.approvedYm && /^\d{4}-\d{2}/.test(g.approvedYm) && monthsBetween(g.approvedYm.slice(0, 7), g.asOfYm) < NEW_COMPLEX_MONTHS) return 'new';
  if (g.type === 'officetel' || g.cxId.startsWith('aptseq:') || g.aptSeqs.length > 0) return 'no_sale_3y';
  return 'no_data';
}

export const PRICE_GAP_TEXT: Record<PriceGap, string> = {
  direct_only: '최근 3년 동안 직거래만 있었어요',
  new: '새로 지은 단지라 아직 거래가 없어요',
  no_sale_3y: '최근 3년 동안 거래가 없었어요',
  no_data: '가격 자료를 아직 모으지 못했어요',
};
