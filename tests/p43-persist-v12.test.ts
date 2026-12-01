/**
 * P43 E persist v11 → v12: 대화 준비 "물어봤음"(interestAsked) 칸을 더한다. 옛 값에는 없어 빈 값, 관심 단지·연락 준비·조건 프로필은 그대로.
 * 손상 복구(recovery salvageState)도 같은 칸을 정리한다. 관심 단지 형식(P14)은 바꾸지 않는다(담은 시각 added_at은 원래 있음).
 */
import { describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, emptySections, migrateAnalysisState } from '../src/store/analysis';
import { sanitizeInterestAsked, toggleAskedIn, INTEREST_ASKED_MAX_IDS } from '../src/store/favorites';
import { salvageState } from '../src/store/recovery';

const FAV = { key: 'complex:kapt:A1', kind: 'complex', id: 'kapt:A1', bjd_code: '1168010600', area_band: '30', added_at: '2026-11-20T01:02:03.000Z', memo: '메모', order: 0 };

describe('P43 persist v12', () => {
  it('버전 19(A09a-2 — v12 내용은 그대로)', () => expect(ANALYSIS_STORE_VERSION).toBe(19));
  it('v11 → v12: 관심 단지(담은 시각·메모·평형대 포함)·연락 준비·조건 프로필 그대로, interestAsked 빈 값', () => {
    const v11 = {
      ...emptySections(),
      analysisId: 'x',
      updatedAt: 1,
      recent: [],
      nav: {},
      favorites: [FAV],
      contactPlan: [{ complexKey: FAV.key, brokerId: 'B1', addedAt: '2026-11-21' }],
      callPrep: {},
      callLogs: [],
      conditionProfile: null,
    };
    const out = migrateAnalysisState(v11, 11);
    expect(out.favorites).toEqual([FAV]);
    expect(out.contactPlan).toEqual(v11.contactPlan);
    expect(out.interestAsked).toEqual({});
    expect(out.conditionProfile).toBeNull();
  });
  it('v12 값은 형식이 맞는 칸만 남는다', () => {
    const out = migrateAnalysisState({ ...emptySections(), favorites: [FAV], interestAsked: { [FAV.key]: ['listing', 'asking', 3, 'listing'], bad: ['x'], 'complex:kapt:B': 'no' } }, 12);
    expect(out.interestAsked).toEqual({ [FAV.key]: ['listing', 'asking'] });
  });
  it('손상 복구도 interestAsked를 알고 정리한다(모르는 칸으로 세지 않음)', () => {
    const r = salvageState({ ...emptySections(), favorites: [FAV], interestAsked: { [FAV.key]: ['asking'] } }, { sectionKeys: Object.keys(emptySections()), defaults: emptySections() as never, countUnknown: true });
    expect(r.state.interestAsked).toEqual({ [FAV.key]: ['asking'] });
    expect(r.dropped).not.toContain('interestAsked');
  });
  it('물어봤음 체크 넣기·빼기(순수), 50개 상한', () => {
    let m = toggleAskedIn({}, FAV.key, 'asking');
    expect(m).toEqual({ [FAV.key]: ['asking'] });
    m = toggleAskedIn(m, FAV.key, 'asking');
    expect(m).toEqual({});
    let big = {};
    for (let i = 0; i < 60; i++) big = toggleAskedIn(big, FAV.key, `q${i}`);
    expect((big as Record<string, string[]>)[FAV.key]).toHaveLength(INTEREST_ASKED_MAX_IDS);
    expect(sanitizeInterestAsked([1, 2])).toEqual({});
  });
});
