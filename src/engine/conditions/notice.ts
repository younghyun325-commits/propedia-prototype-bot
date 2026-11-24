/**
 * P31 조건 변경 알림 문구(한 곳). P32부터 신호등 색별 증감: "조건이 바뀌었어요 · 초록 +3 · 빨강 −2".
 * 0인 색은 빼고, 모두 0이면 "단지 색은 그대로예요". 판단 문구 없이 숫자만.
 */
import { FIT_COLOR_NAME, FIT_STATUSES, type FitStatus } from '../fit';

export const CHANGE_NOTICE_HEAD = '조건이 바뀌었어요';
/** 칩 바 개수 이름(초록 = 내 돈으로 맞아요, P46) */
export const MATCH_COUNT_LABEL = '초록';
export const NOTICE_SAME = '단지 색은 그대로예요';
export const NOTICE_PENDING = '단지 색은 자금 계산이 끝나면 칠해요';

/** P46: 파랑이 더해졌다. P46 전에 저장한 개수(lastCount)에는 파랑이 없어 선택 칸(없으면 0) */
export type StatusCounts = Record<Exclude<FitStatus, 'blue'>, number> & { blue?: number };

const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);
const at = (c: StatusCounts, s: FitStatus): number => c[s] ?? 0;

/** before·after: 상태별 단지 수(모르면 null) */
export function formatChangeNotice(
  before: StatusCounts | null,
  after: StatusCounts | null,
): string {
  if (after === null) return `${CHANGE_NOTICE_HEAD} · ${NOTICE_PENDING}`;
  if (before === null) return `${CHANGE_NOTICE_HEAD} · 초록 ${after.green}곳`;
  const parts = FIT_STATUSES.filter((s) => at(after, s) - at(before, s) !== 0).map(
    (s) => `${FIT_COLOR_NAME[s]} ${signed(at(after, s) - at(before, s))}`,
  );
  return parts.length
    ? `${CHANGE_NOTICE_HEAD} · ${parts.join(' · ')}`
    : `${CHANGE_NOTICE_HEAD} · ${NOTICE_SAME}`;
}
