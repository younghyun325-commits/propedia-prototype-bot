// @vitest-environment jsdom
/**
 * P56 D194(D171 확장) 답 조합을 바꿔도 신호등·충족률·count_matching이 같다. 시나리오 4개 × 답 조합 4개(없음·원정 투자자·갈아타기·무주택 모두),
 * 비교한 단지 수 = 시나리오마다 판정 대상 전체(아파트 713·오피스텔 218)의 합.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { useAnalysisStore } from '../src/store/analysis';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { classifyAll } from '../src/engine/fit';
import { coverageList } from '../src/engine/fitCoverage';
import { countDataOf } from './helpers/p31Data';
import { emptyPurposeAnswers, type PurposeAnswers } from '../src/domain/purposeAnswers';
import { countMatching } from '../src/mcp/tools';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';

const ROOT = path.resolve(__dirname, '..');
const readCount = (rel: string): number => (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', rel), 'utf8')) as { complexes: unknown[] }).complexes.length;
const TOTAL = { apartment: readCount('complexes.json'), officetel: readCount('officetels-complexes.json') } as const;
const y = new Date().getFullYear() - 4;
const COMBOS: PurposeAnswers[] = [
  emptyPurposeAnswers(),
  { ...emptyPurposeAnswers(), remote_investor: { ri_home_count: '1', ri_live_plan: 'none' } },
  { ...emptyPurposeAnswers(), move_up: { mu_sell_plan: 'has', mu_bought_when: { year: y, month: 6 } } },
  {
    first_home: { fh_first_purchase: 'no', fh_household_no_home: 'no' },
    move_up: { mu_sell_plan: 'none', mu_bought_when: 'unknown' },
    remote_investor: { ri_home_count: '3plus', ri_live_plan: 'has' },
  },
];
let compared = 0;
let expected = 0;
let mcp: LinkCountData;

beforeAll(async () => {
  mcp = await readLocalData(ROOT, '2026-11-26');
}, 60_000);
beforeEach(() => localStorage.clear());

describe('P56 답을 바꿔도 판정 그대로', () => {
  for (const preset of PRESETS)
    it(preset.id, () => {
      const st = preset.build();
      useAnalysisStore.getState().reset();
      useAnalysisStore.setState({ ...st.sections, conditionProfile: null, pathTouchedByUser: true, purpose: 'remote_investor' });
      const snap = () => {
        const all = classifyAll(ensureProfile(), countDataOf(useAnalysisStore.getState())).value;
        return {
          statuses: Object.fromEntries(Object.entries(all.byId).map(([id, r]) => [id, [r.status, r.items.map((i) => `${i.key}:${i.verdict}`).join(',')]])),
          coverage: coverageList(all).map((r) => JSON.stringify(r)),
          n: Object.keys(all.byId).length,
        };
      };
      const fields = { 'listing.assetTypes': { value: st.sections.listing.assetTypes ?? ['apartment'], basis: 'said' } };
      const base = snap();
      const baseCount = countMatching(fields, null, mcp).counts;
      const want = (st.sections.listing.assetTypes ?? ['apartment']).reduce((n, t) => n + TOTAL[t], 0);
      expect(base.n).toBe(want);
      for (const c of COMBOS) {
        useAnalysisStore.setState({ purposeAnswers: c });
        const s = snap();
        expect(s.statuses).toEqual(base.statuses);
        expect(s.coverage).toEqual(base.coverage);
        expect(countMatching(fields, null, mcp).counts).toEqual(baseCount);
      }
      compared += base.n;
      expected += want;
    });
  it('비교한 단지 수 = 판정 대상 전체의 합', () => {
    expect(compared).toBe(expected);
    console.info(`[p56-fit-answers-unchanged] 비교 ${compared}곳 / 대상 ${expected}곳`);
  });
  it('판정·개수 세기 파일은 답을 읽지 않음', () => {
    for (const f of ['src/engine/fit.ts', 'src/engine/fitCoverage.ts', 'src/domain/countData.ts', 'src/engine/matchCount.ts', 'src/domain/linkCount.ts'])
      expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toMatch(/purposeAnswers|AnswerFacts|answers/);
  });
});
