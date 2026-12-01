// @vitest-environment jsdom
/**
 * P40 C-2 persist v9 → v10: 옛 출처 값을 0-C 5가지로(값은 그대로). 대응표(docs/plan/P40-condition-survey.md 3절):
 * user_edited → user, user_stated(질문 3개 구간) → user, user_stated(그 밖) → said, llm_inferred → llm, derived·default 그대로,
 * 알 수 없는 값 → 값은 지우지 않고 출처만 llm(사용자가 고른 것처럼 보이지 않게, 개수 기록). v8 이하 → v10도 이어서 된다. 옛 #c= 링크 읽기.
 * 시나리오 4개로 옮긴 개수를 센다(보고서 8번).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import {
  ANALYSIS_STORAGE_KEY,
  ANALYSIS_STORE_VERSION,
  emptySections,
  lastSourceMigration,
  migrateAnalysisState,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { LEGACY_QUICK3_RANGE_BASIS, migrateProfileSources, needsSourceMigration } from '../src/domain/conditionSources';
import { profileFromSections } from '../src/engine/conditions/profile';
import { ConditionProfileSchema } from '../src/engine/conditions/schema';
import { SHARE_FORMAT_VERSION, serializeForShare } from '../src/engine/conditions/share';
import { ensureProfile, resolveProfile } from '../src/lib/conditionProfileStore';
import { QUICK3_RANGE_BASIS } from '../src/lib/quickStart';
import type { ConditionProfile } from '../src/engine/conditions/types';

const NOW = '2026-11-20T00:00:00.000Z';
const LEGACY: Record<string, string> = { user: 'user_edited', said: 'user_stated', llm: 'llm_inferred', derived: 'derived', default: 'default' };

/** v9 형식(옛 출처 이름)으로 되돌린 프로필 — 실제 v9 저장값과 같은 모양 */
function asV9(p: ConditionProfile): Record<string, unknown> {
  const back = (f: { source: string } & Record<string, unknown>) => ({ ...f, source: LEGACY[f.source] ?? f.source });
  return {
    ...p,
    fields: Object.fromEntries(Object.entries(p.fields).map(([k, f]) => [k, back(f as never)])),
    history: p.history.map((b) => ({ ...b, lines: b.lines.map((l) => ({ ...l, before: l.before ? back(l.before as never) : null, after: back(l.after as never) })) })),
  };
}

describe('P40 v9 → v10 대응표', () => {
  // P42d: v11(why)로 올렸다 — v10 → v11은 tests/p42d-persist-v11
  it('버전 19(A09a-2 확인 요청 임시 저장)', () => expect(ANALYSIS_STORE_VERSION).toBe(19));

  it('필드 하나씩: user_edited → user(잠금), user_stated(구간) → user, user_stated → said, llm_inferred → llm, derived·default 그대로', () => {
    const f = (source: string, basis?: string) => ({ value: 1, source, locked: source === 'user_edited', confirmed: false, updatedAt: NOW, ...(basis ? { basis } : {}) });
    const r = migrateProfileSources({
      fields: {
        a: f('user_edited'),
        b: f('user_stated', QUICK3_RANGE_BASIS),
        c: f('user_stated'),
        d: f('llm_inferred'),
        e: f('derived'),
        g: f('default'),
        h: f('hacker'),
      },
      history: [],
      suggestions: [{ id: 's', key: 'a', value: 2, source: 'llm_inferred', message: 'm', at: NOW, via: 'ai' }],
      lastCount: null,
    });
    const out = r.profile as ConditionProfile;
    expect(Object.fromEntries(Object.entries(out.fields).map(([k, x]) => [k, [x.source, x.locked, x.value]]))).toEqual({
      a: ['user', true, 1],
      b: ['user', true, 1],
      c: ['said', false, 1],
      d: ['llm', false, 1],
      e: ['derived', false, 1],
      g: ['default', false, 1],
      h: ['llm', false, 1],
    });
    expect(out.suggestions[0]!.source).toBe('llm');
    expect(r.tally).toEqual({ moved: { user_edited: 1, user_stated: 2, llm_inferred: 1, derived: 1, default: 1 }, unknown: 1 });
    expect(LEGACY_QUICK3_RANGE_BASIS).toBe(QUICK3_RANGE_BASIS);
  });

  for (const preset of PRESETS)
    it(`${preset.id}: v9 저장본 → v10, 값 그대로·형식 통과·옮긴 개수`, () => {
      const s = preset.build().sections;
      const p = profileFromSections(s, { now: NOW, batchId: 'm' });
      const v9 = asV9(p);
      expect(needsSourceMigration(v9)).toBe(true);
      const out = migrateAnalysisState({ ...s, conditionProfile: v9 }, 9) as { conditionProfile: ConditionProfile };
      expect(ConditionProfileSchema.safeParse(out.conditionProfile).success).toBe(true);
      expect(needsSourceMigration(out.conditionProfile)).toBe(false);
      for (const [k, f] of Object.entries(p.fields)) expect([k, out.conditionProfile.fields[k]!.source, out.conditionProfile.fields[k]!.value]).toEqual([k, f.source, f.value]);
      console.info(`[P40 v10] ${preset.id} 옮긴 출처: ${JSON.stringify(lastSourceMigration)}`);
      expect(lastSourceMigration!.unknown).toBe(0);
    });

  it('v8 이하 → v10: 프로필 null(처음 쓸 때 섹션에서 새 출처로 만듦)', () => {
    const s = PRESETS[0]!.build().sections;
    for (const v of [2, 5, 8]) expect(migrateAnalysisState({ ...s }, v).conditionProfile).toBeNull();
    const p = resolveProfile(null, s, { now: NOW });
    expect(Object.values(p.fields).every((f) => ['user', 'said', 'llm', 'derived', 'default'].includes(f.source))).toBe(true);
  });

  it('v10 저장값은 그대로(다시 옮기지 않음)', () => {
    const s = PRESETS[0]!.build().sections;
    const p = profileFromSections(s, { now: NOW, batchId: 'm' });
    // v10 → v11은 why 형식만 보므로 값·출처는 그대로(객체는 새로 만들 수 있음)
    expect(migrateAnalysisState({ ...s, conditionProfile: p }, 10).conditionProfile).toEqual(p);
    expect(migrateAnalysisState({ ...s, conditionProfile: p }, 11).conditionProfile).toBe(p);
  });
});

describe('P40 v10 실제 저장값 읽기(rehydrate)', () => {
  beforeEach(() => localStorage.clear());
  it('v9 저장값을 읽으면 새 출처로, 화면 프로필도 그대로', async () => {
    const s = PRESETS[0]!.build().sections as AnalysisSections;
    const v9 = asV9(profileFromSections(s, { now: NOW, batchId: 'm' }));
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
    localStorage.setItem(ANALYSIS_STORAGE_KEY, JSON.stringify({ state: { ...s, analysisId: 'a', updatedAt: 1, recent: [], nav: {}, favorites: [], contactPlan: [], callPrep: {}, callLogs: [], conditionProfile: v9 }, version: 9 }));
    await useAnalysisStore.persist.rehydrate();
    const p = ensureProfile();
    expect(p.fields['regions.band']!.source).toBe('user');
    expect(p.fields['funding.totalAssetsMan']!.source).toBe('derived');
  });
});

describe('P40 #c= 공유 형식 그대로', () => {
  it('형식 버전 1, 출처를 담지 않음(새 출처도 같은 결과), 옛 프로필(v9 출처)로 만든 링크와 같다', () => {
    expect(SHARE_FORMAT_VERSION).toBe(1);
    const s = PRESETS[1]!.build().sections;
    const p = profileFromSections(s, { now: NOW, batchId: 'm' });
    const now = serializeForShare(p);
    const old = serializeForShare(migrateProfileSources(asV9(p)).profile as ConditionProfile);
    expect(old).toEqual(now);
    expect(JSON.stringify(now)).not.toMatch(/source|user_edited|llm/);
  });
});
