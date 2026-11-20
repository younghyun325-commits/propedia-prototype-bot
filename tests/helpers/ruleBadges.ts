/**
 * P20 A-3 규칙 표시 검사 공용(tests/rule-badges.test.tsx). 카드 범위·보이는 글자·허용 목록.
 */
import type { ScreenId } from '../../src/screens';

/** "같은 카드·행": 가장 가까운 것 */
export const CARD_SELECTOR = '[data-rule-card], tr, li, dl > div, section, [class*="rounded-card"]';

export const UNVERIFIED_TEXT_RE = /확인 전|원문 대조 전/;
export const NULL_TEXT_RE = /반영 안 됨|반영하지 않|계산하지 않|넣지 않|0으로 계산|0원으로 계산|확인 전 규칙|아직 반영하지 않았|계산에 넣지 않/;

/** 닫힌 <details>는 summary만 보인다 */
export function visibleText(el: HTMLElement): string {
  const c = el.cloneNode(true) as HTMLElement;
  for (const d of c.querySelectorAll('details:not([open])'))
    for (const ch of [...d.children]) if (ch.tagName !== 'SUMMARY') ch.remove();
  return (c.textContent ?? '').replace(/\s+/g, ' ');
}

/**
 * 읽혔지만 그 규칙으로 만든 숫자가 이 화면에 없는 경우(화면 → 규칙 → 이유). 여기에 없는데 표식도 없으면 실패한다.
 */
const FUNDING_KEYS = [
  'cap.price_band',
  'credit.income_multiple',
  'credit.over_100m',
  'dsr.cap.tier1',
  'dsr.cap.tier2',
  'dsr.stress.capital_variable',
  'ltv.regulated.multi_home',
  'ltv.regulated.no_home',
  // P23 D5: 가정 규칙도 확인 전이라 같은 검사를 받는다(자금 계산이 미리 읽음)
  'assumption.credit.dsr_calc',
  'assumption.existing.credit',
  'assumption.existing.mortgage',
  'assumption.existing.other',
  'assumption.mortgage.default',
] as const;
/** 기존 대출 원리금 가정(DSR 여유를 보여 주는 화면에는 표식이 있다) */
const EXISTING_KEYS = ['assumption.existing.credit', 'assumption.existing.mortgage', 'assumption.existing.other'] as const;
const OPP_NULL_KEYS = [
  'tax.acquisition.rate',
  'cost.purchase_brokerage.rate',
  'cost.sale_brokerage.rate',
  'tax.capital_gains',
  'tax.holding',
] as const;
const R_FUNDING = '요약 패널·흐름 판단이 자금 계산(S09)을 미리 하지만 이 화면에는 그 규칙으로 만든 숫자가 없음';
const pick = (keys: readonly string[], reason: string, except: readonly string[] = []) =>
  Object.fromEntries(keys.filter((k) => !except.includes(k)).map((k) => [k, reason]));

export const NOT_SHOWN: Partial<Record<ScreenId, Record<string, string>>> = {
  S01: pick(FUNDING_KEYS, R_FUNDING),
  S02: pick(FUNDING_KEYS, R_FUNDING),
  S03: pick(FUNDING_KEYS, R_FUNDING + '(S03은 DSR 한도만 보여 줌)', ['dsr.cap.tier1', 'dsr.cap.tier2']),
  S04: pick(FUNDING_KEYS, R_FUNDING),
  S05: pick(FUNDING_KEYS, R_FUNDING + '(S05는 DSR 여유·신용대출 1억 초과 규칙만 보여 줌)', ['dsr.cap.tier1', 'credit.over_100m', ...EXISTING_KEYS]),
  S06: pick(FUNDING_KEYS, R_FUNDING + '(S06은 LTV·가격 구간 한도만 보여 줌)', ['cap.price_band', 'ltv.regulated.no_home', 'ltv.regulated.multi_home']),
  S07: pick(FUNDING_KEYS, R_FUNDING + '(S07은 신용대출 한도만 보여 줌, 신용대출을 고르지 않은 시나리오는 그 숫자도 없음)', ['credit.income_multiple', 'credit.over_100m', 'dsr.cap.tier1', ...EXISTING_KEYS]),
  S08: {
    ...pick(['credit.income_multiple', 'credit.over_100m', 'dsr.cap.tier2', 'assumption.credit.dsr_calc'], 'S08은 주담대 한도만 보여 줌(신용대출·2금융권 비교 숫자는 S07·S09에)'),
    'assumption.mortgage.default': '오피스텔(비주택 담보대출 규칙 값 없음)은 주담대 한도 숫자가 없어 기본 만기 가정으로 만든 숫자가 없음',
  },
  S09: {
    ...pick(['credit.income_multiple', 'credit.over_100m', 'assumption.credit.dsr_calc'], '주담대만 고른 경우 신용대출 숫자를 보여 주지 않음(계산만 함)'),
    'assumption.mortgage.default': '오피스텔(비주택 담보대출 규칙 값 없음)·경계값은 주담대 한도 숫자가 없어 기본 만기 가정으로 만든 숫자가 없음',
    'tax.acquisition.rate': '경계값(시세 0)에서는 도우미 표가 없어 취득 부대비용 숫자가 없음',
  },
  S10: pick(['credit.income_multiple', 'credit.over_100m', 'dsr.cap.tier1', 'dsr.cap.tier2', 'ltv.regulated.multi_home', 'assumption.credit.dsr_calc', 'assumption.mortgage.default'], 'S10은 S09에서 정한 대출 액수만 쓰고(요약 패널 대출·자기자본에 표시), 한도 계산 숫자는 보여 주지 않음. 대출 0이면 표시할 숫자가 없음'),
  S11: pick(['credit.income_multiple', 'credit.over_100m', 'dsr.cap.tier1', 'dsr.cap.tier2', 'ltv.regulated.multi_home', 'assumption.credit.dsr_calc', 'assumption.mortgage.default'], 'S11은 S09에서 정한 대출 액수만 씀(한도 계산 숫자 없음). 대출 0이면 표시할 숫자가 없음'),
  S12: {
    ...pick(FUNDING_KEYS, '전세·월세 모드·오피스텔은 최대 매입가 대신 보유 자산 기준, 경계값은 "자금 계획 전"이라 최대 매입가 숫자가 없음. 실거주는 최대 매입가 옆에 표시'),
    'tax.acquisition.rate': '전세·월세 모드 필요한 내 돈 계산(취득 부대비용 0)은 행 근거 버튼에 있고, 실거주·경계값에는 그 숫자가 없음',
  },
  S13: {
    ...pick(FUNDING_KEYS, '조건 판정에 쓰는 최대 매입가 규칙은 "조건 맞는 단지×평형대" 아래에 표시(실거주·아파트). 전세·월세·오피스텔은 보유 자산 기준이라 규칙 숫자가 없음'),
    ...pick([...OPP_NULL_KEYS, 'tax.interest_income.rate'], 'S13은 지역 계산의 동별 필요 상승률을 계산하지만 보여 주지 않음'),
    // P34 연한 숫자는 지도 범례(배지 안내 줄·색 기준 '건물 나이' 줄)와 인스펙터 건물 나이 칸에 "확인 전"과 함께 보인다(tests/p34-color-mode·p34-inspector가 확인).
    // 이 감사는 지도(MapView)를 그리지 않고 단지도 고르지 않아 그 자리가 없다
    ...pick(['building.remodel_age_years', 'building.rebuild_age_years'], '나이 연한은 지도 범례·인스펙터에 표시(이 감사는 지도를 그리지 않음, p34 테스트가 확인)'),
  },
  S14: {
    ...pick(FUNDING_KEYS, R_FUNDING),
    'tax.acquisition.rate': '단지 판정용 필요한 내 돈 계산에 읽지만 S14 카드는 추정 범위·전세가율만 보여 줌',
  },
  S15: pick(FUNDING_KEYS, R_FUNDING),
  S16: pick(FUNDING_KEYS, R_FUNDING + '(예산 칸은 저장된 입력이면 사용자 값)'),
  S17: pick(FUNDING_KEYS, R_FUNDING),
};
