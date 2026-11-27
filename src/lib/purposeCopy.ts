/**
 * P53 목적 고르기 문구 한 곳(첫 방문 목적 단계·목적 칩·팝오버·알림·파랑 안내). 판단 말 없이 사실만(원칙 4·D170).
 * 카드 이름·한 줄 설명은 domain/purpose(PURPOSE_LABEL·PURPOSE_DESC — 서버도 씀).
 */
import { PURPOSE_LABEL, PURPOSES, type Purpose } from '../domain/purpose';

/** P53 목적이 활용 방식을 미리 골랐을 때 그 칸의 근거(basis)·이력 문장 */
export const purposePreselectMessage = (p: Purpose): string => `목적(${PURPOSE_LABEL[p]})에 맞춰 활용 방식을 미리 골랐어요`;

/** P59F D221 활용 방식 칸이 목적 때문에 정해진 값인지(출처 '답에서 정함' + 근거가 목적 문장). 사람이 고르면 근거가 바뀌어 거짓 */
export const isPurposePreselected = (f: { source?: string; basis?: string } | null | undefined): boolean =>
  !!f && f.source === 'derived' && PURPOSES.some((p) => f.basis === purposePreselectMessage(p));

/** P59F D221 조건 패널 활용 방식 줄 아래 한 줄(값 이름은 화면의 활용 방식 이름 그대로) */
export const purposePreselectedLine = (valueText: string): string => `목적에 맞춰 '${valueText}'로 골랐어요`;
export const PURPOSE_PRESELECTED_CHANGE = '바꾸기';

export const PURPOSE_COPY = {
  question: '어떤 목적으로 보세요?',
  note: '목적에 따라 먼저 볼 규칙의 순서가 달라져요. 맞는지 판정은 바뀌지 않아요.',
  next: '다음',
  groupLabel: '목적',
  /** 팝오버 제목(칩을 눌렀을 때) */
  popoverTitle: '내 목적 바꾸기',
  close: '닫기',
} as const;

export const PURPOSE_CHIP_PREFIX = '내 목적:';
/** 조건 패널 맨 위 칩 글("✎"는 바꿀 수 있다는 표시) */
export function purposeChipText(p: Purpose): string {
  return p === 'unset' ? '목적 정하기 ✎' : `${PURPOSE_CHIP_PREFIX} ${PURPOSE_LABEL[p]} ✎`;
}

export const PURPOSE_CHANGED_TOAST = '목적을 바꿨어요. 단지를 누르면 이 목적에 맞춘 설명이 나와요.';
export const PURPOSE_TOAST_MS = 3000;

/** 목적이 활용 방식을 미리 골랐을 때 강조 시간(움직임 줄이기면 강조 없음) */
export const PURPOSE_HIGHLIGHT_MS = 1500;

/**
 * P53 2-4 원정 투자자인데 파랑을 판정하지 않는 경로(실거주 아파트가 아님)일 때 "대출 더해 보기" 한 줄.
 * 기존 안내(fitLegendCopy LOAN_WHATIF_COPY.notLive)와 같은 뜻이라 이 경우에는 이 한 줄만 보인다(두 줄이 나오지 않게).
 */
export const PURPOSE_BLUE_NOTE = "투자 목적 경로에서는 '대출을 더하면 맞아요'(파랑) 판정을 하지 않아요. 대출 규칙이 실거주를 기준으로 되어 있어서예요.";

/** "내 AI에게 물어보기" 복사 글의 목적 줄(unset이면 줄 없음) */
export const purposeAskLine = (p: Purpose): string | null => (p === 'unset' ? null : `내 목적: ${PURPOSE_LABEL[p]}`);
