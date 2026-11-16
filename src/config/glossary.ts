/**
 * P24 B-1 '내 돈' 세 개념(D1: 하나로 통일하지 않고 세 개념으로 정의). 화면 이름·정의 문장은 이곳 한 곳.
 * - 화면 문구는 그 숫자의 **계산 출처**에 맞는 이름을 쓴다(보증금을 빼기 전 값 = 자기자본, 뺀 값 = 필요한 내 돈).
 * - 이 표 밖의 이름(내 자본·투입금·자기 자금 등)은 쓰지 않는다(`MONEY_TERM_FORBIDDEN`, wording.ts 금지어에 들어감).
 * - 숨은 표식 components/ConceptMark.tsx가 숫자 옆에 개념 키와 계산식(trace)을 남기고 tests/glossary.test.tsx가 대조한다.
 */
export type MoneyConceptKey = 'cash' | 'equity' | 'netOutOfPocket';

export interface MoneyConcept {
  key: MoneyConceptKey;
  /** 화면 이름 */
  name: string;
  /** 근거 보기·용어 설명에 쓰는 정의 문장 */
  definition: string;
}

export const MONEY_CONCEPTS: Record<MoneyConceptKey, MoneyConcept> = {
  cash: { key: 'cash', name: '현금', definition: '지금 바로 쓸 수 있는 돈. 내가 입력한 값이에요.' },
  equity: {
    key: 'equity',
    name: '자기자본',
    definition: '집값과 부대비용 중 대출 없이 내 돈으로 내는 몫이에요.',
  },
  netOutOfPocket: {
    key: 'netOutOfPocket',
    name: '필요한 내 돈',
    definition: '자기자본에서 새로 받을 보증금을 뺀, 실제로 꺼내야 하는 돈이에요.',
  },
};

export const MONEY_CONCEPT_ORDER: readonly MoneyConceptKey[] = ['cash', 'equity', 'netOutOfPocket'];

/** 같은 개념을 가리키는 데 쓰지 않는 이름 */
export const MONEY_TERM_FORBIDDEN = ['내 자본', '투입금', '자기 자금', '자기자금'] as const;

/** 계산식(trace formula·가정 값)에 보증금 차감 단계가 있는가 — 필요한 내 돈은 있어야 하고 자기자본은 없어야 한다 */
export function formulaDeductsDeposit(formula: string): boolean {
  return /−\s*(받을|받는|받은)?\s*보증금/.test(formula);
}
