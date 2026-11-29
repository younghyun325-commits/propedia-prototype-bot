/**
 * P55 D189 data/rules/type-lenses.yaml: 형식, 항목 4개(칩 3 + auction_card), 지시 문장 그대로, 숫자·금지어 없음, 출처 도메인(courtauction.go.kr는 auction_card만),
 * 모두 확인 전, 결과 파일 type-lenses.json 동기, H-57(check:release 미리보기)이 이 파일도 본다.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { afterAll, describe, expect, it } from 'vitest';
import { checkTypeLenses, lensesNeedReview } from '../scripts/personaRules/check';
import { lensesOutOfSync, readPersonaRules, readTypeLenses } from '../scripts/check-persona-rules';
import { previewConditions } from '../scripts/check-release';
import { numbersIn } from '../src/data/personaRules';
import { forbiddenInPurpose } from '../src/lib/wording';
import { lensSourceOk } from '../src/data/typeLenses';

const ROOT = path.resolve(__dirname, '..');
type Doc = { lenses: { id: string; text: string; sources: { url: string; title: string; found_on: string | null }[]; verified: boolean; checked_on: string | null }[] };
const doc = () => structuredClone(readTypeLenses(ROOT)) as Doc;
const tmp: string[] = [];
afterAll(() => {
  for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
});

const TEXT: Record<string, string> = {
  outside_land_permit: '허가구역 밖 단지는 사고팔 때 구청 허가가 필요 없어요. 대출·세금 규칙은 따로 적용돼요.',
  in_redevelopment: '정비사업이 진행 중인 단지예요. 단계에 따라 사고팔 수 있는 조건과 입주 시기가 달라요. 입주권도 집 수에 들어갈 수 있어요.',
  officetel_only:
    '오피스텔은 아파트와 다른 규칙이 적용되는 부분이 있어요. 업무용인지 주거용인지는 건물 자료로는 알 수 없고, 실제로 쓰는 방식에 따라 세금에서 집 수에 들어가는지가 달라져요.',
  auction_card:
    '토지거래허가구역 안이라도 경매로 사는 경우에는 허가가 필요 없는 예외가 있다고 알려져 있어요. 다만 예외에도 조건이 있고, 경매는 일반 매매와 절차·위험이 달라요. 원문과 전문가 확인이 필요해요.',
};

describe('P55 type-lenses.yaml', () => {
  it('지금 파일: 통과, 항목 4개, 문장 그대로, 숫자·금지어 없음, 모두 확인 전, 결과 파일과 같음', () => {
    const d = doc();
    expect(checkTypeLenses(d)).toEqual([]);
    expect(d.lenses.map((l) => l.id)).toEqual(Object.keys(TEXT));
    for (const l of d.lenses) {
      expect(l.text).toBe(TEXT[l.id]);
      expect(numbersIn(l.text)).toEqual([]);
      expect(forbiddenInPurpose(l.text)).toEqual([]);
      expect(l.verified).toBe(true); // P63-2d H-57 영현 일괄 승인
      expect(l.checked_on).toBe('2026-11-30');
      expect(l.sources.length).toBeGreaterThan(0);
    }
    expect(lensesOutOfSync(d, ROOT)).toBeNull();
    expect(lensesNeedReview(d)).toEqual([]);
    const draft = doc();
    for (const l of draft.lenses) Object.assign(l, { verified: false, checked_on: null });
    expect(lensesNeedReview(draft)).toEqual(Object.keys(TEXT).map((id) => `type-lenses:${id}`));
  });
  it('도메인: courtauction.go.kr는 auction_card만', () => {
    expect(lensSourceOk('auction_card', 'https://www.courtauction.go.kr')).toBe(true);
    expect(lensSourceOk('officetel_only', 'https://www.courtauction.go.kr')).toBe(false);
    expect(lensSourceOk('officetel_only', 'https://www.law.go.kr/법령/주택법')).toBe(true);
    const d = doc();
    d.lenses.find((l) => l.id === 'officetel_only')!.sources = [{ url: 'https://www.courtauction.go.kr', title: 't', found_on: null }];
    expect(checkTypeLenses(d)).toEqual(['type-lenses officetel_only: sources 링크가 허용 도메인 밖이에요(https://www.courtauction.go.kr)']);
  });
  it('숫자·금지어·빠진 항목은 문제', () => {
    const d = doc();
    d.lenses[0]!.text = '허가구역 밖은 2년 동안 유리한 편이에요.';
    const p = checkTypeLenses(d);
    expect(p.some((x) => x.includes('숫자'))).toBe(true);
    expect(p.some((x) => x.includes('쓰면 안 되는 말'))).toBe(true);
    const e = doc();
    e.lenses = e.lenses.filter((l) => l.id !== 'auction_card');
    expect(checkTypeLenses(e)).toEqual(['type-lenses 빠진 항목: auction_card']);
  });
  it('H-57: 이 파일만 확인 전이어도 미리보기를 막는다', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p55-h57-'));
    tmp.push(d);
    fs.mkdirSync(path.join(d, 'data', 'rules'), { recursive: true });
    const persona = structuredClone(readPersonaRules(ROOT)) as { rules: { verified: boolean; checked_on: string | null; sources: unknown[] }[] };
    for (const r of persona.rules) {
      r.verified = true;
      r.checked_on = '2026-11-27';
      if (!r.sources.length) r.sources = [{ url: 'https://www.law.go.kr/법령/주택법', title: '주택법', found_on: null }];
    }
    fs.writeFileSync(path.join(d, 'data', 'rules', 'persona-rules.yaml'), YAML.stringify(persona));
    // P63-2d: 실제 파일은 확인됨 — 확인 전으로 되돌린 사본으로 본다
    const unverified = doc();
    for (const l of unverified.lenses) Object.assign(l, { verified: false, checked_on: null });
    fs.writeFileSync(path.join(d, 'data', 'rules', 'type-lenses.yaml'), YAML.stringify(unverified));
    const c = previewConditions(d);
    expect(c.met.has('persona_rules_no_unverified_text')).toBe(false);
    expect(c.notes.some((n) => n.includes('type-lenses:auction_card'))).toBe(true);
    const lv = doc();
    for (const l of lv.lenses) {
      l.verified = true;
      l.checked_on = '2026-11-27';
    }
    fs.writeFileSync(path.join(d, 'data', 'rules', 'type-lenses.yaml'), YAML.stringify(lv));
    expect(previewConditions(d).met.has('persona_rules_no_unverified_text')).toBe(true);
  });
});
