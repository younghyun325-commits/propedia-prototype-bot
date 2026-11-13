/**
 * 목업 예시 입력(만 원). 테스트와 /dev/calc 기본값이 같이 쓴다.
 * 사용자 입력 예시일 뿐 규제 값이 아니다.
 */
import type { FundingPlanInput } from './loan';

export const EXAMPLE_AS_OF = '2026-11-14';

export const EXAMPLE_INPUT: FundingPlanInput = {
  equityMan: 12_000,
  incomeMan: 5_500,
  existing: {
    mortgageBalanceMan: 0,
    creditLimitTotalMan: 3_000,
    otherBalanceMan: 500,
    monthlyPaymentOverrideMan: null,
  },
  include: { mortgage: true, credit: true },
  tier: 1,
  creditTier: 1,
  mortgage: {
    priceMan: 40_000,
    region: 'regulated',
    homes: 'none_or_disposal',
    rateType: 'variable',
    termMonths: 360,
    baseRate: 0.045,
  },
  credit: { productMaxMan: 6_000 },
};
