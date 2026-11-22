/**
 * P42d B-2 링크 v2·연결 코드 저장에 why: 왕복, 링크 전체 1,500자 넘으면 긴 why부터 뺌(값은 빼지 않음), 연결 코드 저장 내용(8KB 안)에 why.
 */
import { describe, expect, it } from 'vitest';
import { LINK_MAX_LEN, conditionLinkUrl, encodeLink, profileToLinkEntries, readConditionLink, type LinkEntry } from '../src/domain/conditionLink';
import { MemoryConnectStore } from '../api/_lib/connectStore';
import { CONNECT_MAX_BODY, issueCode, sendToCode, takeCode } from '../src/mcp/connect';
import type { ConditionProfile } from '../src/engine/conditions/types';

const W = (n: number, c = '가') => c.repeat(n);

describe('P42d 링크 v2 why', () => {
  it('왕복: why가 그대로 돌아오고, 내가 고름(user)에는 why를 담지 않는다', () => {
    const e: Record<string, LinkEntry> = {
      'listing.use': { value: 'live', s: 'llm', why: '아이가 곧 학교에 가서요' },
      'conditions.moveIn': { value: 'within_6m', s: 'said' },
      'regions.band': { value: ['30'], s: 'user', why: '담지 않음' },
    };
    const r = readConditionLink(conditionLinkUrl('https://a.example', e));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.link.entries['listing.use']).toEqual({ value: 'live', s: 'llm', why: '아이가 곧 학교에 가서요' });
    expect(r.link.entries['conditions.moveIn']).toEqual({ value: 'within_6m', s: 'said' });
    expect(r.link.entries['regions.band']).toEqual({ value: ['30'], s: 'user' });
  });
  it('옛 v2 링크([값, 출처] 두 칸)도 읽는다, 네 칸이면 버린 목록', () => {
    const old = encodeLink({ 'listing.use': { value: 'jeonse', s: 'said' } });
    const r = readConditionLink(old);
    expect(r.ok && r.link.entries['listing.use']).toEqual({ value: 'jeonse', s: 'said' });
    const bad = '2.' + btoa(JSON.stringify({ u: ['live', 'l', 'x', 'y'] })).replace(/=+$/, '');
    const b = readConditionLink(bad);
    expect(b.ok && b.link.dropped).toEqual([{ key: 'listing.use', reason: 'bad_value' }]);
  });
  it('링크 전체 1,500자를 넘으면 긴 why부터 빼고 값은 모두 남는다', () => {
    const keys = ['listing.use', 'conditions.moveIn', 'listing.assetTypes', 'regions.band', 'regions.officetelBand', 'conditions.dongs'];
    const values: Record<string, unknown> = {
      'listing.use': 'live',
      'conditions.moveIn': 'within_1y',
      'listing.assetTypes': ['apartment', 'officetel'],
      'regions.band': ['20', '30'],
      'regions.officetelBand': ['O2'],
      'conditions.dongs': ['1168010100', '1168010600'],
    };
    const e: Record<string, LinkEntry> = {};
    keys.forEach((k, i) => {
      // 한글 why 50~60자 6개 → 링크가 1,500자를 넘는다
      if (values[k] !== undefined) e[k] = { value: values[k], s: 'llm', why: W(50 + i * 2) };
    });
    const url = conditionLinkUrl('https://propedia-prototype-mcp.vercel.app', e);
    expect(url.length).toBeLessThanOrEqual(LINK_MAX_LEN);
    const r = readConditionLink(url);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // 값은 모두
    for (const k of Object.keys(e)) expect(r.link.entries[k]?.value).toEqual(e[k]!.value);
    // 빠진 why가 있다면 남은 why보다 길거나 같다
    const kept = Object.keys(e).filter((k) => r.link.entries[k]!.why);
    const gone = Object.keys(e).filter((k) => !r.link.entries[k]!.why);
    expect(gone.length).toBeGreaterThan(0);
    const maxKept = Math.max(0, ...kept.map((k) => e[k]!.why!.length));
    for (const k of gone) expect(e[k]!.why!.length).toBeGreaterThanOrEqual(maxKept);
  });
  it('프로필 → 링크 항목에 why(AI가 추론만)', () => {
    const p = {
      fields: {
        'listing.use': { value: 'live', source: 'llm', locked: false, confirmed: false, updatedAt: 'x', why: '까닭' },
        'conditions.moveIn': { value: 'within_3m', source: 'user', locked: true, confirmed: true, updatedAt: 'x' },
      },
      history: [],
      suggestions: [],
      lastCount: null,
    } as unknown as ConditionProfile;
    expect(profileToLinkEntries(p)).toEqual({ 'listing.use': { value: 'live', s: 'llm', why: '까닭' }, 'conditions.moveIn': { value: 'within_3m', s: 'user' } });
  });
});

describe('P42d 연결 코드 저장에 why', () => {
  it('보낸 why가 받은 조건에 들어 있고, 저장 내용은 8KB 안', async () => {
    const store = new MemoryConnectStore();
    const iss = await issueCode(store, 'ip', Date.now());
    if (!iss.ok) throw new Error('발급 실패');
    const e: Record<string, LinkEntry> = { 'listing.use': { value: 'wolse', s: 'llm', why: '월세 수입 이야기를 해서요' } };
    const s = await sendToCode(store, iss.out.code, e, [], 'ip2', Date.now());
    expect(s.status).toBe('ok');
    expect(new TextEncoder().encode(encodeLink(e)).length).toBeLessThan(CONNECT_MAX_BODY);
    const t = await takeCode(store, iss.out.code, iss.out.secret);
    expect(t.fields).toEqual(e);
  });
});
