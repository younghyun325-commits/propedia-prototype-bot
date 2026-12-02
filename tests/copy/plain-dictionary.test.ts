/** DS2-1 문구 사전(src/copy/plain.ts): 금지어 없음, 전문 용어는 `more` 아래에서만, 자리별 글 양 한도(copy:budget과 같은 숫자). */
import { describe, expect, it } from 'vitest';
// DS3(D412): 화면 묶음별 문구 파일까지 모은 것으로 본다
import { plainAll as plain } from '../../src/copy/plainAll';
import { BANNED_WORDS, GLOSSARY } from '../../src/copy/glossary';
import { COPY_BUDGET } from '../../src/copy/check';
import { countChars } from '../../src/ui/tokens';

type Leaf = { path: string; value: string; bullets: boolean };
function leaves(o: unknown, p = 'plain'): Leaf[] {
  if (typeof o === 'string') return [{ path: p, value: o, bullets: false }];
  if (Array.isArray(o)) return o.map((v, i) => ({ path: `${p}[${i}]`, value: String(v), bullets: true }));
  return Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => leaves(v, `${p}.${k}`));
}
const all = leaves(plain);

describe('DS2-1 plain.ts', () => {
  it('구조 plain.<화면>.<자리> — 화면 묶음이 있음', () => {
    expect(Object.keys(plain)).toEqual(expect.arrayContaining(['common', 'home', 'detail']));
    expect(all.length).toBeGreaterThan(10);
  });
  it('금지어 없음(어디서도)', () => {
    for (const l of all) for (const w of BANNED_WORDS) expect(l.value.includes(w), `${l.path}: ${w}`).toBe(false);
  });
  it('전문 용어는 more 아래 개조식에서만', () => {
    for (const l of all) {
      const inMore = l.path.includes('.more.') && l.bullets;
      if (inMore) continue;
      for (const g of GLOSSARY) for (const pat of g.patterns) expect(l.value.includes(pat), `${l.path}: '${pat}' → '${g.plain}'`).toBe(false);
    }
  });
  it('버튼(common) 10자(공백 포함) · 제목(title) 20자 · 설명(desc) 35자 · 개조식 3줄·25자', () => {
    for (const [k, v] of Object.entries(plain.common)) expect([...v].length, `common.${k}`).toBeLessThanOrEqual(COPY_BUDGET.buttonChars);
    for (const l of all.filter((x) => /\.title$/.test(x.path))) expect(countChars(l.value), l.path).toBeLessThanOrEqual(COPY_BUDGET.h1Chars);
    for (const l of all.filter((x) => /\.desc$/.test(x.path))) expect(countChars(l.value), l.path).toBeLessThanOrEqual(COPY_BUDGET.descChars);
    const bulletGroups = new Map<string, string[]>();
    for (const l of all.filter((x) => x.bullets)) {
      const g = l.path.replace(/\[\d+\]$/, '');
      bulletGroups.set(g, [...(bulletGroups.get(g) ?? []), l.value]);
    }
    for (const [g, items] of bulletGroups) {
      expect(items.length, g).toBeLessThanOrEqual(COPY_BUDGET.moreBullets);
      for (const b of items) expect(countChars(b), `${g}: ${b}`).toBeLessThanOrEqual(COPY_BUDGET.moreBulletChars);
    }
  });
});
