/**
 * P47 B-2 '동별' 탭 조건 맞춤순 문구 한 곳(D126). 번호·순위·추천 느낌 말을 쓰지 않는다(tests/p47-coverage-words).
 * 이 정렬은 우리 판단이 아니라 사용자가 고른 조건 중 맞는 개수라는 사실 정렬이다(원칙 4).
 */
import type { BottomReason, Coverage, CoverageResult, PriceGroup } from '../engine/fitCoverage';

export const COVERAGE_COPY = {
  viewGroup: '보기',
  viewDong: '동별',
  viewCoverage: '조건 맞춤순',
  head: '내가 고른 조건 중 맞는 개수 순이에요. 모든 조건을 같게 셌어요.',
  headUnknown: '자료가 없어 판정 못 한 조건은 빼고 셌어요.',
  bottomGroupsLabel: '맨 아래 까닭별 묶음',
  priceGroupCount: (n: number) => `${n.toLocaleString('ko-KR')}곳`,
  priceGroupsLabel: '가격 결과로 나눈 묶음',
  scopeGu: (n: number) => `강남구 전체 ${n.toLocaleString('ko-KR')}곳`,
  scopeDongs: (d: number, n: number) => `관심 동 ${d}곳 · ${n.toLocaleString('ko-KR')}곳`,
  noBudget: '예산을 넣으면 가격도 함께 세요.',
  emptyFilter: '고른 색에 맞는 단지가 없어요.',
  noneToJudge: '판정할 조건이 없어요',
  more: (n: number) => `${n.toLocaleString('ko-KR')}곳 더 보기`,
  officetel: '오피스텔',
  listLabel: '조건 맞춤순 단지 목록',
  loading: '불러오는 중이에요',
} as const;

/** P48 D128 가격 묶음 머리(뒤에 "n곳" — 숫자는 data-role="name"로 글자 예산 밖). 순위·점수 말이 아니라 가격 결과 이름 */
export const PRICE_GROUP_TEXT: Record<PriceGroup, string> = { met: '가격이 맞아요', check: '가격 확인이 필요해요', unmet: '가격이 안 맞아요' };

/** P49 D135 맨 아래 까닭 묶음 머리(뒤에 "n곳" — 숫자는 data-role="name"). 순서 = 우선순위 */
export const BOTTOM_GROUP_TEXT: Record<BottomReason, string> = {
  no_band_trades: '고른 평형대 거래가 없는 단지',
  no_estimate: '시세 추정이 없는 단지',
  no_data: '판단할 자료가 없는 단지',
};
/** 머리 전체 글(테스트·읽기 프로그램): "시세 추정이 없는 단지 12곳" */
export const bottomGroupHead = (r: BottomReason, n: number): string => `${BOTTOM_GROUP_TEXT[r]} ${n.toLocaleString('ko-KR')}곳`;

/** 값 자리: "맞음 4/5 · 80%" (분모 0이면 "판정할 조건이 없어요") */
export function coverageValueText(c: Pick<Coverage, 'met' | 'total' | 'percent'>): string {
  if (!c.total || c.percent === null) return COVERAGE_COPY.noneToJudge;
  return `맞음 ${c.met}/${c.total} · ${c.percent}%`;
}
/** 보조: "판정 못함 1"(없으면 빈 글) */
export const coverageUnknownText = (n: number): string => (n > 0 ? `판정 못함 ${n}` : '');

/** 조건별 결과 기호와 이름(마우스·포커스 때 작은 목록) */
export const COVERAGE_RESULT_ICON: Record<CoverageResult, string> = { met: '✓', check: '!', unmet: '✕', unknown: '?' };
export const COVERAGE_RESULT_TEXT: Record<CoverageResult, string> = { met: '맞음', check: '확인 필요', unmet: '안 맞음', unknown: '판정 못함' };

/** 줄 이름표(읽기 프로그램): "○○ · 역삼동 · 맞음 4/5 · 80%" */
export function coverageRowLabel(name: string, dong: string, c: Pick<Coverage, 'met' | 'total' | 'percent' | 'unknown'>): string {
  const u = coverageUnknownText(c.unknown);
  return [name, dong, coverageValueText(c), u].filter(Boolean).join(' · ');
}
