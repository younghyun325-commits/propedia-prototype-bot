/**
 * P39 '동별' 탭·동 배지 문구 한 곳(쉬운 말 규칙 1-2·금지어 검사 대상). "추천·순위·인기·유망" 같은 말을 쓰지 않는다(tests/p39-banned-words).
 * 색 이름은 범례·용어 사전 표기 그대로(조건 비교 FIT_TEXT "조건에 맞아요"·"확인이 필요해요", 건물 나이 ageShort).
 * P33 D16: "조건 맞음"은 늘 "가격·교육 조건 맞음(추정 중심)"으로만 쓰므로 여기서는 신호등 이름(FIT_TEXT)을 쓴다.
 */
import type { DongColorMode, DongSort } from '../domain/dongCounts';

export const DONG_TAB_LABEL = '동별';

export const DONG_COPY = {
  gu: '강남구 전체',
  pathLabel: '지도 범위',
  listLabel: '동 목록',
  sortGroup: '동 정렬',
  complexes: '단지',
  complexCount: (n: number) => `단지 ${n}`,
  rest: (n: number) => `그 밖 ${n}곳`,
  groupSummary: (n: number) => `${n}곳`,
  more: (n: number) => `${n}곳 더 보기`,
  fold: '접기',
  noConditions: '조건을 채우면 동별로 맞는 단지 수가 보여요',
  fill: '질문으로 채우기',
  /** P41 E-1 (이름은 lib/conditionCopy AI_FILL_COPY.entry와 같다 — tests/p41-ai-fill-sheet) */
  aiFill: '내 AI로 채우기',
  unknown: (n: number) => `동을 알 수 없는 단지 ${n}곳`,
  expandAria: (name: string) => `${name} 그 밖 수 보기`,
  noLocation: '위치 없음',
  loading: '동별 숫자를 세는 중이에요',
} as const;

/** 정렬 두 칸 이름(V6 D51). 두 번째 칸은 색 기준에 맞춰 바뀐다(조건 비교 '초록 많은 순' / 건물 나이 '새 건물 많은 순') */
export function dongSortLabel(k: DongSort, mode: DongColorMode): string {
  if (k === 'name') return '가나다';
  return mode === 'age' ? '새 건물 많은 순' : '초록 많은 순';
}
