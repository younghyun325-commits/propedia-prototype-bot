// @vitest-environment jsdom
/**
 * P31 B persist v8 → v9. 시나리오 4개의 v8 저장본을 옮긴다.
 *  - v8 기본값과 같으면 default, 다르면 user(P40 '내가 고름') + 잠금 + 확인. 고른 선호 조건은 '꼭'. 보유 자산 세부가 있으면 합계는 derived.
 *  - 옮기기 전후의 최대 매입가·필요한 내 돈·전세 중앙값·조건에 맞는 단지 수·대출 한도가 같다(프로필 값을 섹션에 다시 써도 같음).
 *  - 손상 5종(깨진 JSON·모르는 필드·필수 누락·미래 버전·타입 오류)에서 하얗게 되지 않고 원본 백업 1개·안내 1회.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import {
  ANALYSIS_STORAGE_KEY,
  ANALYSIS_STORE_VERSION,
  emptySections,
  freshConditionProfile,
  migrateAnalysisState,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { RECOVERY_BACKUP_PREFIX, useRecoveryNotice } from '../src/store/recovery';
import { MIGRATION_NOTE, profileFromSections, writeFields } from '../src/engine/conditions/profile';
import { FIELD_DEFS } from '../src/engine/conditions/fields';
import { PROFILE_DAMAGED_MESSAGE, ensureProfile, resolveProfile } from '../src/lib/conditionProfileStore';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { assetRows } from '../src/engine/regions';
import { isPending } from '../src/engine/types';
import { countDataOf, maxPurchasePrice, modelOf, readData, s13Parts } from './helpers/p31Data';
import type { RentCompareFile } from '../src/data/rentCompare';

const NOW = '2026-11-20T00:00:00.000Z';

const v8Of = (presetId: (typeof PRESETS)[number]['id']) => {
  const p = PRESETS.find((x) => x.id === presetId)!.build();
  return {
    ...p.sections,
    analysisId: 'a1',
    updatedAt: 1,
    recent: [],
    nav: {},
    favorites: p.favorites,
    contactPlan: p.contactPlan,
    callPrep: p.callPrep,
    callLogs: p.callLogs,
  };
};

/** 화면 숫자 묶음 */
function numbers(s: AnalysisSections) {
  const { model } = modelOf(s);
  const parts = s13Parts(s);
  const rows = parts.flatMap((p) => assetRows(p));
  const fav = s.mortgage.selectedComplex;
  const rc = readData<RentCompareFile>('gangnam', 'rent-compare.json').rows.find(
    (r) => fav && r.complex_id === fav.complexId && r.area_band === fav.band,
  );
  const plan = model.plan && !isPending(model.plan) ? model.plan.value : null;
  const profile = profileFromSections(s, { now: NOW, batchId: 'x' });
  return {
    maxPurchase: maxPurchasePrice(s, model),
    fundsNeeded: rows.map((r) => r.funds_needed),
    jeonseMedian: rc?.jeonse_median_man ?? null,
    matches: countMatchingComplexes(profile, countDataOf(s)).value,
    loanLimit: plan ? JSON.stringify(plan) : null,
    equity: model.equityMan,
  };
}

describe('P31 v8 → v9 마이그레이션', () => {
  it('버전은 11(P42d), v8 저장본은 conditionProfile null(옮기기 전)로 읽히고 섹션은 그대로', () => {
    expect(ANALYSIS_STORE_VERSION).toBe(19); // A09a-2 v19(확인 요청 임시 저장)
    const v8 = v8Of('baseline');
    const out = migrateAnalysisState(structuredClone(v8), 8);
    expect(out.conditionProfile).toBeNull();
    expect(pickSections(out as unknown as AnalysisSections)).toEqual(pickSections(v8 as unknown as AnalysisSections));
  });

  for (const preset of PRESETS) {
    it(`${preset.id}: 출처 옮기기 + 전후 숫자 같음`, () => {
      const s = preset.build().sections;
      const p = profileFromSections(s, { now: NOW, batchId: 'm' });
      // 이력은 옮김 묶음 하나(줄 없음)
      expect(p.history).toEqual([{ id: 'm', at: NOW, via: 'migration', lines: [], note: MIGRATION_NOTE }]);
      for (const d of FIELD_DEFS) {
        const f = p.fields[d.key]!;
        expect(f, d.key).toBeDefined();
        if (f.source === 'user') expect([d.key, f.locked, f.confirmed]).toEqual([d.key, true, true]);
        else expect([d.key, f.locked, f.confirmed]).toEqual([d.key, false, false]);
      }
      // 기본값과 같으면 default
      expect(p.fields['listing.use']!.source).toBe(s.listing.use === 'live' ? 'default' : 'user');
      // 고른 선호 조건 → '꼭'
      for (const e of s.preferences.education ?? []) expect(p.fields[`pref.${e.key}`]!.value).toEqual({ selected: true, level: 'must' });
      // 보유 자산 세부가 있으면 합계는 derived(세부의 합)
      const f = s.funding;
      const sum = [f.cashMan, f.disposableAssetsMan, f.returningDepositMan];
      if (sum.some((x) => x !== undefined && x !== null))
        expect(p.fields['funding.totalAssetsMan']).toMatchObject({ source: 'derived', value: sum.reduce<number>((a, x) => a + (x ?? 0), 0) });
      // 프로필 값을 섹션에 다시 써도 숫자가 같다
      const back = writeFields(s, FIELD_DEFS.map((d) => ({ key: d.key, field: p.fields[d.key]! })));
      expect(numbers(back)).toEqual(numbers(s));
    });
  }

  it('S09에서 고른 검토 가격 → user_edited + 잠금', () => {
    const s = PRESETS[0]!.build().sections;
    s.funding = { ...s.funding, chosen: { mortgage: 1000, credit: 0, priceBasis: 's09_max', price: 150000, chosenAt: NOW } };
    const p = profileFromSections(s, { now: NOW, batchId: 'm' });
    expect(p.fields['funding.chosen']).toMatchObject({ value: 150000, source: 'user', locked: true });
  });

  it('S06에서 고른 단지 평형대(저장값 없음) → derived', () => {
    const s: AnalysisSections = {
      ...emptySections(),
      mortgage: { selectedComplex: { complexId: 'x', name: 'x', band: '20', assetType: 'apartment' } },
    };
    expect(profileFromSections(s, { now: NOW, batchId: 'm' }).fields['regions.band']).toMatchObject({ value: ['20'], source: 'derived' });
  });

  it('resolveProfile(null)은 옮기고, 이후 자세히 입력(setSection)으로 바뀐 값은 user_edited(via detail)', () => {
    const s = emptySections();
    const p = resolveProfile(null, s, { now: NOW });
    expect(p.history[0]!.note).toBe(MIGRATION_NOTE);
    const s2 = { ...s, listing: { ...s.listing, use: 'jeonse' as const } };
    const p2 = resolveProfile(p, s2, { now: NOW });
    expect(p2.fields['listing.use']).toMatchObject({ value: 'jeonse', source: 'user', locked: true });
    expect(p2.history.at(-1)).toMatchObject({ via: 'detail', lines: [{ key: 'listing.use' }] });
    // 새 분석(빈 프로필)은 옮김 기록 없이 채운다
    expect(resolveProfile(freshConditionProfile(), s, { now: NOW }).history).toEqual([]);
  });
});

describe('P31 v9 손상 복구', () => {
  beforeEach(() => {
    localStorage.clear();
    useRecoveryNotice.setState({ message: null });
  });
  const backups = () => Object.keys(localStorage).filter((k) => k.startsWith(RECOVERY_BACKUP_PREFIX));
  async function rehydrate(raw: string) {
    useAnalysisStore.setState({ ...emptySections(), favorites: [], callLogs: [], contactPlan: [], callPrep: {}, conditionProfile: freshConditionProfile() });
    useRecoveryNotice.setState({ message: null });
    localStorage.setItem(ANALYSIS_STORAGE_KEY, raw);
    await useAnalysisStore.persist.rehydrate();
  }
  const v9 = () => {
    const v8 = v8Of('baseline');
    return { ...v8, conditionProfile: profileFromSections(v8 as unknown as AnalysisSections, { now: NOW, batchId: 'm' }) };
  };

  it('정상 v9 저장값은 안내 없이 그대로', async () => {
    await rehydrate(JSON.stringify({ state: v9(), version: 9 }));
    expect(useRecoveryNotice.getState().message).toBeNull();
    expect(useAnalysisStore.getState().conditionProfile?.fields['listing.use']).toBeDefined();
    ensureProfile();
    expect(useRecoveryNotice.getState().message).toBeNull();
  });

  it('(1) 깨진 JSON → 기본값·백업·안내', async () => {
    await rehydrate('{"state": {"conditionProfile": {');
    expect(backups()).toHaveLength(1);
    expect(useRecoveryNotice.getState().message).not.toBeNull();
    expect(() => ensureProfile()).not.toThrow();
  });

  it('(2) 모르는 필드 → 버림·안내 한 번(지금 버전 저장값 — 옛 버전은 필드가 달라 세지 않음, recovery)', async () => {
    await rehydrate(JSON.stringify({ state: { ...v9(), extra: 1 }, version: ANALYSIS_STORE_VERSION }));
    expect((useAnalysisStore.getState() as unknown as Record<string, unknown>).extra).toBeUndefined();
    expect(backups()).toHaveLength(1);
    expect(useRecoveryNotice.getState().message).not.toBeNull();
  });

  it('(3) 필수 누락(conditionProfile.fields 없음) → 섹션에서 다시 만듦', async () => {
    const s = v9() as Record<string, unknown>;
    s.conditionProfile = { history: [] };
    await rehydrate(JSON.stringify({ state: s, version: 9 }));
    expect(useAnalysisStore.getState().conditionProfile).toBeNull();
    const p = ensureProfile();
    expect(p.fields['funding.totalAssetsMan']).toMatchObject({ source: 'derived', value: 120000 });
    expect(backups()).toHaveLength(1);
  });

  it('(4) 미래 버전 → 형식이 맞는 부분만, 백업·안내', async () => {
    await rehydrate(JSON.stringify({ state: v9(), version: 99 }));
    expect(backups()).toHaveLength(1);
    expect(useRecoveryNotice.getState().message).not.toBeNull();
    expect(useAnalysisStore.getState().funding.cashMan).toBe(80000);
  });

  it('(5-a) P40 v9 저장값의 알 수 없는 출처 → 값은 그대로 두고 출처만 AI가 채움(llm), 안내 없음', async () => {
    const s = v9();
    (s.conditionProfile.fields['listing.use'] as unknown as Record<string, unknown>).source = 'hacker';
    await rehydrate(JSON.stringify({ state: s, version: 9 }));
    expect(useRecoveryNotice.getState().message).toBeNull();
    const p = ensureProfile();
    expect(p.fields['listing.use']).toMatchObject({ value: 'live', source: 'llm', locked: false });
    expect(useRecoveryNotice.getState().message).toBeNull();
    expect(backups()).toHaveLength(0);
  });

  it('(5) 타입 오류(v10 저장값의 출처 값이 틀림) → 처음 쓸 때 zod로 걸러 섹션에서 다시 만들고 백업 1개·안내 한 번', async () => {
    const s = v9();
    (s.conditionProfile.fields['listing.use'] as unknown as Record<string, unknown>).source = 'hacker';
    await rehydrate(JSON.stringify({ state: s, version: 10 }));
    expect(useRecoveryNotice.getState().message).toBeNull();
    const p = ensureProfile();
    expect(p.fields['listing.use']!.source).toBe('default');
    expect(useRecoveryNotice.getState().message).toBe(PROFILE_DAMAGED_MESSAGE);
    expect(backups()).toHaveLength(1);
    // 두 번째부터는 다시 만들지 않는다
    useRecoveryNotice.setState({ message: null });
    ensureProfile();
    expect(useRecoveryNotice.getState().message).toBeNull();
  });
});
