/**
 * P31 조건 프로필 계산 묶음: 파생 후보(가격 기준·보유 자산 합계)와 개수 세기 입력을 기존 엔진으로 만든다.
 * - 가격 기준: 아파트 실거주면 최대 매입가(regionsModel.computedMaxPurchase = maxPrice 엔진 withSelectedLoans),
 *   그 밖은 보유 자산(합계)(fundingModel equityMan). 근거 보기는 calcRef.
 * - 개수: engine/matchCount countMatchingComplexes(S12·S13과 같은 regionsModel 입력).
 * - 다시 계산: 값이 바뀌면 300ms 뒤 한 번(빠르게 여러 번 바꾸면 마지막만, createRecalcScheduler).
 */
import { useEffect, useState } from 'react';
import type { AnalysisSections } from '../store/analysis';
import type { FundingModel } from './fundingModel';
import type { OppCtx } from './opportunityModel';
import type { ComplexesFile } from '../data/gangnam';
import type { EstimatesFile, IndexFile } from '../data/estimates';
import type { GosiFile } from '../data/gosi';
import type { RentCompareFile, OfficetelRentFile } from '../data/rentCompare';
import type { ComplexEducationFile } from '../data/education';
import type { OfficetelComplexesFile, OfficetelEstimatesFile } from '../data/officetel';
import {
  buildOfficetelRegionsInput,
  buildRegionsInput,
  computedMaxPurchase,
  eduPrefsOf,
  limitTargetOf,
  maxPurchaseRules,
} from './regionsModel';
import { educationDataOf } from '../engine/education';
import type { RegionsInput } from '../engine/regions';
import type { AreaBand, AssetType, OfficetelBand } from '../engine/areaBand';
import { assetDetailSum } from '../engine/conditions/fields';
import type { DerivedCandidate } from '../engine/conditions/derive';
import type { FitData, FitRegulationInput } from '../engine/fit';
import { formatMan } from './money';
import type { RegulationsFile } from '../data/regulations';
import { regulationById } from '../data/regulations';
import { regulationImpact } from './regulationImpact';
import { landPermitStatus } from './landPermit';
import { listingUse } from '../store/analysis';

export const RECALC_DELAY_MS = 300;

/** 파생 후보: 가격 기준(price.limit)·보유 자산 합계(세부의 합) */
export function deriveCandidates(s: AnalysisSections, m: FundingModel | null): Record<string, DerivedCandidate> {
  const out: Record<string, DerivedCandidate> = {};
  const target = limitTargetOf(s);
  if (target === 'max_purchase') {
    const v = computedMaxPurchase(s, m);
    out['price.limit'] = {
      value: v,
      basis:
        s.funding.loanChoice === undefined
          ? '대출을 함께 볼지 정하면 계산해요'
          : s.funding.loanChoice === 'use'
            ? '보유 자산과 고른 대출로 계산한 최대 매입가예요'
            : '대출 없이 보유 자산(합계)으로 계산한 최대 매입가예요',
      calcRef: 'maxPrice.withSelectedLoans',
      suggestMessage: v === null ? '' : `보유 자산 기준 최대 매입가는 ${formatMan(v)}이에요. 바꿀까요?`,
    };
  } else {
    const v = m && m.equityMan > 0 ? m.equityMan : null;
    out['price.limit'] = {
      value: v,
      basis: '필요한 내 돈을 보유 자산(합계)과 비교해요',
      calcRef: 'funding.equity',
      suggestMessage: v === null ? '' : `보유 자산(합계)은 ${formatMan(v)}이에요. 가격 기준을 바꿀까요?`,
    };
  }
  const sum = assetDetailSum(s);
  if (sum !== null)
    out['funding.totalAssetsMan'] = {
      value: sum,
      basis: '보유 현금·처분할 자산·돌려받을 보증금을 더한 값이에요',
      calcRef: 'assets.detail_sum',
      suggestMessage: `자세히 넣은 보유 자산을 더하면 ${formatMan(sum)}이에요. 바꿀까요?`,
    };
  return out;
}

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

/**
 * 다시 계산 예약: schedule()을 여러 번 불러도 마지막 호출에서 delay 뒤 run을 한 번만 부른다(가짜 타이머로 테스트).
 */
export function createRecalcScheduler(run: () => void, delay = RECALC_DELAY_MS) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return {
    schedule() {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        t = null;
        run();
      }, delay);
    },
    cancel() {
      if (t) clearTimeout(t);
      t = null;
    },
    get pending() {
      return t !== null;
    },
  };
}

/** 값이 바뀌면 delay 뒤의 값(첫 값은 바로). 빠르게 여러 번 바뀌면 마지막 값만 */
export function useDebounced<T>(value: T, delay = RECALC_DELAY_MS): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (Object.is(value, v)) return;
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, v, delay]);
  return v;
}
