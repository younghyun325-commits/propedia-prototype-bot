/**
 * 엔진 계산 결과의 공통 형식.
 * 화면이 모든 숫자에 계산식·출처·가정·경고를 붙일 수 있도록 숫자만 돌려주지 않는다.
 */

export interface TraceRule {
  rule_key: string;
  version: number;
  label: string;
  verified: boolean;
  source_title: string;
  checked_on: string;
  /** P20 A-2 규칙 값이 null(확인 전이라 계산에 못 씀). 있을 때만 true */
  value_null?: boolean;
}

export interface TraceAssumption {
  key: string;
  label: string;
  value: string;
}

export interface TraceWarning {
  code: string;
  message: string;
  source?: string;
}

export interface Trace {
  /** 사람이 읽는 식: "5,500만 × 40% − 884만" */
  formula: string;
  rules: TraceRule[];
  assumptions: TraceAssumption[];
  warnings: TraceWarning[];
}

export interface Calc<T> {
  value: T;
  trace: Trace;
}

/** 규칙 값이 null(확인 전)이거나 기준일에 규칙이 없어 계산할 수 없음. 숫자를 지어내지 않는다. */
export interface Pending {
  status: 'rule_not_ready';
  rule_key: string;
  message: string;
  /** 같은 계산에서 함께 확인 전인 다른 규칙(예: 비수도권 LTV와 스트레스 가산금리) */
  also?: string[];
}

export type Result<T> = Calc<T> | Pending;

export function isPending<T>(r: Result<T>): r is Pending {
  return 'status' in r && r.status === 'rule_not_ready';
}

// ── 입력 도메인 ───────────────────────────────────────────────

export type Region = 'regulated' | 'capital_nonregulated' | 'non_capital';
/** 담보 매물 유형. 오피스텔은 비주택 담보대출 규칙(ltv.non_housing.*)을 쓴다. */
export type PropertyType = 'apt' | 'officetel';
export type Homes = 'none_or_disposal' | 'first_buyer' | 'keep_one_or_more';
/** 변동 | 혼합형 | 주기형 | 고정형(전 기간 고정). 공시 상품은 고정(F)·변동(C)만 구분된다. */
export type RateType = 'variable' | 'mixed' | 'periodic' | 'fixed';
/** 1금융권 | 2금융권 */
export type Tier = 1 | 2;

export type Binding = 'ltv' | 'price_band' | 'dsr';
