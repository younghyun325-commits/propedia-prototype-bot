/**
 * P9 B-4·B-6 받는 보증금 보조 계산(S09 접힌 줄, S11 자금 구성 한 줄). 순수 함수.
 * 기존 S09 최대 매입가(실거주, fundingModel)는 바꾸지 않는다. 여기 값은 보조 표시용이다.
 */
import type { RentCompareRow } from '../data/rentCompare';
import type { Rule } from '../data/types';
import { MONEY_CONCEPTS, NET_OUT_OF_POCKET_NO_LOAN_NOTE } from '../config/glossary';
import {
  acqCostRateFromRules,
  fundsNeeded,
  maxPriceWithDeposit,
  type FundsNeeded,
  type MaxPriceWithDeposit,
} from '../engine/funding';
import type { Calc } from '../engine/types';
import { listingUse, type AnalysisSections } from '../store/analysis';
import { formatManShort } from './money';

/** S09 보증금 출처: 이 자리에서 입력 → S10 입력값 → S06에서 고른 단지의 전세 중앙값 → 없음(0) */
export type AuxDepositSource = 'input' | 's10' | 'complex' | 'none';

export const AUX_SOURCE_TEXT: Record<AuxDepositSource, string> = {
  input: '이 자리에서 입력한 보증금',
  s10: 'S10에서 입력한 보증금',
  complex: '고른 단지·평형대의 최근 12개월 신규 전세 중앙값',
  none: '보증금 0',
};

export function auxDeposit(
  s: AnalysisSections,
  complexRow: Pick<RentCompareRow, 'jeonse_median_man'> | null,
  inputMan: number | null | undefined,
): { deposit: number; source: AuxDepositSource } {
  if (inputMan !== undefined && inputMan !== null) return { deposit: inputMan, source: 'input' };
  const o = s.opportunity;
  const s10 = listingUse(s) === 'wolse' ? o.wolseDepositMan : o.jeonseDepositMan;
  if (s10 !== undefined && s10 !== null) return { deposit: s10, source: 's10' };
  if (complexRow?.jeonse_median_man)
    return { deposit: complexRow.jeonse_median_man, source: 'complex' };
  return { deposit: 0, source: 'none' };
}

export function s09DepositAux(args: {
  sections: AnalysisSections;
  equityMan: number;
  complexRow: Pick<RentCompareRow, 'jeonse_median_man'> | null;
  inputMan?: number | null;
  rules: readonly Rule[];
  asOf: string;
}): { deposit: number; source: AuxDepositSource; calc: Calc<MaxPriceWithDeposit>; text: string } {
  const d = auxDeposit(args.sections, args.complexRow, args.inputMan);
  const calc = maxPriceWithDeposit({
    equity: args.equityMan,
    acqCostRate: acqCostRateFromRules(args.rules, args.asOf),
    depositReceived: d.deposit,
    extraLoanMan: 0,
  });
  return {
    ...d,
    calc,
    text: `받을 보증금 ${formatManShort(d.deposit)}을 더하면 최대 ${formatManShort(Math.round(calc.value.maxPrice))}까지 볼 수 있어요`,
  };
}

/**
 * S11 자금 구성 한 줄: "매입가 n억 + 취득비용 n − 받을 보증금 n억 = 필요한 내 돈 n억"
 * 취득비용 규칙이 미확인이면 그 자리에 "취득비용 반영 안 됨".
 */
export function fundingCompositionLine(
  priceMan: number,
  depositMan: number,
  rules: readonly Rule[],
  asOf: string,
): { text: string; calc: Calc<FundsNeeded> } {
  const rate = acqCostRateFromRules(rules, asOf);
  const calc = fundsNeeded({
    price: priceMan,
    acqCostRate: rate,
    depositReceived: depositMan,
    extraLoanMan: 0,
  });
  const acq =
    rate === null
      ? '취득비용 반영 안 됨'
      : `취득비용 ${formatManShort(Math.round(calc.value.breakdown.acqCost))}`;
  // P25 B-3 근거 보기: 정의 문장 + 추가 대출이 없을 때 '자기자본 − 받는 보증금'과 같다는 문장(계산 값은 그대로)
  const withDef: Calc<FundsNeeded> = {
    ...calc,
    trace: {
      ...calc.trace,
      assumptions: [
        ...calc.trace.assumptions,
        {
          key: 'net_out_of_pocket_definition',
          label: MONEY_CONCEPTS.netOutOfPocket.name,
          value: `${MONEY_CONCEPTS.netOutOfPocket.definition} ${NET_OUT_OF_POCKET_NO_LOAN_NOTE}`,
        },
      ],
    },
  };
  return {
    calc: withDef,
    text: `매입가 ${formatManShort(priceMan)} + ${acq} − 받을 보증금 ${formatManShort(depositMan)} = 필요한 내 돈 ${formatManShort(Math.round(calc.value.fundsNeeded))}`,
  };
}
