/**
 * A04 I 새 흐름 신호등 색(A07 미니 지도·리스트가 같은 함수에서 — 계획서 [v5]). 기존 fit.ts 5색의 뜻을 따르되 리스트업 결과에서 계산한다.
 * 기존 /pro 색 계산(fit.ts)은 그대로 둔다. 색은 판정 기준을 그대로 보여 주는 분류이지 점수가 아니다.
 *
 * | 순서 | 조건 | 색 |
 * |---|---|---|
 * | 1 | 빠진 단지 | red "조건 밖이에요" |
 * | 2 | 가격 기준을 모름(추정·실거래 모두 없음, 평형대 자료도 없음) 또는 판정한 조건이 모두 ?(✓·✗ 0) | gray "판단할 자료가 없어요" |
 * | 3 | 필수 조건이 ?, 가격이 구간 상한에 걸침, 돈 구간이 없어 가격을 못 견줌 | yellow "확인이 필요해요" |
 * | 4 | 위에 안 걸리고 가격 기준 값 > 대출 없이 쓸 수 있는 돈(대출을 쓰는 경우) | blue "대출을 더하면 맞아요" |
 * | 5 | 그 밖 | green "내 돈으로 맞아요" |
 * 선택 조건(필수가 아닌 조건)의 ✗는 색을 바꾸지 않는다 — 기본 판정 조건은 사용자가 고른 것이 아니어서(fit.ts도 고른 조건만 색에 씀).
 */
import { priceValue } from './priceBasis';
import type { ExcludedItem, ListupItem, ListupMoney } from './types';

export type ListupColor = 'green' | 'blue' | 'yellow' | 'red' | 'gray';

const isExcluded = (x: ListupItem | ExcludedItem): x is ExcludedItem => 'reasons' in x;

export function toFitColor(x: ListupItem | ExcludedItem, money: ListupMoney | null): ListupColor {
  if (isExcluded(x)) return 'red';
  const v = priceValue(x.priceBasis);
  if (!x.priceBasis || x.priceBasis.kind === 'unknown' || (x.metCount === 0 && x.unmetCount === 0)) return 'gray';
  if (x.mustUnknown.length || x.priceNote === 'range_overlap' || !money || v === null) return 'yellow';
  if (money.loan && v > money.ownMoneyMan) return 'blue';
  return 'green';
}
