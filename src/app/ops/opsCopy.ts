/**
 * A11a-2 운영자 통화 결과 입력 문구(한 곳). 대표자명·추천·순위·가격 판단 문구 없음. 전화번호는 글자로만(누를 수 있는 tel: 링크 없음 — 실제 발신 금지).
 */
import type { CallOutcome } from '../../engine/calls/resultSchema';

export const OPS_COPY = {
  regNo: (r: string) => `등록번호 ${r}`,
  phone: '전화번호',
  phoneNone: '전화번호 없음',
  counts: (today: number, week: number) => `오늘 ${today}회 · 이번 주 ${week}회`,
  optOut: '수신 거부 등록',
  optOutDone: '수신 거부로 표시했어요(화면에서만)',
  canCall: '걸 수 있어요',
  cannotCall: '지금은 걸 수 없어요',
  script: '대본',
  timer: '통화 시간',
  timerStart: '시작',
  timerStop: '멈춤',
  timerReset: '처음으로',
  outcome: '통화 결과',
  listing: '매물이 있나요?',
  listingYes: '있어요',
  listingNo: '없어요',
  listingUnknown: '모르겠대요',
  count: '대략 몇 개',
  countNone: '안 물어봄',
  asking: '호가',
  askingHint: '예: 15억 5천, 15~16억',
  readback: '호가를 다시 불러 확인했어요(복창)',
  readbackNeeded: '복창 확인을 체크해야 저장할 수 있어요',
  floor: '층',
  floorNone: '안 물어봄',
  moveIn: '입주 가능 시기',
  moveInNow: '바로',
  moveInMonth: '년·월',
  moveInNone: '안 물어봄',
  tenant: '세입자',
  visit: '방문 가능 시간',
  memo: '메모',
  save: '저장',
  saved: '저장될 값(어디에도 보내지 않아요)',
  errors: '고칠 것이 있어요',
} as const;

export const OUTCOME_LABEL: Record<CallOutcome, string> = {
  answered: '응답',
  no_answer: '안 받음',
  busy: '통화 중',
  refused: '거절',
  wrong_number: '없는 번호',
  opt_out: '수신 거부',
  callback: '다시 연락',
};
export const COUNT_LABEL: Record<'1' | '2-3' | '4+', string> = { '1': '1개', '2-3': '2~3개', '4+': '4개 이상' };
export const FLOOR_LABEL: Record<'low' | 'mid' | 'high', string> = { low: '저층', mid: '중층', high: '고층' };
export const TENANT_LABEL: Record<'none' | 'tenant' | 'owner_living' | 'unknown', string> = { none: '없음(빈 집)', tenant: '세입자 있음', owner_living: '집주인 거주', unknown: '모름' };

/** 원자료 전화 칸(메모·여러 번호 섞임)에서 첫 번호만 — 글자로 보이기만 한다(data/brokers telHref와 같은 규칙, 링크 없음) */
export function firstPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = /(?:0\d{1,2}-?)?\d{3,4}-?\d{4}/.exec(raw);
  return m ? m[0] : null;
}
