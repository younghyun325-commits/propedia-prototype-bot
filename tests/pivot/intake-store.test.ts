// @vitest-environment jsdom
/**
 * A02-1 F 저장 v17: v1~v16 저장값이 모두 v17로(기존 값 보존, profile null·profileHistory 빈 목록), v17 형식 정리, 손상 복구 그대로, 이력 20개 상한.
 */
import { describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, emptySections, migrateAnalysisState, useAnalysisStore } from '../../src/store/analysis';
import { salvageState } from '../../src/store/recovery';
import { PROFILE_HISTORY_MAX, emptyIntake, setIntakeField } from '../../src/domain/intakeProfile';

const AT = '2026-12-01T00:00:00.000Z';
const old = (v: number) => ({
  ...emptySections(),
  analysisId: 'a1',
  updatedAt: 1,
  recent: [],
  nav: {},
  favorites: [{ key: 'complex:kapt:A13583507', kind: 'complex', id: 'kapt:A13583507', bjd_code: '1168010600', area_band: '30', added_at: AT, order: 0 }],
  funding: { cashMan: 30000 },
  ...(v >= 15 ? { purpose: 'first_home', pathTouchedByUser: true } : {}),
});

describe('A02 F 저장 v17', () => {
  it('버전 19(A09a-2 확인 요청 임시 저장 — v17 내용은 그대로)', () => expect(ANALYSIS_STORE_VERSION).toBe(19));
  for (let v = 1; v <= 16; v++)
    it(`v${v} → v17: profile null · profileHistory []${v >= 2 ? ' · 기존 값 보존' : ''}`, () => {
      const out = migrateAnalysisState(old(v), v);
      expect(out.profile).toBeNull();
      expect(out.profileHistory).toEqual([]);
      if (v >= 2) expect((out.funding as { cashMan?: number }).cashMan).toBe(30000);
      if (v >= 15) expect(out.purpose).toBe('first_home');
    });
  it('v17: 형식이 맞는 프로필은 그대로, 틀린 칸은 버림', () => {
    const p = setIntakeField(emptyIntake(AT), 'cash_band', 'c4', 'user', { at: AT });
    const out = migrateAnalysisState({ ...old(17), profile: { ...p, fields: { ...p.fields, income_band: { value: 12345, source: 'user', confirmed: true, at: AT } } }, profileHistory: [p, 'x'] }, 17);
    expect(out.profile).toEqual(p);
    expect(out.profileHistory).toEqual([p]);
  });
  it('손상 복구: 모르는 키는 세고, profile·profileHistory는 아는 키(형식만 정리)', () => {
    const r = salvageState({ ...old(17), profile: { bad: true }, profileHistory: 'x', weird: 1 }, { sectionKeys: Object.keys(emptySections()), defaults: emptySections() as never, countUnknown: true });
    expect(r.dropped).toEqual(['weird']);
    expect(r.state.profile).toBeNull();
    expect(r.state.profileHistory).toEqual([]);
  });
  it('setIntakeProfile: 이전 값은 이력 맨 앞, 최대 20개', () => {
    useAnalysisStore.setState({ profile: null, profileHistory: [] });
    for (let i = 0; i < 23; i++) {
      const at = `2026-12-01T00:00:${String(i).padStart(2, '0')}.000Z`;
      useAnalysisStore.getState().setIntakeProfile(setIntakeField(emptyIntake(at), 'loan', i % 2 === 0, 'user', { at }));
    }
    const s = useAnalysisStore.getState();
    expect(s.profileHistory).toHaveLength(PROFILE_HISTORY_MAX);
    expect(s.profileHistory[0]!.updatedAt).toBe('2026-12-01T00:00:21.000Z');
    expect(s.profile!.updatedAt).toBe('2026-12-01T00:00:22.000Z');
  });
});
