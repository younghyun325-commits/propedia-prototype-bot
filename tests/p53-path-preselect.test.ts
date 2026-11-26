// @vitest-environment jsdom
/**
 * P53 D176 목적 → 활용 방식(경로) 미리 고르기: first_home·move_up → live, remote_investor → jeonse, unset → 바꾸지 않음.
 * 사용자가 활용 방식을 직접 고른 뒤(pathTouchedByUser)는 바꾸지 않는다. 미리 고른 칸은 '답에서 정함'(직접 고름으로 세지 않음).
 * 이 저장소에는 경로 개념(listing.use)이 있어 "해당 없음" 경우가 아니다.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { PURPOSE_USE, preselectUse } from '../src/domain/purpose';
import { setPurposeWithPreselect } from '../src/lib/purposeStore';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { resetConditionUi } from '../src/lib/conditionUiStore';

beforeEach(() => {
  localStorage.clear();
  resetConditionUi();
  useAnalysisStore.getState().reset();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
const use = () => useAnalysisStore.getState().listing.use;

describe('P53 D176 표', () => {
  it('경로 개념이 있다(listing.use) — 대응표', () => {
    expect(PURPOSE_USE).toEqual({ first_home: 'live', move_up: 'live', remote_investor: 'jeonse', unset: null });
    expect(preselectUse('remote_investor', true)).toBeNull();
    expect(preselectUse('unset', false)).toBeNull();
  });
  it('직접 고른 적 없으면 표대로 맞추고, 출처는 답에서 정함 · 직접 고름 표시는 그대로 false', () => {
    expect(setPurposeWithPreselect('remote_investor')).toMatchObject({ useChanged: 'jeonse', preselected: true });
    expect(use()).toBe('jeonse');
    expect(ensureProfile().fields['listing.use']).toMatchObject({ value: 'jeonse', source: 'derived' });
    expect(useAnalysisStore.getState().pathTouchedByUser).toBe(false);
    // 다른 목적으로 바꾸면 다시 맞춘다(아직 직접 고른 적 없음)
    expect(setPurposeWithPreselect('first_home')).toMatchObject({ useChanged: 'live' });
    expect(use()).toBe('live');
    setPurposeWithPreselect('move_up');
    expect(use()).toBe('live');
    expect(ensureProfile().fields['listing.use']!.source).toBe('derived');
  });
  it('unset은 바꾸지 않는다', () => {
    setPurposeWithPreselect('remote_investor');
    expect(setPurposeWithPreselect('unset')).toMatchObject({ useChanged: null, preselected: false });
    expect(use()).toBe('jeonse');
  });
  it('사용자가 직접 고른 뒤에는 목적을 바꿔도 활용 방식은 그대로(그 표시는 저장된다)', () => {
    setCondition('listing.use', 'wolse', 'user', 'panel');
    expect(useAnalysisStore.getState().pathTouchedByUser).toBe(true);
    expect(setPurposeWithPreselect('first_home')).toMatchObject({ useChanged: null, preselected: false });
    expect(use()).toBe('wolse');
    expect(useAnalysisStore.getState().purpose).toBe('first_home');
  });
  it('AI가 추론한 활용 방식(llm)은 덮지 않는다(직접 고름은 아님)', () => {
    setCondition('listing.use', 'wolse', 'llm', 'ai');
    expect(useAnalysisStore.getState().pathTouchedByUser).toBe(false);
    setPurposeWithPreselect('first_home');
    expect(use()).toBe('wolse');
  });
});
