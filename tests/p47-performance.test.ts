/**
 * P47 성능: 네 항목을 모두 고른 상태에서 classifyAll 첫 계산 50ms, coverageList 정렬 50ms(P32 방식 — 넘으면 경고만, 10배 넘으면 실패).
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { classifyAll } from '../src/engine/fit';
import { coverageList } from '../src/engine/fitCoverage';
import { countDataOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';

const BUDGET_MS = 50;
const PREFS = ['station_near', 'new_5y', 'semi_new_10y', 'large_complex', 'elementary', 'gtx'];

describe('P47 속도', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: classifyAll·coverageList 50ms(넘으면 경고)`, () => {
      const s0 = preset.build().sections;
      const s = { ...s0, conditions: { ...s0.conditions, preferences: PREFS } } as AnalysisSections;
      const p = profileFromSections(s, { now: '2026-11-24T00:00:00.000Z', batchId: 'perf' });
      const data = countDataOf(s);
      const t0 = performance.now();
      const all = classifyAll(p, data);
      const t1 = performance.now();
      const list = coverageList(all.value);
      const t2 = performance.now();
      const fit = t1 - t0;
      const cov = t2 - t1;
      if (process.env.P47_PRINT) console.log(preset.id, `classifyAll ${fit.toFixed(1)}ms`, `coverageList ${cov.toFixed(1)}ms`, list.length);
      if (fit > BUDGET_MS) console.warn(`[P47 perf] ${preset.id} classifyAll ${fit.toFixed(1)}ms > ${BUDGET_MS}ms (경고만)`);
      if (cov > BUDGET_MS) console.warn(`[P47 perf] ${preset.id} coverageList ${cov.toFixed(1)}ms > ${BUDGET_MS}ms (경고만)`);
      expect(fit).toBeLessThan(BUDGET_MS * 10);
      expect(cov).toBeLessThan(BUDGET_MS * 10);
      expect(list.length).toBe(Object.keys(all.value.byId).length);
      expect(coverageList(all.value)).toBe(list);
    });
});
