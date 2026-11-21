/**
 * P42d A-1 흔들리던 p41-ai-fill-sheet("출처가 '내가 말함'이 아니게 나옴")의 원인 재현.
 * useConditionProfile은 렌더 때 맞춘 프로필을 effect에서 저장한다. 렌더와 effect 사이에 다른 곳이 더 새 프로필(붙여넣기의 '내가 말함')을
 * 저장하면, 고치기 전에는 effect가 옛 결과로 덮었다(부하가 있으면 effect가 늦게 돌아 클릭 처리 뒤에 실행됨).
 * 여기서는 자식의 layout effect(부모의 effect보다 먼저 돈다)로 그 순서를 늘 같게 만든다.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { emptySections, freshConditionProfile, useAnalysisStore } from '../src/store/analysis';
import { applyConditionChanges, shouldSaveResolved, useConditionProfile } from '../src/lib/conditionProfileStore';

beforeEach(() => {
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});
afterEach(() => cleanup());

function Writer() {
  useLayoutEffect(() => {
    applyConditionChanges([{ key: 'listing.use', value: 'jeonse', source: 'said' }], 'ai');
  }, []);
  return null;
}
function Reader() {
  useConditionProfile();
  return <Writer />;
}

describe('P42d A-1 늦게 도는 저장 effect가 더 새 프로필을 덮지 않는다', () => {
  it('렌더 뒤 저장된 내가 말함 값이 남는다', () => {
    render(<Reader />);
    const f = useAnalysisStore.getState().conditionProfile?.fields['listing.use'];
    expect(f).toMatchObject({ value: 'jeonse', source: 'said' });
  });
  it('shouldSaveResolved: 렌더 때 본 저장값이 그대로일 때만 저장', () => {
    const a = freshConditionProfile();
    const b = freshConditionProfile();
    const c = freshConditionProfile();
    expect(shouldSaveResolved(null, a, null)).toBe(true);
    expect(shouldSaveResolved(a, a, a)).toBe(false);
    expect(shouldSaveResolved(a, b, a)).toBe(true);
    // 렌더 뒤 다른 곳이 c를 저장했으면 덮지 않는다
    expect(shouldSaveResolved(a, b, c)).toBe(false);
    expect(shouldSaveResolved(null, b, c)).toBe(false);
  });
});
