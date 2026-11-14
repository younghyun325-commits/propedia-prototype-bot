/**
 * S10·S11 화면용 훅: store + 자금 계산 + 예금 금리 → 기회비용 모델.
 * 사용자 입력은 브라우저 밖으로 나가지 않는다(규칙·금리·상품 파일만 /data/에서 받는다).
 */
import { useMemo } from 'react';
import { useFundingView } from './useFundingModel';
import { computeOpportunity, type OpportunityModel } from './opportunityModel';

export function useOpportunity() {
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  const { model, rules, rates, sections, asOf } = view;
  const opp = useMemo<OpportunityModel | null>(
    () => (model && rules ? computeOpportunity(sections, model, { rules, asOf, rates }) : null),
    [model, rules, rates, sections, asOf],
  );
  return { view, opp };
}
