/** A05-0 B 화면 검사 `--preset`: 인자 처리, 없는 이름 거부, 저장 글 = 앱 저장 함수(partialize)·지금 버전, 확인 판은 모든 칸 확인됨 */
import { describe, expect, it } from 'vitest';
import { INTAKE_PRESET_IDS, intakePersistedJson, parsePresetArg } from '../../scripts/review/intakePreset';
import { ANALYSIS_STORE_VERSION, migrateAnalysisState } from '../../src/store/analysis';

describe('A05-0 --preset', () => {
  it('인자 없으면 null, 쉼표로 여러 개', () => {
    expect(parsePresetArg(['--routes', '/list'])).toBeNull();
    expect(parsePresetArg(['--routes', '/list', '--preset', 'N1c,N3c'])).toEqual(['N1c', 'N3c']);
  });
  it('없는 프리셋 이름·빈 값은 거부', () => {
    expect(() => parsePresetArg(['--preset', 'N9'])).toThrow(/모르는 프리셋/);
    expect(() => parsePresetArg(['--preset', 'N1c,baseline'])).toThrow(/baseline/);
    expect(() => parsePresetArg(['--preset'])).toThrow(/이름이 없어요/);
  });
  it('쓸 수 있는 이름 = N1~N4 + 확인 판', () => {
    expect(INTAKE_PRESET_IDS).toEqual(['N1', 'N1c', 'N2', 'N2c', 'N3', 'N3c', 'N4', 'N4c']);
  });
  it('저장 글: 지금 저장 버전 + 프로필(확인 판은 모든 칸 확인됨) + 앱 마이그레이션으로 그대로 읽힘', () => {
    const j = JSON.parse(intakePersistedJson('N1c')) as { state: Record<string, unknown>; version: number };
    expect(j.version).toBe(ANALYSIS_STORE_VERSION);
    const prof = j.state.profile as { fields: Record<string, { confirmed: boolean }> };
    expect(Object.values(prof.fields).every((x) => x.confirmed)).toBe(true);
    const raw = JSON.parse(intakePersistedJson('N1')) as { state: { profile: { fields: Record<string, { confirmed: boolean }> } } };
    expect(Object.values(raw.state.profile.fields).some((x) => !x.confirmed)).toBe(true);
    const back = migrateAnalysisState(j.state, j.version) as { profile: unknown };
    expect(back.profile).toEqual(j.state.profile);
  });
});
