/**
 * P31 조건 프로필(값 + 출처 + 잠금). 순수 타입. 계산 원본은 지금처럼 store 섹션이고,
 * 프로필은 같은 값에 출처·잠금·확인 여부·이력을 붙인다(값은 섹션과 늘 같게 맞춘다, store/analysis.ts).
 */

/** 출처 5가지(P40 0-C, domain/conditionSources). 우선순위: user > said > llm > derived > default */
import type { Source } from '../../domain/conditionSources';
export type { Source };
/** 어디서 바꿨는지(이력). 'ai'·'link'는 P39에서 쓴다(이번에는 타입·합치기 규칙만) */
/** P53 'purpose' = 목적을 고를 때 활용 방식을 미리 고른 묶음(D176, 출처는 '답에서 정함') */
/** A02 'intake' = 새 흐름(질문 7개·가져오기·조건 프로필 화면)에서 바꿈 */
export type Via = 'quick3' | 'chip' | 'detail' | 'relax' | 'migration' | 'ai' | 'link' | 'popup' | 'panel' | 'purpose' | 'intake';

export interface ConditionField<T = unknown> {
  value: T | null;
  source: Source;
  /** user면 true. 자동 계산·AI·링크가 덮지 못한다 */
  locked: boolean;
  /** P40 규칙표(domain/deriveConditions)가 '해당 없음'으로 정함(값은 null, 빈 칸이 아님) */
  na?: boolean;
  /** 사용자가 칩을 열어 확인했는지(점선 → 실선) */
  confirmed: boolean;
  /** 화면 근거 문구(쉬운 말) */
  basis?: string;
  /** P42d AI가 추론·받아 적은 까닭 한 줄(said·llm만, 60자 이하). 사용자가 바꾸면(user) 지운다. derived는 basis(규칙 reason)를 쓴다 */
  why?: string;
  /** derived면 계산 근거 id(Calc trace 연결) */
  calcRef?: string;
  /** 의존 필드 키(연쇄 재계산) */
  derivedFrom?: string[];
  /** ISO 시각 */
  updatedAt: string;
}

/** 조건 종류: 필수 / 선호 / 참고 / 돈 / 자료로 계산 / 사용자 선택 */
export type FieldKind = 'required' | 'preference' | 'reference' | 'money' | 'computed' | 'choice';

export type ConditionKey = string;

export interface ConditionFields {
  [key: ConditionKey]: ConditionField;
}

/** 이력 한 줄(필드 하나). before·after는 필드 전체(값·출처·잠금 함께 되돌린다) */
export interface HistoryLine {
  key: ConditionKey;
  before: ConditionField | null;
  after: ConditionField;
}

/** 이력 묶음. 되돌리기는 묶음 단위. migration 묶음은 줄이 없다 */
export interface HistoryBatch {
  id: string;
  at: string;
  via: Via;
  lines: HistoryLine[];
  /** 사람이 읽는 한 줄(옮김 묶음 등) */
  note?: string;
  /** 되돌리기로 만든 묶음이면 되돌린 묶음 id */
  revertOf?: string;
}

/** 잠긴 값에 다른 값이 왔을 때·잠긴 파생 값의 새 후보("바꿀까요?") */
export interface Suggestion {
  id: string;
  key: ConditionKey;
  value: unknown;
  source: Source;
  /** 화면 문장(쉬운 말, 숫자는 money.ts 표기) */
  message: string;
  at: string;
  via: Via;
}

export interface CountSnapshot {
  total: number;
  byDong: Record<string, number>;
  /** P32 상태별 단지 수(P31 저장값에는 없음) */
  /** P46 파랑(blue)은 P46 전 저장값에 없어 선택 칸 */
  byStatus?: { green: number; blue?: number; yellow: number; red: number; gray: number };
  at: string;
}

export interface ConditionProfile {
  fields: ConditionFields;
  history: HistoryBatch[];
  suggestions: Suggestion[];
  /** 마지막 개수(알림 "n곳 → m곳") */
  lastCount: CountSnapshot | null;
  /** 질문 3개로 시작했는지·대출도 보겠다고 했는지(대출 칩 "아직 안 넣음") */
  quickStart?: { at: string; loanWanted: boolean } | null;
}

export interface Change {
  key: ConditionKey;
  value: unknown;
  source: Source;
  basis?: string;
  /** P42d AI 추론 까닭(said·llm일 때만 저장) */
  why?: string;
}

export const HISTORY_MAX = 100;
