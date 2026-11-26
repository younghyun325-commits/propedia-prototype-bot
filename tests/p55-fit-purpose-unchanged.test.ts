// @vitest-environment jsdom
/**
 * P55 D171·D186 같은 조건(유형 칩 포함)이면 목적 4종 모두 신호등·충족률이 같다(활용 방식을 직접 고른 상태 — 미리 고르기 없음). 시나리오 4개 × 칩 세 개 켬,
 * 비교한 단지 수 = 시나리오마다 판정 대상 전체(아파트 713·오피스텔 218)의 합.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { useAnalysisStore } from '../src/store/analysis';
import { PURPOSES } from '../src/domain/purpose';
import { setPurposeWithPreselect } from '../src/lib/purposeStore';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { classifyAll } from '../src/engine/fit';
import { coverageList } from '../src/engine/fitCoverage';
import { countDataOf } from './helpers/p31Data';
import { TYPE_LENS_IDS } from '../src/engine/typeLens';

const ROOT = path.resolve(__dirname, '..');
const readCount = (rel: string): number => (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', rel), 'utf8')) as { complexes: unknown[] }).complexes.length;
const TOTAL = { apartment: readCount('complexes.json'), officetel: readCount('officetels-complexes.json') } as const;
let compared = 0;
let expected = 0;

beforeEach(() => localStorage.clear());

describe('P55 유형 칩 포함 — 목적 4종 신호등·충족률 같음', () => {
  for (const preset of PRESETS)
    it(preset.id, () => {
      const st = preset.build();
      useAnalysisStore.getState().reset();
      useAnalysisStore.setState({ ...st.sections, conditionProfile: null, pathTouchedByUser: true });
      ensureProfile();
      for (const id of TYPE_LENS_IDS) expect(setCondition(`pref.${id}`, { selected: true, level: 'nice' }, 'user', 'panel')).toBe(true);
      const data = countDataOf(useAnalysisStore.getState());
      const snap = () => {
        const all = classifyAll(ensureProfile(), data).value;
        return {
          statuses: Object.fromEntries(Object.entries(all.byId).map(([id, r]) => [id, [r.status, r.items.map((i) => `${i.key}:${i.verdict}`).join(',')]])),
          coverage: coverageList(all).map((r) => JSON.stringify(r)),
          n: Object.keys(all.byId).length,
        };
      };
      const base = snap();
      // 칩 판정 줄이 실제로 들어갔는지
      expect(Object.values(base.statuses).every(([, items]) => (items as string).includes('pref.officetel_only:'))).toBe(true);
      const want = (st.sections.listing.assetTypes ?? ['apartment']).reduce((n, t) => n + TOTAL[t], 0);
      expect(base.n).toBe(want);
      for (const p of PURPOSES) {
        setPurposeWithPreselect(p);
        const s = snap();
        expect(s.statuses).toEqual(base.statuses);
        expect(s.coverage).toEqual(base.coverage);
      }
      compared += base.n;
      expected += want;
    });
  it('비교한 단지 수 = 판정 대상 전체의 합', () => {
    expect(compared).toBe(expected);
    console.info(`[p55-fit-purpose-unchanged] 비교 ${compared}곳 / 대상 ${expected}곳`);
  });
});
