/**
 * P29 B 용어 사전 원고 모양: 항목 구조, short 60자 이하, long 3문장 이하, example은 '예를 들어'로 시작,
 * 예시 숫자가 rules.yaml(rules.json) 숫자 값과 겹치지 않음(지시 문장 예외는 KNOWN_RULE_NUMBER_OVERLAP에 이유와 함께),
 * 날짜 표기 금지, 금지어 금지, related id 존재, id 중복 금지. 기존 '내 돈' 세 개념의 키·이름·정의는 그대로.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GLOSSARY_CATEGORIES, MONEY_CONCEPTS, ASSETS_TOTAL_LABEL, type GlossaryEntry } from '../src/config/glossary';
import { GLOSSARY_INDEX } from '../src/config/glossaryTerms';
import { GLOSSARY_DETAILS } from '../src/config/glossaryDetails';
import { DATE_RES, EXAMPLE_PREFIX, KNOWN_RULE_NUMBER_OVERLAP, exampleSentences, glossaryProblems, numbersIn, ruleNumberSet, sentenceCount } from '../src/lib/glossaryCheck';
import { forbiddenIn } from '../src/lib/wording';
import { findTerms } from '../src/lib/termMatch';

const rules = (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8')) as { rules: { value: unknown }[] }).rules;
const RULE_NUMS = ruleNumberSet(rules);
const ENTRIES: GlossaryEntry[] = GLOSSARY_INDEX.map((e) => ({ ...e, ...(GLOSSARY_DETAILS[e.id] ?? {}) }));
const IDS = new Set(ENTRIES.map((e) => e.id));

describe('P29 B 용어 사전 모양', () => {
  it('항목 수와 분류(약 60개, 다섯 분류 모두 있음)', () => {
    expect(ENTRIES.length).toBeGreaterThanOrEqual(55);
    for (const c of GLOSSARY_CATEGORIES) expect(ENTRIES.filter((e) => e.category === c).length, c).toBeGreaterThan(0);
  });

  it('구조(B-2): id·term·category·short·review 필수, 알 수 없는 칸 없음, 자세한 글은 목록에 있는 id만', () => {
    const KEYS = new Set(['id', 'term', 'aka', 'category', 'short', 'long', 'example', 'whyItMatters', 'related', 'sourceUrl', 'review']);
    for (const e of ENTRIES) {
      expect(e.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(e.term.length).toBeGreaterThan(0);
      expect(GLOSSARY_CATEGORIES).toContain(e.category);
      expect(['draft', 'reviewed']).toContain(e.review);
      for (const k of Object.keys(e)) expect(KEYS.has(k), `${e.id}.${k}`).toBe(true);
      if (e.aka) for (const a of e.aka) expect(a.length).toBeGreaterThan(0);
    }
    for (const id of Object.keys(GLOSSARY_DETAILS)) expect(IDS.has(id), id).toBe(true);
  });

  it('id·이름 중복 없음(이름·다른 이름이 두 항목에 겹치지 않음)', () => {
    expect(IDS.size).toBe(ENTRIES.length);
    const names = ENTRIES.flatMap((e) => [e.term, ...(e.aka ?? [])]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('short 60자 이하, long 3문장 이하', () => {
    for (const e of ENTRIES) {
      expect(e.short.length, `${e.id}: ${e.short}`).toBeLessThanOrEqual(60);
      if (e.long) expect(sentenceCount(e.long), `${e.id}: ${e.long}`).toBeLessThanOrEqual(3);
    }
  });

  it("example은 '예를 들어'로 시작", () => {
    for (const e of ENTRIES) if (e.example) expect(e.example.startsWith(EXAMPLE_PREFIX), e.id).toBe(true);
  });

  it('예시 숫자가 rules.yaml 숫자 값(비율 ×100·개월 ÷12·만 원 ÷10,000 포함)과 겹치지 않는다', () => {
    expect(RULE_NUMS.has(40)).toBe(true); // ltv.regulated.no_home 0.4 → 40%
    expect(RULE_NUMS.has(30)).toBe(true); // 360개월 → 30년
    expect(RULE_NUMS.has(6)).toBe(true); // cap 60000만 원 → 6억
    const bad: string[] = [];
    for (const e of ENTRIES) {
      const allow = new Set(KNOWN_RULE_NUMBER_OVERLAP[e.id]?.numbers ?? []);
      for (const s of exampleSentences(e)) for (const n of numbersIn(s)) if (RULE_NUMS.has(n) && !allow.has(n)) bad.push(`${e.id}: ${n} (${s})`);
    }
    expect(bad).toEqual([]);
    // 예외는 지시 문장(LTV B-5)뿐이고 이유가 있다
    expect(Object.keys(KNOWN_RULE_NUMBER_OVERLAP)).toEqual(['ltv']);
    expect(KNOWN_RULE_NUMBER_OVERLAP.ltv!.reason.length).toBeGreaterThan(5);
  });

  it('날짜 표기(20xx년, n월 n일, YYYY-MM-DD)가 없다', () => {
    for (const e of ENTRIES)
      for (const s of [e.term, e.short, e.long, e.example, e.whyItMatters, ...(e.aka ?? [])])
        if (s) for (const re of DATE_RES) expect(re.test(s), `${e.id}: ${s}`).toBe(false);
  });

  it('금지어가 없다', () => {
    for (const e of ENTRIES)
      for (const s of [e.term, e.short, e.long, e.example, e.whyItMatters, ...(e.aka ?? [])]) if (s) expect(forbiddenIn(s), `${e.id}: ${s}`).toEqual([]);
  });

  it('related id가 실제로 있고 자기 자신이 아니다', () => {
    for (const e of ENTRIES)
      for (const r of e.related ?? []) {
        expect(IDS.has(r), `${e.id} → ${r}`).toBe(true);
        expect(r).not.toBe(e.id);
      }
  });

  it('출처는 https 주소만(있을 때)', () => {
    for (const e of ENTRIES) if (e.sourceUrl) expect(e.sourceUrl).toMatch(/^https:\/\//);
  });

  it('검사 함수(검토표와 같은 함수)도 문제 0건', () => {
    const p = GLOSSARY_INDEX.flatMap((e) => glossaryProblems(e, GLOSSARY_DETAILS[e.id] ?? {}, RULE_NUMS, IDS));
    expect(p).toEqual([]);
  });

  it('B-5 말투 기준 문장 그대로', () => {
    const by = (id: string) => ENTRIES.find((e) => e.id === id)!;
    expect(by('ltv').short).toBe('집값 중에서 은행이 빌려줄 수 있는 몫의 비율이에요.');
    expect(by('ltv').whyItMatters).toBe('비율이 낮을수록 내 돈이 더 필요해요. 예를 들어 비율이 60%라면 10억 원 집에 6억 원까지 빌릴 수 있어요.');
    expect(by('land-permit-zone').short).toBe('이 구역에서 아파트를 사려면 먼저 구청의 허가를 받아야 해요.');
    expect(by('land-permit-zone').whyItMatters).toBe('허가를 받아 사면 정해진 기간 동안 직접 살아야 해서, 사자마자 전세나 월세를 줄 수 없어요.');
    expect(by('district-unit-plan').short).toBe('동네를 계획적으로 가꾸려고 건물의 쓰임·높이·모양 규칙을 따로 정해 둔 구역이에요.');
    expect(by('district-unit-plan').whyItMatters).toBe('이 안에서 새로 지으려면 그 규칙을 따라야 해서, 재건축·신축 규모가 달라질 수 있어요.');
  });

  it("기존 '내 돈' 세 개념·보유 자산(합계)은 키·이름·정의를 그대로 가져온다", () => {
    const by = (id: string) => ENTRIES.find((e) => e.id === id)!;
    expect(by('cash')).toMatchObject({ term: MONEY_CONCEPTS.cash.name, short: MONEY_CONCEPTS.cash.definition });
    expect(by('equity')).toMatchObject({ term: MONEY_CONCEPTS.equity.name, short: MONEY_CONCEPTS.equity.definition });
    expect(by('net-out-of-pocket')).toMatchObject({ term: MONEY_CONCEPTS.netOutOfPocket.name, short: MONEY_CONCEPTS.netOutOfPocket.definition });
    expect(by('assets-total').term).toBe(ASSETS_TOTAL_LABEL);
  });

  it('새로 쓴 항목은 모두 검토 전(draft)', () => {
    expect(ENTRIES.every((e) => e.review === 'draft')).toBe(true);
  });

  it('용어 찾기: 긴 이름 먼저(전세가율 > 전세, 스트레스 DSR > DSR), "보여 줌"의 줌은 용어가 아님', () => {
    expect(findTerms('전세가율과 전세').map((h) => h.id)).toEqual(['jeonse-ratio', 'jeonse']);
    expect(findTerms('스트레스 DSR과 DSR').map((h) => h.id)).toEqual(['stress-dsr', 'dsr']);
    expect(findTerms('개별공시지가와 공시지가').map((h) => h.id)).toEqual(['individual-land-price', 'official-land-price']);
    expect(findTerms('결과를 보여 줌')).toEqual([]);
    expect(findTerms('줌을 키우면')).toHaveLength(1);
  });
});
