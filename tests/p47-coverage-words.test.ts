/**
 * P47 B-2 조건 맞춤순 목록·머리·줄 문구에 번호·순위·추천 느낌 말이 없다(D126, 원칙 4).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COVERAGE_COPY, COVERAGE_RESULT_TEXT, coverageRowLabel, coverageUnknownText, coverageValueText } from '../src/lib/coverageCopy';

const BAD = [/1위/, /\d+\s*위\b/, /TOP/i, /추천/, /베스트/, /순위/, /인기/, /랭킹/, /[🥇🥈🥉🏅🏆]/u, /#\d/, /점수/];
const texts = (): string[] => [
  ...Object.values(COVERAGE_COPY).map((v) => (typeof v === 'function' ? (v as (a: number, b?: number) => string)(3, 120) : v)),
  ...Object.values(COVERAGE_RESULT_TEXT),
  coverageValueText({ met: 4, total: 5, percent: 80 }),
  coverageValueText({ met: 0, total: 0, percent: null }),
  coverageUnknownText(2),
  coverageRowLabel('○○아파트', '역삼동', { met: 4, total: 5, percent: 80, unknown: 1 }),
];

describe('P47 조건 맞춤순 문구', () => {
  it('번호·"1위"·TOP·추천·베스트·순위·인기·메달·점수 없음', () => {
    for (const t of texts()) for (const re of BAD) expect(re.test(t), `${t} ~ ${re}`).toBe(false);
  });
  it('머리 고정 문구', () => expect(COVERAGE_COPY.head).toBe('내가 고른 조건 중 맞는 개수 순이에요. 모든 조건을 같게 셌어요.'));
  it('목록 부품 소스에 순번 표시(index + 1, <ol>)가 없다', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'features', 'map', 'panel', 'CoverageView.tsx'), 'utf8');
    expect(src).not.toMatch(/<ol\b|i\s*\+\s*1|index\s*\+\s*1/);
    for (const re of BAD.slice(0, 9)) expect(re.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), String(re)).toBe(false);
  });
});
