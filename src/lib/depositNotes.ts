/**
 * P9 B-7 받는 보증금(전세·월세를 놓고 사는 경우) 문구 묶음. S09·S11·S12가 같이 쓴다(한 곳에 정의).
 * 사실만 적는다. 겁주는 표현이나 안심시키는 표현, 판단 문구를 쓰지 않는다.
 */
import type { DepositMode } from '../engine/funding';

export const USE_MODE_LABEL: Record<DepositMode, string> = {
  live: '실거주',
  jeonse: '전세',
  wolse: '월세',
};

/** 전세·월세 모드일 때 S12 상단·S11에 같이 보이는 네 줄 */
export const DEPOSIT_NOTES = [
  '보증금은 돌려줘야 하는 돈이에요. 매도하거나 계약이 끝날 때 필요해요.',
  '전세가가 내리면 차액을 돌려줘야 해요.',
  '이 집에 직접 살 수 없어요.',
  '전세·월세를 놓은 상태의 대출 조건, 임대 관련 세금·규제는 확인하지 못해 반영하지 않았어요.',
] as const;

/** 2번 문구 옆에 작게 */
export const NO_JEONSE_INDEX_NOTE = '전세가 변동률은 계산하지 않았어요(매매 시점 지수만 있어요).';

/** 3년 변동률 옆 */
export const PAST_RECORD_NOTE = '과거 기록이며 앞으로의 변동을 뜻하지 않아요';

/** S09 보조 표시 */
export const S09_DEPOSIT_TITLE = '전세나 월세를 놓는 경우';
export const S09_DEPOSIT_RETURN = '보증금은 돌려줘야 하는 돈이에요';
export const S09_DEPOSIT_NO_LOAN =
  '전세·월세를 놓은 상태의 대출 조건은 확인하지 못해 대출 없이 계산했어요';

/** 오늘(서울) YYYY-MM-DD — 화면을 보는 날짜(기한 상태 계산) */
export function todaySeoul(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now);
}
