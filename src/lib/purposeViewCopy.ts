/**
 * P54 단지 카드 "나에게 중요한 것"(D172·D180~D184)·MCP purpose_view 문구 한 곳.
 * 사이트는 판단하지 않는다(원칙 4·D139): 규칙이 이 단지에 해당하는지와, 목적별로 먼저 볼 순서만 보인다. 숫자(세율·기간·금액)를 쓰지 않는다(D182).
 */
import { DISCLAIMER_STORAGE, DISCLAIMER_TAX } from './disclaimerCopy';

export const PURPOSE_VIEW_COPY = {
  /** 접히는 섹션 제목(글자 예산 제목 12자 안) */
  title: '나에게 중요한 것',
  /** 목적 탭 묶음 이름 */
  tabsLabel: '목적별로 보기',
  setPurpose: '이 목적으로 정하기',
  isMine: '내 목적이에요',
  unsetHint: '목적을 고르면 먼저 볼 규칙 순서가 바뀌어요.',
  myCaseLead: '내 조건에서는 →',
  openSource: '근거 보기',
  noSource: '근거 준비 중',
  openRegulation: '규제 화면 보기',
  others: (n: number) => `기타 규칙 ${n}개`,
  /** P63-2 결정 A: 첫 문장은 승인된 면책 문장(세무)으로 대체 */
  footer: `${DISCLAIMER_TAX} 세무사·은행에서 확인하세요. 규칙은 바뀔 수 있으니 원문을 확인하세요.`,
  /** 머리 요약(글만): 지금 보는 목적 탭 */
  head: (label: string | null) => (label ? `${label} 기준` : '목적 고르기 전'),
  redevelopmentNote: (name: string, stage: string | null) => `구역 안 사업: ${name}${stage ? ` · ${stage}` : ''}`,
  /** P56 D192 이 동 고시 제목(여럿이면 "외 n건") */
  dongNoticeNote: (titles: readonly string[]) => `이 동 고시: ${titles[0] ?? ''}${titles.length > 1 ? ` 외 ${titles.length - 1}건` : ''}`,
  summaryLabel: '한 줄 요약',
  /** P56 D190 카드 맨 위 요약의 확인 전 점 툴팁 */
  unverifiedDot: '확인 전 규칙이 들어 있어요',
  /** P56 3-1 답에 따라 바뀐 문장 표시 */
  variantMark: '내 답 반영',
} as const;

/** P56 2-1·2-2 "더 알려 주기" 문구 */
export const FOLLOW_UP_COPY = {
  open: '이걸 알려 주시면 설명이 더 정확해져요',
  change: (n: number) => `내 답 바꾸기 (답한 질문 ${n}개)`,
  /** P63-2 결정 A: "이 기기에만" 문장은 승인된 면책 문장으로 대체 */
  note: `${DISCLAIMER_STORAGE} 공유 링크에는 들어가지 않아요.`,
  clear: '지우기',
  year: '연도',
  month: '월',
  pickYear: '연도 고르기',
  pickMonth: '월 고르기',
  unknown: '모름',
  areaLabel: '더 알려 주기',
} as const;

/** P54 3-2 한 줄 요약 틀(D184) — 위에서부터 처음 맞는 줄 하나. 9번(그 밖)은 상자를 보이지 않는다 */
export const SUMMARY_TEMPLATE_TEXT: Readonly<Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, string>> = {
  1: '가격 조건이 맞지 않아요.',
  2: '지금 규칙으로는 세를 끼고 사기 어려워요. 예외가 있는지 원문을 확인하세요.',
  3: '갈아타는 동안 집이 두 채가 되는 기간을 먼저 확인하세요.',
  4: '내 돈으로 맞아요. 남은 건 규제 조건이에요.',
  5: '내 돈으로 맞아요.',
  6: '대출을 더하면 맞아요. 대출 규칙은 확인 전이에요.',
  7: '조건 일부가 맞지 않아요. 아래에서 어떤 조건인지 보세요.',
  8: '자료가 부족해 판단하지 못했어요.',
};

/** P56 D191 요약 2문장째(틀 1·7) */
export const summarySecond = (ruleName: string): string => `${ruleName}도 확인할 점이에요.`;

/** MCP get_complex purpose_view 고정 칸·도구 설명 두 문장(5-1) */
export const PURPOSE_VIEW_NOTE = '세금·대출은 개인 상황에 따라 달라요. 규칙은 확인 전일 수 있어요.';
export const PURPOSE_VIEW_TOOL_LINES = [
  '`verified: false`인 규칙은 사용자에게 확인 전이라고 알려 주세요.',
  '이 사실로 판단할 때 세금·대출 숫자를 지어내지 마세요.',
] as const;

/** "내 AI에게 물어보기" 복사 글 한 줄(5-2) */
export const askAiRulesLine = (names: readonly string[]): string => `이 목적에서 먼저 볼 규칙: ${names.join(', ')}`;
