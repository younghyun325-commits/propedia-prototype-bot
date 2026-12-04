/**
 * DS5-2 D 살 수 있나(D478) — 순수 규칙. 확인된 '지금 가진 돈' 구간(현금, 대출 뺀 돈 — 1억 단위 구간 id만 저장, D276)의 **아래쪽 끝**과
 * 이 단지 최근 실거래가(가격 첫 줄과 같은 거래)를 **브라우저 안에서만** 견준다. 값은 주소·로그·분석·서버·MCP 어디로도 보내지 않는다(시험이 고정).
 *  - 가격 ≤ 아래쪽 끝 → "가진 돈으로 살 수 있는 가격대예요"
 *  - 아니면 → "가진 돈보다 약 ○억 ○천 더 필요해요"(가격 − 아래쪽 끝, 천만 원 단위 반올림)
 *  - 가진 돈을 넣지 않았거나 확인 전 → "가진 돈을 입력하면 비교해 드려요"(+ /profile?open=cash_band)
 * 대출로 더할 수 있는 돈은 셈하지 않는다(rules.yaml 대출 규칙이 확인 전 — D479). 팔 집에서 들어올 돈도 더하지 않는다(보수적으로 현금만).
 * 세금·부대비용 숫자는 보이지 않는다.
 */
import { bandById, type IntakeFields } from '../../../domain/intakeStored';
import { wonFull, wonShort } from './priceView';

export type Afford =
  | { kind: 'noCash' }
  | { kind: 'noPrice'; lowEok: number }
  | { kind: 'ok'; lowEok: number }
  | { kind: 'short'; lowEok: number; shortMan: number };

export const AFFORD_COPY = {
  title: '살 수 있나',
  ok: '가진 돈으로 살 수 있는 가격대예요',
  // DS10 S11(D540) 결과만 짧게(무엇과 견줬는지는 "?" 안)
  short: (man: number) => `약 ${wonShort(man) || wonFull(man)} 모자라요`,
  noCash: '가진 돈을 입력하면 비교해 드려요',
  noCashLink: '가진 돈 입력하기',
  noPrice: '거래 기록이 없어 견줄 수 없어요',
  // 보조 줄 22자 이하(copy:budget), '실거래가'는 닫힌 더보기 밖에 쓰지 않는 말(사전) — "최근 팔린 값"
  basis: (lowEok: number) => `가진 돈 약 ${lowEok}억과 최근 팔린 값을 견줬어요`,
  loan: '대출 한도는 조건마다 달라요',
  loanBadge: '확인 전',
  reference: '참고용이에요',
};

/** 가진 돈을 고치는 자리(조건 프로필 칸 — 돈은 구간으로만) */
export const AFFORD_PROFILE_PATH = '/profile?open=cash_band';

/** 확인된 '지금 가진 돈' 구간만 쓴다(추론·확인 전 값은 쓰지 않음 — D278). 가격은 만 원. */
export function affordOf(fields: IntakeFields, priceMan: number | null): Afford {
  const f = fields.cash_band;
  const band = f && f.confirmed && typeof f.value === 'string' ? bandById('cash', f.value) : null;
  if (!band) return { kind: 'noCash' };
  const lowEok = band.min;
  if (priceMan === null || !Number.isFinite(priceMan) || priceMan <= 0) return { kind: 'noPrice', lowEok };
  const lowMan = lowEok * 10000;
  if (priceMan <= lowMan) return { kind: 'ok', lowEok };
  return { kind: 'short', lowEok, shortMan: priceMan - lowMan };
}

export function affordText(a: Afford): string {
  return a.kind === 'noCash' ? AFFORD_COPY.noCash : a.kind === 'noPrice' ? AFFORD_COPY.noPrice : a.kind === 'ok' ? AFFORD_COPY.ok : AFFORD_COPY.short(a.shortMan);
}

/**
 * DS10 S12(D542, PARITY D13) 상세 가격의 대출 칸 — 지도 "대출 더해 보기"를 켰고 대출을 넣은 사람만.
 * 목록 판정과 같은 돈 구간(ListupMoney — 확인된 돈 칸으로 기기 안에서 만든 최대 매입가 구간, deriveMaxPriceBand)의 **아래쪽 끝**과 같은 거래 가격을 견준다.
 * 값은 브라우저 안에서만(저장소 v19 그대로, 주소·기록·서버·MCP에 없음 — 시험 tests/ds10/s12-loan-slot). 대출 규칙은 확인 전이라 "?" 안에 '확인 전'.
 */
export type AffordLoan = { kind: 'ok' } | { kind: 'short'; shortMan: number };
export const AFFORD_LOAN_COPY = {
  ok: '대출을 더하면 살 수 있는 가격대예요',
  short: (man: number) => `대출을 더해도 약 ${wonShort(man) || wonFull(man)} 모자라요`,
  basis: '대출은 지금 조건으로 어림한 한도예요',
  /** DS10 S12-4(D575) 접힌 줄 이름(처음 보이는 글 절반 이하 — 결과 한 줄은 펼치면) */
  fold: '대출을 더하면',
};
export function affordLoanOf(priceMan: number | null, money: { lowMan: number; loan: boolean } | null): AffordLoan | null {
  if (!money || !money.loan || priceMan === null || !Number.isFinite(priceMan) || priceMan <= 0 || !Number.isFinite(money.lowMan)) return null;
  return priceMan <= money.lowMan ? { kind: 'ok' } : { kind: 'short', shortMan: priceMan - money.lowMan };
}
export function affordLoanText(a: AffordLoan): string {
  return a.kind === 'ok' ? AFFORD_LOAN_COPY.ok : AFFORD_LOAN_COPY.short(a.shortMan);
}
