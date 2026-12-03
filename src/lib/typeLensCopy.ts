/**
 * P55 유형 칩("목적별 유형" 묶음·더 보기)·경매 안내 카드 문구 한 곳. 판단 말 없이 사실만(원칙 4·D170). 숫자 없음(칩 옆 "N곳"은 자료 개수 — 순위가 아님).
 */
import { PURPOSE_LABEL, type Purpose } from '../domain/purpose';

export const TYPE_LENS_COPY = {
  groupTitle: (p: Purpose) => `${PURPOSE_LABEL[p]} 목적에서 규칙이 다르게 적용되는 유형`,
  count: (n: number) => `${n.toLocaleString('ko-KR')}곳`,
  why: '왜 다른가요?',
  zero: '지금 데이터의 강남구 단지 중에는 이 유형이 없어요.',
  more: '더 보기',
  moreTitle: '규칙이 다르게 적용되는 유형',
  onCount: (n: number) => `켜진 조건 ${n}개`,
  openSource: '근거 보기',
  noSource: '근거 준비 중',
  countNote: '칩 옆 숫자는 다른 조건을 빼고 그 유형에 해당하는 단지 수예요.',
  auctionTitle: '경매로 사는 경우',
  auctionButton: '법원경매정보에서 보기 ↗',
  officetelNote: '업무용인지 주거용인지는 이 자료로 알 수 없어요.',
  lensOnly: '이 유형만 보기',
} as const;

/** 칩 하나 접근성 이름(켜짐·개수) */
export const lensChipAria = (label: string, n: number | null, on: boolean): string => `${label}${n === null ? '' : `, ${n}곳`}${on ? ', 켜짐' : ''}`;
