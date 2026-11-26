/**
 * P53 D177 목적 저장(persist v15): v14 → v15 옮기기(목적 unset, pathTouchedByUser = 옛 활용 방식이 기본값과 다르면 true),
 * 저장된 목적이 4종이 아니면 조용히 unset(손상 안내 띠 없음 — salvageState가 버린 것으로 세지 않음), "새 분석 시작"은 처음 값.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, emptySections, migrateAnalysisState, migratePurposeV15, useAnalysisStore } from '../src/store/analysis';
import { salvageState } from '../src/store/recovery';
import { normalizePurpose, PURPOSES } from '../src/domain/purpose';

const SECTION_KEYS = Object.keys(emptySections());
const v14 = (use?: string) => ({
  ...emptySections(),
  listing: use === undefined ? { assetTypes: ['apartment'] } : { assetTypes: ['apartment'], use },
  analysisId: 'a1',
  updatedAt: 1,
  recent: [],
  nav: {},
  favorites: [],
  contactPlan: [],
  callPrep: {},
  callLogs: [],
  interestAsked: {},
  conditionProfile: null,
});

describe('P53 persist v15', () => {
  beforeEach(() => useAnalysisStore.getState().reset());

  it('버전 16(P56 목적별 답 — 목적 내용은 그대로)', () => expect(ANALYSIS_STORE_VERSION).toBe(16));

  it('v14 → v15: 목적 unset, 활용 방식이 기본값(실거주)·없음이면 pathTouchedByUser false, 다르면 true', () => {
    expect(migrateAnalysisState(v14('live'), 14)).toMatchObject({ purpose: 'unset', pathTouchedByUser: false });
    expect(migrateAnalysisState(v14(), 14)).toMatchObject({ purpose: 'unset', pathTouchedByUser: false });
    expect(migrateAnalysisState(v14('jeonse'), 14)).toMatchObject({ purpose: 'unset', pathTouchedByUser: true });
    expect(migrateAnalysisState(v14('wolse'), 14)).toMatchObject({ purpose: 'unset', pathTouchedByUser: true });
    // 섹션·다른 값은 그대로
    const out = migrateAnalysisState(v14('jeonse'), 14) as Record<string, unknown>;
    expect(out.listing).toEqual({ assetTypes: ['apartment'], use: 'jeonse' });
    expect(out.analysisId).toBe('a1');
  });

  it('v15 이상: 4종이면 그대로, 틀린 값은 조용히 unset, pathTouchedByUser는 참·거짓만', () => {
    for (const p of PURPOSES) expect(migratePurposeV15({ purpose: p, pathTouchedByUser: true }, 15)).toEqual({ purpose: p, pathTouchedByUser: true });
    expect(migratePurposeV15({ purpose: 'investor', pathTouchedByUser: 'yes' }, 15)).toEqual({ purpose: 'unset', pathTouchedByUser: false });
    expect(migratePurposeV15({}, 15)).toEqual({ purpose: 'unset', pathTouchedByUser: false });
    expect(normalizePurpose(null)).toBe('unset');
    expect(normalizePurpose(3)).toBe('unset');
  });

  it('손상 복구: 틀린 목적은 unset으로 살리고 버린 목록(노란 띠 원인)에 넣지 않는다', () => {
    const s = salvageState({ ...v14('live'), purpose: 'nonsense', pathTouchedByUser: true }, { sectionKeys: SECTION_KEYS, defaults: emptySections() as unknown as Record<string, unknown>, countUnknown: true });
    expect(s.state.purpose).toBe('unset');
    expect(s.state.pathTouchedByUser).toBe(true);
    expect(s.dropped).toEqual([]);
  });

  it('처음 상태·새 분석 시작: unset·false. setPurpose는 4종만(틀린 값 unset)', () => {
    const st = useAnalysisStore.getState();
    expect(st.purpose).toBe('unset');
    expect(st.pathTouchedByUser).toBe(false);
    st.setPurpose('move_up');
    expect(useAnalysisStore.getState().purpose).toBe('move_up');
    st.setPurpose('weird' as never);
    expect(useAnalysisStore.getState().purpose).toBe('unset');
    st.setPurpose('remote_investor');
    st.markPathTouched();
    st.reset();
    expect(useAnalysisStore.getState()).toMatchObject({ purpose: 'unset', pathTouchedByUser: false });
  });

  it('자세히 입력(setSection)으로 활용 방식을 바꾸면 pathTouchedByUser true, 다른 섹션·같은 값은 그대로', () => {
    const st = useAnalysisStore.getState();
    st.setSection('funding', { totalAssetsMan: 1000 });
    expect(useAnalysisStore.getState().pathTouchedByUser).toBe(false);
    st.setSection('listing', { use: 'live' });
    expect(useAnalysisStore.getState().pathTouchedByUser).toBe(false);
    st.setSection('listing', { use: 'wolse' });
    expect(useAnalysisStore.getState().pathTouchedByUser).toBe(true);
  });
});
