// @vitest-environment jsdom
/**
 * DS8 H-78(b)(D523): 새 흐름은 store `profile`만 읽는다. 옛 조건 프로필 같은 칸은 새 칸이 비었을 때 한 번만 옮기고,
 * 새 칸 값을 옛 조건 프로필에 쓰지 않는다. 저장 형식(키·버전 19)은 그대로.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { ensureProfile } from '../../src/lib/conditionProfileStore';
import { currentIntakeView, ensureLegacyCopied, saveIntake } from '../../src/lib/intakeStore';
import { setIntakeField } from '../../src/domain/intakeProfile';

const persistedKeys = (): string[] => {
  const opts = useAnalysisStore.persist.getOptions();
  return Object.keys(opts.partialize!(useAnalysisStore.getState()) as object).sort();
};

beforeEach(() => {
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [] });
});

describe('DS8 H-78(b) store', () => {
  it('옛 값만 있으면 옮긴다(한 번)', () => {
    useAnalysisStore.getState().setSection('listing', { use: 'jeonse' });
    ensureProfile();
    expect(useAnalysisStore.getState().profile).toBeNull();
    expect(currentIntakeView().use?.value).toBe('rent');
    ensureLegacyCopied();
    const p = useAnalysisStore.getState().profile!;
    expect(p.fields.use).toMatchObject({ value: 'rent', confirmed: true });
    ensureLegacyCopied();
    expect(useAnalysisStore.getState().profile).toBe(p);
  });
  it('새 값이 있으면 그대로이고, 새 값을 옛 조건 프로필에 쓰지 않는다', () => {
    useAnalysisStore.getState().setSection('listing', { use: 'jeonse' });
    const condBefore = ensureProfile().fields['listing.use']?.value;
    saveIntake((p) => setIntakeField(p, 'use', 'live', 'user', { at: '2026-12-03T00:00:00.000Z' }), { purpose: false });
    expect(useAnalysisStore.getState().profile!.fields.use!.value).toBe('live');
    expect(ensureProfile().fields['listing.use']?.value).toBe(condBefore);
  });
  it('둘 다 없으면 비어 있다', () => {
    ensureLegacyCopied();
    const p = useAnalysisStore.getState().profile;
    expect(p?.fields.use).toBeUndefined();
    expect(currentIntakeView().use).toBeUndefined();
  });
  it('저장 키·버전 그대로', () => {
    const before = persistedKeys();
    useAnalysisStore.getState().setSection('listing', { use: 'jeonse' });
    ensureProfile();
    ensureLegacyCopied();
    expect(persistedKeys()).toEqual(before);
    expect(ANALYSIS_STORE_VERSION).toBe(19);
    expect(useAnalysisStore.persist.getOptions().version).toBe(19);
  });
});
