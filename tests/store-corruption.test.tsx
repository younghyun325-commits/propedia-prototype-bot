/**
 * P20 C-6 저장값 손상 복구. localStorage(propedia-analysis-v1)를 (a) 깨진 JSON (b) 알 수 없는 필드 (c) 필수 섹션 누락 (d) 미래 버전으로 두고
 * store를 다시 읽힌 뒤: 앱이 하얗게 되지 않고(S01 렌더), 형식이 맞는 즐겨찾기·통화 기록은 남고, 원본은 백업 키 하나에, 안내가 한 번 뜬다.
 * 정상 저장값·옛 버전 마이그레이션에서는 안내가 뜨지 않는다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { ANALYSIS_STORAGE_KEY, ANALYSIS_STORE_VERSION, emptySections, useAnalysisStore } from '../src/store/analysis';
import { RECOVERY_BACKUP_PREFIX, recoveryMessage, salvageState, useRecoveryNotice } from '../src/store/recovery';
import { presetById } from '../src/dev/presets';

beforeEach(() => {
  installFetch();
  localStorage.clear();
  useRecoveryNotice.setState({ message: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const good = () => {
  const p = presetById('baseline').build();
  return { ...p.sections, analysisId: 'a1', updatedAt: 1, recent: [], nav: {}, favorites: p.favorites, contactPlan: p.contactPlan, callPrep: p.callPrep, callLogs: p.callLogs };
};
const backups = () => Object.keys(localStorage).filter((k) => k.startsWith(RECOVERY_BACKUP_PREFIX));

async function rehydrate(raw: string) {
  // setState가 persist 저장을 일으키므로 먼저 비우고 그다음 원본을 쓴다
  useAnalysisStore.setState({ ...emptySections(), favorites: [], callLogs: [], contactPlan: [], callPrep: {} });
  useRecoveryNotice.setState({ message: null });
  localStorage.setItem(ANALYSIS_STORAGE_KEY, raw);
  await useAnalysisStore.persist.rehydrate();
}

async function renderS01() {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/analyze/conditions'] })} />);
  await waitFor(() => expect(document.body.textContent).toMatch(/매물 조건|STEP 1/), { timeout: 15000 });
}

describe('P20 C-6 저장값 손상', () => {
  it('(a) 깨진 JSON: 기본값으로 시작, 원본 백업, 안내', async () => {
    const raw = '{"state": {"funding": {"cashMan": 1';
    await rehydrate(raw);
    expect(useAnalysisStore.getState().funding).toEqual({});
    expect(backups()).toHaveLength(1);
    expect(localStorage.getItem(backups()[0]!)).toBe(raw);
    expect(useRecoveryNotice.getState().message).toBe(recoveryMessage({ favorites: 0, callLogs: 0 }));
    await renderS01();
    expect(screen.getByTestId('recovery-notice').textContent).toContain('저장된 내용 일부를 읽지 못해 새로 시작했어요');
  });

  it('(b) 알 수 없는 필드: 버리고 나머지는 그대로, 즐겨찾기·통화 기록 살림', async () => {
    const s = { ...good(), hacked: 1, other: { x: 1 } };
    await rehydrate(JSON.stringify({ state: s, version: ANALYSIS_STORE_VERSION }));
    const st = useAnalysisStore.getState() as unknown as Record<string, unknown>;
    expect(st.hacked).toBeUndefined();
    expect(useAnalysisStore.getState().favorites).toHaveLength(2);
    expect(useAnalysisStore.getState().callLogs).toHaveLength(1);
    expect(useAnalysisStore.getState().funding.cashMan).toBe(80000);
    expect(useRecoveryNotice.getState().message).toBe('저장된 내용 일부를 읽지 못해 새로 시작했어요(즐겨찾기 2개·통화 기록 1건은 살렸어요)');
    expect(backups()).toHaveLength(1);
  });

  it('(c) 필수 섹션 누락·형식 틀림: 그 섹션만 기본값, 깨진 기록 행은 버림', async () => {
    const s = good() as Record<string, unknown>;
    delete s.funding;
    s.loanCommon = 'oops';
    s.callLogs = [...(s.callLogs as unknown[]), { broken: true }];
    await rehydrate(JSON.stringify({ state: s, version: ANALYSIS_STORE_VERSION }));
    const st = useAnalysisStore.getState();
    expect(st.funding).toEqual({});
    expect(st.loanCommon).toEqual({});
    expect(st.mortgage.priceMan).toBe(160000);
    expect(st.callLogs).toHaveLength(1);
    expect(useRecoveryNotice.getState().message).toContain('통화 기록 1건은 살렸어요');
    await renderS01();
  });

  it('(d) 미래 버전: 마이그레이션하지 않고 형식이 맞는 부분만, 원본 백업', async () => {
    const raw = JSON.stringify({ state: { ...good(), newThing: [1, 2] }, version: ANALYSIS_STORE_VERSION + 5 });
    await rehydrate(raw);
    expect(useAnalysisStore.getState().favorites).toHaveLength(2);
    expect((useAnalysisStore.getState() as unknown as Record<string, unknown>).newThing).toBeUndefined();
    expect(backups()).toHaveLength(1);
    expect(localStorage.getItem(backups()[0]!)).toBe(raw);
    expect(useRecoveryNotice.getState().message).toContain('즐겨찾기 2개');
    await renderS01();
  });

  it('백업은 최대 1개(새 손상이면 이전 백업을 지움)', async () => {
    await rehydrate('not json 1');
    await new Promise((r) => setTimeout(r, 5));
    await rehydrate('not json 2');
    expect(backups()).toHaveLength(1);
    expect(localStorage.getItem(backups()[0]!)).toBe('not json 2');
  });

  it('정상 저장값과 옛 버전(v7) 마이그레이션은 안내 없음', async () => {
    await rehydrate(JSON.stringify({ state: good(), version: ANALYSIS_STORE_VERSION }));
    expect(useRecoveryNotice.getState().message).toBeNull();
    expect(backups()).toHaveLength(0);
    const v7 = good() as Record<string, unknown>;
    delete v7.contactPlan;
    delete v7.callPrep;
    delete v7.callLogs;
    await rehydrate(JSON.stringify({ state: v7, version: 7 }));
    expect(useRecoveryNotice.getState().message).toBeNull();
    expect(useAnalysisStore.getState().favorites).toHaveLength(2);
  });

  it('salvageState 순수 함수: 전체가 객체가 아니면 전체를 버림', () => {
    const r = salvageState('x', { sectionKeys: ['funding'], defaults: { funding: {} }, countUnknown: true });
    expect(r.dropped).toEqual(['(전체)']);
    expect(r.state.funding).toEqual({});
  });
});
