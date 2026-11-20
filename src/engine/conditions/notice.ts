/**
 * P31 조건 변경 알림 문구(한 곳). P32에서 "초록 +3 · 빨강 −2" 형식으로 바꿀 때 이 함수만 고친다.
 * 판단 문구 없이 숫자만.
 */
export const CHANGE_NOTICE_HEAD = '조건이 바뀌었어요';
export const MATCH_COUNT_LABEL = '조건에 맞는 단지';

/** before·after: 조건에 맞는 단지 수(모르면 null) */
export function formatChangeNotice(before: number | null, after: number | null): string {
  if (after === null) return `${CHANGE_NOTICE_HEAD} · ${MATCH_COUNT_LABEL}는 자금 계산이 끝나면 세어요`;
  if (before === null || before === after) return `${CHANGE_NOTICE_HEAD} · ${MATCH_COUNT_LABEL} ${after}곳`;
  return `${CHANGE_NOTICE_HEAD} · ${MATCH_COUNT_LABEL} ${before}곳 → ${after}곳`;
}
