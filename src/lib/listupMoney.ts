/**
 * A04 리스트업 돈 입력: **확인된** 돈 칸(현금·대출·소득·지금 집·처분 구간)만으로 A02 `deriveMaxPriceBand`를 불러 최대 매입가 구간을 만든다(새 공식 없음).
 * 엔진(src/engine/listup)은 이 결과만 받는다. 현금 구간이 확인 안 됐거나 계산이 안 되면 null → 가격 필터·가격 여유는 건너뜀/확인 불가.
 */
import { confirmedProfile, type IntakeFields } from '../domain/intakeProfile';
import type { AnalysisSections } from '../store/analysis';
import type { FundingContext } from './fundingModel';
import { deriveMaxPriceBand } from './intakeMaxPrice';
import type { ListupMoney } from '../engine/listup/types';

export function listupMoneyOf(fields: IntakeFields, base: AnalysisSections, ctx: FundingContext): ListupMoney | null {
  const c = confirmedProfile(fields);
  const band = deriveMaxPriceBand({ cash_band: c.cash_band, loan: c.loan, income_band: c.income_band, homes: c.homes, sell_band: c.sell_band }, base, ctx);
  if (!band.ok) return null;
  return {
    lowMan: band.low.priceMan,
    highMan: band.high.priceMan,
    ownMoneyMan: band.low.input.cashMan + band.low.input.sellMan,
    loan: band.low.input.loan,
    unverified: band.unverified,
  };
}
