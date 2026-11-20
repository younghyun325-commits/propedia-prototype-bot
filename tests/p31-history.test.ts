// @vitest-environment jsdom
/**
 * P31 D-4 바뀐 기록: 100묶음 상한(오래된 것부터), 한 줄(묶음) 되돌리기, 되돌리면 값·출처·잠금 복원 + 섹션도 되돌아감.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { applyChanges, capHistory } from '../src/engine/conditions/merge';
import { emptyProfile, profileFromSections } from '../src/engine/conditions/profile';
import { HISTORY_MAX } from '../src/engine/conditions/types';
import { emptySections, freshConditionProfile, useAnalysisStore } from '../src/store/analysis';
import {
  applyConditionChanges,
  dismissSuggestion,
  ensureProfile,
  resetFieldToAuto,
  revertConditionBatch,
} from '../src/lib/conditionProfileStore';
import { PRESETS, applyPresetState } from '../src/dev/presets';

const NOW = '2026-11-20T00:00:00.000Z';

beforeEach(() => {
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: freshConditionProfile() });
});

describe('P31 이력 상한', () => {
  it(`${HISTORY_MAX}묶음을 넘으면 오래된 것부터 지운다`, () => {
    let p = emptyProfile();
    for (let i = 0; i < HISTORY_MAX + 7; i++)
      p = applyChanges(p, [{ key: 'conditions.moveIn', value: i % 2 ? 'within_1y' : 'within_3m', source: 'user_edited' }], 'chip', {
        now: NOW,
        batchId: `b${i}`,
      }).profile;
    expect(p.history).toHaveLength(HISTORY_MAX);
    expect(p.history[0]!.id).toBe('b7');
    expect(capHistory(p.history)).toHaveLength(HISTORY_MAX);
  });
});

describe('P31 store 되돌리기', () => {
  it('칩 변경 묶음을 되돌리면 값·출처·잠금과 섹션 값이 함께 돌아간다', () => {
    applyPresetState(PRESETS[0]!.build());
    const before = ensureProfile().fields['regions.band']!;
    const o = applyConditionChanges(
      [
        { key: 'regions.band', value: ['20', '30'], source: 'user_edited' },
        { key: 'listing.use', value: 'jeonse', source: 'user_edited' },
      ],
      'chip',
    );
    expect(useAnalysisStore.getState().regions.bands).toEqual(['20', '30']);
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    revertConditionBatch(o.batch!.id);
    const st = useAnalysisStore.getState();
    expect(st.regions.bands).toBeUndefined();
    expect(st.regions.band).toBe('30');
    expect(st.listing.use).toBe('live');
    const after = ensureProfile();
    expect(after.fields['regions.band']).toMatchObject({ value: before.value, source: before.source, locked: before.locked });
    expect(after.fields['listing.use']).toMatchObject({ value: 'live', source: 'default', locked: false });
    expect(after.history.at(-1)?.revertOf).toBe(o.batch!.id);
  });

  it('자동값으로 되돌리기: 잠금을 풀고 자동값(S06 단지 평형대 → 30평대)', () => {
    applyPresetState(PRESETS[0]!.build());
    applyConditionChanges([{ key: 'regions.band', value: ['40+'], source: 'user_edited' }], 'chip');
    resetFieldToAuto('regions.band');
    const f = ensureProfile().fields['regions.band']!;
    expect(f).toMatchObject({ value: ['30'], locked: false });
    expect(['derived', 'default']).toContain(f.source);
    expect(useAnalysisStore.getState().regions.band).toBeUndefined();
  });

  it('잠긴 값에 온 제안을 그대로 두면 이력에 남는다', () => {
    applyPresetState(PRESETS[0]!.build());
    applyConditionChanges([{ key: 'listing.use', value: 'live', source: 'user_edited' }], 'chip');
    applyConditionChanges([{ key: 'listing.use', value: 'jeonse', source: 'llm_inferred' }], 'ai');
    const p = ensureProfile();
    expect(p.suggestions).toHaveLength(1);
    dismissSuggestion(p.suggestions[0]!.id);
    const q = ensureProfile();
    expect(q.suggestions).toHaveLength(0);
    expect(q.history.at(-1)?.note).toContain('그대로 두었어요');
  });

  it('자세히 입력으로 금액을 여러 번 고쳐도 한 묶음(5초 안)', () => {
    useAnalysisStore.setState({ conditionProfile: profileFromSections(emptySections(), { now: new Date().toISOString(), batchId: 'm' }) });
    const set = useAnalysisStore.getState().setSection;
    set('funding', { cashMan: 1 });
    ensureProfile();
    set('funding', { cashMan: 12 });
    ensureProfile();
    set('funding', { cashMan: 123 });
    const p = ensureProfile();
    const detail = p.history.filter((b) => b.via === 'detail');
    expect(detail).toHaveLength(1);
    expect(detail[0]!.lines.find((l) => l.key === 'funding.cashMan')?.after.value).toBe(123);
  });
});
