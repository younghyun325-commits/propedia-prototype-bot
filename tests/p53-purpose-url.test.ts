// @vitest-environment jsdom
/**
 * P53 3-2 목적 링크: 만들기(unset은 빠짐, 해시 `&purpose=`), 읽기(유효한 3종만 — 틀린 값·unset은 무시 = 받는 쪽 그대로),
 * 링크 > 저장값(적용할 때), 목적만 든 주소(`#purpose=`·`?purpose=`). 옛 해석기 호환: payload는 그대로 읽힌다.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { conditionLinkUrl, readConditionLink, extractLinkPayload, type LinkEntry } from '../src/domain/conditionLink';
import { purposeHashSuffix, readPurposeParam } from '../src/domain/purpose';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { applyLinkConditions, readPurposeFromUrl } from '../src/lib/linkApply';
import { resetConditionUi } from '../src/lib/conditionUiStore';

const ORIGIN = 'https://site.test';
const entries: Record<string, LinkEntry> = { 'listing.assetTypes': { value: ['apartment'], s: 'said' } };

beforeEach(() => {
  localStorage.clear();
  resetConditionUi();
  useAnalysisStore.getState().reset();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  window.history.replaceState(null, '', '/');
});

describe('P53 링크 만들기', () => {
  it('목적이 있으면 해시 뒤에 &purpose=, unset·없음·틀린 값이면 붙이지 않는다', () => {
    const base = conditionLinkUrl(ORIGIN, entries);
    expect(base).not.toContain('purpose=');
    expect(conditionLinkUrl(ORIGIN, entries, { purpose: 'move_up' })).toBe(`${base}&purpose=move_up`);
    expect(conditionLinkUrl(ORIGIN, entries, { purpose: 'unset' as never })).toBe(base);
    expect(purposeHashSuffix('unset')).toBe('');
    expect(purposeHashSuffix('nope')).toBe('');
    expect(purposeHashSuffix('remote_investor')).toBe('&purpose=remote_investor');
  });
  it('payload(c=)는 목적과 따로 읽힌다(옛 해석기도 같은 payload)', () => {
    const url = conditionLinkUrl(ORIGIN, entries, { purpose: 'first_home' });
    const payload = extractLinkPayload(url)!;
    expect(payload).not.toContain('purpose');
    expect(readConditionLink(payload)).toMatchObject({ ok: true });
  });
});

describe('P53 링크 읽기', () => {
  it('유효한 3종만 읽는다', () => {
    const url = conditionLinkUrl(ORIGIN, entries, { purpose: 'remote_investor' });
    const r = readConditionLink(url);
    expect(r.ok && r.link.purpose).toBe('remote_investor');
    const bad = readConditionLink(`${conditionLinkUrl(ORIGIN, entries)}&purpose=landlord`);
    expect(bad.ok && bad.link.purpose).toBeUndefined();
    const unset = readConditionLink(`${conditionLinkUrl(ORIGIN, entries)}&purpose=unset`);
    expect(unset.ok && unset.link.purpose).toBeUndefined();
    expect(readPurposeParam('?purpose=move_up')).toBe('move_up');
    expect(readPurposeParam('#c=2.x&purpose=first_home')).toBe('first_home');
    expect(readPurposeParam('nothing')).toBeNull();
  });
  it('적용 순서: 링크의 유효한 목적 > 저장값, 없거나 틀리면 저장값 그대로', () => {
    useAnalysisStore.getState().setPurpose('first_home');
    const noPurpose = readConditionLink(conditionLinkUrl(ORIGIN, entries));
    if (!noPurpose.ok) throw new Error('읽기 실패');
    applyLinkConditions(noPurpose.link, 'fill');
    expect(useAnalysisStore.getState().purpose).toBe('first_home');
    const bad = readConditionLink(`${conditionLinkUrl(ORIGIN, entries)}&purpose=zzz`);
    if (!bad.ok) throw new Error('읽기 실패');
    applyLinkConditions(bad.link, 'fill');
    expect(useAnalysisStore.getState().purpose).toBe('first_home');
    const good = readConditionLink(conditionLinkUrl(ORIGIN, entries, { purpose: 'move_up' }));
    if (!good.ok) throw new Error('읽기 실패');
    applyLinkConditions(good.link, 'fill');
    expect(useAnalysisStore.getState().purpose).toBe('move_up');
  });
  it('목적만 든 주소(c= 없음): 적용하고 주소에서 지운다, 틀린 값은 무시하고 지운다', () => {
    window.history.replaceState(null, '', '/?d=1168010600#purpose=remote_investor');
    expect(readPurposeFromUrl()).toBe('remote_investor');
    expect(useAnalysisStore.getState().purpose).toBe('remote_investor');
    expect(window.location.search).toBe('?d=1168010600');
    expect(window.location.hash).toBe('');
    window.history.replaceState(null, '', '/?purpose=bogus');
    expect(readPurposeFromUrl()).toBeNull();
    expect(useAnalysisStore.getState().purpose).toBe('remote_investor');
    expect(window.location.search).toBe('');
    // c=가 있으면 링크 미리보기가 다룬다(여기서는 손대지 않음)
    window.history.replaceState(null, '', `/${conditionLinkUrl('', entries, { purpose: 'first_home' }).replace(/^\//, '')}`);
    expect(readPurposeFromUrl()).toBeNull();
  });
});
