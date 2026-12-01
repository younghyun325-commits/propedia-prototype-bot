/**
 * A04 리스트업 돈 입력 → A06-0 A-1 **돈 구간 계산 한 곳**(`computeListupMoney`, D301).
 * **확인된** 돈 칸(현금·대출·소득·지금 집·처분 구간)만으로 A02 `deriveMaxPriceBand`를 부른다(새 공식 없음).
 * `/profile` 최대 매입가 카드·`/list`·`review:listup`이 모두 이 함수만 부른다(tests/listup/money-single-path).
 * 상품 자료(금감원 주담대·신용대출)와 금리 자료를 **모두 받은 뒤** 계산한다 — 받는 동안은 화면이 '계산 중'(lib/useListupMoney).
 * 엔진(src/engine/listup)은 `money`만 받는다. 현금 구간이 확인 안 됐거나 계산이 안 되면 money null → 가격 필터·가격 여유는 건너뜀/확인 불가.
 */
import { confirmedProfile, type IntakeFields } from '../domain/intakeProfile';
import type { AnalysisSections } from '../store/analysis';
import type { FundingContext } from './fundingModel';
import { deriveMaxPriceBand, type MaxPriceBand } from './intakeMaxPrice';
import type { ListupMoney } from '../engine/listup/types';
import type { Product } from '../data/types';

/**
 * 최대 매입가 구간 끝 표기(억, 소수 한 자리 **내림** — 보수적). `/profile` 카드와 `/list` 카드 예산 문장이 같은 글을 쓴다(A06-0 A-2).
 * 76,500만 원 → "7.6억"(반올림이면 7.7억이라 화면끼리 달라 보였다).
 */
export const formatBudgetEdge = (man: number): string => `${Math.floor(man / 1000) / 10}억`;

/** 돈 구간 계산 입력 — 상품 자료는 늘 배열(받은 뒤에만 부른다) */
export type ListupMoneyContext = Omit<FundingContext, 'products'> & { products: readonly Product[] };

export interface ListupMoneyCalc {
  /** /profile 카드가 그리는 구간(양 끝·근거) */
  band: MaxPriceBand;
  /** 엔진 입력(band.ok가 아니면 null) */
  money: ListupMoney | null;
}

export function computeListupMoney(fields: IntakeFields, base: AnalysisSections, ctx: ListupMoneyContext): ListupMoneyCalc {
  const c = confirmedProfile(fields);
  const band = deriveMaxPriceBand({ cash_band: c.cash_band, loan: c.loan, income_band: c.income_band, homes: c.homes, sell_band: c.sell_band }, base, ctx);
  if (!band.ok) return { band, money: null };
  return {
    band,
    money: {
      lowMan: band.low.priceMan,
      highMan: band.high.priceMan,
      ownMoneyMan: band.low.input.cashMan + band.low.input.sellMan,
      loan: band.low.input.loan,
      unverified: band.unverified,
    },
  };
}
