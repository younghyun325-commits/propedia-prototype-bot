/**
 * 신호등 규제 입력(P30 landPermitStatus → P32 regulationImpact) 만들기 — domain/countData에서 옮김(A07b B-3, 함수 내용 그대로, countData가 다시 내보냄).
 * 리스트업 엔진(engine/listup/context)이 이 함수 하나 때문에 countData 전체(지역 입력·기회비용 모델 등)를 `/list` 묶음에 끌어오지 않게 따로 둔다.
 */
import type { AnalysisSections } from '../store/analysis';
import type { FitData, FitRegulationInput } from '../engine/fit';
import type { RegulationsFile } from '../data/regulations';
import { regulationById } from '../data/regulations';
import { regulationImpact } from '../lib/regulationImpact';
import { landPermitStatus } from '../lib/landPermit';
import { listingUse } from '../store/sections';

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
