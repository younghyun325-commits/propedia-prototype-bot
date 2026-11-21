/**
 * P8 S12: 입력 상태(store) + 자금 계산 + 화면용 데이터 → 지역 목록 엔진(engine/regions.ts) 입력. 순수 함수.
 * 모든 계산은 브라우저에서 한다(사용자 입력을 밖으로 보내지 않는다).
 */
import type { TraceRule } from '../engine/types';
import type { ComplexesFile } from '../data/gangnam';
import type { EstimatesFile, IndexFile } from '../data/estimates';
import type { GosiFile } from '../data/gosi';
import type { RentCompareFile } from '../data/rentCompare';
import {
  AREA_BANDS,
  OFFICETEL_BANDS,
  OFFICETEL_BAND_LABEL,
  type AreaBand,
  type OfficetelBand,
} from '../engine/areaBand';
import type { OfficetelComplexesFile, OfficetelEstimatesFile } from '../data/officetel';
import type { OfficetelRentFile } from '../data/rentCompare';
import { acqCostRateFromRules } from '../engine/funding';
import { isDepositMode, type RegionsInput, type RequiredGrowthResult } from '../engine/regions';
import { isPending } from '../engine/types';
import type { AnalysisSections } from '../store/analysis';
import { listingUse } from '../store/sections';
import type { FundingModel } from './fundingModel';
import { requiredGrowthAt, type OppCtx } from './opportunityModel';
import { officetelDisplayName } from './officetelNotes';
import type { ComplexEducationFile } from '../data/education';
import { educationDataOf } from '../engine/education';
import { normalizeEduPrefs, type EduPref } from '../config/education';

/** P17 B-3 S01에서 고른 교육 항목·기준(저장값 정리) */
export function eduPrefsOf(s: Pick<AnalysisSections, 'preferences'>): EduPref[] {
  return normalizeEduPrefs(s.preferences?.education ?? []);
}

/** P31 판정에 넣는 교육 항목: '꼭'만('있으면 좋음'은 세지 않음 — P32 신호등 노랑에서 씀) */
export function mustEduPrefsOf(s: Pick<AnalysisSections, 'preferences'>): EduPref[] {
  const lv = s.preferences?.levels ?? {};
  return eduPrefsOf(s).filter((p) => lv[p.key] !== 'nice');
}

/** 교육 자료 캐시(같은 파일이면 같은 묶음) */
const eduDataCache = new WeakMap<ComplexEducationFile, ReturnType<typeof educationDataOf>>();
export function educationInput(
  s: Pick<AnalysisSections, 'preferences'>,
  file: ComplexEducationFile | null | undefined,
): RegionsInput['education'] {
  const prefs = mustEduPrefsOf(s);
  if (!prefs.length || !file) return null;
  let data = eduDataCache.get(file);
  if (!data) {
    data = educationDataOf(file);
    eduDataCache.set(file, data);
  }
  return { prefs, data: s.preferences?.academyExclude ? { ...data, academyExclude: true } : data };
}

export const DEFAULT_REGION_BAND: AreaBand = '30';

/** S12 평형대 칩 이름(명세 표기). 키는 areaBand와 같다 */
export const REGION_BAND_CHIPS: { band: AreaBand; label: string }[] = [
  { band: '10', label: '20평대 미만' },
  { band: '20', label: '20평대' },
  { band: '30', label: '30평대' },
  { band: '40+', label: '40평대 이상' },
];

/**
 * S09 "고른 대출 포함" 최대 매입가(만 원). 대출을 보지 않으면 자기자본.
 * 대출 여부를 고르기 전이거나 계산이 끝나지 않았으면 null(S12 상단 안내, 조건 필터 없이 표).
 */
export function maxPurchasePrice(s: AnalysisSections, m: FundingModel | null): number | null {
  if (!m || s.funding.loanChoice === undefined) return null;
  return computedMaxPurchase(s, m);
}

/** 자료로 계산한 최대 매입가(가격 기준 고정값과 상관없이). P31 칩의 자동값·제안 */
export function computedMaxPurchase(s: AnalysisSections, m: FundingModel | null): number | null {
  if (!m || s.funding.loanChoice === undefined) return null;
  if (!(m.include.mortgage || m.include.credit)) return m.equityMan > 0 ? m.equityMan : null;
  if (!m.maxPrice || isPending(m.maxPrice)) return null;
  const v = m.maxPrice.value.withSelectedLoans.value.priceMan;
  return v > 0 ? v : null;
}

/**
 * P20 A-2 S09 "고른 대출 포함" 최대 매입가를 만든 규칙(S12 최대 매입가·S13 조건 맞는 수 옆 "확인 전" 표시).
 * 대출을 보지 않으면(자기자본) 규칙이 없어 빈 배열.
 */
export function maxPurchaseRules(s: AnalysisSections, m: FundingModel | null): TraceRule[] {
  if (!m || s.funding.loanChoice === undefined) return [];
  if (!(m.include.mortgage || m.include.credit)) return [];
  if (!m.maxPrice || isPending(m.maxPrice)) return [];
  return m.maxPrice.value.withSelectedLoans.trace.rules;
}

/** 평형대: 칩에서 고른 값 → S06에서 고른 아파트 단지의 평형대 → 30평대 */
export function regionBand(s: AnalysisSections): AreaBand {
  const sel = s.mortgage.selectedComplex;
  const selBand =
    sel && sel.assetType !== 'officetel' && (AREA_BANDS as readonly string[]).includes(sel.band)
      ? (sel.band as AreaBand)
      : undefined;
  return s.regions.band ?? selBand ?? DEFAULT_REGION_BAND;
}

/** P10 B-6 오피스텔 면적 구간 칩 */
export const DEFAULT_OFFICETEL_BAND: OfficetelBand = 'O2';
export const OFFICETEL_BAND_CHIPS: { band: OfficetelBand; label: string }[] = OFFICETEL_BANDS.map(
  (band) => ({ band, label: OFFICETEL_BAND_LABEL[band] }),
);

export function officetelRegionBand(s: AnalysisSections): OfficetelBand {
  const sel = s.mortgage.selectedComplex;
  const selBand =
    sel?.assetType === 'officetel' && (OFFICETEL_BANDS as readonly string[]).includes(sel.band)
      ? (sel.band as OfficetelBand)
      : undefined;
  return s.regions.officetelBand ?? selBand ?? DEFAULT_OFFICETEL_BAND;
}

/**
 * P31 가격 기준(price.limit)이 무엇을 가리키는지: 아파트를 실거주로 보면 최대 매입가, 그 밖(전세·월세·오피스텔만)은 보유 자산.
 * 조건 칩에서 고정한 값(regions.limitOverrideMan)은 이 자리에 들어간다(없으면 자료로 계산한 값 그대로 — 기존 숫자 그대로).
 */
export type LimitTarget = 'max_purchase' | 'assets';
export function limitTargetOf(s: AnalysisSections): LimitTarget {
  return listingUse(s) === 'live' && (s.listing?.assetTypes ?? ['apartment']).includes('apartment')
    ? 'max_purchase'
    : 'assets';
}
const limitOverride = (s: AnalysisSections): number | null => {
  const v = s.regions?.limitOverrideMan;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
};

export function buildRegionsInput(args: {
  /** P31 평형대 바꿔 계산(여러 평형대·조건 넓혀 보기). 없으면 regionBand */
  band?: AreaBand;
  sections: AnalysisSections;
  model: FundingModel | null;
  ctx: OppCtx | null;
  complexes: ComplexesFile;
  estimates: EstimatesFile;
  rents: RentCompareFile | null;
  index: IndexFile | null;
  gosi: GosiFile | null;
  /** 화면을 보는 날짜(YYYY-MM-DD, 기한 상태) */
  today: string;
  /** P17 B-4 단지별 교육 자료(없으면 교육 조건을 적용하지 않음) */
  education?: ComplexEducationFile | null;
}): RegionsInput {
  const { sections: s, model: m, ctx } = args;
  const dongs = [
    ...new Map(args.complexes.complexes.map((c) => [c.bjd_code, c.dong_name])).entries(),
  ]
    .map(([bjd_code, dong_name]) => ({ bjd_code, dong_name }))
    .sort((a, b) => a.bjd_code.localeCompare(b.bjd_code));
  const ov = limitOverride(s);
  const target = limitTargetOf(s);
  const maxPriceMan = ov !== null && target === 'max_purchase' ? ov : maxPurchasePrice(s, m);
  const months = args.index?.months ?? [];
  const mode = listingUse(s);
  const dep = isDepositMode(mode);
  const equityMan = ov !== null && target === 'assets' ? ov : m && m.equityMan > 0 ? m.equityMan : null;
  const requiredGrowth =
    m && ctx && (dep ? equityMan !== null : maxPriceMan !== null)
      ? (a: {
          priceMan: number;
          depositMan?: number;
          rentMonthlyMan?: number | null;
        }): RequiredGrowthResult => {
          const r = requiredGrowthAt(
            s,
            m,
            ctx,
            a.priceMan,
            dep ? { depositMan: a.depositMan, rentMonthlyMan: a.rentMonthlyMan } : undefined,
          );
          return r.status === 'ok' ? { status: 'ok', g: r.g, trace: r.trace } : r;
        }
      : null;
  return {
    dongs,
    complexes: args.complexes.complexes.map((c) => ({
      complex_id: c.complex_id,
      name: c.name,
      bjd_code: c.bjd_code,
    })),
    estimates: args.estimates.rows,
    rents: args.rents?.rows ?? [],
    dongChange: args.index?.dong_change_3y ?? [],
    jeonseDongChange: args.index?.jeonse?.dong_change_3y ?? [],
    assetType: 'apartment',
    changeWindow: months.length ? { from: months[0]!.month, to: args.index!.base_month } : null,
    gosi: args.gosi,
    band: args.band ?? regionBand(s),
    maxPriceMan,
    gradeABOnly: s.regions.gradeABOnly ?? false,
    requiredGrowth,
    today: args.today,
    mode,
    equityMan,
    acqCostRate: ctx ? acqCostRateFromRules(ctx.rules, ctx.asOf) : null,
    wolseUserDepositMan: s.opportunity.wolseDepositMan ?? null,
    wolseUserRentMan: s.opportunity.wolseRentMan ?? null,
    officialConfirmed: args.estimates.official_status === 'confirmed',
    education: educationInput(s, args.education),
  };
}

/**
 * P10 B-6 오피스텔 지역 목록 입력. 대출은 더하지 않는다(B-0): 실거주는 추정 중심 ≤ 보유 자산,
 * 전세·월세는 필요한 내 돈 ≤ 보유 자산. 필요 상승률도 대출 없이 계산한다. 3년 변동률(아파트 지수)은 쓰지 않는다.
 */
export function buildOfficetelRegionsInput(args: {
  /** P31 면적 구간 바꿔 계산. 없으면 officetelRegionBand */
  band?: OfficetelBand;
  base: RegionsInput;
  sections: AnalysisSections;
  model: FundingModel | null;
  ctx: OppCtx | null;
  complexes: OfficetelComplexesFile;
  estimates: OfficetelEstimatesFile;
  rents: OfficetelRentFile | null;
}): RegionsInput {
  const { sections: s, model: m, ctx, base } = args;
  const mode = listingUse(s);
  const dep = isDepositMode(mode);
  const equityMan = base.equityMan ?? null;
  const requiredGrowth =
    m && ctx && equityMan !== null
      ? (a: {
          priceMan: number;
          depositMan?: number;
          rentMonthlyMan?: number | null;
        }): RequiredGrowthResult => {
          const r = requiredGrowthAt(s, m, ctx, a.priceMan, {
            ...(dep ? { depositMan: a.depositMan, rentMonthlyMan: a.rentMonthlyMan } : {}),
            noLoans: true,
          });
          return r.status === 'ok' ? { status: 'ok', g: r.g, trace: r.trace } : r;
        }
      : null;
  return {
    ...base,
    complexes: args.complexes.complexes.map((c) => ({
      complex_id: c.officetel_id,
      name: officetelDisplayName(c),
      bjd_code: c.bjd_code,
    })),
    estimates: args.estimates.rows,
    rents: args.rents?.rows ?? [],
    dongChange: [],
    jeonseDongChange: [],
    assetType: 'officetel',
    band: args.band ?? officetelRegionBand(s),
    maxPriceMan: equityMan,
    requiredGrowth,
    officialConfirmed: false,
  };
}
