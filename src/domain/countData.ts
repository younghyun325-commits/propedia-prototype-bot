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
import type { FitData, FitRegulationInput } from '../engine/fit';
import type { RegulationsFile } from '../data/regulations';
import { regulationById } from '../data/regulations';
import { regulationImpact } from '../lib/regulationImpact';
import { landPermitStatus } from '../lib/landPermit';
import { listingUse } from '../store/sections';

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
    const out: FitRegulationInput = { severity: imp.severity, text: imp.text, badge: imp.badge, regId: reg.id };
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
  };
}
