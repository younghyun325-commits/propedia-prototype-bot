/**
 * P38 G-1 글자 예산(계획서 v4 V3, DECISIONS D49). 측정·검사는 이 상수 하나만 읽는다(scripts/review/text-budget.ts·review:screens·tests/p38-text-budget).
 * 글자 수 = 공백을 뺀 글자, 기본 상태(아무것도 펼치지 않음)에서 실제로 보이는 글자만.
 * 데이터 이름(data-role="name": 단지·사업·동 이름)은 제목 한도에서 뺀다(한 줄 말줄임 + title).
 */
export const TEXT_BUDGET = {
  /** 항목 제목(data-role="title") 한 개 */
  titleMax: 12,
  /** 한 줄 요약(data-role="summary") 한 개 */
  summaryMax: 28,
  /** 패널마다 기본 노출 항목(data-budget-item) 수 */
  itemsMax: 7,
} as const;

/** 영역(data-text-budget) 이름 */
export const TEXT_BUDGET_AREAS = [
  'left-panel',
  'inspector',
  'inspector-empty',
  'top-regulation',
  'first-visit-card',
  'settings-content',
  'map-controls',
] as const;
export type TextBudgetArea = (typeof TEXT_BUDGET_AREAS)[number];

/** 영역별 합계 한도(공백 제외 글자). null = 합계 한도 없음(제목·요약·항목 수 검사만) */
export const TEXT_BUDGET_AREA_MAX: Record<TextBudgetArea, number | null> = {
  'left-panel': 250,
  /** 인스펙터 선택 상태: 머리 + 숫자 3개 + 섹션 요약 줄(P37 사업 카드 150자 기준) */
  inspector: 160,
  /** 인스펙터 빈 상태 2줄 */
  'inspector-empty': 40,
  /** 상단 규제 칩 합계 */
  'top-regulation': 20,
  'first-visit-card': null,
  'settings-content': null,
  'map-controls': null,
};
