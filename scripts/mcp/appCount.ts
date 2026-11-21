/**
 * P41 D-3 "앱 숫자": 앱이 조건 링크를 받았을 때와 같은 길로 센 신호등 수 — store에 링크를 적용(lib/linkApply [빈 칸만 채우기])한 뒤
 * 앱 화면과 같은 판정 자료(domain/countData)·countMatchingComplexes로 센다. MCP count_matching 결과와 대조하는 기준(mcp:smoke·테스트).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ParsedLink, LinkEntry } from '../../src/domain/conditionLink';
import { applyLinkConditions } from '../../src/lib/linkApply';
import { ensureProfile } from '../../src/lib/conditionProfileStore';
import { emptySections, useAnalysisStore, type AnalysisSections } from '../../src/store/analysis';
import { resetConditionUi } from '../../src/lib/conditionUiStore';
import { computeFunding } from '../../src/lib/fundingModel';
import { matchCountDataOf } from '../../src/domain/countData';
import { classifyAll, countByStatus, type FitStatus } from '../../src/engine/fit';
import { countMatchingComplexes } from '../../src/engine/matchCount';
import { assembleData } from '../../src/mcp/data';
import type { LinkCountData } from '../../src/domain/linkCount';

export async function readLocalData(root: string, today: string): Promise<LinkCountData> {
  return assembleData(async (rel) => JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', ...rel.split('/')), 'utf8')), today);
}

const sectionsOf = (): AnalysisSections => {
  const st = useAnalysisStore.getState();
  return {
    conditions: st.conditions,
    listing: st.listing,
    preferences: st.preferences,
    funding: st.funding,
    loanCommon: st.loanCommon,
    credit: st.credit,
    mortgage: st.mortgage,
    selectedProducts: st.selectedProducts,
    opportunity: st.opportunity,
    assumptions: st.assumptions,
    regions: st.regions,
    map: st.map,
  };
};

/** 빈 상태에서 링크 항목을 앱처럼 적용하고 센 색별 수(dong이 있으면 그 동) */
export function appCountForEntries(entries: Readonly<Record<string, LinkEntry>>, data: LinkCountData, dong: string | null = null): Record<FitStatus, number> {
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  resetConditionUi();
  const link: ParsedLink = { version: 2, entries: { ...entries }, dropped: [] };
  applyLinkConditions(link, 'fill');
  const profile = ensureProfile();
  const s = sectionsOf();
  const model = computeFunding(s, { rules: data.rules, asOf: data.today, rates: data.rates, products: data.products });
  const fit = matchCountDataOf({ sections: s, model, ctx: { rules: data.rules, asOf: data.today, rates: data.rates, indices: data.indices }, files: data.files, today: data.today });
  return dong ? countByStatus(classifyAll(profile, fit).value, [dong]) : countMatchingComplexes(profile, fit).value.byStatus;
}
