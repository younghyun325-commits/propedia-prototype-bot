/**
 * P42 A-4 강남구 법정동 이름 ↔ 코드 표(domain/dongNames) = 동 경계 자료(public/data/map/base/bjd.geojson, 브이월드 lt_c_ademd_info)·data-src/gangnam-bjd.yaml.
 * 흔한 쓰기를 받고, 강남구 밖은 "강남구 동이 아니에요"로 버리고, 지도 자료 없이 동작한다(붙여넣기·링크·MCP 공통).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { GANGNAM_DONGS, dongCodeOf, dongNameOf, resolveDong } from '../src/domain/dongNames';
import { DROP_REASON_TEXT, readConditionLink, encodeLink } from '../src/domain/conditionLink';
import { parseAiAnswer } from '../src/domain/aiAnswer';
import { fieldsToEntries } from '../src/mcp/tools';

const ROOT = process.cwd();

describe('P42 A-4 표 = 동 경계 자료', () => {
  it('14개 동, 코드·이름이 bjd.geojson과 같다', () => {
    const geo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/map/base/bjd.geojson'), 'utf8')) as { features: { properties: { bjd_code: string; name: string } }[] };
    const fromGeo = geo.features.map((f) => ({ code: f.properties.bjd_code, name: f.properties.name })).sort((a, b) => a.code.localeCompare(b.code));
    expect(GANGNAM_DONGS.length).toBe(14);
    expect([...GANGNAM_DONGS]).toEqual(fromGeo);
  });
  it('data-src/gangnam-bjd.yaml과도 같다', () => {
    const y = parse(fs.readFileSync(path.join(ROOT, 'data-src/gangnam-bjd.yaml'), 'utf8')) as { dongs: { code: string; name: string }[] };
    expect([...GANGNAM_DONGS]).toEqual(y.dongs.map((d) => ({ code: String(d.code), name: d.name })));
  });
});

describe('P42 A-4 흔한 쓰기', () => {
  it.each([
    ['역삼동', '1168010100'],
    ['역삼', '1168010100'],
    ['역삼 1동', '1168010100'],
    ['역삼2동', '1168010100'],
    [' 대치 ', '1168010600'],
    ['일원본동', '1168011400'],
    ['개포4동', '1168010300'],
    ['강남구 압구정동', '1168011000'],
    ['서울특별시 강남구 도곡동', '1168011800'],
    ['서울 강남구 세곡', '1168011100'],
    ['1168010500', '1168010500'],
  ])('%s → %s', (input, code) => {
    expect(dongCodeOf(input)).toBe(code);
    expect(dongNameOf(code)).toBeTruthy();
  });
  it.each(['서초동', '서초구 반포동', '송파구 잠실동', '1165010100', '반포동'])('강남구 밖: %s', (x) => {
    expect(resolveDong(x)).toEqual({ ok: false, reason: 'outside' });
  });
  it('알 수 없는 글은 outside가 아니라 unknown', () => {
    expect(resolveDong('강남')).toEqual({ ok: false, reason: 'unknown' });
    expect(resolveDong('')).toEqual({ ok: false, reason: 'unknown' });
  });
});

describe('P42 A-4 붙여넣기·링크·MCP가 같은 표를 쓴다(지도 자료 없음)', () => {
  it('붙여넣기: 동 이름을 코드로, 강남구 밖은 버린 목록 "강남구 동이 아니에요"', () => {
    const r = parseAiAnswer('```propedia\n{"v":1,"fields":{"conditions.dongs":{"value":["역삼 1동","서초동","대치"],"said":true}}}\n```');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.link.entries['conditions.dongs']!.value).toEqual(['1168010100', '1168010600']);
    expect(r.link.dropped).toEqual([{ key: 'conditions.dongs', reason: 'outside_gangnam' }]);
    expect(DROP_REASON_TEXT.outside_gangnam).toBe('강남구 동이 아니에요');
  });
  it('모두 강남구 밖이면 항목을 넣지 않고 강남구 밖으로만 버림', () => {
    const r = parseAiAnswer('{"v":1,"fields":{"conditions.dongs":{"value":["잠실동"]}}}');
    expect(r.ok && r.link.entries['conditions.dongs']).toBeFalsy();
    expect(r.ok && r.link.dropped).toEqual([{ key: 'conditions.dongs', reason: 'outside_gangnam' }]);
  });
  it('MCP(fieldsToEntries)도 같다 — 자료 없이', () => {
    const r = fieldsToEntries({ 'conditions.dongs': { value: ['압구정', '반포동'] } });
    expect(r.entries['conditions.dongs']!.value).toEqual(['1168011000']);
    expect(r.dropped.map((d) => [d.key, d.reason, d.text])).toEqual([['conditions.dongs', 'outside_gangnam', '강남구 동이 아니에요']]);
  });
  it('링크: 강남구 밖 코드는 받지 않는다', () => {
    const p = encodeLink({ 'conditions.dongs': { value: ['1168010100'], s: 'said' } });
    expect(readConditionLink(p).ok).toBe(true);
    const json = JSON.stringify({ d: [['1165010100'], 's'] });
    const bad = `2.${Buffer.from(json).toString('base64url')}`;
    const r = readConditionLink(bad);
    expect(r.ok && r.link.entries['conditions.dongs']).toBeFalsy();
    expect(r.ok && r.link.dropped).toEqual([{ key: 'conditions.dongs', reason: 'outside_gangnam' }]);
  });
  it('앱 화면 파일이 동 이름을 지도 자료(appLayer dongs)로 바꾸지 않는다', () => {
    for (const f of ['src/components/conditions/AiFillSheet.tsx', 'src/components/conditions/ConditionPanel.tsx', 'src/components/conditions/ConditionEditor.tsx']) {
      const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
      expect(s, f).toContain('domain/dongNames');
      expect(s, f).not.toMatch(/useAppLayer\(\(s\) => s\.dongs\)/);
    }
  });
});
