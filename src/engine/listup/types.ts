/**
 * A04 리스트업 엔진 타입(docs/pivot/LISTUP_ENGINE.md). 점수·순위 칸은 두지 않는다(원칙 4, tests/pivot/no-score — src/engine 전체).
 * 정렬은 "충족한 조건이 많은 순" 같은 문장으로 기준을 보여 준다(describeSort).
 */
import type { ComplexMasterFile, MasterRow } from '../../data/complexMaster';
import type { RegulationsFile } from '../../data/regulations';
import type { HubFile } from '../facts/commute';
import type { IntakeFields } from '../../domain/intakeStored';

export type CondState = 'met' | 'unmet' | 'unknown' | 'no_threshold';

export const LISTUP_COND_IDS = [
  'price_margin',
  'commute',
  'station_near',
  'large_complex',
  'newish',
  'school_near',
  'academy',
  'outside_land_permit',
  'redevelopment',
  'fee_level',
] as const;
export type ListupCondId = (typeof LISTUP_COND_IDS)[number];

export type CondTest = 'price_margin' | 'lte' | 'gte' | 'years_since_lte' | 'land_permit_outside' | 'redevelopment';

/** data-src/listup-conditions.yaml 한 줄 */
export interface ListupConditionDef {
  id: ListupCondId;
  label: string;
  fact: string;
  test: CondTest;
  threshold: number | null;
  threshold_from: 'yaml' | 'profile' | 'none';
  unit: string;
  source_chip: string | null;
  default_on: boolean;
  note: string;
}
export interface ListupConditions {
  version: 1;
  conditions: ListupConditionDef[];
}

export interface CondResult {
  id: ListupCondId;
  state: CondState;
  value?: number | string | null;
  threshold?: number | null;
  unit?: string;
  fact_ids: string[];
  /** 가격 조건이 고른 평형대 */
  area?: string;
  note?: string;
}

/** 최대 매입가 구간(만 원) — lib/listupMoney가 확인된 돈 칸으로 deriveMaxPriceBand를 불러 만든다. 엔진은 계산하지 않는다 */
export interface ListupMoney {
  lowMan: number;
  highMan: number;
  /** 대출 없이 쓸 수 있는 돈(아래쪽 끝의 현금 + 처분 금액) — 파랑(대출을 더하면 맞아요) 판정에만 */
  ownMoneyMan: number;
  loan: boolean;
  /** 대출 규칙이 확인 전인지(deriveMaxPriceBand unverified) */
  unverified: boolean;
}

/** 엔진 입력 프로필: 새 흐름 칸(확인 여부 포함) + 확인된 돈 칸으로 만든 최대 매입가 구간 */
export interface ListupProfile {
  fields: IntakeFields;
  money: ListupMoney | null;
}

export interface ListupData {
  master: ComplexMasterFile;
  conditions: ListupConditions;
  /** 통근 목적지 id → 목적지별 파일(commute/<hub_id>.json). 없으면 그 목적지는 확인 불가 */
  commute: Readonly<Record<string, HubFile | null>>;
  regulations: RegulationsFile | null;
}

export type PriceBasis =
  | { kind: 'estimate'; area: string; p50: number; low80: number; high80: number; asOf: string | null; grade: 'A' | 'B' | 'C' | null }
  | { kind: 'trades'; area: string; median: number; count: number; from: string; to: string }
  | { kind: 'unknown'; area: string; reason: 'no_estimate_no_trades' | 'too_few_trades' };

export type ExcludeCode = 'TYPE' | 'NO_AREA' | 'PRICE' | 'REG' | 'COMMUTE' | 'MUST';
export type RuleStatus = 'verified' | 'unverified';

export interface ExcludeReason {
  code: ExcludeCode;
  fact_ids: string[];
  detail: string;
  rule_id?: string;
  rule_status?: RuleStatus;
}

export type SecondaryKey = 'commute' | 'price_margin' | 'households' | 'newish';
export interface SortSpec {
  primary: 'met_desc';
  then: 'unmet_asc';
  secondary: SecondaryKey;
  last: 'name';
}

/**
 * A05-0 가격 묶음(D296): known_fit = 가격을 아는 평형대 중 하나 이상이 최대 매입가 구간 상한 이하 ·
 * unknown_only = 가격을 아는 평형대가 모두 상한 초과이거나 하나도 없음(가격을 모르는 평형대·평형 자료 없음만 남음) · no_budget = 확인된 돈 구간이 없어 가격을 견주지 않음.
 * 정렬은 묶음 안에서만(known_fit → unknown_only 순서). 빼지 않는다(자료가 없으면 빼지 않음).
 */
export type PriceGroup = 'known_fit' | 'unknown_only' | 'no_budget';
export const PRICE_GROUP_ORDER: readonly PriceGroup[] = ['known_fit', 'unknown_only', 'no_budget'];

export interface ListupItem {
  cx_id: string;
  url_id: string;
  name: string;
  bjd: string;
  dong_name: string;
  type: MasterRow['type'];
  /** 가격 판정을 통과한(또는 돈 구간이 없어 그대로 둔) 평형대 */
  fitAreas: string[];
  /** 가격 조건이 고른 평형대의 가격 기준(평형대를 모르면 null) */
  priceBasis: PriceBasis | null;
  /** range_overlap = 추정 범위가 구간 상한에 걸침 · known_areas_over_budget = 아는 평형은 모두 예산 초과, 남은 평형은 가격 자료 없음(A05-0) */
  priceNote?: 'range_overlap' | 'known_areas_over_budget';
  /** A05-0 가격 묶음 */
  priceGroup: PriceGroup;
  /** A05-0 가격을 모르는 대상 평형대(priceNote known_areas_over_budget일 때 — 화면 문장 "○○는 가격 자료가 없어요") */
  unknownAreas?: string[];
  /** 오피스텔 추정 신뢰도 최고 등급(officetel-estimates grade_cap — 계획서 N3 "등급 상한 B") */
  gradeCap?: 'B';
  conds: CondResult[];
  metCount: number;
  unmetCount: number;
  unknownCount: number;
  /** 필수 조건인데 자료가 없어 판정 못 한 것(빼지 않음) */
  mustUnknown: string[];
  /** 토지거래허가 규제가 이 단지에 걸리면 그 규제 자료의 확인 상태 */
  ruleStatus?: RuleStatus;
}

export interface ExcludedItem {
  cx_id: string;
  url_id: string;
  name: string;
  dong_name: string;
  type: MasterRow['type'];
  reasons: ExcludeReason[];
}

export interface RelaxSuggestion {
  id: string;
  /** 풀었을 때 남는 단지 수 */
  count: number;
  sentence: string;
}

export type SkipReason = 'no_threshold' | 'off_by_default' | 'no_profile_value';
export type IgnoreReason = 'unconfirmed' | 'empty' | 'no_condition';

export interface ListupResult {
  items: ListupItem[];
  excluded: ExcludedItem[];
  sortSpec: SortSpec;
  sortSentence: string;
  sortNote?: string;
  relax: RelaxSuggestion[];
  relaxNote?: string;
  skippedConditions: { id: ListupCondId; reason: SkipReason }[];
  usedProfile: { field: string; value: unknown }[];
  ignoredProfile: { field: string; reason: IgnoreReason }[];
  dataAsOf: Record<string, string>;
  counts: { total: number; items: number; excluded: number; knownFit: number; unknownOnly: number };
}

export interface ListupOpts {
  secondary?: SecondaryKey;
  /** 오늘(YYYY-MM-DD). 없으면 마스터 built_at — 엔진은 시계를 읽지 않는다 */
  today?: string;
  /** 기본 꺼짐 조건을 켬(조건 칩 — A05) */
  enable?: readonly ListupCondId[];
  /** A05-0 완화 제안을 셀 기준: all(남은 단지 전체, 기본) · known_fit(돈 구간이 있으면 '예산 안에서 맞는 단지'만 — 화면 묶음 1 기준) */
  relaxBasis?: 'all' | 'known_fit';
  /** A06-0 A-3 완화 제안 범위 — type이 있으면 그 유형(화면 탭)만 세고 매물 유형 더하기 제안은 빼며, relaxBasis보다 먼저 */
  relaxScope?: { basis: 'known_fit'; type?: 'apt' | 'officetel' };
}
