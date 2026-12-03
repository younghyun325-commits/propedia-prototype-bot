/**
 * P32 신호등 표시 문구·색 한 곳(지도 핀·범례·인스펙터·S12·S14가 같이 쓴다). 색은 config/colors.ts fitStatus만.
 * 화면 말은 4가지(FIT_TEXT)로 고정, 판단·권유 문구를 쓰지 않는다.
 */
import { fitStatus, type FitStatusKey } from '../config/colors';
import {
  FIT_ICON,
  FIT_STATUSES,
  FIT_TEXT,
  bandLabel,
  fitItemName,
  type FitItem,
  type FitResult,
  type FitStatus,
  type FitVerdict,
} from '../engine/fit';

/** 엔진 상태 → colors.ts 키 */
export const FIT_COLOR_KEY: Record<FitStatus, FitStatusKey> = {
  green: 'match',
  blue: 'blue',
  yellow: 'check',
  red: 'outside',
  gray: 'noData',
};

export function fitStyle(s: FitStatus): { fill: string; ink: string; icon: string; label: string } {
  const c = fitStatus[FIT_COLOR_KEY[s]];
  return { fill: c.fill, ink: c.ink, icon: FIT_ICON[s], label: FIT_TEXT[s] };
}

/** 항목 판정 아이콘·읽기 프로그램용 말 */
export const VERDICT_ICON: Record<FitVerdict, string> = {
  pass: '✓',
  fail: '✕',
  partial: '!',
  unknown: '?',
};
export const VERDICT_SR: Record<FitVerdict, string> = {
  pass: '맞음',
  fail: '맞지 않음',
  partial: '확인 필요',
  unknown: '자료 없음',
};

export const FIT_WHY_TITLE = '왜 이 색이에요?';
export const FIT_LEGEND_HEAD = '이 색은 지금 조건 기준이에요';
/** 범례 개수 = 지도에 보이는 이 동 단지(위치 없는 단지는 '이 동' 탭 숫자에만) */
export const FIT_LEGEND_SCOPE = '개수는 지도에 보이는 이 동 단지예요';
/** P39 강남구 전체(동을 고르기 전) 범례 개수 범위 */
export const FIT_LEGEND_SCOPE_GU = '개수는 강남구 전체에서 위치가 있는 단지예요';
/** P33 A-4 범례 아래: 위치가 없어 지도에 없는 이 동 단지 수('이 동' 탭은 셈) */
export const fitNoLocationNote = (n: number): string => `위치 정보가 없는 단지 ${n}곳은 지도에 안 보여요`;
export const FIT_NO_BUDGET = '예산을 넣으면 가격도 비교해요';
export const FIT_CRITERIA_TITLE = '판정 기준';
export const FIT_CHIP_COUNT_NOTE = '칩의 개수는 고른 평형대를 모두 센 숫자예요';

export const bandBasisText = (band: string | null): string | null =>
  band ? `${bandLabel(band)} 기준` : null;

/** "조건 밖인 까닭: 가격, 토지거래허가" / "확인이 필요한 까닭: …" (초록·회색은 null) */
export function fitSummaryLine(r: Pick<FitResult, 'status' | 'items'>): string | null {
  if (r.status !== 'red' && r.status !== 'yellow') return null;
  const sev = r.status === 'red' ? 'red' : 'yellow';
  const names = [...new Set(r.items.filter((i) => i.severity === sev).map(fitItemName))];
  if (!names.length) return null;
  return `${r.status === 'red' ? '조건 밖인 까닭' : '확인이 필요한 까닭'}: ${names.join(', ')}`;
}

/** 판정 기준 창(엔진 판정 순서 표를 쉬운 말로). 위에서부터 먼저 정해져요 */
export const FIT_CRITERIA: { status: FitStatus; when: string[] }[] = [
  {
    status: 'red',
    when: [
      '추정 범위의 아래쪽 값도 내 가격 기준을 넘어요(실거주 아파트는 대출을 더해도)',
      "'꼭' 고른 선호 조건을 채우지 못해요",
      '고른 평형대가 이 단지 거래 기록에 없어요',
      '고른 활용 방식이 규제와 맞지 않아요(예: 토지거래허가 대상 아파트를 바로 전세·월세로 놓기)',
    ],
  },
  { status: 'gray', when: ['위 사유는 없지만 추정 시세가 없어 가격을 비교할 수 없어요'] },
  {
    status: 'yellow',
    when: [
      '추정 범위가 내 가격 기준에 걸쳐 있어요',
      "'있으면 좋음' 조건 일부를 채우지 못해요",
      '추정 C등급이라 범위가 넓을 수 있어요',
      "'꼭' 조건을 확인할 자료가 없어요",
      '규제를 다시 확인해야 해요',
      '보유 자산(예산)을 아직 넣지 않았어요',
    ],
  },
  {
    status: 'green',
    when: ["추정 범위 전체가 내 돈(대출 없이) 안이고, '꼭' 조건을 모두 채우고, 추정 A·B등급이에요"],
  },
  {
    status: 'blue',
    when: ['초록과 같은데, 내 돈만으로는 모자라고 대출 추정을 더하면 추정 범위 전체가 들어와요(실거주 아파트만)'],
  },
];
/** P46 "왜 이 색이에요?" 계산 줄(초록·파랑) */
export const fitCashLine = (cashMan: string): string => `내 돈 ${cashMan}까지 볼 수 있어요`;
export const fitLoanLine = (cashMan: string, loanMan: string, limitMan: string): string =>
  `내 돈 ${cashMan} + 대출 추정 ${loanMan} = ${limitMan}까지 볼 수 있어요`;
export const FIT_LOAN_METHOD_PREFIX = '대출 추정 방법:';
/** 범례 파랑 줄 아래: 대출 규칙 확인 전 배지 앞 글 */
export const FIT_BLUE_RULE_NOTE = '대출 규칙';
export const FIT_CRITERIA_NOTE =
  '빨강 사유가 하나라도 있으면 다른 조건과 상관없이 빨강이에요. 평형대를 여러 개 고르면 평형대마다 판정해 가장 나은 결과로 칠해요. 점수나 순위가 아니라 내가 고른 조건과 비교한 결과예요.';

export { FIT_STATUSES, FIT_TEXT };
export type { FitItem, FitResult, FitStatus };

/** S12처럼 평형대 하나로 보는 화면: 그 평형대의 결과(고른 평형대가 아니면 null) */
export function statusForBand(r: FitResult | undefined, band: string): FitStatus | null {
  if (!r) return null;
  if (r.perBand.length) return r.perBand.find((b) => b.band === band)?.status ?? null;
  return r.band === band ? r.status : null;
}
