/** A09a-1 C·D 물어볼 것(기본 4개·INF-04·매물 유무 잠김)·말하기 스위치(S16 키 재사용·잠김 4개·확인 안 된 값) · 문구 JSON = yaml */
import path from 'node:path';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyOff, buildQuestions, moveInSoon } from '../../../src/engine/check/questions';
import { defaultToggles, LOCKED_SPEAK_KEYS, normalizeToggles, sentenceOf, toggleLines, TOGGLES } from '../../../src/engine/check/toggles';
import { readCheckTexts, checkTextsJson, CHECK_TEXTS_JSON } from '../../../scripts/check/build-texts';
import { DEFAULT_SPEAK } from '../../../src/store/contacts';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const TODAY = '2026-12-01';

describe('A09a-1 문구 묶음', () => {
  it('checkTexts.json = yaml 3개(npm run build:check-texts), 문제 없음', () => {
    const r = readCheckTexts(ROOT);
    expect(r.problems).toEqual([]);
    expect(fs.readFileSync(CHECK_TEXTS_JSON(ROOT), 'utf8')).toBe(checkTextsJson(r.file!));
    expect(r.file!.consent.status).toBe('draft');
    expect(r.file!.script.opening.ai).toBeNull();
  });
});

describe('A09a-1 C 물어볼 것', () => {
  it('기본 4개 순서: 매물 유무 → 호가 → 층 → 입주 가능 시기', () => {
    expect(buildQuestions({}, TODAY).map((q) => q.id)).toEqual(['listing_exists', 'asking_price', 'floor', 'move_in_date']);
    expect(buildQuestions({ move_in_by: 'any' }, TODAY).map((q) => q.id)).toHaveLength(4);
  });
  it('INF-04: 확인된 입주 시기가 6개월 안이면 세입자·입주일을 매물 유무 바로 다음에(auto)', () => {
    for (const ym of ['2026-12', '2027-03', '2027-06', '2026-10']) {
      const q = buildQuestions({ move_in_by: ym }, TODAY);
      expect(q.map((x) => x.id)).toEqual(['listing_exists', 'tenant', 'move_in_ready', 'asking_price', 'floor', 'move_in_date']);
      expect(q.filter((x) => x.auto).every((x) => x.reason === 'INF-04')).toBe(true);
    }
    expect(moveInSoon({ move_in_by: '2027-07' }, TODAY)).toBe(false);
    expect(buildQuestions({ move_in_by: '2027-07' }, TODAY)).toHaveLength(4);
  });
  it('매물 유무는 끌 수 없고 나머지는 끔', () => {
    const q = buildQuestions({ move_in_by: '2027-01' }, TODAY);
    expect(applyOff(q, ['listing_exists', 'floor', 'tenant']).map((x) => x.id)).toEqual(['listing_exists', 'move_in_ready', 'asking_price', 'move_in_date']);
  });
});

describe('A09a-1 D 말하기 스위치', () => {
  it('잠긴 4개 = S16 DEFAULT_SPEAK에서 돈 정보라 기본 끔인 키(재사용)', () => {
    const locked = TOGGLES.filter((t) => t.locked).map((t) => t.speakKey);
    expect([...locked].sort()).toEqual([...LOCKED_SPEAK_KEYS].sort());
    for (const k of LOCKED_SPEAK_KEYS) expect(DEFAULT_SPEAK[k]).toBe(false);
  });
  it('기본값: 예산 끔·입주 켬·실거주 켬·주택 수 끔·잠긴 4개 끔', () => {
    expect(defaultToggles()).toEqual({ budget: false, move_in: true, use: true, homes: false, income: false, assets: false, loan_product: false, deposit: false });
  });
  it('잠긴 스위치는 켜도 정리하면 꺼지고, 억지로 켠 값이어도 대본 문장이 없다', () => {
    expect(normalizeToggles({ income: true, assets: true, budget: true }).income).toBe(false);
    const forced = { ...defaultToggles(), income: true, assets: true, loan_product: true, deposit: true };
    for (const l of toggleLines({ use: 'live' }, forced, 470_000)) if (['income', 'assets', 'loan_product', 'deposit'].includes(l.id)) expect(l).toEqual({ id: l.id, text: null, why: 'locked' });
  });
  it('켠 스위치 문장: 예산 1억 단위 내림·입주 연월·실거주·주택 수', () => {
    expect(sentenceOf('budget', {}, 47_000)).toBe('예산은 4억대예요.');
    expect(sentenceOf('budget', {}, 9_000)).toBe('예산은 1억 원 아래예요.');
    expect(sentenceOf('move_in', { move_in_by: '2027-03' }, null)).toBe('2027년 3월쯤 입주를 생각해요.');
    expect(sentenceOf('use', { use: 'live' }, null)).toBe('직접 살 집을 찾고 있어요.');
    expect(sentenceOf('homes', { homes: 'none' }, null)).toBe('지금 집은 없어요.');
  });
  it('확인 안 된 값(확인된 프로필에 없음)은 켜도 말하지 않는다', () => {
    const t = { ...defaultToggles(), budget: true, homes: true };
    const lines = toggleLines({}, t, null);
    for (const id of ['budget', 'move_in', 'use', 'homes']) expect(lines.find((l) => l.id === id)).toEqual({ id, text: null, why: 'unconfirmed' });
  });
});
