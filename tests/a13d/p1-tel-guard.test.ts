/**
 * A13d P1-2 (D380) 단지 상세 주변 중개사무소 전화(tel:) 링크는 그대로 둔다 — 대신 대표자명이 어디에도 없고
 * 링크 옆 문구가 점수·순위·추천 표현이 아닌 것을 고정한다. 되돌리는 법: 이 시험 파일 삭제.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMPLEX_COPY as C } from '../../src/app/complex/complexCopy';
import { forbiddenIn } from '../../src/lib/wording';

/** 주석(파일 머리 설명)은 빼고 코드만 본다. */
const SECTION = fs
  .readFileSync('src/app/complex/sections/BrokersSection.tsx', 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');
const RANKY = /점수|순위|추천|평점|우수|인기|베스트|랭킹|믿을\s*만/;

describe('D380 중개사무소 tel 링크 가드', () => {
  it('링크는 그대로(tel:) — 이름·법정동·직선거리·전화만 보인다', () => {
    expect(SECTION).toContain('telHref(b.phone)');
    expect(SECTION).toContain('data-testid="broker-tel"');
  });
  it('대표자명을 읽는 코드·자료 없음', () => {
    expect(SECTION).not.toMatch(/rep_name|repName|대표자/);
    expect(SECTION).not.toMatch(/brokersDetail|brokers-detail/);
    const core = fs.readFileSync('public/data/gangnam/brokers.json', 'utf8');
    expect(core).not.toMatch(/"rep_name"\s*:/);
    expect(core).toMatch(/"with_rep_name":0/);
    const detail = JSON.parse(fs.readFileSync('public/data/gangnam/brokers-detail.json', 'utf8')) as { fields?: string[] };
    expect(detail.fields ?? []).not.toContain('rep_name');
  });
  it('링크 둘레 문구에 점수·순위·추천 표현 없음', () => {
    const texts = [C.sec.brokers, C.brokersSort, C.brokersRow('대치동', 120), C.brokersRow('대치동', null), C.brokersNone, C.brokersLater, C.brokersSource];
    for (const t of texts) {
      expect(t).not.toMatch(RANKY);
      expect(forbiddenIn(t)).toEqual([]);
    }
    expect(C.brokersSort).toContain('직선거리');
  });
});
