/**
 * DS13 H4 홈 큰 제목 문장(src/content/heroCopy.ts): 영현 님 문장 그대로 · 모두 3줄 · 줄마다 공백 포함 11자 이하 · 강조 하나 · 금지어 없음.
 */
import { describe, expect, it } from 'vitest';
import { HERO_INTERVAL_MS, HERO_SENTENCES, heroPlain, parseHero } from '../../src/content/heroCopy';
import { forbiddenIn } from '../../src/lib/wording';

const ALL = [...HERO_SENTENCES.known, ...HERO_SENTENCES.unknown];
const BANNED = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정', '1순위', '검증', '허위', '100%'];

describe('DS13 큰 제목 문장', () => {
  it('묶음마다 7문장, 첫 문장은 시안 그대로', () => {
    expect(HERO_SENTENCES.known.length).toBe(7);
    expect(HERO_SENTENCES.unknown.length).toBe(7);
    expect(HERO_SENTENCES.known[0]).toBe('동네 중개사만 아는 / [알짜 매물]을 / 바로 받아보세요.');
    expect(HERO_SENTENCES.unknown[0]).toBe('내 조건만 알려 주면 / [맞는 단지]를 / 골라 드려요.');
  });
  it.each(ALL)('%s — 3줄 · 줄마다 11자 이하 · 강조 하나 · 금지어 없음', (s) => {
    const lines = parseHero(s);
    expect(lines.length).toBe(3);
    for (const l of lines) expect((l.before + l.hi + l.after).length).toBeLessThanOrEqual(11);
    expect(lines.filter((l) => l.hi).length).toBe(1);
    expect((s.match(/\[/g) ?? []).length).toBe(1);
    const plain = heroPlain(s);
    for (const w of BANNED) expect(plain.includes(w), w).toBe(false);
    expect(forbiddenIn(plain)).toEqual([]);
  });
  it('5초마다 바꿈(기본값 — D605)', () => {
    expect(HERO_INTERVAL_MS).toBe(5000);
  });
});
