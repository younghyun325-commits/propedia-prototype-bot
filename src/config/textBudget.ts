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
  /** P49 D140 대시보드 단지 카드(흐름 카드가 아닌 것) 선택 상태 — 새 섹션 둘(좋은 점·아쉬운 점·계획대로 되면) 머리만큼 늘림. 사업·필지 카드는 'inspector' 그대로 */
  'inspector-complex',
  'inspector-empty',
  'top-regulation',
  'first-visit-card',
  'settings-content',
  'map-controls',
  /** P40 D-4 빈 칸 팝업(질문 40자·선택지 12자는 conditionForm 검사, 끝 화면 기본 상태 120자) */
  'question-popup',
  /** P40 E-5 내 조건 패널 기본 상태 */
  'condition-panel',
  /** P41 E-3 '내 AI로 채우기' 시트 기본 상태(안내문 본문·단추 이름은 data-role="name"으로 뺌) */
  'ai-fill',
  /** P41 C-3 조건 링크 미리보기(제목 12자·합계 한도 없음 — 목록 길이는 링크마다 다름) */
  'link-preview',
  /** P42 D-3 '내 AI로 채우기' 시트의 연결 코드 탭(상태별: 코드 받기 전·코드 표시·만료·오류) */
  'connect-tab',
  /** P43 C-4 왼쪽 '관심' 탭(비었을 때 80자·목록이 있을 때 120자, 단지 이름·동·숫자 data-role="name"은 뺌) */
  'interest-tab',
  /** P43 D-4 관심 단지 흐름 카드 3장 기본 상태 합계(이름·숫자·목록 데이터는 뺌) */
  'interest-flow',
  /** P44 D-3 단지 카드 '평형 정보' 펼친 내용(이름·숫자·목록 데이터 data-role="name"은 뺌) */
  'area-info',
  /** P45 D-3 고시 "쉽게 말하면" 상자 하나(문서 이름·숫자·링크 이름 data-role="name"은 뺌, 줄마다 45자는 build:gosi-plain이 검사) */
  'gosi-plain',
  /** P46 A-3 예산이 비었을 때 지도 위 고정 띠(문구 + [넣기]) */
  'budget-banner',
  /** P47 B-2 '동별' 탭 조건 맞춤순 머리(고정 문구·범위 줄·안내, 단지 이름·숫자 data-role="name"은 뺌) */
  'coverage-list',
  /** P49 B-2 단지 카드 "좋은 점·아쉬운 점" 펼친 내용(숫자·이름·출처 줄 data-role="name"은 뺌) */
  'pros-cons',
  /** P49 C-2 단지 카드 "계획대로 되면" 펼친 내용(숫자·이름 data-role="name"은 뺌) */
  'plan-outlook',
  /** P53 첫 방문 팝업 1단계 "어떤 목적으로 보세요?"(카드 4개·안내 한 줄·[다음], 진행 숫자는 뺌) */
  'purpose-step',
] as const;
/** P43 C-4 '관심' 탭이 비었을 때 한도(목록이 있을 때는 TEXT_BUDGET_AREA_MAX['interest-tab']) */
export const INTEREST_TAB_EMPTY_MAX = 80;
export type TextBudgetArea = (typeof TEXT_BUDGET_AREAS)[number];

/** 영역별 합계 한도(공백 제외 글자). null = 합계 한도 없음(제목·요약·항목 수 검사만) */
export const TEXT_BUDGET_AREA_MAX: Record<TextBudgetArea, number | null> = {
  'left-panel': 250,
  /** 인스펙터 선택 상태: 머리 + 숫자 3개 + 섹션 요약 줄(P37 사업 카드 150자 기준) */
  inspector: 160,
  /** P49 D140(영현 결정 11-25): 단지 카드만 200자 */
  'inspector-complex': 200,
  /** 인스펙터 빈 상태 2줄 */
  'inspector-empty': 40,
  /** 상단 규제 칩 합계 */
  'top-regulation': 20,
  'first-visit-card': null,
  'settings-content': null,
  'map-controls': null,
  /** 이름·숫자(data-role="name")를 뺀 글자. 질문 화면(질문 + 선택지 5개 + 잘 모르겠어요)도 이 안 */
  'question-popup': 120,
  /** 이름·값·숫자(data-role="name")를 뺀 글자 */
  'condition-panel': 200,
  /** 안내문 본문·단추 이름(data-role="name")을 뺀 글자 */
  'ai-fill': 180,
  'link-preview': null,
  /** 코드 숫자·남은 시간(data-role="name")을 뺀 글자, 상태마다 */
  'connect-tab': 120,
  'interest-tab': 120,
  'interest-flow': 200,
  /** P44 D-3 펼친 상태(목록 줄·날짜는 data-role="name"으로 뺌) */
  'area-info': 120,
  /** P45 D-3 상자 하나 */
  'gosi-plain': 120,
  /** P46 A-3 띠 한 줄 */
  'budget-banner': 40,
  /** P47 B-2 머리 영역 */
  'coverage-list': 80,
  /** P49 B-2 펼친 상태 */
  'pros-cons': 160,
  /** P49 C-2 펼친 상태 */
  'plan-outlook': 120,
  /** P53 목적 단계(카드 제목·설명 4쌍 + 질문 + 안내 + [다음] ≈ 125자).
   *  P63-2 D256: 승인된 면책 문장 "이 기기에만 저장"(공백 제외 38자)을 카드 아래에 늘 두어 140 → 180 */
  'purpose-step': 180,
};
