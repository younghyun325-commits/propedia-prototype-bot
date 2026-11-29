/**
 * P54 D182 관문 H-57: 지금 파일(문장 7개, 모두 확인 전)이면 미리보기를 막는다(예상된 동작). 같은 파일에서 모든 규칙을 verified true(+ checked_on 날짜)로 바꾼
 * 가짜 파일이면 통과한다. 정식 공개는 confirmed 전까지 늘 막음.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { afterAll, describe, expect, it } from 'vitest';
import { gatePasses, previewConditions, readGates } from '../scripts/check-release';
import { checkPersonaRules, needsReview } from '../scripts/personaRules/check';
import { readPersonaRules } from '../scripts/check-persona-rules';
import { PERSONA_RULE_IDS, SPLIT_RULE_IDS } from '../src/domain/purposeView';

const ROOT = path.resolve(__dirname, '..');
const tmp: string[] = [];
afterAll(() => {
  for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
});
const rootWith = (doc: unknown): string => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p54-h57-'));
  tmp.push(d);
  fs.mkdirSync(path.join(d, 'data', 'rules'), { recursive: true });
  fs.writeFileSync(path.join(d, 'data', 'rules', 'persona-rules.yaml'), YAML.stringify(doc));
  return d;
};

describe('P54 H-57이 미리보기를 막음', () => {
  // P63-2d D264: 실제 관문은 영현 일괄 승인으로 confirmed — 막는 판정은 open인 사본으로 본다
  const h57 = { ...readGates().find((g) => g.id === 'H-57')!, status: 'open' as const, confirmed_on: null, confirmed_by: null };
  it('지금 저장소(P63-2d): 확인 전 문장 0개 → 미리보기 조건 통과', () => {
    expect(needsReview(readPersonaRules(ROOT))).toEqual([]);
    expect(previewConditions(ROOT).met.has('persona_rules_no_unverified_text')).toBe(true);
  });
  it('문장 있는 규칙을 확인 전으로 되돌린 가짜 파일 → 미리보기 막힘(정식도 막힘)', () => {
    const doc = structuredClone(readPersonaRules(ROOT)) as { rules: { id: string; verified: boolean; checked_on: string | null }[] };
    for (const r of doc.rules) if ((SPLIT_RULE_IDS as readonly string[]).includes(r.id)) Object.assign(r, { verified: false, checked_on: null });
    expect(needsReview(doc)).toEqual([...SPLIT_RULE_IDS]);
    const c = previewConditions(rootWith(doc));
    expect(c.met.has('persona_rules_no_unverified_text')).toBe(false);
    expect(c.notes.some((n) => n.includes('H-57'))).toBe(true);
    expect(gatePasses(h57, 'preview', c.met)).toBe(false);
    expect(gatePasses(h57, 'release', c.met)).toBe(false);
  });
  it('모두 verified true인 가짜 파일 → 미리보기 통과, 검사도 통과', () => {
    const doc = structuredClone(readPersonaRules(ROOT)) as { rules: { verified: boolean; checked_on: string | null; sources: unknown[] }[] };
    for (const r of doc.rules) {
      r.verified = true;
      r.checked_on = '2026-11-27';
      if (r.sources.length === 0) r.sources = [{ url: 'https://www.law.go.kr/법령/주택법', title: '주택법', found_on: null }];
    }
    expect(checkPersonaRules(doc, PERSONA_RULE_IDS)).toEqual([]);
    const c = previewConditions(rootWith(doc));
    expect(c.met.has('persona_rules_no_unverified_text')).toBe(true);
    expect(gatePasses(h57, 'preview', c.met)).toBe(true);
    expect(gatePasses(h57, 'release', c.met)).toBe(false);
  });
});
