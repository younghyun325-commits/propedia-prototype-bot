/**
 * P28 글자 크기(요청 1): 배율 1(보통)에서 13px보다 작은 글자를 두지 않는다.
 * - src의 임의 크기 `text-[Npx]`(N < 13)·인라인 fontSize(< 13)·CSS font-size(< 13px, calc(Npx * …) 포함)·SVG fontSize 속성(< 13) 금지
 * - Tailwind fontSize 단계의 가장 작은 값 13px, 모든 단계가 --font-scale을 곱한다
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const MIN = 13;
/** D528(DS10 0-4): 새 화면(src/app/v2/)의 설명·출처·조건 글은 11px 회색까지 — P28은 원본(/pro) 지침 */
const MIN_NEW = 11;
const minFor = (relPath: string) => (relPath.startsWith('src/app/v2/') ? MIN_NEW : MIN);

function walk(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, exts));
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}
const rel = (f: string) => path.relative(ROOT, f).replace(/\\/g, '/');

describe('P28 13px 미만 글자 금지', () => {
  const code = walk(path.join(ROOT, 'src'), ['.ts', '.tsx']);
  const css = walk(path.join(ROOT, 'src'), ['.css']);

  it('임의 크기 text-[Npx]는 13px 이상', () => {
    const bad: string[] = [];
    for (const f of code) {
      const t = fs.readFileSync(f, 'utf8');
      for (const m of t.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) if (Number(m[1]) < MIN) bad.push(`${rel(f)}: ${m[0]}`);
      for (const m of t.matchAll(/text-\[(\d+(?:\.\d+)?)rem\]/g)) if (Number(m[1]) * 16 < MIN) bad.push(`${rel(f)}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });

  it('인라인·SVG fontSize는 13 이상', () => {
    const bad: string[] = [];
    for (const f of code) {
      const t = fs.readFileSync(f, 'utf8');
      // fontSize={9} · fontSize="11" · fontSize: 11 · fontSize: '11px' · font-size="11"
      for (const m of t.matchAll(/(?:fontSize|font-size)\s*[=:]\s*\{?\s*['"]?(\d+(?:\.\d+)?)(px)?['"]?/g))
        if (Number(m[1]) < MIN) bad.push(`${rel(f)}: ${m[0]}`);
      // fontSize: 'calc(9px * …)'
      for (const m of t.matchAll(/fontSize\s*[=:]\s*\{?\s*['"]calc\((\d+(?:\.\d+)?)px/g))
        if (Number(m[1]) < MIN) bad.push(`${rel(f)}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });

  it('CSS font-size(map.css 등)는 13px 이상', () => {
    const bad: string[] = [];
    for (const f of css) {
      const t = fs.readFileSync(f, 'utf8');
      for (const m of t.matchAll(/font-size:\s*(?:calc\()?(\d+(?:\.\d+)?)px/g)) if (Number(m[1]) < minFor(rel(f))) bad.push(`${rel(f)}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });

  it('map.css 지도 라벨 글자는 --font-scale을 곱한다(별 아이콘 글리프 제외)', () => {
    const t = fs.readFileSync(path.join(ROOT, 'src', 'features', 'map', 'map.css'), 'utf8');
    const sizes = [...t.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    const plain = sizes.filter((s) => !s.includes('var(--font-scale'));
    // 즐겨찾기 별(.map-fav-star)은 글자가 아니라 아이콘이라 크기를 고정(P32에서 마커 크기와 함께)
    expect(plain).toEqual(['13px']);
  });

  it('Tailwind fontSize: 가장 작은 단계 13px, 모든 단계가 배율을 곱한다', () => {
    const src = fs.readFileSync(path.join(ROOT, 'tailwind.config.js'), 'utf8');
    const block = /fontSize:\s*\{([\s\S]*?)\n\s*\},/.exec(src)?.[1] ?? '';
    const entries = [...block.matchAll(/^\s*'?([\w-]+)'?:\s*\[\s*'([^']+)'/gm)].map((m) => [m[1]!, m[2]!] as const);
    expect(entries.length).toBeGreaterThanOrEqual(8);
    const px = (v: string) => {
      const m = /^calc\((\d+(?:\.\d+)?)(rem|px) \* var\(--font-scale, 1\)\)$/.exec(v);
      if (!m) return NaN;
      return m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1]);
    };
    const values = entries.map(([k, v]) => [k, px(v)] as const);
    for (const [k, v] of values) expect(v, `${k} 단계가 calc(… * var(--font-scale, 1)) 형식이 아님`).not.toBeNaN();
    expect(Math.min(...values.map(([, v]) => v))).toBe(MIN);
    // 한 단계 크게(D17): xs 13 · sm 15 · base 17
    expect(Object.fromEntries(values)).toMatchObject({ xs: 13, sm: 15, base: 17, lg: 19, xl: 21 });
  });
});
