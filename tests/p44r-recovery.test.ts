// @vitest-environment jsdom
/**
 * P44R B2 저장 복구 안내("저장된 내용 일부를 읽지 못해 새로 시작했어요…")가 정상 사용 중에 뜨지 않는지.
 * 원인: zustand persist는 저장값이 없을 때(처음 방문·저장소를 비운 브라우저)도 merge(undefined, …)를 부르는데,
 * recoveringMerge가 그것을 "(전체)를 버림"으로 세어 처음 방문마다 안내가 떴다(P20부터, 운영에서 영현 확인).
 *  - 처음 방문(빈 저장소): 안내 0번·백업 0개
 *  - 지금 코드로 저장 → 다시 읽기 10번: 안내 0번, 즐겨찾기·물어봤음 체크·조건 값·출처·why 그대로
 *  - known = 지금 store가 쓰는 최상위 키 전부(실제로 저장된 키를 salvageState로 읽어 버린 것 0 — 키를 더하면 여기서 잡힌다)
 *  - v9·v10·v11 모양 저장값 → 지금 버전: 안내 0번(조건 프로필 zod 검사 포함), 즐겨찾기·섹션 보존
 *  - 미래 버전·깨진 JSON은 안내 1번(의도) + 콘솔 [recovery] 한 줄(값 없음)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANALYSIS_STORAGE_KEY, ANALYSIS_STORE_VERSION, emptySections, useAnalysisStore } from '../src/store/analysis';
import { RECOVERY_BACKUP_PREFIX, salvageState, useRecoveryNotice } from '../src/store/recovery';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { applyPresetState, presetById } from '../src/dev/presets';
import type { ConditionProfile } from '../src/engine/conditions/types';

const FAV = { key: 'complex:kapt:A13583507', kind: 'complex', id: 'kapt:A13583507', bjd_code: '1168010600', area_band: '30', added_at: '2026-11-20T01:02:03.000Z', memo: '메모', order: 0 };
const backups = () => Object.keys(localStorage).filter((k) => k.startsWith(RECOVERY_BACKUP_PREFIX));

async function reload(raw: string | null) {
  // setState가 persist 저장을 일으키므로 먼저 상태를 비우고 그다음 원본을 둔다(store-corruption과 같은 방식)
  useAnalysisStore.setState({ ...emptySections(), favorites: [], callLogs: [], contactPlan: [], callPrep: {}, interestAsked: {}, conditionProfile: null });
  localStorage.removeItem(ANALYSIS_STORAGE_KEY);
  if (raw !== null) localStorage.setItem(ANALYSIS_STORAGE_KEY, raw);
  useRecoveryNotice.setState({ message: null });
  await useAnalysisStore.persist.rehydrate();
}

let info: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  localStorage.clear();
  useRecoveryNotice.setState({ message: null });
  info = vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => info.mockRestore());

/** 지금 코드로 쓰인 저장값(관심 단지·물어봤음·AI 추론 why 포함) */
function saveCurrent(): string {
  const st = presetById('baseline').build();
  applyPresetState({ ...st, favorites: [FAV as never] });
  const p = ensureProfile();
  const f = p.fields['listing.use']!;
  const withWhy: ConditionProfile = { ...p, fields: { ...p.fields, 'listing.use': { ...f, source: 'llm', why: '이전 대화에서 실거주를 말했어요' } } };
  useAnalysisStore.setState({ conditionProfile: withWhy });
  useAnalysisStore.getState().toggleInterestAsked(FAV.key, 'asking');
  return localStorage.getItem(ANALYSIS_STORAGE_KEY)!;
}

describe('P44R B2 처음 방문', () => {
  it('빈 저장소: 안내 0번·백업 0개·콘솔 0줄', async () => {
    await reload(null);
    expect(useRecoveryNotice.getState().message).toBeNull();
    expect(backups()).toHaveLength(0);
    expect(info.mock.calls.filter((c: unknown[]) => String(c[0]).startsWith('[recovery]'))).toHaveLength(0);
  });
});

describe('P44R B2 지금 코드로 저장 → 다시 읽기', () => {
  it('다시 읽기 10번: 안내 0번, 즐겨찾기·물어봤음·조건 값·출처·why 그대로', async () => {
    const raw = saveCurrent();
    const before = JSON.parse(raw).state;
    let notices = 0;
    for (let i = 0; i < 10; i++) {
      await reload(localStorage.getItem(ANALYSIS_STORAGE_KEY) ?? raw);
      ensureProfile();
      if (useRecoveryNotice.getState().message) notices += 1;
    }
    expect(notices).toBe(0);
    expect(backups()).toHaveLength(0);
    const st = useAnalysisStore.getState();
    expect(st.favorites.map((f) => f.key)).toEqual([FAV.key]);
    expect(st.interestAsked).toEqual({ [FAV.key]: ['asking'] });
    expect(st.conditionProfile!.fields['listing.use']).toMatchObject({ source: 'llm', why: '이전 대화에서 실거주를 말했어요' });
    expect(st.funding).toEqual(before.funding);
    expect(st.conditionProfile!.fields).toEqual(before.conditionProfile.fields);
  });

  it('known = 지금 store가 쓰는 최상위 키 전부(저장된 키를 읽어 버린 것 0)', () => {
    const state = JSON.parse(saveCurrent()).state as Record<string, unknown>;
    const r = salvageState(state, { sectionKeys: Object.keys(emptySections()), defaults: emptySections() as never, countUnknown: true });
    expect(r.dropped).toEqual([]);
    // 저장된 최상위 키가 salvage 결과에 모두 있다(다음에 store 키를 더하고 known을 빠뜨리면 여기서 실패)
    for (const k of Object.keys(state)) expect(r.state).toHaveProperty(k);
  });
});

describe('P44R B2 옛 버전 저장값', () => {
  const asVersion = (v: number) => {
    const state = JSON.parse(saveCurrent()).state as Record<string, unknown>;
    const p = state.conditionProfile as ConditionProfile;
    const fields: Record<string, unknown> = {};
    for (const [k, f] of Object.entries(p.fields)) {
      const x = { ...(f as unknown as Record<string, unknown>) };
      if (v <= 10) delete x.why;
      // v9 출처 이름(P31): user → user_edited, said → user_stated, llm → llm_inferred
      if (v === 9) x.source = ({ user: 'user_edited', said: 'user_stated', llm: 'llm_inferred' } as Record<string, string>)[x.source as string] ?? x.source;
      fields[k] = x;
    }
    const out: Record<string, unknown> = { ...state, conditionProfile: { ...p, fields } };
    if (v <= 11) delete out.interestAsked;
    return JSON.stringify({ state: out, version: v });
  };
  for (const v of [9, 10, 11]) {
    it(`v${v} → v${ANALYSIS_STORE_VERSION}: 안내 0번(프로필 검사 포함), 즐겨찾기·섹션 보존`, async () => {
      const raw = asVersion(v);
      const before = JSON.parse(raw).state;
      await reload(raw);
      ensureProfile();
      expect(useRecoveryNotice.getState().message).toBeNull();
      expect(backups()).toHaveLength(0);
      const st = useAnalysisStore.getState();
      expect(st.favorites.map((f) => f.key)).toEqual([FAV.key]);
      expect(st.funding).toEqual(before.funding);
      expect(st.listing).toEqual(before.listing);
    });
  }
});

describe('P44R B2 의도된 안내', () => {
  it('미래 버전: 안내 1번 + 콘솔 한 줄(값 없음)', async () => {
    const raw = JSON.stringify({ state: { ...JSON.parse(saveCurrent()).state }, version: ANALYSIS_STORE_VERSION + 1 });
    await reload(raw);
    expect(useRecoveryNotice.getState().message).toContain('저장된 내용 일부를 읽지 못해 새로 시작했어요');
    const lines = info.mock.calls.map((c: unknown[]) => String(c[0])).filter((s: string) => s.startsWith('[recovery]'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(new RegExp(`^\\[recovery\\] reason=future-version v${ANALYSIS_STORE_VERSION + 1}>v${ANALYSIS_STORE_VERSION} backup=${RECOVERY_BACKUP_PREFIX}`));
    expect(lines[0]).not.toContain('80000');
  });
  it('깨진 JSON: 안내 1번 + 콘솔 reason=broken-json', async () => {
    await reload('{"state": {"funding": {"cashMan": 1');
    expect(useRecoveryNotice.getState().message).toContain('살릴 수 있는 기록은 없었어요');
    const lines = info.mock.calls.map((c: unknown[]) => String(c[0])).filter((s: string) => s.startsWith('[recovery]'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('reason=broken-json');
  });
});
