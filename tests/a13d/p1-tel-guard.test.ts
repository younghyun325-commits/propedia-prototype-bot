/**
 * A13d P1-2 (D380) 단지 상세 주변 중개사무소 전화(tel:) 링크는 그대로 둔다 — 대신 대표자명이 어디에도 없고
 * 링크 옆 문구가 점수·순위·추천 표현이 아닌 것을 고정한다. 되돌리는 법: 이 시험 파일 삭제.
 * DS8(D511): 옛 상세(src/app/complex)를 지워 새 상세 "근처 중개사무소" 상자(src/app/v2/list/BrokersBody·brokerBox, DS5-5 D503)를 본다.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { plainDetail } from '../../src/copy/plainDetail';
import { forbiddenIn } from '../../src/lib/wording';

/** 주석(파일 머리 설명)은 빼고 코드만 본다. */
const code = (f: string) =>
  fs
    .readFileSync(f, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
const BODY = code('src/app/v2/list/BrokersBody.tsx');
const MODEL = code('src/app/v2/list/brokerBox.ts');
const RANKY = /점수|순위|추천|평점|우수|인기|베스트|랭킹|믿을\s*만/;

describe('D380 중개사무소 tel 링크 가드(새 상세)', () => {
  it('링크는 그대로(tel:) — 이름·직선거리·전화만 담는다', () => {
    expect(MODEL).toContain('telHref(b.phone)');
    expect(BODY).toContain('data-testid="v2d-broker-tel"');
  });
  it('대표자명을 읽는 코드·자료 없음', () => {
    for (const t of [BODY, MODEL]) {
      expect(t).not.toMatch(/rep_name|repName|대표자/);
      expect(t).not.toMatch(/brokersDetail|brokers-detail/);
    }
    const core = fs.readFileSync('public/data/gangnam/brokers.json', 'utf8');
    expect(core).not.toMatch(/"rep_name"\s*:/);
    expect(core).toMatch(/"with_rep_name":0/);
    const detail = JSON.parse(fs.readFileSync('public/data/gangnam/brokers-detail.json', 'utf8')) as { fields?: string[] };
    expect(detail.fields ?? []).not.toContain('rep_name');
  });
  it('상자 문구에 점수·순위·추천 표현 없음', () => {
    const texts = JSON.stringify(plainDetail.brokers, (_k, v) => (typeof v === 'function' ? String(v('사무소')) : v));
    expect(plainDetail.brokers.sort).toBe('가까운 순이에요');
    expect(texts).not.toMatch(RANKY);
    expect(forbiddenIn(texts)).toEqual([]);
  });
});
