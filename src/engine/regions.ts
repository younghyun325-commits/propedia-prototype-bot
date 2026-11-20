/**
 * P8 C S12 지역 목록(법정동 단위). 순수 함수(React·fetch·Date 없음). P9에서 이상치 표시·커버리지·받는 보증금 모드를 더했다.
 *
 * 원칙: 점수·순위를 만들지 않는다. 여러 지표를 합친 값을 만들지 않는다. 지표는 각각 사실 값(중앙값·건수·변동률)이고,
 * 정렬은 사용자가 고른 기준 하나로만 한다. 계획·사업 고시는 근거로 세기만 하고 가격·정렬 값에 섞지 않는다.
 *
 * 동마다:
 *   1. 조건 맞는 단지×평형대 수
 *      - 실거주: 추정 중심 ≤ 최대 매입가(mid_basis), 하한 ≤ 최대 매입가(low_basis)
 *      - 전세·월세(P9 B-5): 필요한 내 돈 fundsNeeded(추정 중심, D) ≤ 보유 자산(mid_basis), 하한 기준도 같은 방식.
 *        D는 단지×평형대 행 단위 depositForRow. D가 없는 행은 세지 않고 no_deposit_data로 센다. 대출은 0(규칙 미확인).
 *      추정 없음 행은 세지 않고 no_estimate로 따로. 기준 금액이 없으면 조건 필터 없이(null).
 *   2. 고른 평형대 추정 중심의 중앙값과 행 수, 커버리지(행 수·추정 가능 행 수·비율, P9 A-6)
 *   3. 전세가율 중앙값 = 같은 키(단지×평형대) rent-compare 전세 중앙값 ÷ 추정 중심. 둘 다 있는 행만. flags(P9 A-2)
 *   4. 전월세 전환율 중앙값(단지 기준 행만, conv_scope 'complex'). flags
 *   5. 3년 변동률(index.json dong_change_3y, null 그대로)
 *   6. 필요 연 상승률: 동 중앙값을 매입가로 기회비용 엔진을 다시 부른다. 전세·월세 모드면 D = 동 보증금 중앙값,
 *      월세는 동 환산 월세(전세 중앙값·전환율)를 넣는다.
 *   7. 필요한 내 돈(전세·월세만): 동 중앙 시세 기준 fundsNeeded(중앙값, 동 보증금 중앙값)
 *   8. 계획·사업 고시: 이 동에만 붙은 applies 항목 수(tier_class별), 사업 수(단계별), 화면을 보는 날짜 기준 진행 중 기한 수.
 *
 * P10:
 *   - 전세가율·전세 보증금은 면적 보정값(rentAdjust.ts jeonseRatio·adjustedJeonse, ㎡당 시점 보정 중앙값 × 추정 대상 면적).
 *     area_mismatch는 보정 뒤에도 대상 면적과 10㎡ 넘게 다른 행만 센다.
 *   - 필요한 내 돈은 범위(하한·중심·상한, funding.ts fundsNeededRange). 조건 판정·정렬은 중심값.
 *   - 필요 연 상승률(6)은 그 동에서 조건을 만족한 단지×평형대의 추정 중심 중앙값(과 그 행들의 보증금 중앙값) 기준.
 *     조건 맞는 행이 0개면 'no_matches'(계산하지 않음). 동 중앙 시세는 따로 둔다.
 *   - 전세 3년 변동률(index.json jeonse.dong_change_3y, 과거 기록).
 *   - 오피스텔도 같은 함수로 계산한다(행 구조가 같다). 대출은 넣지 않는다(호출하는 쪽이 최대 매입가 = 보유 자산).
 *     아파트와 오피스텔 숫자는 합치지 않는다(assetRows·combinedRows는 행을 나란히 둘 뿐).
 *
 * P11 A-1(아파트·오피스텔 공통, 전세·월세 모드):
 *   - deposit_ratio = 받을 보증금(전세는 면적 보정값) ÷ 추정 중심. ≥ 1.0(경계 포함)이면 deposit_ge_estimate.
 *   - 이 행은 조건 맞음(중심·하한 기준)에 넣지 않고 matches.deposit_ge_estimate로 따로 센다. 동 필요한 내 돈·필요 상승률
 *     기준값에서도 뺀다. 단지 목록·함께 보기·빈 상태·정렬 대상에서도 빠지고 depositGeRows로만 따로 보인다.
 *   - 0.8 ≤ 비율 < 1.0은 목록에 두고 "보증금이 추정 시세의 n%예요"만 붙인다(판단 문구 없음).
 *
 * P17 B-4 교육 조건(x.education, 고른 항목이 있을 때만):
 *   - 가격·보증금 판정을 통과한 행 중 고른 교육 항목을 모두 만족(AND)한 행만 조건 맞음(중심·하한 기준 모두).
 *   - 하나라도 기준을 넘으면 education_excluded(항목별 수는 education_by_key, 한 행이 여러 항목에 셀 수 있음),
 *     위치·자료가 없어 모르는 행은 education_unknown으로 따로 센다(조건 맞음에 넣지 않음).
 *   - 고른 항목이 없으면 아무것도 바꾸지 않는다(기존 숫자 그대로).
 */
import type { Grade } from '../data/estimates';
import { deadlineState, type GosiFile, type GosiItem, type GosiProject } from '../data/gosi';
import type { RentCompareRow } from '../data/rentCompare';
import type { AssetType } from './areaBand';
import {
  depositForRow,
  depositRangeForRow,
  fundsNeeded,
  fundsNeededRange,
  type DepositBasis,
  type DepositMode,
  type Range3,
} from './funding';
import {
  adjustedJeonse,
  areaMismatchAfterAdjust,
  jeonseRatio,
  type JeonseBasis,
  type JeonseRatio,
} from './rentAdjust';
import { convertedRent } from './opportunity';
import {
  REBUILD_PATTERN,
  convRateFlags,
  depositRatio,
  isDepositGe,
  jeonseRatioFlags,
  rebuildNote,
  type FlagNote,
  type RegionFlag,
} from './regionFlags';
import { median } from './stats';
import { emptyEduCounts, judgeEducation, type EducationData, type EduVerdict } from './education';
import type { EduKey, EduPref } from '../config/education';
import { man } from './trace';
import type { Trace } from './types';

/** 추정 행(아파트 estimates·오피스텔 officetel-estimates 공통 필드). area_band는 유형별 구간 */
export interface EstimateRow {
  complex_id: string;
  area_band: string;
  target_area_m2: number;
  low_man: number | null;
  mid_man: number | null;
  high_man: number | null;
  grade: Grade | null;
  /** 비교 사례 수(근거 표시용, 계산에 쓰지 않음) */
  n_comps?: number;
}

/** 전월세 비교 행(아파트·오피스텔 공통) */
export type RentRow = Omit<RentCompareRow, 'area_band'> & { area_band: string };

/** 자료가 이보다 적으면 화면에서 흐리게 "자료 적음" */
export const REGION_LOW_N = 3;
/** 동마다 필요 상승률 차이가 이보다 작으면(0.01%p) "동마다 차이가 없어요" 안내 */
export const REQUIRED_G_FLAT_EPS = 0.0001;

export interface DongRef {
  bjd_code: string;
  dong_name: string;
}

export interface ComplexRef {
  complex_id: string;
  name: string;
  bjd_code: string;
}

/** 동 중앙값으로 다시 계산한 필요 연 상승률(호출하는 쪽이 loan·opportunity 엔진으로 계산해 넘긴다) */
export type RequiredGrowthResult =
  | { status: 'ok'; g: number | null; trace: Trace }
  | { status: 'pending'; ruleKeys: string[] }
  | { status: 'missing'; missing: string[] };

export interface RequiredGrowthArgs {
  priceMan: number;
  /** 전세·월세 모드의 받을 보증금(동 중앙값). 실거주면 undefined(S10 값 그대로) */
  depositMan?: number;
  /** 월세 모드의 월세(동 환산 월세). null이면 S10 입력값 */
  rentMonthlyMan?: number | null;
}

export type RequiredG =
  | {
      status: 'ok';
      value: number | null;
      trace: Trace;
      /** 전세·월세 모드에서 넣은 동 보증금·월세 */
      deposit_man?: number;
      rent_monthly_man?: number | null;
      rent_basis?: 'dong_converted' | 'user_input' | 'none';
      /** P10 A-4 기준: 조건 맞는 단지×평형대 추정 중심 중앙값과 그 행 수 */
      basis_price: number;
      basis_n: number;
    }
  | { status: 'no_matches' }
  | { status: 'over_max' }
  | { status: 'no_price' }
  | { status: 'no_funding' }
  | { status: 'no_deposit_data' }
  | { status: 'pending'; ruleKeys: string[] }
  | { status: 'missing'; missing: string[] };

export interface Metric {
  value: number | null;
  n: number;
}

export interface DongFunds {
  /** 동 중앙 시세 기준 필요한 내 돈(만 원, 중심) */
  value: number;
  /** P10 A-3 범위: 동 추정 하한 중앙값 − 동 보증금 상한 중앙값 ~ 동 추정 상한 중앙값 − 동 보증금 하한 중앙값(0에서 자름) */
  low: number;
  high: number;
  /** 차감한 보증금(동 중앙값 또는 직접 입력) */
  deposit_man: number;
  deposit_basis: DepositBasis;
  /** 보증금 중앙값에 쓴 행 수(직접 입력이면 0) */
  n: number;
  trace: Trace;
}

export interface RegionRow {
  bjd_code: string;
  dong_name: string;
  matches: {
    /** 실거주: 추정 중심 ≤ 최대 매입가 / 전세·월세: 필요한 내 돈(중심) ≤ 보유 자산. 기준 금액이 없으면 null */
    mid_basis: number | null;
    /** 범위 하한 기준. 기준 금액이 없으면 null */
    low_basis: number | null;
    /** 중심 기준 맞는 행의 등급별 수(기준 금액이 없으면 추정 있는 모든 행) */
    by_grade: Record<Grade, number>;
    /** 고른 평형대 행 중 추정 없음 */
    no_estimate: number;
    /** 고른 평형대 행 중 추정 있음 */
    estimated: number;
    /** 전세·월세 모드에서 보증금 자료가 없어 세지 않은 행 */
    no_deposit_data: number;
    /** P11 A-1 전세·월세 모드에서 받을 보증금 ≥ 추정 중심이라 조건 맞음에서 뺀 행(등급 조건은 같이 적용) */
    deposit_ge_estimate: number;
    /** P17 B-4 가격·보증금 조건은 맞지만 교육 조건을 넘지 못해 뺀 행(교육 조건이 없으면 0) */
    education_excluded: number;
    /** 항목별 빠진 수(한 행이 여러 항목에 셀 수 있다) */
    education_by_key: Record<EduKey, number>;
    /** 가격·보증금 조건은 맞지만 위치·자료가 없어 교육 판정을 못한 행 */
    education_unknown: number;
  };
  /** P9 A-6 그 동의 해당 평형대 행 수·추정 가능 행 수·비율 */
  coverage: { rows: number; estimated: number; ratio: number | null };
  median_price: Metric;
  jeonse_ratio: Metric;
  /** P10 A-2 전세가율에 쓴 행의 보정 방식 수와 근거(중앙값들) */
  jeonse_detail: {
    basis_counts: Record<JeonseBasis, number>;
    per_m2_median: number | null;
    jeonse_area_median: number | null;
    target_area_median: number | null;
    unadjusted_median_man: number | null;
    adjusted_median_man: number | null;
    area_gap_large_n: number;
  };
  conv_rate: Metric;
  change_3y: Metric;
  /** P10 A-5 전세 3년 변동률(전세 지수, 과거 기록). 그 동 전세 거래 150건 미만이면 null */
  jeonse_change_3y: Metric;
  /** P9 A-2 표시용 사유(값은 고치지 않는다) */
  flags: { jeonse_ratio: FlagNote[]; conv_rate: FlagNote[] };
  required_g: RequiredG;
  /** P9 B-5 전세·월세 모드에서만. 동 중앙값·보증금이 없으면 null */
  funds: DongFunds | null;
  gosi: {
    applies_by_class: { a: number; b: number; c: number };
    projects_by_stage: Record<string, number>;
    /** 화면을 보는 날짜 기준 진행 중(open) 기한 수 */
    open_deadlines: number;
    /** 이 동에만 붙은 항목·사업(강남구 전체·시 전체 제외) */
    item_keys: string[];
    project_keys: string[];
    /** 항목 + 사업 건수(정렬 기준 '계획·사업 고시 수'). 다른 지표와 합치지 않는다 */
    count: number;
    /** 재건축·정비 관련 사업·항목 수(전세가율 낮음 사유 한 줄에만 쓴다) */
    rebuild_count: number;
  };
  trace: Record<
    'matches' | 'median_price' | 'jeonse_ratio' | 'conv_rate' | 'change_3y' | 'jeonse_change_3y',
    Trace
  >;
}

export interface RegionsInput {
  dongs: readonly DongRef[];
  complexes: readonly ComplexRef[];
  estimates: readonly EstimateRow[];
  rents: readonly RentRow[];
  dongChange: readonly { bjd_code: string; change_pct: number | null; n: number }[];
  /** P10 A-5 동별 전세 3년 변동률(index.json jeonse) */
  jeonseDongChange?: readonly { bjd_code: string; change_pct: number | null; n: number }[];
  /** P10 B-6 주택 유형(기본 아파트). 오피스텔은 대출을 넣지 않는다(maxPriceMan = 보유 자산) */
  assetType?: AssetType;
  /** 지수 첫 달~기준월(근거 문구) */
  changeWindow: { from: string; to: string } | null;
  gosi: Pick<GosiFile, 'items' | 'projects' | 'by_bjd'> | null;
  band: string;
  /** S09 "고른 대출 포함" 최대 매입가. 없으면 조건 필터 없이(실거주) */
  maxPriceMan: number | null;
  /** 등급 A·B만 셈 */
  gradeABOnly: boolean;
  requiredGrowth: ((a: RequiredGrowthArgs) => RequiredGrowthResult) | null;
  /** P9 A-5 화면을 보는 날짜(YYYY-MM-DD). 기한 상태 계산 */
  today: string;
  /** P9 B-5 활용 방식(S10 opportunity.use). 없으면 실거주 */
  mode?: DepositMode;
  /** 전세·월세 모드 판정에 쓰는 보유 자산(S02, 만 원). 없으면 조건 필터 없이 */
  equityMan?: number | null;
  /** 취득 부대비용 비율. null이면 규칙 미확인(0으로 계산, excluded) */
  acqCostRate?: number | null;
  /** 월세 모드에서 사용자가 넣은 보증금(S10). 없으면 행 월세 보증금 중앙값 */
  wolseUserDepositMan?: number | null;
  /** 월세 모드에서 사용자가 넣은 월세(S10). 동 환산 월세가 없을 때만 쓴다 */
  wolseUserRentMan?: number | null;
  /** 공시가격 열 배치 확정 여부(커버리지 문구) */
  officialConfirmed?: boolean;
  /** P17 B-4 교육 조건(S01 고른 항목·기준 + 단지별 자료). 없거나 항목이 비면 판정하지 않는다 */
  education?: { prefs: readonly EduPref[]; data: EducationData } | null;
}

/** P17 B-4 교육 조건을 켰는지 */
export const educationOn = (x: Pick<RegionsInput, 'education'>): boolean =>
  !!x.education && x.education.prefs.length > 0;

/** 행 하나의 교육 판정(조건이 없으면 null) */
export function eduVerdictOf(
  x: Pick<RegionsInput, 'education'>,
  complexId: string,
): EduVerdict | null {
  if (!educationOn(x)) return null;
  const e = x.education!;
  return judgeEducation(e.data.byId.get(complexId), e.prefs, e.data);
}

const tr = (formula: string, assumptions: Trace['assumptions'] = []): Trace => ({
  formula,
  rules: [],
  assumptions,
  warnings: [],
});
const pct = (r: number) => `${(r * 100).toFixed(2)}%`;
const grades = (g: Grade | null, abOnly: boolean) => g !== null && (!abOnly || g !== 'C');
const keyOf = (r: { complex_id: string; area_band: string }) => `${r.complex_id}|${r.area_band}`;
const modeOf = (x: RegionsInput): DepositMode => x.mode ?? 'live';
export const isDepositMode = (m: DepositMode | undefined) => m === 'jeonse' || m === 'wolse';

/** 이 동에만 붙은 고시 항목(강남구 전체·시 전체 제외) */
export function dongItems(gosi: RegionsInput['gosi'], bjd: string): GosiItem[] {
  if (!gosi) return [];
  const keys = new Set(gosi.by_bjd[bjd]?.item_keys ?? []);
  return gosi.items.filter(
    (i) => keys.has(i.item_key) && i.tier === 'applies' && i.scope_basis !== 'sgg_all',
  );
}

export function dongProjects(gosi: RegionsInput['gosi'], bjd: string): GosiProject[] {
  if (!gosi) return [];
  const keys = new Set(gosi.by_bjd[bjd]?.project_keys ?? []);
  return gosi.projects.filter((p) => keys.has(p.project_key));
}

/** 표 위 한 줄: 강남구 전체·서울시 전체(그 밖 시·전국 포함)에 적용되는 applies 항목 */
export function areaWideItems(gosi: Pick<GosiFile, 'items'> | null): GosiItem[] {
  if (!gosi) return [];
  return gosi.items.filter(
    (i) => i.tier === 'applies' && (i.scope_basis === 'city_wide' || i.scope_basis === 'sgg_all'),
  );
}

/** 이 동의 재건축·정비 관련 사업·항목 수(사업 이름·유형, 항목 제목) */
export function rebuildCount(gosi: RegionsInput['gosi'], bjd: string): number {
  const p = dongProjects(gosi, bjd).filter(
    (x) => REBUILD_PATTERN.test(x.name) || REBUILD_PATTERN.test(x.project_type),
  ).length;
  const i = dongItems(gosi, bjd).filter((x) => REBUILD_PATTERN.test(x.title)).length;
  return p + i;
}

/** 단지×평형대 행의 보증금·필요한 내 돈(전세·월세 모드). D가 없으면 funds null */
export interface RowDeposit {
  /** 받을 보증금(전세는 면적 보정값) */
  deposit: number | null;
  deposit_basis: DepositBasis;
  /** P10 A-3 보증금 범위(전세: ㎡당 25·75% 분위 × 대상 면적) */
  deposit_range: Range3 | null;
  /** 필요한 내 돈 중심(조건 판정·정렬) */
  funds_mid: number | null;
  /** 추정 하한 − 보증금 중심(P9 '하한 기준' 판정) */
  funds_low: number | null;
  /** P10 A-3 필요한 내 돈 범위(하한 = 추정 하한 − 보증금 상한, 상한 = 추정 상한 − 보증금 하한, 0에서 자름) */
  funds_range: Range3 | null;
  /** P11 A-1 받을 보증금 ÷ 추정 중심(전세·월세 모드만, 실거주는 null) */
  deposit_ratio: number | null;
  /** P11 A-1 deposit_ratio ≥ 1.0 */
  deposit_ge: boolean;
}

export function rowDeposit(
  r: EstimateRow,
  rc: RentRow | undefined,
  x: Pick<RegionsInput, 'mode' | 'wolseUserDepositMan' | 'acqCostRate'>,
): RowDeposit {
  const mode = x.mode ?? 'live';
  const d = depositForRow(rc, mode, x.wolseUserDepositMan, r.target_area_m2);
  const none = {
    ...d,
    deposit_range: null,
    funds_mid: null,
    funds_low: null,
    funds_range: null,
    deposit_ratio: null,
    deposit_ge: false,
  };
  if (d.deposit === null || r.mid_man === null) return none;
  const ratio = mode === 'live' ? null : depositRatio(d.deposit, r.mid_man);
  const dr =
    mode === 'live'
      ? { low: 0, mid: 0, high: 0 }
      : (depositRangeForRow(rc, mode, x.wolseUserDepositMan, r.target_area_m2) ?? {
          low: d.deposit,
          mid: d.deposit,
          high: d.deposit,
        });
  const acq = x.acqCostRate ?? null;
  const f = (price: number) =>
    fundsNeeded({ price, acqCostRate: acq, depositReceived: d.deposit!, extraLoanMan: 0 }).value
      .fundsNeeded;
  const price = { low: r.low_man ?? r.mid_man, mid: r.mid_man, high: r.high_man ?? r.mid_man };
  return {
    ...d,
    deposit_range: dr,
    funds_mid: f(r.mid_man),
    funds_low: r.low_man === null ? null : f(r.low_man),
    funds_range: fundsNeededRange(price, dr, acq),
    deposit_ratio: ratio,
    deposit_ge: isDepositGe(ratio),
  };
}

export function computeRegions(x: RegionsInput): RegionRow[] {
  const dongOf = new Map(x.complexes.map((c) => [c.complex_id, c.bjd_code]));
  const rentOf = new Map(x.rents.map((r) => [keyOf(r), r]));
  const mode = modeOf(x);
  const dep = isDepositMode(mode);
  /** 판정 기준 금액: 실거주는 최대 매입가, 전세·월세는 보유 자산 */
  const limit = dep ? (x.equityMan ?? null) : x.maxPriceMan;
  const rows: RegionRow[] = x.dongs.map((d) => {
    const rows = x.estimates.filter(
      (r) => r.area_band === x.band && dongOf.get(r.complex_id) === d.bjd_code,
    );
    const est = rows.filter((r) => r.mid_man !== null && r.grade !== null);
    const deps = new Map(est.map((r) => [keyOf(r), rowDeposit(r, rentOf.get(keyOf(r)), x)]));
    const isGe = (r: EstimateRow) => dep && deps.get(keyOf(r))!.deposit_ge;
    const countedAll = est.filter((r) => grades(r.grade, x.gradeABOnly));
    /** P11 A-1 받을 보증금 ≥ 추정 중심인 행은 조건 맞음에서 빼고 따로 센다 */
    const geN = countedAll.filter(isGe).length;
    const counted = countedAll.filter((r) => !isGe(r));
    /** 동 보증금·필요한 내 돈 중앙값에 쓰는 행(deposit_ge 제외) */
    const estOk = est.filter((r) => !isGe(r));
    const noDeposit = dep ? counted.filter((r) => deps.get(keyOf(r))!.deposit === null).length : 0;
    let mid: EstimateRow[];
    let lowRows: EstimateRow[] | null;
    if (limit === null) {
      mid = dep ? counted.filter((r) => deps.get(keyOf(r))!.deposit !== null) : counted;
      lowRows = null;
    } else if (dep) {
      mid = counted.filter((r) => {
        const f = deps.get(keyOf(r))!.funds_mid;
        return f !== null && f <= limit;
      });
      lowRows = counted.filter((r) => {
        const f = deps.get(keyOf(r))!.funds_low;
        return f !== null && f <= limit;
      });
    } else {
      mid = counted.filter((r) => r.mid_man! <= limit);
      lowRows = counted.filter((r) => r.low_man! <= limit);
    }
    // P17 B-4 교육 조건: 가격·보증금 판정 다음 단계(AND). 조건이 없으면 그대로
    const eduByKey = emptyEduCounts();
    let eduExcluded = 0;
    let eduUnknown = 0;
    if (educationOn(x)) {
      const status = new Map<string, EduVerdict['status']>();
      for (const r of [...mid, ...(lowRows ?? [])]) {
        if (status.has(r.complex_id)) continue;
        status.set(r.complex_id, eduVerdictOf(x, r.complex_id)!.status);
      }
      for (const r of mid) {
        const v = eduVerdictOf(x, r.complex_id)!;
        if (v.status === 'fail') {
          eduExcluded++;
          for (const k of v.failed) eduByKey[k]++;
        } else if (v.status === 'unknown') eduUnknown++;
      }
      const pass = (r: EstimateRow) => status.get(r.complex_id) === 'pass';
      mid = mid.filter(pass);
      if (lowRows) lowRows = lowRows.filter(pass);
    }
    const low: number | null = lowRows === null ? null : lowRows.length;
    const by_grade: Record<Grade, number> = { A: 0, B: 0, C: 0 };
    for (const r of mid) by_grade[r.grade!]++;

    const mids = est.map((r) => r.mid_man!);
    const medPrice: Metric = { value: mids.length ? median(mids) : null, n: mids.length };

    let areaMismatchN = 0;
    let concentratedN = 0;
    const basis_counts: Record<JeonseBasis, number> = { per_m2: 0, median_fallback: 0, none: 0 };
    const jrs: JeonseRatio[] = [];
    const ratios = est.flatMap((r) => {
      const rc = rentOf.get(keyOf(r));
      const jr = jeonseRatio(r.mid_man, rc, r.target_area_m2);
      if (jr.value === null) return [];
      basis_counts[jr.basis]++;
      jrs.push(jr);
      if (areaMismatchAfterAdjust(rc, r.target_area_m2)) areaMismatchN++;
      if (rc!.flags.includes('concentrated')) concentratedN++;
      return [jr.value];
    });
    const medOrNull = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => x !== null);
      return v.length ? median(v) : null;
    };
    const jeonse_detail: RegionRow['jeonse_detail'] = {
      basis_counts,
      per_m2_median: medOrNull(jrs.map((j) => j.per_m2)),
      jeonse_area_median: medOrNull(jrs.map((j) => j.jeonse_area_m2)),
      target_area_median: medOrNull(jrs.map((j) => j.target_area_m2)),
      unadjusted_median_man: medOrNull(jrs.map((j) => j.unadjusted_man)),
      adjusted_median_man: medOrNull(jrs.map((j) => j.adjusted_man)),
      area_gap_large_n: jrs.filter((j) => j.warnings.includes('area_gap_large')).length,
    };
    const conv = x.rents
      .filter(
        (r) =>
          r.area_band === x.band &&
          r.conv_scope === 'complex' &&
          r.conv_rate !== null &&
          dongOf.get(r.complex_id) === d.bjd_code,
      )
      .map((r) => r.conv_rate!);
    const ch = x.dongChange.find((c) => c.bjd_code === d.bjd_code) ?? null;
    const jch = x.jeonseDongChange?.find((c) => c.bjd_code === d.bjd_code) ?? null;
    const jeonseMetric: Metric = {
      value: ratios.length ? median(ratios) : null,
      n: ratios.length,
    };
    const convMetric: Metric = { value: conv.length ? median(conv) : null, n: conv.length };
    const rebuild_count = rebuildCount(x.gosi, d.bjd_code);
    const jFlags = jeonseRatioFlags(
      jeonseMetric.value,
      jeonseMetric.n,
      areaMismatchN,
      concentratedN,
    ).map((f) => {
      const note = f.flag === 'jeonse_ratio_low' ? rebuildNote(rebuild_count) : null;
      return note ? { ...f, reason: `${f.reason} ${note}` } : f;
    });

    // 동 보증금 중앙값(전세·월세 모드)
    let funds: DongFunds | null = null;
    let dongDeposit: { value: number; basis: DepositBasis; n: number } | null = null;
    if (dep) {
      if (mode === 'wolse' && x.wolseUserDepositMan !== undefined && x.wolseUserDepositMan !== null)
        dongDeposit = { value: x.wolseUserDepositMan, basis: 'user_input', n: 0 };
      else {
        const ds = estOk.flatMap((r) => {
          const v = depositForRow(rentOf.get(keyOf(r)), mode, null, r.target_area_m2).deposit;
          return v === null ? [] : [v];
        });
        if (ds.length)
          dongDeposit = {
            value: median(ds),
            basis: mode === 'jeonse' ? 'row_jeonse' : 'row_wolse',
            n: ds.length,
          };
      }
      const okMids = estOk.map((r) => r.mid_man!);
      const fundsPrice = okMids.length ? median(okMids) : null;
      if (dongDeposit && fundsPrice !== null) {
        const f = fundsNeeded({
          price: fundsPrice,
          acqCostRate: x.acqCostRate ?? null,
          depositReceived: dongDeposit.value,
          extraLoanMan: 0,
        });
        // 범위: 동 추정 하한·상한 중앙값, 동 보증금 상한·하한 중앙값
        const drs = estOk.flatMap((r) => {
          const v = deps.get(keyOf(r))?.deposit_range ?? null;
          return v ? [v] : [];
        });
        const dLow =
          dongDeposit.basis === 'user_input' || !drs.length
            ? dongDeposit.value
            : median(drs.map((v) => v.low));
        const dHigh =
          dongDeposit.basis === 'user_input' || !drs.length
            ? dongDeposit.value
            : median(drs.map((v) => v.high));
        const pr = fundsNeededRange(
          {
            low: median(estOk.map((r) => r.low_man ?? r.mid_man!)),
            mid: fundsPrice,
            high: median(estOk.map((r) => r.high_man ?? r.mid_man!)),
          },
          {
            low: Math.min(dLow, dongDeposit.value),
            mid: dongDeposit.value,
            high: Math.max(dHigh, dongDeposit.value),
          },
          x.acqCostRate ?? null,
        );
        funds = {
          value: f.value.fundsNeeded,
          low: Math.min(pr.low, f.value.fundsNeeded),
          high: Math.max(pr.high, f.value.fundsNeeded),
          deposit_man: dongDeposit.value,
          deposit_basis: dongDeposit.basis,
          n: dongDeposit.n,
          trace: {
            ...f.trace,
            formula: `동 추정 중심 중앙값 기준: ${f.trace.formula}`,
            assumptions: [
              ...f.trace.assumptions,
              ...(est.length !== estOk.length
                ? [
                    {
                      key: 'deposit_ge_estimate',
                      label: '뺀 행',
                      value: `받을 보증금이 추정 시세 이상인 단지×평형대 ${est.length - estOk.length}개는 중앙값에서 뺐어요`,
                    },
                  ]
                : []),
              {
                key: 'deposit',
                label: '받을 보증금',
                value:
                  dongDeposit.basis === 'user_input'
                    ? '직접 입력한 월세 보증금'
                    : `단지×평형대 ${dongDeposit.n}개 ${mode === 'jeonse' ? '신규 전세' : '신규 월세 보증금'} 중앙값의 동 중앙값`,
              },
              { key: 'loan', label: '대출', value: '0(전세·월세를 놓은 상태의 대출 조건 확인 전)' },
            ],
          },
        };
      }
    }

    // P10 A-4 필요 상승률 기준: 이 동에서 조건을 만족한 단지×평형대(mid)의 추정 중심 중앙값, 보증금도 그 행들의 중앙값
    const basisPrice = mid.length ? median(mid.map((r) => r.mid_man!)) : null;
    const basisDeps = mid.flatMap((r) => {
      const v = deps.get(keyOf(r))?.deposit;
      return v === null || v === undefined ? [] : [v];
    });
    const basisDeposit =
      mode === 'wolse' && x.wolseUserDepositMan !== undefined && x.wolseUserDepositMan !== null
        ? x.wolseUserDepositMan
        : basisDeps.length
          ? median(basisDeps)
          : null;
    let required_g: RequiredG;
    if (medPrice.value === null) required_g = { status: 'no_price' };
    else if (!x.requiredGrowth || limit === null) required_g = { status: 'no_funding' };
    else if (basisPrice === null) required_g = { status: 'no_matches' };
    else if (dep && basisDeposit === null) required_g = { status: 'no_deposit_data' };
    else if (!dep && basisPrice > limit) required_g = { status: 'over_max' };
    else if (
      dep &&
      fundsNeeded({
        price: basisPrice,
        acqCostRate: x.acqCostRate ?? null,
        depositReceived: basisDeposit!,
        extraLoanMan: 0,
      }).value.fundsNeeded > limit
    )
      required_g = { status: 'over_max' };
    else {
      let rent: number | null = null;
      let rent_basis: 'dong_converted' | 'user_input' | 'none' = 'none';
      if (mode === 'wolse') {
        const js = mid.flatMap((r) => {
          const v = adjustedJeonse(rentOf.get(keyOf(r)), r.target_area_m2).value_man;
          return v ? [v] : [];
        });
        if (js.length && convMetric.value !== null) {
          rent = convertedRent(median(js), basisDeposit!, convMetric.value);
          rent_basis = 'dong_converted';
        } else if (x.wolseUserRentMan !== undefined && x.wolseUserRentMan !== null) {
          rent = x.wolseUserRentMan;
          rent_basis = 'user_input';
        }
      }
      const r = x.requiredGrowth(
        dep
          ? { priceMan: basisPrice, depositMan: basisDeposit!, rentMonthlyMan: rent }
          : { priceMan: basisPrice },
      );
      const basisNote = {
        key: 'basis',
        label: '기준',
        value: `${REQUIRED_G_BASIS_TEXT} ${mid.length}개의 추정 중심 중앙값 ${man(basisPrice)}${dep ? ` · 받을 보증금 중앙값 ${man(basisDeposit!)}` : ''} (동 중앙 시세 ${man(medPrice.value)}와 따로 계산)`,
      };
      required_g =
        r.status === 'ok'
          ? {
              status: 'ok',
              value: r.g,
              trace: { ...r.trace, assumptions: [basisNote, ...r.trace.assumptions] },
              basis_price: basisPrice,
              basis_n: mid.length,
              ...(dep
                ? {
                    deposit_man: basisDeposit!,
                    rent_monthly_man: mode === 'wolse' ? rent : null,
                    rent_basis: mode === 'wolse' ? rent_basis : 'none',
                  }
                : {}),
            }
          : r;
    }

    const items = dongItems(x.gosi, d.bjd_code);
    const projects = dongProjects(x.gosi, d.bjd_code);
    const applies_by_class = { a: 0, b: 0, c: 0 };
    for (const i of items) if (i.tier_class) applies_by_class[i.tier_class]++;
    const projects_by_stage: Record<string, number> = {};
    for (const p of projects) {
      const k = p.stage_label ?? p.sub_stage_code;
      projects_by_stage[k] = (projects_by_stage[k] ?? 0) + 1;
    }

    const bandNote = { key: 'band', label: '평형대(전용면적 기준)', value: x.band };
    const limitLabel = dep ? '보유 자산' : '최대 매입가';
    return {
      bjd_code: d.bjd_code,
      dong_name: d.dong_name,
      matches: {
        mid_basis: limit === null ? null : mid.length,
        low_basis: low,
        by_grade,
        no_estimate: rows.length - est.length,
        estimated: est.length,
        no_deposit_data: noDeposit,
        deposit_ge_estimate: geN,
        education_excluded: eduExcluded,
        education_by_key: eduByKey,
        education_unknown: eduUnknown,
      },
      coverage: {
        rows: rows.length,
        estimated: est.length,
        ratio: rows.length ? est.length / rows.length : null,
      },
      median_price: medPrice,
      jeonse_ratio: jeonseMetric,
      jeonse_detail,
      conv_rate: convMetric,
      change_3y: { value: ch?.change_pct ?? null, n: ch?.n ?? 0 },
      jeonse_change_3y: { value: jch?.change_pct ?? null, n: jch?.n ?? 0 },
      flags: { jeonse_ratio: jFlags, conv_rate: convRateFlags(convMetric.value, convMetric.n) },
      required_g,
      funds,
      gosi: {
        applies_by_class,
        projects_by_stage,
        open_deadlines: projects
          .flatMap((p) => p.deadlines)
          .filter((dl) => deadlineState(dl, x.today) === 'open').length,
        item_keys: items.map((i) => i.item_key),
        project_keys: projects.map((p) => p.project_key),
        count: items.length + projects.length,
        rebuild_count,
      },
      trace: {
        matches: tr(
          limit === null
            ? `${limitLabel}이 없어 조건 필터 없이 추정 있는 행 ${mid.length}개`
            : dep
              ? `필요한 내 돈(추정 중심 − 받을 보증금) ≤ ${limitLabel} ${man(limit)}인 단지×평형대 ${mid.length}개 (범위 하한 기준 ${low}개)`
              : `추정 중심 ≤ ${man(limit)}인 단지×평형대 ${mid.length}개 (범위 하한 ≤ ${man(limit)}이면 ${low}개)`,
          [
            bandNote,
            { key: 'grades', label: '센 등급', value: x.gradeABOnly ? 'A·B만' : 'A·B·C' },
            ...(educationOn(x)
              ? [
                  {
                    key: 'education',
                    label: '교육 조건(모두 만족, 직선거리)',
                    value: `빠짐 ${eduExcluded}개 · 위치·자료 없음 ${eduUnknown}개(세지 않음)`,
                  },
                ]
              : []),
            {
              key: 'no_estimate',
              label: '추정 없음(세지 않음)',
              value: `${rows.length - est.length}개`,
            },
            ...(dep
              ? [
                  {
                    key: 'no_deposit_data',
                    label: '보증금 자료 없음(세지 않음)',
                    value: `${noDeposit}개`,
                  },
                  {
                    key: 'deposit_ge_estimate',
                    label: '받을 보증금 ≥ 추정 시세(따로 셈)',
                    value: `${geN}개`,
                  },
                  {
                    key: 'loan',
                    label: '대출',
                    value: '0(전세·월세를 놓은 상태의 대출 조건 확인 전)',
                  },
                ]
              : []),
          ],
        ),
        median_price: tr(
          medPrice.value === null
            ? '이 평형대 추정 행이 없어요'
            : `추정 중심 ${mids.length}개의 중앙값 = ${man(medPrice.value)}`,
          [bandNote],
        ),
        jeonse_ratio: tr(
          ratios.length
            ? `단지×평형대마다 면적 보정 전세(시점 보정 ㎡당 중앙값 × 추정 대상 면적) ÷ 추정 중심, ${ratios.length}개의 중앙값 = ${pct(median(ratios))}`
            : '전세 자료와 추정 중심이 함께 있는 행이 없어요',
          [
            bandNote,
            {
              key: 'jeonse_basis',
              label: '보정',
              value: `면적 보정 ${basis_counts.per_m2}개 · 보정 전(면적 자료 없음) ${basis_counts.median_fallback}개`,
            },
            ...(jeonse_detail.per_m2_median !== null
              ? [
                  {
                    key: 'per_m2',
                    label: '전세 ㎡당 중앙값(행 중앙값)',
                    value: `${man(Math.round(jeonse_detail.per_m2_median))}/㎡`,
                  },
                ]
              : []),
            ...(jeonse_detail.jeonse_area_median !== null
              ? [
                  {
                    key: 'jeonse_area',
                    label: '전세 거래 면적 중앙값',
                    value: `${jeonse_detail.jeonse_area_median.toFixed(1)}㎡`,
                  },
                ]
              : []),
            ...(jeonse_detail.target_area_median !== null
              ? [
                  {
                    key: 'target_area',
                    label: '추정 대상 면적',
                    value: `${jeonse_detail.target_area_median.toFixed(1)}㎡`,
                  },
                ]
              : []),
            ...(jeonse_detail.unadjusted_median_man !== null &&
            jeonse_detail.adjusted_median_man !== null
              ? [
                  {
                    key: 'before_after',
                    label: '전세 보증금 보정 전 → 후(행 중앙값)',
                    value: `${man(Math.round(jeonse_detail.unadjusted_median_man))} → ${man(Math.round(jeonse_detail.adjusted_median_man))}`,
                  },
                ]
              : []),
          ],
        ),
        conv_rate: tr(
          conv.length
            ? `단지 기준 전월세 전환율 ${conv.length}개의 중앙값 = ${pct(median(conv))}`
            : '단지 기준 전환율이 있는 행이 없어요(동으로 넓힌 값은 쓰지 않음)',
          [bandNote],
        ),
        change_3y: tr(
          ch?.change_pct === null || !ch
            ? '이 동 거래가 적어 시점 지수 변동률을 계산하지 않았어요'
            : `동 시점 지수 ${x.changeWindow ? `${x.changeWindow.from} → ${x.changeWindow.to}` : ''} 변동률 ${ch.change_pct.toFixed(1)}% (거래 ${ch.n}건)`,
          [{ key: 'past', label: '성격', value: '과거 기록(앞으로의 변동을 뜻하지 않음)' }],
        ),
        jeonse_change_3y: tr(
          jch?.change_pct === null || !jch
            ? JEONSE_CHANGE_NULL_TEXT
            : `동 전세 지수(신규 전세, 셀 고정효과 + 월 효과) ${x.changeWindow ? `${x.changeWindow.from} → ${x.changeWindow.to}` : ''} 변동률 ${jch.change_pct.toFixed(1)}% (전세 거래 ${jch.n}건)`,
          [{ key: 'past', label: '성격', value: '과거 기록(앞으로의 변동을 뜻하지 않음)' }],
        ),
      },
    };
  });
  return rows;
}

// ── 표 위 안내 ─────────────────────────────────────────────

/** P9 A-6 강남구 전체 커버리지(고른 평형대). 행 = 단지×평형대(= 그 평형대가 있는 단지) */
export function totalCoverage(rows: readonly RegionRow[]): {
  rows: number;
  estimated: number;
  ratio: number | null;
} {
  const n = rows.reduce((a, r) => a + r.coverage.rows, 0);
  const e = rows.reduce((a, r) => a + r.coverage.estimated, 0);
  return { rows: n, estimated: e, ratio: n ? e / n : null };
}

export function coverageLine(rows: readonly RegionRow[], officialConfirmed: boolean): string {
  const c = totalCoverage(rows);
  const p = c.ratio === null ? '—' : `${Math.round(c.ratio * 100)}%`;
  return `지금 보는 평형대에서 강남구 단지 ${c.rows}곳 중 ${c.estimated}곳(${p})의 추정 시세가 있어요.${officialConfirmed ? '' : ' 공시가격이 확정되면 늘어나요.'}`;
}

/** 동별 '추정 없음' 사유(지금 추정 방법 기준) */
export function noEstimateReason(officialConfirmed: boolean): string {
  return officialConfirmed
    ? '같은 단지·평형대 거래 3건 미만'
    : '같은 단지·평형대 거래 3건 미만 + 공시가격 미확정';
}

/**
 * P9 A-4 모든 동의 필요 상승률 차이가 0.01%p 미만이면 표 위 한 줄. 계산된 동이 2개 미만이거나 차이가 있으면 null
 */
export function requiredGFlatNote(
  rows: readonly RegionRow[],
  mode: DepositMode,
  hasLoan: boolean,
): string | null {
  const gs = rows.flatMap((r) =>
    r.required_g.status === 'ok' && r.required_g.value !== null ? [r.required_g.value] : [],
  );
  if (gs.length < 2) return null;
  if (Math.max(...gs) - Math.min(...gs) >= REQUIRED_G_FLAT_EPS) return null;
  if (mode === 'live')
    return hasLoan
      ? '지금 조건(실거주)에서는 집값과 상관없이 필요 상승률이 거의 같아져서 동마다 차이가 없어요. 전세나 월세로 바꾸면 동마다 달라져요.'
      : '지금 조건(대출 없음·실거주)에서는 집값과 상관없이 비교 기준 수익률과 같아져서 동마다 차이가 없어요. 전세나 월세로 바꾸면 동마다 달라져요.';
  return `지금 조건(${mode === 'jeonse' ? '전세' : '월세'})에서는 동마다 필요 상승률 차이가 0.01%p 미만이에요.`;
}

export const REQUIRED_G_HEAD_NOTE = '활용 방식과 대출에 따라 동마다 달라져요.';
/** P10 A-4 열 머리·근거 */
export const REQUIRED_G_BASIS_TEXT = '조건을 만족한 단지들의 중앙 시세 기준';
export const NO_MATCHES_TEXT = '가격·교육 조건 맞는 단지 없음';
/** P10 A-5 */
export const JEONSE_CHANGE_NULL_TEXT = '거래가 적어 계산하지 않았어요';

// ── 정렬·필터 ─────────────────────────────────────────────────

export const REGION_SORT_KEYS = [
  'matches',
  'median_price',
  'jeonse_ratio',
  'change_3y',
  'gosi',
  'name',
  'funds_needed',
] as const;
export type RegionSortKey = (typeof REGION_SORT_KEYS)[number];
export type SortDir = 'asc' | 'desc';

export const REGION_SORT_LABEL: Record<RegionSortKey, string> = {
  matches: '가격·교육 조건 맞음(추정 중심)',
  median_price: '추정 시세 중앙값',
  jeonse_ratio: '전세가율',
  change_3y: '3년 변동률',
  gosi: '계획·사업 고시 수',
  name: '동 이름',
  funds_needed: '필요한 내 돈(중심값 기준)',
};

/** 정렬 기준의 기본 방향(동 이름·필요한 내 돈은 오름차순) */
export function defaultSortDir(key: RegionSortKey): SortDir {
  return key === 'name' || key === 'funds_needed' ? 'asc' : 'desc';
}

/** 정렬 기준 하나의 값. 값이 없으면 null(방향과 상관없이 맨 뒤) */
function sortValue(r: RegionRow, key: RegionSortKey): number | string | null {
  switch (key) {
    case 'matches':
      return r.matches.mid_basis ?? r.matches.estimated;
    case 'median_price':
      return r.median_price.value;
    case 'jeonse_ratio':
      return r.jeonse_ratio.value;
    case 'change_3y':
      return r.change_3y.value;
    case 'gosi':
      return r.gosi.count;
    case 'name':
      return r.dong_name;
    case 'funds_needed':
      return r.funds?.value ?? null;
  }
}

export function sortRegions(
  rows: readonly RegionRow[],
  key: RegionSortKey,
  dir: SortDir,
): RegionRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    if (va === null && vb !== null) return 1;
    if (vb === null && va !== null) return -1;
    if (va !== null && vb !== null && va !== vb)
      return (
        (typeof va === 'string' ? va.localeCompare(vb as string, 'ko') : va - (vb as number)) * sign
      );
    return a.dong_name.localeCompare(b.dong_name, 'ko');
  });
}

export interface RegionFilters {
  /** 계획·사업 고시가 있는 동만 */
  gosiOnly: boolean;
  /** 조건 맞는 단지가 있는 동만(기준 금액이 없으면 적용하지 않음) */
  matchesOnly: boolean;
}

export function filterRegions(rows: readonly RegionRow[], f: RegionFilters): RegionRow[] {
  return rows.filter(
    (r) =>
      (!f.gosiOnly || r.gosi.count > 0) &&
      (!f.matchesOnly || r.matches.mid_basis === null || r.matches.mid_basis > 0),
  );
}

// ── 단지 목록(행 펼침·빈 상태) ────────────────────────────────

export interface ComplexMatch {
  complex_id: string;
  name: string;
  bjd_code: string;
  row: EstimateRow;
  jeonse_ratio: number | null;
  /** 실거주: mid − 최대 매입가 / 전세·월세: 필요한 내 돈 − 보유 자산(빈 상태 차액). 기준 금액이 없으면 null */
  over_by: number | null;
  /** 전세·월세 모드: 받을 보증금(행 전세 중앙값·월세 보증금 중앙값·직접 입력) */
  deposit_man: number | null;
  deposit_basis: DepositBasis;
  /** 전세·월세 모드: 필요한 내 돈(추정 중심 기준) */
  funds_needed: number | null;
  /** P10 A-3 필요한 내 돈 범위 */
  funds_range: Range3 | null;
  /** 범위 상한이 보유 자산(또는 최대 매입가)을 넘는지 */
  over_high: boolean;
  /** P10 A-2 전세가율 근거(보정 방식·면적) */
  jeonse: JeonseRatio;
  asset_type: AssetType;
  /** 행 flags(rent-compare + 전세가율 낮음·높음 + P11 deposit_ge_estimate) */
  flags: RegionFlag[];
  /** P11 A-1 받을 보증금 ÷ 추정 중심(전세·월세 모드만) */
  deposit_ratio: number | null;
  /** P17 B-4 교육 판정(교육 조건이 없으면 null) */
  education: EduVerdict | null;
}

function toMatch(
  r: EstimateRow,
  c: ComplexRef,
  rentOf: Map<string, RentRow>,
  x: RegionsInput,
): ComplexMatch {
  const rc = rentOf.get(keyOf(r));
  const jr = jeonseRatio(r.mid_man, rc, r.target_area_m2);
  const ratio = jr.value;
  const dep = isDepositMode(x.mode);
  const d = rowDeposit(r, rc, x);
  const limit = dep ? (x.equityMan ?? null) : x.maxPriceMan;
  // deposit_ge_estimate는 build:rents(전세 기준) 값 대신 지금 활용 방식의 보증금으로 다시 판정한다
  const flags: RegionFlag[] = [...(rc?.flags ?? [])].filter(
    (f) => f !== 'area_mismatch' && f !== 'deposit_ge_estimate',
  );
  if (areaMismatchAfterAdjust(rc, r.target_area_m2)) flags.push('area_mismatch');
  for (const f of jeonseRatioFlags(ratio, REGION_LOW_N))
    if (f.flag === 'jeonse_ratio_low' || f.flag === 'jeonse_ratio_high') flags.push(f.flag);
  if (dep && d.deposit_ge) flags.push('deposit_ge_estimate');
  const basis = dep ? d.funds_mid : r.mid_man;
  const range = d.funds_range;
  return {
    complex_id: r.complex_id,
    name: c.name,
    bjd_code: c.bjd_code,
    row: r,
    jeonse_ratio: ratio,
    over_by: limit === null || basis === null ? null : basis - limit,
    deposit_man: dep ? d.deposit : null,
    deposit_basis: dep ? d.deposit_basis : 'none',
    funds_needed: dep ? d.funds_mid : null,
    funds_range: range,
    over_high:
      limit !== null &&
      (dep ? range !== null && range.high > limit : r.high_man !== null && r.high_man > limit),
    jeonse: jr,
    asset_type: x.assetType ?? 'apartment',
    flags,
    deposit_ratio: dep ? d.deposit_ratio : null,
    education: eduVerdictOf(x, r.complex_id),
  };
}

const isGeMatch = (m: ComplexMatch) => m.flags.includes('deposit_ge_estimate');
/** 교육 조건이 없거나 모두 만족 */
const eduPass = (m: Pick<ComplexMatch, 'education'>) =>
  !m.education || m.education.status === 'pass';

/**
 * 이 동의 조건 맞는 단지. 실거주: 중심 ≤ 최대 매입가(없으면 추정 있는 모두), 추정 시세 낮은 순.
 * 전세·월세: 필요한 내 돈 ≤ 보유 자산(없으면 보증금 자료 있는 모두), 필요한 내 돈 적은 순.
 */
export function dongComplexes(x: RegionsInput, bjd: string): ComplexMatch[] {
  const cx = new Map(x.complexes.map((c) => [c.complex_id, c]));
  const rentOf = new Map(x.rents.map((r) => [keyOf(r), r]));
  const dep = isDepositMode(x.mode);
  const list = x.estimates
    .filter((r) => {
      const c = cx.get(r.complex_id);
      return (
        c?.bjd_code === bjd &&
        r.area_band === x.band &&
        r.mid_man !== null &&
        grades(r.grade, x.gradeABOnly)
      );
    })
    .map((r) => toMatch(r, cx.get(r.complex_id)!, rentOf, x));
  if (dep) {
    const lim = x.equityMan ?? null;
    return list
      .filter(
        (m) =>
          !isGeMatch(m) &&
          eduPass(m) &&
          m.funds_needed !== null &&
          (lim === null || m.funds_needed <= lim),
      )
      .sort((a, b) => a.funds_needed! - b.funds_needed! || a.name.localeCompare(b.name, 'ko'));
  }
  return list
    .filter((m) => eduPass(m) && (x.maxPriceMan === null || m.row.mid_man! <= x.maxPriceMan))
    .sort((a, b) => a.row.mid_man! - b.row.mid_man! || a.name.localeCompare(b.name, 'ko'));
}

/**
 * P17 B-4 이 동에서 가격·보증금 조건은 맞지만 교육 조건으로 빠졌거나(fail) 판정 못한(unknown) 단지. 교육 조건이 없으면 빈 목록.
 */
export function dongEducationExcluded(x: RegionsInput, bjd: string): ComplexMatch[] {
  if (!educationOn(x)) return [];
  const off = { ...x, education: null };
  return dongComplexes(off, bjd)
    .map((m) => ({ ...m, education: eduVerdictOf(x, m.complex_id) }))
    .filter((m) => m.education !== null && m.education.status !== 'pass');
}

/**
 * 빈 상태. 실거주: 고른 평형대에서 추정 중심이 낮은 단지 n곳과 최대 매입가와의 차액.
 * 전세·월세: 필요한 내 돈이 적은 단지 n곳과 보유 자산과의 차액(보증금 자료 없는 행 제외).
 */
export function lowestComplexes(x: RegionsInput, n = 5): ComplexMatch[] {
  const cx = new Map(x.complexes.map((c) => [c.complex_id, c]));
  const rentOf = new Map(x.rents.map((r) => [keyOf(r), r]));
  const base = x.estimates
    .filter((r) => r.area_band === x.band && r.mid_man !== null && cx.has(r.complex_id))
    .filter((r) => grades(r.grade, x.gradeABOnly));
  if (isDepositMode(x.mode))
    return base
      .map((r) => toMatch(r, cx.get(r.complex_id)!, rentOf, x))
      .filter((m) => !isGeMatch(m) && m.funds_needed !== null)
      .sort((a, b) => a.funds_needed! - b.funds_needed! || a.complex_id.localeCompare(b.complex_id))
      .slice(0, n);
  return base
    .sort((a, b) => a.mid_man! - b.mid_man! || a.complex_id.localeCompare(b.complex_id))
    .slice(0, n)
    .map((r) => toMatch(r, cx.get(r.complex_id)!, rentOf, x));
}

/** 어느 동에도 조건 맞는 단지가 없는지(기준 금액이 있을 때만) */
export function noMatchesAnywhere(rows: readonly RegionRow[]): boolean {
  return rows.length > 0 && rows.every((r) => r.matches.mid_basis === 0);
}

// ── P10 B-6 유형별 단지×평형대 행·함께 보기 ─────────────────────

export interface AssetRowItem extends ComplexMatch {
  dong_name: string;
  /** 조건 맞음(실거주: 중심 ≤ 최대 매입가, 전세·월세: 필요한 내 돈 중심 ≤ 보유 자산). 기준 금액이 없으면 null */
  matches: boolean | null;
  /** 정렬용 필요한 내 돈 중심(실거주는 보증금 0). deposit_ge 행은 null(정렬 대상 아님) */
  funds_sort: number | null;
  /** P11 A-1 받을 보증금 ≥ 추정 중심 */
  deposit_ge: boolean;
}

/** 고른 구간의 추정 있는 단지×평형대 모두(동 구분 없이). 등급 A·B만 셈은 그대로 따른다 */
export function assetRows(x: RegionsInput): AssetRowItem[] {
  const cx = new Map(x.complexes.map((c) => [c.complex_id, c]));
  const dn = new Map(x.dongs.map((d) => [d.bjd_code, d.dong_name]));
  const rentOf = new Map(x.rents.map((r) => [keyOf(r), r]));
  const dep = isDepositMode(x.mode);
  const limit = dep ? (x.equityMan ?? null) : x.maxPriceMan;
  return x.estimates
    .filter(
      (r) =>
        r.area_band === x.band &&
        r.mid_man !== null &&
        cx.has(r.complex_id) &&
        grades(r.grade, x.gradeABOnly),
    )
    .map((r) => {
      const c = cx.get(r.complex_id)!;
      const m = toMatch(r, c, rentOf, x);
      const funds = rowDeposit(r, rentOf.get(keyOf(r)), x).funds_mid;
      const basis = dep ? m.funds_needed : r.mid_man;
      const ge = isGeMatch(m);
      const eduOk = eduPass(m);
      return {
        ...m,
        dong_name: dn.get(c.bjd_code) ?? '',
        matches: ge
          ? false
          : limit === null
            ? m.education && m.education.status === 'fail'
              ? false
              : null
            : basis !== null && basis <= limit && eduOk,
        funds_sort: ge ? null : funds,
        deposit_ge: ge,
      };
    });
}

export const COMBINED_ROW_LIMIT = 200;

export interface CombinedFilters {
  types: readonly AssetType[];
  /** null이면 모든 등급 */
  grade: Grade | null;
  /** null이면 모든 동 */
  bjd: string | null;
  /** 조건 맞는 행만 */
  matchesOnly: boolean;
}

export interface CombinedResult {
  rows: AssetRowItem[];
  /** 유형별 행 수와 조건 맞는 행 수(유형끼리 더한 값은 만들지 않는다) */
  subtotals: Record<AssetType, { rows: number; matches: number | null }>;
  /** 200행으로 자르기 전 행 수(유형별) */
  before_cap: Record<AssetType, number>;
  /** P11 A-1 받을 보증금 ≥ 추정 시세인 행(표에 섞지 않고 따로 보인다). 유형별 수도 따로 */
  deposit_ge: AssetRowItem[];
  deposit_ge_by_type: Record<AssetType, number>;
}

/**
 * 함께 보기: 아파트·오피스텔 단지×평형대 행을 나란히(동 단위 중앙값을 만들지 않는다). 기본 정렬은 필요한 내 돈 적은 순(중심값),
 * 최대 200행. 아파트와 오피스텔 숫자를 더한 값은 만들지 않는다.
 */
export function combinedRows(
  parts: Partial<Record<AssetType, RegionsInput>>,
  f: CombinedFilters,
  limit = COMBINED_ROW_LIMIT,
): CombinedResult {
  const subtotals = {} as CombinedResult['subtotals'];
  const before_cap = { apartment: 0, officetel: 0 } as Record<AssetType, number>;
  const geByType = { apartment: 0, officetel: 0 } as Record<AssetType, number>;
  let all: AssetRowItem[] = [];
  let ge: AssetRowItem[] = [];
  for (const t of ['apartment', 'officetel'] as const) {
    const x = parts[t];
    if (!x || !f.types.includes(t)) {
      subtotals[t] = { rows: 0, matches: null };
      continue;
    }
    const filtered = assetRows({ ...x, assetType: t }).filter(
      (r) =>
        (f.grade === null || r.row.grade === f.grade) && (f.bjd === null || r.bjd_code === f.bjd),
    );
    const geList = filtered.filter((r) => r.deposit_ge);
    geByType[t] = geList.length;
    ge = ge.concat(geList);
    const list = filtered.filter((r) => !r.deposit_ge && (!f.matchesOnly || r.matches !== false));
    const known = list.filter((r) => r.matches !== null);
    subtotals[t] = {
      rows: list.length,
      matches: known.length ? list.filter((r) => r.matches).length : null,
    };
    before_cap[t] = list.length;
    all = all.concat(list);
  }
  all.sort((a, b) => {
    const va = a.funds_sort;
    const vb = b.funds_sort;
    if (va === null && vb !== null) return 1;
    if (vb === null && va !== null) return -1;
    if (va !== null && vb !== null && va !== vb) return va - vb;
    return a.name.localeCompare(b.name, 'ko');
  });
  ge.sort(byDongThenName);
  return {
    rows: all.slice(0, limit),
    subtotals,
    before_cap,
    deposit_ge: ge,
    deposit_ge_by_type: geByType,
  };
}

/** 사실 정렬(동 이름 → 단지 이름 → 평형대). 순위가 아니다 */
function byDongThenName(
  a: Pick<AssetRowItem, 'dong_name' | 'name' | 'row'>,
  b: Pick<AssetRowItem, 'dong_name' | 'name' | 'row'>,
): number {
  return (
    a.dong_name.localeCompare(b.dong_name, 'ko') ||
    a.name.localeCompare(b.name, 'ko') ||
    a.row.area_band.localeCompare(b.row.area_band)
  );
}

/**
 * P11 A-1 받을 보증금 ≥ 추정 시세인 단지×평형대(고른 구간, 등급 조건 적용). 전세·월세 모드에서만 생긴다.
 * S12 표 아래 접힌 묶음에 보인다. 동 이름·단지 이름 순(사실 정렬).
 */
export function depositGeRows(x: RegionsInput): AssetRowItem[] {
  if (!isDepositMode(x.mode)) return [];
  return assetRows(x)
    .filter((r) => r.deposit_ge)
    .sort(byDongThenName);
}
