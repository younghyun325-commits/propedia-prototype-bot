/**
 * P31 테스트 공용: 실제 public/data로 시나리오 섹션의 자금 모델·지역 입력(S12·S13과 같은 regionsModel)·개수 세기 입력을 만든다.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Product, RatesFile, Rule } from '../../src/data/types';
import type { ComplexesFile } from '../../src/data/gangnam';
import type { EstimatesFile, IndexFile } from '../../src/data/estimates';
import type { RentCompareFile, OfficetelRentFile } from '../../src/data/rentCompare';
import type { GosiFile } from '../../src/data/gosi';
import type { ComplexEducationFile } from '../../src/data/education';
import type { ComplexStationFile } from '../../src/data/station';
import type { ComplexBuildingsFile } from '../../src/data/buildings';
import type { IndicesFile } from '../../src/data/indices';
import type { OfficetelComplexesFile, OfficetelEstimatesFile } from '../../src/data/officetel';
import { computeFunding, type FundingModel } from '../../src/lib/fundingModel';
import { buildOfficetelRegionsInput, buildRegionsInput, maxPurchasePrice } from '../../src/lib/regionsModel';
// DS8: 옛 다시 내보내기(lib/conditionProfileModel)를 지워 원래 자리(domain/countData)에서 가져온다
import { matchCountDataOf, type CountFiles } from '../../src/domain/countData';
import type { RegionsInput } from '../../src/engine/regions';
import type { AnalysisSections } from '../../src/store/analysis';
import { listingAssetTypes } from '../../src/store/analysis';
import { aptBandsOf, offiBandsOf } from '../../src/engine/conditions/fields';
import type { FitData } from '../../src/engine/fit';
import type { OppCtx } from '../../src/lib/opportunityModel';
import type { RegulationsFile } from '../../src/data/regulations';

// tsx(ESM, scripts/review/screens.ts)에서 부를 때는 __dirname이 없을 수 있어 작업 폴더를 쓴다
const ROOT = typeof __dirname !== 'undefined' ? path.resolve(__dirname, '../..') : process.cwd();
const cache = new Map<string, unknown>();
export const readData = <T>(...p: string[]): T => {
  const k = p.join('/');
  if (!cache.has(k)) cache.set(k, JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', ...p), 'utf8')));
  return cache.get(k) as T;
};

export const TODAY = '2026-11-20';

export function filesOf(): CountFiles {
  return {
    complexes: readData<ComplexesFile>('gangnam', 'complexes.json'),
    estimates: readData<EstimatesFile>('gangnam', 'estimates.json'),
    rents: readData<RentCompareFile>('gangnam', 'rent-compare.json'),
    index: readData<IndexFile>('gangnam', 'index.json'),
    gosi: readData<GosiFile>('gangnam', 'gosi.json'),
    education: readData<ComplexEducationFile>('gangnam', 'complex-education.json'),
    officetel: {
      complexes: readData<OfficetelComplexesFile>('gangnam', 'officetels-complexes.json'),
      estimates: readData<OfficetelEstimatesFile>('gangnam', 'officetel-estimates.json'),
      rents: readData<OfficetelRentFile>('gangnam', 'officetel-rent-compare.json'),
    },
    regulations: readData<RegulationsFile>('regulations.json'),
    station: readData<ComplexStationFile>('gangnam', 'complex-station.json'),
    buildings: readData<ComplexBuildingsFile>('gangnam', 'complex-buildings.json'),
  };
}

export function modelOf(s: AnalysisSections): { model: FundingModel; ctx: OppCtx } {
  const rules = readData<{ rules: Rule[] }>('rules.json').rules;
  const rates = readData<RatesFile>('rates.json');
  const products = [
    ...readData<{ products: Product[] }>('products', 'mortgage.json').products,
    ...readData<{ products: Product[] }>('products', 'credit.json').products,
  ];
  const model = computeFunding(s, { rules, asOf: TODAY, rates, products });
  return { model, ctx: { rules, asOf: TODAY, rates, indices: readData<IndicesFile>('indices.json') } };
}

/** S13과 같은 parts(유형 × 평형대) */
export function s13Parts(s: AnalysisSections): RegionsInput[] {
  const { model, ctx } = modelOf(s);
  const f = filesOf();
  const types = listingAssetTypes(s);
  const apt = (band?: string) =>
    buildRegionsInput({
      band: band as never,
      sections: s,
      model,
      ctx,
      complexes: f.complexes,
      estimates: f.estimates,
      rents: f.rents,
      index: f.index,
      gosi: f.gosi,
      today: TODAY,
      education: f.education,
    });
  const base = apt();
  const out: RegionsInput[] = [];
  if (types.includes('apartment')) for (const b of aptBandsOf(s)) out.push(apt(b));
  if (types.includes('officetel'))
    for (const b of offiBandsOf(s))
      out.push(
        buildOfficetelRegionsInput({
          band: b,
          base,
          sections: s,
          model,
          ctx,
          complexes: f.officetel!.complexes,
          estimates: f.officetel!.estimates,
          rents: f.officetel!.rents,
        }),
      );
  return out;
}

export function countDataOf(s: AnalysisSections, today = TODAY): FitData {
  const { model, ctx } = modelOf(s);
  return matchCountDataOf({ sections: s, model, ctx, files: filesOf(), today });
}

export { maxPurchasePrice };
