/**
 * 목업 예시 입력(만 원). 아무것도 입력하지 않았을 때 요약 패널이 "예시 값" 배지와 함께 보여 주고,
 * 통합 테스트도 같은 값을 쓴다. 사용자 입력 예시일 뿐 규제 값이 아니다.
 * 금액은 engine/example.ts(EXAMPLE_INPUT)와 같다.
 */
import type { AnalysisSections } from './analysis';

export const EXAMPLE_SECTIONS: AnalysisSections = {
  conditions: {
    sizeMode: 'size',
    sizeBand: '30',
    regions: ['11680'],
    preferences: ['station_10min', 'near_work', 'new_5y'],
  },
  listing: { assetTypes: ['apartment'], use: 'live' },
  preferences: { education: [{ key: 'elementary', threshold: 300 }] },
  funding: {
    cashMan: 9000,
    disposableAssetsMan: 3000,
    returningDepositMan: null,
    loanChoice: 'use',
    loanTypes: ['mortgage', 'credit'],
  },
  loanCommon: {
    annualIncomeMan: 5500,
    creditScoreBand: '800-899',
    existingMortgageMan: null,
    existingCreditLimitMan: 3000,
    existingOtherMan: 500,
    monthlyOverrideOn: false,
  },
  credit: { job: 'employee_general', tenure: 'gte1y' },
  mortgage: { priceMan: 40000, region: 'regulated', homes: 'none_or_disposal' },
  selectedProducts: {},
  opportunity: {},
  assumptions: {},
  regions: {},
  map: {},
};
