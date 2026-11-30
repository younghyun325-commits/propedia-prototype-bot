/**
 * A03 D283 단지 사실 묶음 — 사실 하나의 모양. 단지별 파일(public/data/gangnam/complex-facts/<url_id>.json)·단지 마스터 요약 칸·MCP facts_for_ai가
 * 모두 이 폴더의 함수에서 나온다(사실 묶음은 한 곳에서 만든다). 순수 함수만(React·fetch·Date 없음).
 */

/**
 * ok 값 있음 · unknown 자료 없음(value null) · unverified 규칙 원문 확인 전 · stale 기준일이 오래됨
 * · partial 일부 기간만으로 만든 값(A03b 관리비 6~11개월) · sample 시험 표본(화면·리스트에 쓰지 않음, A03b 통근)
 */
export type FactStatus = 'ok' | 'unknown' | 'unverified' | 'stale' | 'partial' | 'sample';
export const FACT_STATUSES: readonly FactStatus[] = ['ok', 'unknown', 'unverified', 'stale', 'partial', 'sample'];

export type FactValue = string | number | boolean | null | readonly FactValue[] | { readonly [k: string]: FactValue };

export interface Fact {
  /** data-src/fact-ids.yaml의 id 틀에 맞는 id(예: price.est.30.p50) */
  id: string;
  /** 값이 없으면 null(0이나 빈 글자로 채우지 않음) */
  value: FactValue;
  unit: string;
  /** 자료 이름 + 파일 경로 또는 API 이름 */
  source: string;
  /** 자료 기준일(YYYY-MM-DD 또는 YYYY-MM). 자료 자체가 없을 때만 null */
  as_of: string | null;
  status: FactStatus;
  /** 규칙·규제 사실이면 그 규칙 id */
  rule_id?: string;
  /** unknown(또는 partial)인 까닭 코드(A03b — 예: no_data·too_few_months·not_fetched) */
  reason?: string;
  /** 값은 그대로 두고 붙이는 표시(A03b — 예: outlier) */
  flags?: string[];
  /** 값을 만든 표본 수(A03b 공시가격 — 평형대 호 수) */
  n?: number;
}

export interface ComplexFactsFile {
  cx_id: string;
  url_id: string;
  /** 입력 자료 기준일 중 가장 늦은 날(실행 시각이 아님 — 같은 입력이면 같은 파일) */
  built_at: string;
  /** 자료별 기준일 */
  data_as_of: Record<string, string | null>;
  facts: Fact[];
}
