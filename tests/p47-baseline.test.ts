/**
 * P47 D127 기준값: 시나리오 4개를 새 판정(역 가까움·신축·준신축·대단지)으로 센 수 = tests/helpers/fitBaseline.ts FIT_BASELINE.
 * 네 시나리오는 이 네 항목을 고르지 않아 P46 값 그대로다(docs/plan/P47-coverage.md 기준값 표). 같은 시나리오에 '역 가까움 꼭'을 더하면 수가 바뀐다(판정이 실제로 돈다).
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';
import { FIT_BASELINE, FIT_BASELINE_P46 } from './helpers/fitBaseline';
import type { AnalysisSections } from '../src/store/analysis';

const NOW = '2026-11-24T00:00:00.000Z';
const countsOf = (s: AnalysisSections) => countByStatus(classifyAll(applyDerive(profileFromSections(s, { now: NOW, batchId: 'p47' }), { now: NOW }).profile, countDataOf(s)).value, null);

describe('P47 신호등 기준값', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: = 기준값(P46과 같음 — 네 항목을 고르지 않음)`, () => {
      const st = preset.build();
      const counts = countsOf(st.sections);
      if (process.env.P47_PRINT) console.log(preset.id, JSON.stringify(counts));
      expect(counts).toEqual(FIT_BASELINE[preset.id]);
      expect(FIT_BASELINE[preset.id]).toEqual(FIT_BASELINE_P46[preset.id]);
      for (const id of ['station_near', 'new_5y', 'semi_new_10y', 'large_complex']) expect(st.sections.conditions.preferences ?? []).not.toContain(id);
    });
  it("시나리오 4(경계값)에 '역 가까움 꼭'을 더하면 노랑 일부가 빨강으로(판정이 반영됨)", () => {
    const s = PRESETS.find((p) => p.id === 'boundary')!.build().sections;
    const before = countsOf(s);
    const after = countsOf({ ...s, conditions: { ...s.conditions, preferences: [...(s.conditions.preferences ?? []), 'station_near'] } });
    if (process.env.P47_PRINT) console.log('boundary+station', JSON.stringify(after));
    expect(after.red).toBeGreaterThan(before.red);
    expect(after.yellow).toBeLessThan(before.yellow);
    expect(after.green + after.blue + after.yellow + after.red + after.gray).toBe(before.green + before.blue + before.yellow + before.red + before.gray);
  });
});
