// @vitest-environment jsdom
/**
 * P53 D171 목적은 신호등 판정을 바꾸지 않는다: 같은 조건·같은 활용 방식(사용자가 직접 고른 상태 — 미리 고르기 없음)이면
 * 목적 4종 모두 단지 전체의 신호등 결과(상태·판정 줄)와 '동별' 탭 조건 맞춤순(충족률)이 같다. 시나리오 4개.
 * 판정 코드(engine/fit·fitCoverage·domain/countData)는 목적을 읽지 않는다(정적 확인).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { useAnalysisStore } from '../src/store/analysis';
import { PURPOSES } from '../src/domain/purpose';
import { setPurposeWithPreselect } from '../src/lib/purposeStore';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { classifyAll } from '../src/engine/fit';
import { coverageList } from '../src/engine/fitCoverage';
import { countDataOf } from './helpers/p31Data';

const ROOT = path.resolve(__dirname, '..');
let compared = 0;

beforeEach(() => localStorage.clear());

describe('P53 D171 목적 4종 × 시나리오 4 — 신호등·충족률 같음', () => {
  for (const preset of PRESETS)
    it(`${preset.id}`, () => {
      const st = preset.build();
      useAnalysisStore.getState().reset();
      useAnalysisStore.setState({ ...st.sections, conditionProfile: null, pathTouchedByUser: true });
      const data = countDataOf(st.sections);
      const snap = () => {
        const all = classifyAll(ensureProfile(), data).value;
        const statuses = Object.fromEntries(Object.entries(all.byId).map(([id, r]) => [id, [r.status, r.items.map((i) => `${i.key}:${i.verdict}`).join(',')]]));
        const coverage = coverageList(all).map((r) => JSON.stringify(r));
        return { statuses, coverage, n: Object.keys(all.byId).length };
      };
      const base = snap();
      expect(base.n).toBeGreaterThan(0);
      for (const p of PURPOSES) {
        setPurposeWithPreselect(p);
        expect(useAnalysisStore.getState().purpose).toBe(p);
        const s = snap();
        expect(s.statuses).toEqual(base.statuses);
        expect(s.coverage).toEqual(base.coverage);
      }
      compared += base.n;
    });
  it('비교한 단지 수(시나리오 4개 합)를 남긴다', () => {
    expect(compared).toBeGreaterThan(0);
    console.info(`[p53-fit-unchanged] 비교한 단지 ${compared}곳(시나리오 4개 합)`);
  });
  it('판정 코드는 목적을 읽지 않는다', () => {
    for (const f of ['src/engine/fit.ts', 'src/engine/fitCoverage.ts', 'src/domain/countData.ts', 'src/engine/matchCount.ts', 'src/domain/linkCount.ts'])
      expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toMatch(/purpose/i);
  });
});
