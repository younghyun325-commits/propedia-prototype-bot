/**
 * P42d B-1 basis·why: 한 검사 함수(domain/conditionEntry acceptAiField·conditionWhy cleanWhy)를 붙여넣기·링크·build_condition_link·send_conditions가 같이 쓴다.
 * - basis said → said, inferred → llm · 옛 said true/false · 둘 다 있고 다르면 inferred
 * - why 60자(넘으면 59자 + "…") · 금지어·개인정보 꼴이면 why만 버림(값은 받음) · 돈 칸은 basis와 상관없이 버림
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { WHY_MAX, acceptAiField, basisOf, cleanWhy, looksLikePii } from '../src/domain/conditionEntry';
import { answerJsonToLink, parseAiAnswer } from '../src/domain/aiAnswer';
import { conditionLinkUrl, readConditionLink } from '../src/domain/conditionLink';
import { buildConditionLink, fieldsToEntries } from '../src/mcp/tools';

const ROOT = process.cwd();
const FENCE = (o: unknown) => '```propedia\n' + JSON.stringify(o) + '\n```';

describe('P42d basis', () => {
  it('basis·옛 said', () => {
    expect(basisOf({ basis: 'said' })).toBe('said');
    expect(basisOf({ basis: 'inferred' })).toBe('inferred');
    expect(basisOf({ said: true })).toBe('said');
    expect(basisOf({ said: false })).toBe('inferred');
    expect(basisOf({})).toBe('inferred');
    // 둘이 다르면 inferred(사용자가 말한 것처럼 보이지 않게)
    expect(basisOf({ basis: 'said', said: false })).toBe('inferred');
    expect(basisOf({ basis: 'inferred', said: true })).toBe('inferred');
    expect(basisOf({ basis: 'said', said: true })).toBe('said');
    // 모르는 basis 글은 inferred
    expect(basisOf({ basis: 'guess' })).toBe('inferred');
  });
  it('저장 출처: said → said, inferred → llm', () => {
    expect(acceptAiField('listing.use', { value: 'live', basis: 'said' }).entry).toEqual({ value: 'live', s: 'said' });
    expect(acceptAiField('listing.use', { value: 'live', basis: 'inferred', why: '출퇴근 이야기' }).entry).toEqual({ value: 'live', s: 'llm', why: '출퇴근 이야기' });
  });
});

describe('P42d why', () => {
  it('60자 넘으면 잘라 "…"(전체 60자), 공백 정리', () => {
    const long = '가'.repeat(80);
    const w = cleanWhy(long)!;
    expect([...w].length).toBe(WHY_MAX);
    expect(w.endsWith('…')).toBe(true);
    expect(cleanWhy('  두 칸   공백  ')).toBe('두 칸 공백');
    expect(cleanWhy('가'.repeat(60))).toBe('가'.repeat(60));
    expect(cleanWhy('')).toBeUndefined();
    expect(cleanWhy(42)).toBeUndefined();
  });
  it('금지어가 있으면 why만 버리고 값은 받는다', () => {
    const r = acceptAiField('listing.use', { value: 'live', basis: 'inferred', why: '이 동네가 유망해서요' });
    expect(r.entry).toEqual({ value: 'live', s: 'llm' });
  });
  it('개인정보 꼴(전화번호·이메일·주민번호)이면 why만 버린다', () => {
    for (const w of ['010-1234-5678로 연락 달라고 해서', 'kim@example.com 메일에서', '900101-1234567 정보로', '01012345678'])
      expect(looksLikePii(w), w).toBe(true);
    for (const w of ['아이가 곧 초등학교에 간다고 해서', '30평대를 말해서', '2026년 봄 이사'])
      expect(looksLikePii(w), w).toBe(false);
    expect(acceptAiField('listing.use', { value: 'live', why: '연락처 010-1234-5678' }).entry).toEqual({ value: 'live', s: 'llm' });
  });
  it('돈 칸은 basis와 상관없이 버린다', () => {
    for (const basis of ['said', 'inferred'])
      expect(acceptAiField('funding.totalAssetsMan', { value: 50000, basis, why: '집 판다고 해서' })).toEqual({ key: 'funding.totalAssetsMan', entry: null, dropped: ['not_allowed'] });
    expect(acceptAiField('loanCommon.annualIncomeMan', { value: 9000 }).dropped).toEqual(['not_allowed']);
  });
});

describe('P42d 네 경로가 같은 검사', () => {
  const fields = {
    'listing.use': { value: 'live', basis: 'inferred', why: '아이가 곧 초등학교에 간다고 해서 실거주로 봤어요' },
    'conditions.dongs': { value: ['역삼동'], basis: 'said' },
    'regions.band': { value: ['30'], said: false, why: '가'.repeat(70) },
    'listing.assetTypes': { value: ['apartment'], basis: 'said', said: false },
    'funding.totalAssetsMan': { value: 50000, basis: 'said' },
  };
  it('붙여넣기 묶음 = MCP fieldsToEntries = 링크 왕복 = send_conditions 저장(같은 encodeLink → readConditionLink)', () => {
    const paste = parseAiAnswer(FENCE({ v: 2, fields }));
    expect(paste.ok).toBe(true);
    const mcp = fieldsToEntries(fields as never);
    if (paste.ok) expect(paste.link.entries).toEqual(mcp.entries);
    expect(mcp.entries['listing.use']).toEqual({ value: 'live', s: 'llm', why: '아이가 곧 초등학교에 간다고 해서 실거주로 봤어요' });
    expect(mcp.entries['conditions.dongs']!.s).toBe('said');
    expect(mcp.entries['listing.assetTypes']!.s).toBe('llm');
    expect([...mcp.entries['regions.band']!.why!].length).toBe(60);
    expect(mcp.entries['funding.totalAssetsMan']).toBeUndefined();
    const link = buildConditionLink(fields as never, 'https://app.example');
    expect(link.inferred).toBe(3);
    expect(link.note).toContain('AI가 추론한 항목 3개');
    const back = readConditionLink(link.link);
    expect(back.ok && back.link.entries).toEqual(mcp.entries);
    // v1 묶음도 읽는다(said)
    const v1 = answerJsonToLink({ v: 1, fields: { 'listing.use': { value: 'jeonse', said: true } } });
    expect(v1!.entries['listing.use']).toEqual({ value: 'jeonse', s: 'said' });
    expect(conditionLinkUrl('https://a.example', mcp.entries).length).toBeLessThanOrEqual(1500);
  });
  it('검사 함수는 한 곳: aiAnswer·mcp/tools가 acceptAiField를, conditionLink가 cleanWhy를 쓴다', () => {
    const src = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
    expect(src('src/domain/aiAnswer.ts')).toContain('acceptAiField(');
    expect(src('src/mcp/tools.ts')).toContain('acceptAiField(');
    expect(src('src/domain/conditionLink.ts')).toContain('cleanWhy(');
    expect(src('src/mcp/connect.ts')).toContain('encodeLink(');
    // why 정리를 다른 곳에서 따로 하지 않는다
    for (const f of ['src/domain/aiAnswer.ts', 'src/mcp/tools.ts', 'src/mcp/connect.ts']) expect(src(f)).not.toMatch(/WHY_MAX|slice\(0,\s*59\)/);
  });
});
