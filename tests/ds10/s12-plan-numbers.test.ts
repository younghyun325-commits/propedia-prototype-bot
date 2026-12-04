/**
 * DS10 S12(D544) "계획대로 되면"의 계획 숫자 줄 — 고시에 적힌(출처가 붙은) 숫자만, 출처 글은 ⓘ 안, 가격·앞날 말 없음(보충 3 #6).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { planNumbersFor, type FutureFiles } from '../../src/app/v2/list/futureSources';

const ROOT = path.resolve(__dirname, '../..');
const files: FutureFiles = {
  projects: JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/future-projects.json'), 'utf8')).projects,
  massing: JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/massing/index.json'), 'utf8')).projects,
};
const BANNED = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정', '오를', '오른', '상승', '전망', '가격', '억'];

describe('계획 숫자 줄', () => {
  it('은마: 최고 층수 · 세대수 · 고시 높이(출처 있는 숫자만) + 출처 = 고시 번호·쪽', () => {
    const p = planNumbersFor({ name: '은마아파트', url: null }, files)!;
    expect(p.line).toBe('최고 49층 · 5,893세대 · 높이 183m');
    expect(p.source).toMatch(/쪽/);
  });
  it('한양7차: 높이가 없으면 그 칸 없이 · 출처 고시 번호', () => {
    const p = planNumbersFor({ name: '한양7차아파트', url: null }, files)!;
    expect(p.line).toBe('최고 49층 · 268세대');
    expect(p.source).toContain('강남구 공고 제2026-2347호');
    expect(p.source).toContain('7쪽');
  });
  it('미래 사업 자료가 없는 사업·출처가 없는 숫자는 줄 없음', () => {
    expect(planNumbersFor({ name: '없는사업', url: null }, files)).toBeNull();
    expect(planNumbersFor({ name: '은마아파트', url: null }, null)).toBeNull();
    const noSrc: FutureFiles = { projects: [{ id: 'x', name: '시험아파트 재건축', numbers: { max_floors: { value: 30, source: 's9', page: 1 } }, sources: [] }], massing: [] };
    expect(planNumbersFor({ name: '시험아파트', url: null }, noSrc)).toBeNull();
  });
  it('줄·출처에 가격·앞날·평가 말 없음(세 사업 모두)', () => {
    for (const n of ['은마아파트', '한양7차아파트', '도곡개포한신']) {
      const p = planNumbersFor({ name: n, url: null }, files)!;
      expect(p, n).not.toBeNull();
      for (const w of BANNED) {
        expect(p.line, `${n} ${w}`).not.toContain(w);
        expect(p.source, `${n} ${w}`).not.toContain(w);
      }
    }
  });
});
