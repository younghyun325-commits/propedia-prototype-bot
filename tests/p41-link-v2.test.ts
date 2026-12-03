/**
 * P41 C(D65·D66) 조건 링크 v2: 쓰기·읽기 왕복(시나리오 1~4 + 출처가 섞인 예), 출처 said·llm·user 보존, derived·default는 담지 않음,
 * 링크 전체 1,500자 이하, 모르는 키·값·돈 칸은 버린 목록, v1 링크(P31 serializeForShare 모양)는 그대로 읽힘(출처 llm).
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { serializeForShare } from '../src/engine/conditions/share';
import {
  LINKABLE_KEYS,
  SHORT_KEYS,
  conditionLinkUrl,
  encodeLink,
  isAiLink,
  profileToLinkEntries,
  readConditionLink,
  type LinkEntry,
} from '../src/domain/conditionLink';
import { CONDITION_DEFS } from '../src/domain/conditionForm';

const NOW = '2026-11-20T00:00:00.000Z';
const ORIGIN = 'https://propedia-prototype-mcp.vercel.app';
const b64url = (s: string) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** 출처가 섞이고 거의 모든 항목이 찬 링크(길이 상한 확인용) */
const RICH: Record<string, LinkEntry> = {
  'listing.use': { value: 'jeonse', s: 'said' },
  'conditions.moveIn': { value: 'within_6m', s: 'llm' },
  'listing.assetTypes': { value: ['apartment', 'officetel'], s: 'user' },
  'regions.band': { value: ['20', '30', '40+'], s: 'llm' },
  'regions.officetelBand': { value: ['O2', 'O3'], s: 'llm' },
  'conditions.dongs': { value: ['1168010100', '1168010300', '1168010600', '1168011800'], s: 'said' },
  ...Object.fromEntries(
    // 고르지 않음(selected false)은 링크에 'x' 하나로 담겨 level 'must'로 돌아온다(프로필 기본 모양과 같음)
    LINKABLE_KEYS.filter((k) => k.startsWith('pref.')).map((k, i) => {
      const selected = i % 3 !== 2;
      return [k, { value: { selected, level: selected && i % 2 ? 'nice' : 'must' }, s: (['said', 'llm', 'user'] as const)[i % 3]! }];
    }),
  ),
};

describe('P41 C-1 형식', () => {
  it('링크로 받는 항목 = conditionForm aiFill(돈·대출 아님), 짧은 키는 모두 다르다', () => {
    expect([...LINKABLE_KEYS].sort()).toEqual(CONDITION_DEFS.filter((d) => d.aiFill).map((d) => d.key).sort());
    for (const k of ['funding.totalAssetsMan', 'funding.loanChoice', 'loanCommon.annualIncomeMan', 'price.limit']) expect(LINKABLE_KEYS).not.toContain(k);
    const shorts = Object.values(SHORT_KEYS);
    expect(new Set(shorts).size).toBe(shorts.length);
    for (const k of LINKABLE_KEYS) expect(SHORT_KEYS[k]).toBeTruthy();
  });
  it('v2 = "#c=2.<payload>", 같은 조건이면 같은 링크(키 순서 고정)', () => {
    const url = conditionLinkUrl(ORIGIN, RICH);
    // DS8 D522: 링크는 가져오기 `/import`를 연다(A01 D268의 `/pro`는 지움)
    expect(url.startsWith(`${ORIGIN}/import#c=2.`)).toBe(true);
    const shuffled = Object.fromEntries(Object.entries(RICH).reverse());
    expect(encodeLink(shuffled)).toBe(encodeLink(RICH));
  });
});

describe('P41 C-2 왕복', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 프로필 → 링크 → 읽기 = 같은 값·같은 출처, 돈 칸 없음, 1,500자 이하`, () => {
      const p = profileFromSections(preset.build().sections, { now: NOW, batchId: 't' });
      const entries = profileToLinkEntries(p);
      for (const e of Object.values(entries)) expect(['user', 'said', 'llm']).toContain(e.s);
      const url = conditionLinkUrl(ORIGIN, entries);
      expect(url.length).toBeLessThanOrEqual(1500);
      const r = readConditionLink(url);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.link.version).toBe(2);
      expect(r.link.entries).toEqual(entries);
      expect(r.link.dropped).toEqual([]);
      for (const k of Object.keys(r.link.entries)) expect(LINKABLE_KEYS).toContain(k);
    });
  it('출처 said·llm·user가 그대로, 거의 다 찬 링크도 1,500자 이하, AI 링크로 보인다', () => {
    const url = conditionLinkUrl(ORIGIN, RICH);
    expect(url.length).toBeLessThanOrEqual(1500);
    const r = readConditionLink(url);
    expect(r.ok && r.link.entries).toEqual(RICH);
    expect(r.ok && isAiLink(r.link)).toBe(true);
    // user만 있으면 공유 링크
    const shared = readConditionLink(conditionLinkUrl(ORIGIN, { 'listing.use': { value: 'live', s: 'user' } }));
    expect(shared.ok && isAiLink(shared.link)).toBe(false);
  });
  it('derived·default 출처와 해당 없음 칸은 담지 않는다', () => {
    const p = profileFromSections(PRESETS[0]!.build().sections, { now: NOW, batchId: 't' });
    p.fields['regions.band'] = { ...p.fields['regions.band']!, value: ['20'], source: 'derived', locked: false };
    p.fields['listing.use'] = { ...p.fields['listing.use']!, value: 'live', source: 'default', locked: false };
    p.fields['regions.officetelBand'] = { ...p.fields['regions.officetelBand']!, value: null, source: 'derived', na: true, locked: false };
    p.fields['conditions.moveIn'] = { ...p.fields['conditions.moveIn']!, value: 'within_1y', source: 'llm', locked: false };
    const e = profileToLinkEntries(p);
    expect(e['regions.band']).toBeUndefined();
    expect(e['listing.use']).toBeUndefined();
    expect(e['regions.officetelBand']).toBeUndefined();
    expect(e['conditions.moveIn']).toEqual({ value: 'within_1y', s: 'llm' });
  });
  it('주소·해시·c=·payload 어느 모양으로 붙여도 읽는다', () => {
    const payload = encodeLink(RICH);
    for (const s of [`${ORIGIN}/#c=${payload}`, `#c=${payload}`, `c=${payload}`, payload, `AI 답: 여기 링크예요 ${ORIGIN}/#c=${payload} 눌러 보세요`])
      expect(readConditionLink(s).ok, s.slice(0, 40)).toBe(true);
  });
});

describe('P41 C-1 버린 목록', () => {
  it('모르는 짧은 키·틀린 값·틀린 출처는 버리고 목록으로 돌려준다', () => {
    const obj = { u: ['nope', 's'], b: [['30'], 'l'], zz: ['x', 's'], m: ['within_3m', 'q'], pnew_5y: ['m', 'u'] };
    const r = readConditionLink(`#c=2.${b64url(JSON.stringify(obj))}`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.link.entries).sort()).toEqual(['pref.new_5y', 'regions.band']);
    expect(r.link.dropped).toEqual(
      expect.arrayContaining([
        { key: 'listing.use', reason: 'bad_value' },
        { key: 'zz', reason: 'unknown_key' },
        { key: 'conditions.moveIn', reason: 'bad_source' },
      ]),
    );
  });
  it('v1에 돈 칸이 있어도 받지 않는다(not_allowed)', () => {
    const v1 = { v: 1, fields: { 'listing.use': 'wolse', 'funding.totalAssetsMan': 50000, 'loanCommon.annualIncomeMan': 9000, nope: 1 } };
    const r = readConditionLink(`#c=${b64url(JSON.stringify(v1))}`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.link.entries).toEqual({ 'listing.use': { value: 'wolse', s: 'llm' } });
    expect(r.link.dropped.map((d) => d.reason).sort()).toEqual(['not_allowed', 'not_allowed', 'unknown_key']);
  });
  it('못 읽는 링크는 ok: false(지금 조건 그대로 두라는 뜻)', () => {
    for (const s of ['', '#c=2.!!!!', '#c=2.' + b64url('not json'), '#c=' + b64url(JSON.stringify({ v: 9 })), '#c=' + b64url('[1,2]')]) expect(readConditionLink(s).ok, s).toBe(false);
    expect(readConditionLink('x'.repeat(20_001))).toEqual({ ok: false, reason: 'too_long' });
  });
});

describe('P41 C-2 v1 링크 그대로 열림', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: serializeForShare(v1) 링크 → 같은 값, 출처 llm, 공유 링크로 보임`, () => {
      const p = profileFromSections(preset.build().sections, { now: NOW, batchId: 't' });
      const v1 = serializeForShare(p);
      const r = readConditionLink(`${ORIGIN}/#c=${b64url(JSON.stringify(v1))}`);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.link.version).toBe(1);
      expect(isAiLink(r.link)).toBe(false);
      for (const [k, v] of Object.entries(v1.fields)) {
        if (Array.isArray(v) && v.length === 0) continue;
        expect(r.link.entries[k], k).toEqual({ value: v, s: 'llm' });
      }
    });
  it('P38 테스트의 예시 해시 "eyJ2IjoxfQ"({"v":1})도 읽힌다(항목 0)', () => {
    const r = readConditionLink('#c=eyJ2IjoxfQ');
    expect(r.ok && r.link.version === 1 && Object.keys(r.link.entries).length === 0).toBe(true);
  });
});
