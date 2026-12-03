/**
 * P24 B-3 '내 돈' 숫자 표식(화면에 보이지 않음, `hidden`). 그 숫자의 개념 키(config/glossary.ts)와 숫자를 만든 계산식(trace)을 남긴다.
 * tests/glossary.test.tsx가 "필요한 내 돈"이면 계산식에 보증금 차감이 있고, "자기자본"이면 없는지 본다.
 */
import type { MoneyConceptKey } from '../config/glossary';

export default function ConceptMark({
  concept,
  formula,
}: {
  concept: MoneyConceptKey;
  formula: string;
}) {
  return <span hidden data-testid="money-concept" data-concept={concept} data-formula={formula} />;
}
