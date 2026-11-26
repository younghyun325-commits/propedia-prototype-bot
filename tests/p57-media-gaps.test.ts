/**
 * P57 3-3 빈 곳 목록(MEDIA_TODO.md): 쓰는 법 두 줄(add:rendering·add:floorplan), 조감도 없는 사업(검색 힌트·못 찾음 표시), 평면도 없는 아파트(전용면적·준공),
 * 청약홈 표시는 보존 범위를 확인하지 못해 끔(APPLYHOME_MARK). 커밋된 파일 = 지금 명령 결과 모양.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APPLYHOME_MARK, APPLYHOME_TEXT, GAPS_USAGE, gapsMarkdown } from '../scripts/media/gaps';

const P = [
  { id: 'daechi-eunma', name: '은마아파트 재건축', stage: '정비계획 결정', renderings: 0 },
  { id: 'has-one', name: '있는 사업', stage: '사업시행인가', renderings: 1 },
];
const C = [
  { id: 'kapt:A', name: '가 단지', build_year: 2015, areas: [59.97, 84.97], floorplans: 0 },
  { id: 'kapt:B', name: '나 단지', build_year: 1979, areas: [], floorplans: 0 },
  { id: 'kapt:C', name: '다 단지', build_year: 2010, areas: [84.9], floorplans: 1 },
];

describe('P57 빈 곳 목록', () => {
  it('쓰는 법 줄 두 개(add:rendering·add:floorplan 예시)', () => {
    const md = gapsMarkdown(P, C);
    expect(GAPS_USAGE).toHaveLength(2);
    expect(md).toContain('npm run add:rendering -- ');
    expect(md).toContain('npm run add:floorplan -- ');
  });
  it('조감도 없는 사업만, 검색 힌트, 못 찾은 사업 표시', () => {
    const md = gapsMarkdown(P, C, ['daechi-eunma']);
    expect(md).toContain('## 조감도 기록이 없는 사업 1곳');
    expect(md).toContain('| daechi-eunma | 은마아파트 재건축 | 정비계획 결정 | 공식 페이지 못 찾음(P57) · 정비사업 정보몽땅(cleanup.seoul.go.kr)에서 "은마아파트 재건축" 검색 |');
    expect(md).not.toContain('has-one');
  });
  it('평면도 없는 아파트만(전용면적·준공), 청약홈 표시는 끔', () => {
    const md = gapsMarkdown(P, C);
    expect(md).toContain('## 평면도 기록이 없는 아파트 2곳');
    expect(md).toContain('| kapt:A | 가 단지 | 2015 | 59.97, 84.97 |');
    expect(md).toContain('| kapt:B | 나 단지 | 1979 | - |');
    expect(md).not.toContain('kapt:C');
    expect(APPLYHOME_MARK).toBe(false);
    expect(md).not.toContain(APPLYHOME_TEXT);
  });
  it('커밋된 docs/review/MEDIA_TODO.md가 있고 같은 머리·쓰는 법', () => {
    const md = fs.readFileSync('docs/review/MEDIA_TODO.md', 'utf8');
    expect(md.startsWith('# 조감도·평면도 출처 모으기(H-59)')).toBe(true);
    for (const l of GAPS_USAGE) expect(md).toContain(l);
    expect(md).toMatch(/## 평면도 기록이 없는 아파트 \d+곳/);
  });
});
