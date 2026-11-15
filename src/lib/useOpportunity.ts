/**
 * S10·S11 화면용 훅: store + 자금 계산 + 예금 금리 → 기회비용 모델.
 * P15: S09 자금 구성 도우미에서 고른 대출(funding.chosen)이 지금 표에 있으면 그 대출로 계산한다.
 * 사용자 입력은 브라우저 밖으로 나가지 않는다(규칙·금리·상품 파일만 /data/에서 받는다).
 */
import { useMemo } from 'react';
import { useFundingView } from './useFundingModel';
import { computeOpportunity, type OpportunityModel } from './opportunityModel';
import { computeFundingMix, validChosenFunding, type FundingMixModel } from './fundingMixModel';

export function useFundingMix() {
  const view = useFundingView({ productKinds: ['mortgage', 'credit'], indices: true });
  const { model, rules, rates, indices, sections, asOf } = view;
  const mix = useMemo<FundingMixModel | null>(
    () =>
      model && rules ? computeFundingMix(sections, model, { rules, asOf, rates, indices }) : null,
    [model, rules, rates, indices, sections, asOf],
  );
  return { view, mix };
}

export function useOpportunity() {
  const { view, mix } = useFundingMix();
  const { model, rules, rates, indices, sections, asOf } = view;
  const opp = useMemo<OpportunityModel | null>(() => {
    if (!model || !rules) return null;
    return computeOpportunity(
      sections,
      model,
      { rules, asOf, rates, indices },
      validChosenFunding(mix),
    );
  }, [model, rules, rates, indices, sections, asOf, mix]);
  return { view, opp, mix };
}
