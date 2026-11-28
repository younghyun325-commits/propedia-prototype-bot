/**
 * P46 D 색 기준 패널(지도 범례) 접기와 "대출 더해 보기" 문구 한 곳. 판단·권유 문구 없이 사실만.
 */
import { FIT_COLOR_NAME, FIT_STATUSES, type FitStatus } from '../engine/fit';

/** 접힌 칩 머리(뒤에 "초록 n · 파랑 m · 노랑 k", 0은 생략) */
export const LEGEND_CHIP_HEAD = '색 기준';
export const LEGEND_COLLAPSE_LABEL = '색 기준 접기';
export const LEGEND_EXPAND_LABEL = '색 기준 펴기';

/** 접힌 칩 한 줄 개수(0인 색은 뺀다, 나열 순서 초록 · 파랑 · 노랑 · 빨강 · 회색) */
export function legendChipCounts(counts: Readonly<Record<FitStatus, number>>, cats: readonly FitStatus[] = ['green', 'blue', 'yellow']): string {
  return FIT_STATUSES.filter((s) => cats.includes(s) && (counts[s] ?? 0) > 0)
    .map((s) => `${FIT_COLOR_NAME[s]} ${counts[s]}`)
    .join(' · ');
}

/** P52 D168 범례 스위치 2개(기본 끔)와 도움말 한 줄 */
export const FAR_SWITCH_LABEL = { farRed: '멀리서도 안 맞는 단지 보기', farGray: '멀리서도 판단 못 한 단지 보기' } as const;
export const FAR_SWITCH_HELP = '멀리 볼 때는 맞거나 거의 맞는 단지만 보여요. 가까이 가면 모두 보여요.';

/** P63-1 결정 G 연차 배지 스위치(기본 끔) */
export const AGE_BADGE_SWITCH_LABEL = '준공 연차 모두 보기';
export const AGE_BADGE_SWITCH_HELP = '끄면 고른 단지만 연차가 보여요.';

export const LOAN_WHATIF_TITLE = '대출 더해 보기';
export const LOAN_WHATIF_COPY = {
  modeGroup: '대출 계산',
  mode: { auto: '자동(집값 기준)', fixed: '금액 고정' },
  fixedLabel: '대출 금액(만 원)',
  incomeLabel: '연소득(만 원)',
  incomeHint: '넣으면 소득에 따른 한도(DSR)까지 봐요',
  monthlyLabel: '기존 대출 월 상환액(만 원)',
  privacy: '이 값은 이 브라우저에만 저장돼요.',
  notLive: '파랑(대출을 더하면 맞아요)은 직접 살 아파트를 볼 때만 계산해요.',
  fixedBasis: '가격 기준을 직접 정해서 대출 계산을 쓰지 않아요',
  unfix: '기준 풀기',
} as const;
/** P46 B 내 조건 패널 '대출' 줄 안내(대출 질문 없앰) */
export const LOAN_MOVED_TEXT = '대출 더해 보기로 옮겼어요';
