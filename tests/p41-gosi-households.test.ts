/**
 * P41 A-2(D63) 고시 추출기 세대수 후보. PDF는 git에 없어 각 PDF에서 필요한 줄만 옮긴 작은 고정 글자(tests/fixtures/gosi-text/*.txt)로 본다.
 * - "세대"가 붙은 숫자만 후보(표 머리 "구분 세대수 4개"·"세대수 239 268"·쪽 번호·표 번호 제외), 설치 기준 문턱("100세대 이상") 제외
 * - 이름표 후보(주택공급계획 : n세대)가 여러 값이면 자동으로 채우지 않고 후보만, 이름표 후보가 없으면 정하지 않음
 * - 이미 사업 파일에 들어간 값은 바꾸지 않음(사람 값 유지)
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decide, findCandidates, type Candidate } from '../scripts/future/extract-rules';
import { fillProjectYaml } from '../scripts/future/fill';

const ROOT = process.cwd();

/** 고정 글자 → 쪽별 줄("#" 줄은 설명, "@page n"은 쪽 시작) */
function readFixture(id: string): { page: number; lines: string[] }[] {
  const text = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'gosi-text', `${id}.txt`), 'utf8');
  const pages: { page: number; lines: string[] }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.startsWith('#')) continue;
    const m = /^@page (\d+)$/.exec(raw);
    if (m) pages.push({ page: Number(m[1]), lines: [] });
    else pages[pages.length - 1]!.lines.push(raw);
  }
  return pages;
}
const households = (id: string): Candidate[] => readFixture(id).flatMap((p) => findCandidates(p.page, p.lines)).filter((c) => c.field === 'households');

describe('P41 A-2 세대수 후보', () => {
  it('은마(seoul-2025-655): 2쪽 표 머리 "세대수 4개"의 4는 후보가 아니다, 이름표 후보 5,778(9쪽 바뀌기 전)·5,893(10쪽) → 자동 채움 없음', () => {
    const c = households('seoul-2025-655');
    expect(c.some((x) => x.value === 4)).toBe(false);
    expect(c.some((x) => x.page === 2)).toBe(false);
    const labeled = c.filter((x) => x.priority === 1);
    expect(labeled.map((x) => [x.page, x.value])).toEqual([
      [9, 5778],
      [10, 5893],
    ]);
    expect(decide(c)).toBeNull();
    // "세대"가 붙은 부분 세대수는 후보(사람이 고름)로 남는다
    expect(c.filter((x) => x.priority === 2).map((x) => x.value)).toEqual(expect.arrayContaining([628, 50, 678, 813, 25, 96, 170, 676]));
  });
  it('한양7차(gn-2026-2347): 7쪽 "주택공급계획 : 268세대" 하나 → 268, 15쪽 통계표 "세대수 239 268"·설치 기준 문턱은 후보 아님', () => {
    const c = households('gn-2026-2347');
    expect(c.some((x) => x.page === 15)).toBe(false);
    for (const v of [100, 1000, 500]) expect(c.some((x) => x.value === v && x.page === 6)).toBe(false);
    expect(c.find((x) => x.priority === 1)).toMatchObject({ page: 7, value: 268, pattern: 'hh-label' });
    expect(decide(c)).toEqual({ value: 268, page: 7 });
  });
  it('대청마을(gn-2026-1034): 이름표 후보 없음(구역별 419·337만) → 정하지 않음, 문턱 100·1,000 제외', () => {
    const c = households('gn-2026-1034');
    expect(c.map((x) => x.value).sort((a, b) => a - b)).toEqual([337, 419]);
    expect(c.every((x) => x.priority === 2)).toBe(true);
    expect(decide(c)).toBeNull();
  });
  it('모든 후보 앞뒤 글에 "세대"가 붙어 있다', () => {
    for (const id of ['seoul-2025-655', 'gn-2026-2347', 'gn-2026-1034'])
      for (const x of households(id)) expect(x.context).toMatch(new RegExp(`${x.value.toLocaleString('en-US').replace(/,/g, ',?')}\\s*세대`));
  });
  it('사업 파일에 이미 있는 값은 바꾸지 않는다(은마 households 5,893 · 10쪽 그대로)', () => {
    const yamlText = fs.readFileSync(path.join(ROOT, 'data-src', 'future', 'daechi-eunma.yaml'), 'utf8');
    const r = fillProjectYaml(yamlText, 'seoul-2025-655', households('seoul-2025-655'));
    expect(r.fields.households).toBe('kept_human');
    expect(r.changed).toBe(false);
  });
});
