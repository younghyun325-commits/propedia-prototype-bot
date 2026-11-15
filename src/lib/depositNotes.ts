/**
 * P9 B-7 받는 보증금(전세·월세를 놓고 사는 경우) 문구 묶음. S09·S11·S12가 같이 쓴다(한 곳에 정의).
 * 사실만 적는다. 겁주는 표현이나 안심시키는 표현, 판단 문구를 쓰지 않는다.
 */
import type { DepositMode } from '../engine/funding';
import { indexChangeOver } from '../engine/rentAdjust';

/** P12 A-0 활용 방식 문구는 늘 "매수 후 …"(config/options.ts USE_OPTIONS와 같다) */
export const USE_MODE_LABEL: Record<DepositMode, string> = {
  live: '매수 후 실거주',
  jeonse: '매수 후 전세 놓기',
  wolse: '매수 후 월세 놓기',
};

/** 전세·월세 모드일 때 S12 상단·S11에 같이 보이는 네 줄 */
export const DEPOSIT_NOTES = [
  '보증금은 돌려줘야 하는 돈이에요. 매도하거나 계약이 끝날 때 필요해요.',
  '전세가가 내리면 차액을 돌려줘야 해요.',
  '이 집에 직접 살 수 없어요.',
  '전세·월세를 놓은 상태의 대출 조건, 임대 관련 세금·규제는 확인하지 못해 반영하지 않았어요.',
] as const;

/** 2번 문구 옆에 작게(P10 A-5: 전세 지수로 계산해 함께 보여 준다) */
export const JEONSE_INDEX_NOTE =
  '전세 3년 변동률은 전세 지수로 계산한 과거 기록이에요(표의 전세 3년 변동률 열).';

/**
 * P10 A-5 역전세 문구(그 동 전세 3년 변동률과 함께). null이면 문구 없음(기존 2번 문구만).
 * 예측·전망 문구를 쓰지 않는다.
 */
export function reverseJeonseNote(changePct: number | null): string | null {
  if (changePct === null) return null;
  const v = `${changePct > 0 ? '+' : ''}${changePct.toFixed(1)}%`;
  return `이 동 전세는 최근 3년 ${v} 기록이에요. 전세가가 내리면 차액을 돌려줘야 해요.`;
}

/** P10 A-5 전세 지수가 기준월 대비 이 비율 이상 내렸으면 상단 한 줄(표시 규칙, 규제 값 아님) */
export const JEONSE_DROP_THRESHOLD = 0.02;
export const JEONSE_DROP_MONTHS = 6;

/** 강남구 전세 지수(smoothed) 기준월 vs 6개월 전. 2% 이상 내렸으면 문구, 아니면 null */
export function jeonseDropNote(
  index:
    | { base_month: string; months: readonly { month: string; smoothed: number | null }[] }
    | null
    | undefined,
): string | null {
  if (!index) return null;
  const ch = indexChangeOver(index, JEONSE_DROP_MONTHS);
  if (ch === null || ch > -JEONSE_DROP_THRESHOLD) return null;
  return `강남구 전세 지수가 최근 6개월 ${Math.abs(ch * 100).toFixed(1)}% 내렸어요(기준월 대비).`;
}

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

// ── P11 A-1 받을 보증금 ≥ 추정 시세 ─────────────────────────────

/** S12 표 아래 접힌 묶음 제목 */
export function depositGeTitle(n: number): string {
  return `받을 보증금이 추정 시세 이상인 곳 ${n}곳`;
}

/** 묶음을 펼쳤을 때 위에 두는 문구(사실만) */
export const DEPOSIT_GE_NOTES = [
  '받을 보증금이 추정 시세보다 많거나 같아요. 이 가격에 팔면 보증금을 다 돌려주지 못할 수 있어요.',
  '추정 시세와 보증금 모두 추정치예요. 근거를 열어 사례 수를 확인해 주세요.',
] as const;

/** 0.8 ≤ 비율 < 1.0인 행 옆 문구. 비율은 정수 %로 내림(100%로 보이지 않게) */
export function depositNearText(ratio: number): string {
  return `보증금이 추정 시세의 ${Math.floor(ratio * 100)}%예요`;
}
