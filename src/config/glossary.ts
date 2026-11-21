/**
 * P24 B-1 '내 돈' 세 개념(D1: 하나로 통일하지 않고 세 개념으로 정의). 화면 이름·정의 문장은 이곳 한 곳.
 * - 화면 문구는 그 숫자의 **계산 출처**에 맞는 이름을 쓴다(보증금을 빼기 전 값 = 자기자본, 뺀 값 = 필요한 내 돈).
 * - 이 표 밖의 이름(내 자본·투입금·자기 자금 등)은 쓰지 않는다(`MONEY_TERM_FORBIDDEN`, wording.ts 금지어에 들어감).
 * - 숨은 표식 components/ConceptMark.tsx가 숫자 옆에 개념 키와 계산식(trace)을 남기고 tests/glossary.test.tsx가 대조한다.
 */
import { withJosa } from '../lib/josa';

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
    // P25 B-3 엔진(funding.ts fundsNeeded) 계산에 맞춤: 매입가 + 취득 부대비용 − 받을 보증금 − 추가 대출
    definition: '매입가와 부대비용에서 받을 보증금과 대출을 뺀, 실제로 꺼내야 하는 돈이에요.',
  },
};

/** P25 B-3 근거 보기에 두는 보충 문장(추가 대출이 없을 때 두 식이 같음) */
export const NET_OUT_OF_POCKET_NO_LOAN_NOTE = '추가 대출이 없으면 자기자본 − 받는 보증금과 같아요.';

/** P25 B-3 요약 패널 S11 괄호: 추가 대출이 0일 때만 '자기자본 − 받는 보증금', 아니면 '대출·받는 보증금 반영' */
export function netOutOfPocketParen(extraLoanMan: number): string {
  return extraLoanMan > 0 ? '대출·받는 보증금 반영' : '자기자본 − 받는 보증금';
}

/** P25 B-3 요약 패널 S11 안내 문장(추가 대출 = 그 화면 계산에 쓴 대출 합계) */
export function s11SummaryNote(extraLoanMan: number): string {
  return `예금 경로 = 필요한 내 돈(${netOutOfPocketParen(extraLoanMan)})과 해마다 나가는 돈을 세후 금리로 굴린 보유기간 말 금액이에요.`;
}

/** P25 B-1 S09 도우미 열 '남는 자산(부족액)' 근거 설명. 보유 자산 구성 이름은 S02 입력 칸 이름과 같다(S02FundingPage) */
export const S02_ASSET_PART_LABELS = ['보유 현금·예금', '처분할 자산', '기존 집을 팔거나 보증금을 돌려받을 금액'] as const;
export const ASSETS_LEFT_HEAD = '남는 자산(부족액)';
export const ASSETS_LEFT_NOTE = `보유 자산(${S02_ASSET_PART_LABELS.join(', ')})에서 자기자본을 뺀 값이에요. 음수면 그만큼 부족해요.`;

/**
 * P26 B-2 보유 자산 합계(fundingModel equityMan = 현금 + 처분할 자산 + 돌려받을 보증금)의 이름.
 * glossary의 '자기자본'(대출 없이 내는 몫)과 값이 달라 따로 부른다. S09 '남는 자산' 설명의 "보유 자산"과 같은 말.
 */
export const ASSETS_TOTAL_LABEL = '보유 자산(합계)';
/** P26 B-2 S09 최대 시세 근거: 보유 자산 합계가 계산식의 '자기자본' 자리에 들어가는 이유 */
export const ASSETS_TOTAL_AS_EQUITY_NOTE = `계산식의 자기자본 자리에는 ${withJosa(ASSETS_TOTAL_LABEL, '을/를')} 넣어요. 보유 자산을 모두 자기자본으로 쓸 때의 최대치예요.`;

/** P25 B-2 요약 패널 같은 자리: 계산 전(자금 모델 없음)에는 입력값 '현금', 계산 뒤에는 '보유 자산(합계)'(P26, 값은 그대로) */
export function equitySlotLabel(computed: boolean): string {
  return computed ? ASSETS_TOTAL_LABEL : MONEY_CONCEPTS.cash.name;
}

export const MONEY_CONCEPT_ORDER: readonly MoneyConceptKey[] = ['cash', 'equity', 'netOutOfPocket'];

/** 같은 개념을 가리키는 데 쓰지 않는 이름 */
export const MONEY_TERM_FORBIDDEN = ['내 자본', '투입금', '자기 자금', '자기자금'] as const;

/** 계산식(trace formula·가정 값)에 보증금 차감 단계가 있는가 — 필요한 내 돈은 있어야 하고 자기자본은 없어야 한다 */
export function formulaDeductsDeposit(formula: string): boolean {
  return /−\s*(받을|받는|받은)?\s*보증금/.test(formula);
}

// ── P29 B 용어 사전 ────────────────────────────────────────────────
// 목록(이름·한 줄 설명)은 glossaryTerms.ts, 자세한 글은 glossaryDetails.ts(설명 창을 열 때 받는 묶음).
// 위 '내 돈' 세 개념과 보유 자산(합계)은 키·이름·정의를 그대로 두고 사전 항목(cash·equity·net-out-of-pocket·assets-total)이 이 값을 가져다 쓴다.

export type GlossaryCategory = 'money' | 'home' | 'regulation' | 'planning' | 'map';
export const GLOSSARY_CATEGORIES: readonly GlossaryCategory[] = ['money', 'home', 'regulation', 'planning', 'map'];
export const GLOSSARY_CATEGORY_LABEL: Record<GlossaryCategory, string> = {
  money: '돈·대출',
  home: '집과 거래',
  regulation: '규제',
  planning: '도시계획',
  map: '지도',
};

export interface GlossaryEntry {
  /** 영문 소문자·하이픈. 예: 'ltv', 'land-permit-zone' */
  id: string;
  /** 화면에 쓰는 이름. 예: 'LTV' */
  term: string;
  /** 같은 뜻의 다른 표기. 예: ['주택담보인정비율'], ['토허제', '토허구역'] */
  aka?: string[];
  category: GlossaryCategory;
  /** 한 줄 설명. 45자 안팎, 최대 60자 */
  short: string;
  /** 자세히. 3문장 이내 */
  long?: string;
  /** 반드시 '예를 들어'로 시작. 가상 숫자만 */
  example?: string;
  /** '나에게 왜 중요한가' 한 문장 */
  whyItMatters?: string;
  /** 다른 항목 id */
  related?: string[];
  /** 법령·공식 안내 링크(있을 때만) */
  sourceUrl?: string;
  /** 이번에 새로 쓴 항목은 모두 'draft' */
  review: 'draft' | 'reviewed';
}

/** 가벼운 목록 칸(첫 묶음·<Term>이 쓰는 것) */
export type GlossaryIndexEntry = Pick<GlossaryEntry, 'id' | 'term' | 'aka' | 'category' | 'short' | 'review'>;
/** 설명 창을 열 때 받는 칸 */
export type GlossaryDetail = Pick<GlossaryEntry, 'long' | 'example' | 'whyItMatters' | 'related' | 'sourceUrl'>;
