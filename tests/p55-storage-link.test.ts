// @vitest-environment jsdom
/**
 * P55 2-2 저장·링크: 새 칩 코드는 저장 모양이 그대로(conditions.preferences 문자열 배열 — 코드 목록 검사 없음)라 저장 버전 v15 유지,
 * 조건 링크 `#c=` 왕복(짧은 키 p{id}), 옛 링크(새 코드 없음)도 그대로 열림.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, emptySections, useAnalysisStore } from '../src/store/analysis';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { SHORT_KEYS, conditionLinkUrl, profileToLinkEntries, readConditionLink } from '../src/domain/conditionLink';
import { TYPE_LENS_IDS } from '../src/engine/typeLens';

beforeEach(() => {
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  ensureProfile();
});

describe('P55 유형 칩 저장·링크', () => {
  it('저장 버전은 P55에서 v15 그대로였다(P56에서 목적별 답으로 16), 섹션 conditions.preferences에 코드가 들어감', () => {
    expect(ANALYSIS_STORE_VERSION).toBe(19); // A09a-2 v19(확인 요청 임시 저장)
    for (const id of TYPE_LENS_IDS) expect(setCondition(`pref.${id}`, { selected: true, level: 'must' }, 'user', 'panel')).toBe(true);
    expect(useAnalysisStore.getState().conditions.preferences).toEqual(expect.arrayContaining([...TYPE_LENS_IDS]));
    setCondition('pref.officetel_only', { selected: false, level: 'must' }, 'user', 'panel');
    expect(useAnalysisStore.getState().conditions.preferences).not.toContain('officetel_only');
  });
  it('링크 왕복: 짧은 키 p{id}, 값 그대로', () => {
    for (const id of TYPE_LENS_IDS) expect(SHORT_KEYS[`pref.${id}`]).toBe(`p${id}`);
    setCondition('pref.outside_land_permit', { selected: true, level: 'nice' }, 'user', 'panel');
    setCondition('pref.in_redevelopment', { selected: true, level: 'must' }, 'user', 'panel');
    const url = conditionLinkUrl('https://site.test', profileToLinkEntries(ensureProfile()));
    const back = readConditionLink(url);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.link.entries['pref.outside_land_permit']?.value).toEqual({ selected: true, level: 'nice' });
    expect(back.link.entries['pref.in_redevelopment']?.value).toEqual({ selected: true, level: 'must' });
    expect(back.link.dropped).toEqual([]);
  });
  it('옛 링크(새 코드 없음)도 그대로 열림', () => {
    const old = conditionLinkUrl('https://site.test', { 'listing.use': { value: 'live', s: 'user' }, 'pref.station_near': { value: { selected: true, level: 'must' }, s: 'said' } } as never);
    const back = readConditionLink(old);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(Object.keys(back.link.entries).sort()).toEqual(['listing.use', 'pref.station_near']);
    for (const id of TYPE_LENS_IDS) expect(back.link.entries[`pref.${id}`]).toBeUndefined();
  });
});
