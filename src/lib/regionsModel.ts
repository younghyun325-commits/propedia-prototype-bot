/**
 * P8 S12: 입력 상태(store) + 자금 계산 + 화면용 데이터 → 지역 목록 엔진(engine/regions.ts) 입력. 순수 함수.
 * 모든 계산은 브라우저에서 한다(사용자 입력을 밖으로 보내지 않는다).
 */
import type { ComplexesFile } from '../data/gangnam';
import type { EstimatesFile, IndexFile } from '../data/estimates';
import type { GosiFile } from '../data/gosi';
import type { RentCompareFile } from '../data/rentCompare';
import type { RatesFile, Rule } from '../data/types';
import type { AreaBand } from '../engine/areaBand';
import { acqCostRateFromRules } from '../engine/funding';
import { isDepositMode, type RegionsInput, type RequiredGrowthResult } from '../engine/regions';
import { isPending } from '../engine/types';
import type { AnalysisSections } from '../store/analysis';
import type { FundingModel } from './fundingModel';
import { requiredGrowthAt } from './opportunityModel';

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
  if (!(m.include.mortgage || m.include.credit)) return m.equityMan > 0 ? m.equityMan : null;
  if (!m.maxPrice || isPending(m.maxPrice)) return null;
  const v = m.maxPrice.value.withSelectedLoans.value.priceMan;
  return v > 0 ? v : null;
}

/** 평형대: 칩에서 고른 값 → S06에서 고른 단지의 평형대 → 30평대 */
export function regionBand(s: AnalysisSections): AreaBand {
  return s.regions.band ?? s.mortgage.selectedComplex?.band ?? DEFAULT_REGION_BAND;
}

export function buildRegionsInput(args: {
  sections: AnalysisSections;
  model: FundingModel | null;
  ctx: { rules: readonly Rule[]; asOf: string; rates: RatesFile | null } | null;
  complexes: ComplexesFile;
  estimates: EstimatesFile;
  rents: RentCompareFile | null;
  index: IndexFile | null;
  gosi: GosiFile | null;
  /** 화면을 보는 날짜(YYYY-MM-DD, 기한 상태) */
  today: string;
}): RegionsInput {
  const { sections: s, model: m, ctx } = args;
  const dongs = [
    ...new Map(args.complexes.complexes.map((c) => [c.bjd_code, c.dong_name])).entries(),
  ]
    .map(([bjd_code, dong_name]) => ({ bjd_code, dong_name }))
    .sort((a, b) => a.bjd_code.localeCompare(b.bjd_code));
  const maxPriceMan = maxPurchasePrice(s, m);
  const months = args.index?.months ?? [];
  const mode = s.opportunity.use ?? 'live';
  const dep = isDepositMode(mode);
  const equityMan = m && m.equityMan > 0 ? m.equityMan : null;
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
    changeWindow: months.length ? { from: months[0]!.month, to: args.index!.base_month } : null,
    gosi: args.gosi,
    band: regionBand(s),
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
  };
}
