// @vitest-environment jsdom
/**
 * P56 2-3 목적별 답 저장(D194): 목적마다 따로(바꿨다 돌아와도 남음) · v15 → v16 옮기기(빈 객체) · 틀린 값은 조용히 버림(경고 띠 없음) · 미래 연·월 불가.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, emptySections, migrateAnalysisState, migratePurposeAnswersV16, useAnalysisStore } from '../src/store/analysis';
import { salvageState } from '../src/store/recovery';
import { cleanPurposeAnswers, emptyPurposeAnswers } from '../src/domain/purposeAnswers';

const TODAY = { year: 2026, month: 11 };

beforeEach(() => {
  useAnalysisStore.setState({ ...emptySections(), purpose: 'unset', purposeAnswers: emptyPurposeAnswers() });
});

describe('P56 목적별 답 저장', () => {
  it('버전 16, 목적마다 따로 저장되고 목적을 바꿔도 남음', () => {
    expect(ANALYSIS_STORE_VERSION).toBe(19); // A09a-2 v19(확인 요청 임시 저장)
    const s = useAnalysisStore.getState();
    expect(s.setPurposeAnswer('remote_investor', 'ri_home_count', '1')).toBe(true);
    expect(s.setPurposeAnswer('move_up', 'mu_sell_plan', 'none')).toBe(true);
    useAnalysisStore.getState().setPurpose('first_home');
    useAnalysisStore.getState().setPurpose('remote_investor');
    expect(useAnalysisStore.getState().purposeAnswers).toEqual({ first_home: {}, move_up: { mu_sell_plan: 'none' }, remote_investor: { ri_home_count: '1' } });
  });
  it('지우기(null) → 답 없음, 틀린 키·다른 목적 질문·틀린 값은 안 바꾸고 false', () => {
    const s = useAnalysisStore.getState();
    s.setPurposeAnswer('remote_investor', 'ri_live_plan', 'has');
    expect(useAnalysisStore.getState().setPurposeAnswer('remote_investor', 'ri_live_plan', null)).toBe(true);
    expect(useAnalysisStore.getState().purposeAnswers.remote_investor).toEqual({});
    expect(s.setPurposeAnswer('remote_investor', 'mu_sell_plan', 'has')).toBe(false);
    expect(s.setPurposeAnswer('remote_investor', 'ri_live_plan', 'maybe')).toBe(false);
    expect(useAnalysisStore.getState().purposeAnswers.remote_investor).toEqual({});
  });
  it('지금 집 산 때: 연·월 또는 모름, 미래 연·월·30년보다 전은 저장 안 함', () => {
    const s = useAnalysisStore.getState();
    const now = new Date();
    expect(s.setPurposeAnswer('move_up', 'mu_bought_when', { year: now.getFullYear() - 3, month: 4 })).toBe(true);
    expect(s.setPurposeAnswer('move_up', 'mu_bought_when', { year: now.getFullYear() + 1, month: 1 })).toBe(false);
    expect(s.setPurposeAnswer('move_up', 'mu_bought_when', { year: now.getFullYear() - 31, month: 1 })).toBe(false);
    expect(useAnalysisStore.getState().purposeAnswers.move_up.mu_bought_when).toEqual({ year: now.getFullYear() - 3, month: 4 });
    expect(s.setPurposeAnswer('move_up', 'mu_bought_when', 'unknown')).toBe(true);
  });
  it('v15 → v16: 옛 값은 빈 객체, v16은 틀린 값만 조용히 버림', () => {
    expect(migrateAnalysisState({ purpose: 'move_up' }, 15).purposeAnswers).toEqual(emptyPurposeAnswers());
    expect(migratePurposeAnswersV16({ purposeAnswers: { move_up: { mu_sell_plan: 'has' } } }, 15)).toEqual(emptyPurposeAnswers());
    const dirty = {
      purposeAnswers: {
        first_home: { fh_first_purchase: 'yes', ri_home_count: '1', bad: 'x' },
        move_up: { mu_bought_when: { year: 2027, month: 1 }, mu_sell_plan: 'maybe' },
        remote_investor: { ri_home_count: '3plus', ri_live_plan: 7 },
        other: { a: 1 },
      },
    };
    expect(migratePurposeAnswersV16(dirty, 16, TODAY)).toEqual({ first_home: { fh_first_purchase: 'yes' }, move_up: {}, remote_investor: { ri_home_count: '3plus' } });
    expect(cleanPurposeAnswers('x', TODAY)).toEqual(emptyPurposeAnswers());
  });
  it('저장값 살리기: 틀린 답은 버린 것으로 세지 않음(경고 띠 없음), purposeAnswers는 아는 키', () => {
    const r = salvageState({ purposeAnswers: { remote_investor: { ri_home_count: 'many' } } }, { sectionKeys: [], defaults: {}, countUnknown: true });
    expect(r.dropped).toEqual([]);
    expect(r.state.purposeAnswers).toEqual(emptyPurposeAnswers());
  });
});
