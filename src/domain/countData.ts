/**
 * P41 B-3 개수 세기 입력(신호등 판정 자료 묶음) 만들기 — 브라우저 전용 코드(window·zustand·React·import.meta.env)를 쓰지 않는다.
 * 앱(lib/conditionProfileModel이 다시 내보냄)과 서버 함수(api/mcp — count_matching)가 같은 이 함수를 쓴다.
 * P31·P32에서 lib/conditionProfileModel.ts에 있던 코드를 옮기기만 했다(계산·판정 그대로).
 */
import type { AnalysisSections } from '../store/analysis';
import type { FundingModel } from '../lib/fundingModel';
import type { OppCtx } from '../lib/opportunityModel';
import type { ComplexesFile } from '../data/gangnam';
import type { EstimatesFile, IndexFile } from '../data/estimates';
import type { GosiFile } from '../data/gosi';
import type { RentCompareFile, OfficetelRentFile } from '../data/rentCompare';
import type { ComplexEducationFile } from '../data/education';
import type { OfficetelComplexesFile, OfficetelEstimatesFile } from '../data/officetel';
import { buildOfficetelRegionsInput, buildRegionsInput, eduPrefsOf, maxPurchaseRules } from '../lib/regionsModel';
import { educationDataOf } from '../engine/education';
import type { RegionsInput } from '../engine/regions';
import type { AreaBand, AssetType, OfficetelBand } from '../engine/areaBand';
import { LOAN_NOT_READY_TEXT, type FitData, type FitLoanState, type FitRegulationInput } from '../engine/fit';
import { loanFitLimit } from '../engine/loanFit';
import { isPending } from '../engine/types';
import type { RegulationsFile } from '../data/regulations';
import { regulationById } from '../data/regulations';
import { regulationImpact } from '../lib/regulationImpact';
import { landPermitStatus } from '../lib/landPermit';
import { listingUse } from '../store/sections';
import type { ComplexStationFile } from '../data/station';
import type { ComplexBuildingsFile } from '../data/buildings';
import type { PrefJudgeData } from '../engine/preferenceJudge';
import type { TypeLensData } from '../engine/typeLens';
import { normalizeStationM } from '../config/station';

export interface CountFiles {
  complexes: ComplexesFile;
  estimates: EstimatesFile;
  rents: RentCompareFile | null;
  index: IndexFile | null;
  gosi: GosiFile | null;
  education: ComplexEducationFile | null;
  officetel?: {
    complexes: OfficetelComplexesFile;
    estimates: OfficetelEstimatesFile;
    rents: OfficetelRentFile | null;
  } | null;
  /** P32 규제 영향(토지거래허가 × 활용 방식). 없으면 규제 항목 없이 판정 */
  regulations?: RegulationsFile | null;
  /** P47 역 가까움 판정(complex-station.json). 없으면 그 항목은 판정 못함 */
  station?: ComplexStationFile | null;
  /** P47 신축·준신축 판정(complex-buildings.json 대표 사용승인일·as_of). 없으면 판정 못함 */
  buildings?: ComplexBuildingsFile | null;
  /** P55 유형 칩 '정비사업 진행 단지' 판정 자료(domain/typeLensData — 대표점 × 계획 사업 구역). 없으면 그 칩은 판단 못 함 */
  typeLens?: TypeLensData | null;
}

/** P47 선호 조건 판정 자료(역 기준은 섹션 preferences.stationM — 없으면 화면 기본값) */
export function prefJudgeDataOf(s: AnalysisSections, files: CountFiles): PrefJudgeData {
  const b = files.buildings ?? null;
  const cx = files.complexes;
  const cxSrc = cx.sources[0];
  return {
    station: files.station ? { file: files.station, thresholdM: normalizeStationM(s.preferences?.stationM) } : null,
    buildings: b
      ? {
          asOf: b.as_of,
          title: '건물 사용승인일(건물 나이 자료)',
          byId: new Map(b.complexes.map((c) => [c.complexId, { approvedDate: c.approvedDate, approvedYear: c.approvedYear }])),
        }
      : null,
    households: {
      title: '공동주택 단지 정보(세대수)',
      asOf: cxSrc?.fetched_at?.slice(0, 10) ?? null,
      byId: new Map(cx.complexes.map((c) => [c.complex_id, c.households ?? null])),
    },
  };
}

/**
 * P32 단지의 규제 영향(신호등 규제 항목). 아파트 단지는 대표 PNU가 있으면 토지거래허가 적용(P30 landPermit ② 아파트 단지 목록),
 * 없으면 모름. 오피스텔은 대상 아님. 판정·문구는 P30 regulationImpact 그대로(읽기만).
 */
export function regulationOfFor(args: {
  sections: AnalysisSections;
  regulations: RegulationsFile | null | undefined;
  aptPnu: ReadonlySet<string>;
  today: string;
}): FitData['regulationOf'] {
  const reg = regulationById(args.regulations, 'land-permit-seoul-apt');
  if (!reg) return null;
  const usage = listingUse(args.sections);
  const memo = new Map<string, FitRegulationInput>();
  return (complexId, assetType) => {
    const k = `${assetType}|${complexId}`;
    const hit = memo.get(k);
    if (hit) return hit;
    const apt = assetType === 'apartment' && args.aptPnu.has(complexId);
    const lp = landPermitStatus({ pnu: '', isApartmentComplexPnu: apt, isOfficetelPnu: assetType === 'officetel' }, reg, args.today);
    const imp = regulationImpact({ usage, propertyType: assetType, landPermit: lp }, reg, args.today);
    const out: FitRegulationInput = { severity: imp.severity, text: imp.text, badge: imp.badge, regId: reg.id, landPermit: lp.status };
    memo.set(k, out);
    return out;
  };
}

/** 개수 세기 입력(유형·평형대별 지역 입력을 그때그때 만들고 기억한다) */
export function matchCountDataOf(args: {
  sections: AnalysisSections;
  model: FundingModel | null;
  ctx: OppCtx | null;
  files: CountFiles;
  today: string;
}): FitData {
  const { sections: s, model, ctx, files, today } = args;
  const memo = new Map<string, RegionsInput | null>();
  const apt = (band: string): RegionsInput =>
    buildRegionsInput({
      band: band as AreaBand,
      sections: s,
      model,
      ctx,
      complexes: files.complexes,
      estimates: files.estimates,
      rents: files.rents,
      index: files.index,
      gosi: files.gosi,
      today,
      education: files.education,
    });
  const inputFor = (t: AssetType, band: string): RegionsInput | null => {
    const k = `${t}|${band}`;
    if (memo.has(k)) return memo.get(k)!;
    let v: RegionsInput | null = null;
    if (t === 'apartment') v = apt(band);
    else if (files.officetel)
      v = buildOfficetelRegionsInput({
        band: band as OfficetelBand,
        base: apt('30'),
        sections: s,
        model,
        ctx,
        complexes: files.officetel.complexes,
        estimates: files.officetel.estimates,
        rents: files.officetel.rents,
      });
    memo.set(k, v);
    return v;
  };
  const eduFile = files.education;
  let education: FitData['education'] = null;
  if (eduFile) {
    const base = educationDataOf(eduFile);
    const data = s.preferences?.academyExclude ? { ...base, academyExclude: true } : base;
    const thresholds: Record<string, number> = {};
    for (const p of eduPrefsOf(s)) thresholds[p.key] = p.threshold;
    education = { data, thresholds };
  }
  const aptPnu = new Set(files.complexes.complexes.filter((c) => c.pnu).map((c) => c.complex_id));
  return {
    inputFor,
    education,
    regulationOf: regulationOfFor({ sections: s, regulations: files.regulations, aptPnu, today }),
    limitRules: maxPurchaseRules(s, model),
    budgetKnown: !!model && model.equityMan > 0,
    estimateAsOf: files.estimates.base_month,
    loanFit: loanFitStateOf(s, model, ctx),
    prefJudge: prefJudgeDataOf(s, files),
    typeLens: files.typeLens ?? null,
  };
}

/** P46 "대출 더해 보기" 설정(funding.loanEstimate): 자동 | 금액 고정. 고정 금액이 없으면 자동 */
export function loanFixedOf(s: AnalysisSections): number | null {
  const le = s.funding.loanEstimate;
  if (le?.mode !== 'fixed') return null;
  const v = le.fixedMan;
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

/**
 * P46 D114 파랑에 쓰는 대출 추정(engine/loanFit). 보유 자산이 없으면 null(예산 없음 노랑이 먼저).
 * 지역·주택 수는 S06 입력, 없으면 규제지역(강남구 — regulations.json 조정대상지역·투기과열지구)·무주택(처분 조건 포함)으로 보고 가정에 적는다.
 * 금리·기간·금리 유형·금융권·기존 대출은 자금 모델(lib/fundingModel)과 같은 값.
 */
export function loanFitStateOf(s: AnalysisSections, model: FundingModel | null, ctx: OppCtx | null): FitLoanState | null {
  if (!model || !ctx || !(model.equityMan > 0)) return null;
  const income = s.loanCommon.annualIncomeMan;
  const r = loanFitLimit(
    {
      equityMan: model.equityMan,
      incomeMan: typeof income === 'number' && income > 0 ? income : null,
      existing: model.existingInput,
      region: s.mortgage.region ?? 'regulated',
      homes: s.mortgage.homes ?? 'none_or_disposal',
      rateType: model.rateType,
      termMonths: model.termMonths,
      baseRate: model.baseRate.rate,
      tier: model.mortgageTier,
      fixedLoanMan: loanFixedOf(s),
      notes: [
        ...(s.mortgage.region ? [] : [{ key: 'loan_fit.region', label: '집이 있는 곳', value: '입력 없음 → 강남구 규제지역(조정대상지역·투기과열지구)' }]),
        ...(s.mortgage.homes ? [] : [{ key: 'loan_fit.homes', label: '지금 가진 집', value: '입력 없음 → 무주택(처분 조건 포함)' }]),
      ],
    },
    ctx.rules,
    ctx.asOf,
  );
  if (isPending(r)) return { info: null, notReady: LOAN_NOT_READY_TEXT };
  return {
    info: {
      method: r.value.method,
      cashMan: r.value.cashLimitMan,
      loanMan: r.value.loanMan,
      limitMan: r.value.limitMan,
      overRule: r.value.overRule,
      ruleLoanMan: r.value.ruleLoanMan,
      rules: r.trace.rules,
    },
    notReady: null,
  };
}
