/**
 * P45 D-1(D108) 고시 "쉽게 말하면" ① 문서 종류 한 줄. 쉬운 말, 40자 안팎, 날짜·숫자 없음(1-2 쉬운 말 규칙).
 * 모두 검토 전(review 'draft', 관문 H-52 범위). 근거(법 조문 링크)는 저장소에서 확인한 것이 없어 null — 웹 검색으로 채우지 않는다.
 * 계획(plan)은 늘 "계획은 바뀔 수 있어요."를 붙인다(D110). 건별 1~2줄은 data-src/manual/gosi-plain.yaml.
 */
export type GosiDocKind = 'gongram' | 'decision' | 'designation' | 'restriction' | 'plan' | 'press';

export interface GosiKindExplain {
  /** 한 줄(공백 포함 40자 안팎) */
  line: string;
  review: 'draft' | 'reviewed';
  /** 근거(법 조문 주소 등). 모르면 null */
  basis: string | null;
}

/** D110: 계획 문서 종류 한 줄에 늘 붙는 말 */
export const PLAN_MAY_CHANGE = '계획은 바뀔 수 있어요.';

export const GOSI_KIND_EXPLAIN: Readonly<Record<GosiDocKind, GosiKindExplain>> = {
  gongram: { line: '계획안을 주민에게 보여 주고 의견을 받는 공고예요.', review: 'reviewed', basis: null },
  decision: { line: '시나 구가 계획을 정해서 알린 고시예요.', review: 'reviewed', basis: null },
  designation: { line: '어떤 구역에 거래 규칙을 적용한다고 알린 공고예요.', review: 'reviewed', basis: null },
  restriction: { line: '정한 기간 동안 개발 허가를 묶어 두는 고시예요.', review: 'reviewed', basis: null },
  plan: { line: `도시의 큰 방향을 정한 계획이에요. ${PLAN_MAY_CHANGE}`, review: 'reviewed', basis: null },
  press: { line: '정부가 낸 보도자료예요. 공고문 원문은 따로 있어요.', review: 'reviewed', basis: null },
};

export function gosiKindLine(kind: string | null | undefined): GosiKindExplain | null {
  return kind && kind in GOSI_KIND_EXPLAIN ? GOSI_KIND_EXPLAIN[kind as GosiDocKind] : null;
}
