/**
 * P59 1-1(D218) 첫 화면 JS 내용 비교: 묶음 이름 해시만 다르면 "내용 같음"(크기가 달라도 통과), 내용이 다르면 gzip 증가 0이 기준.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { compareFirstScreen, firstScreenFiles, normalizeHashes } from '../scripts/review/firstScreenCompare';

const tmp: string[] = [];
afterAll(() => {
  for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
});
/** 엔트리 index-<h>.js가 vendor-<v>.js를 정적 import하는 작은 dist */
function dist(h: string, v: string, vendorBody: string): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p59-fs-'));
  tmp.push(d);
  fs.mkdirSync(path.join(d, 'assets'));
  fs.writeFileSync(path.join(d, 'index.html'), `<script type="module" crossorigin src="/assets/index-${h}.js"></script>`);
  fs.writeFileSync(path.join(d, 'assets', `index-${h}.js`), `import{a}from"./vendor-${v}.js";const l=()=>import("./S13MapPage-${h}.js");a(l);`);
  fs.writeFileSync(path.join(d, 'assets', `vendor-${v}.js`), vendorBody);
  return d;
}

describe('P59 첫 화면 내용 비교', () => {
  it('해시 정규화: 이름-8글자.js → 이름-HASH.js', () => {
    expect(normalizeHashes('import("./MapView-DWgNFaoj.js");"assets/index-C2kBW68j.js"')).toBe('import("./MapView-HASH.js");"assets/index-HASH.js"');
    expect(normalizeHashes('lat-lng.js')).toBe('lat-lng.js');
  });
  it('해시만 다르면 내용 같음 → 크기가 늘어도 통과', () => {
    const a = firstScreenFiles(dist('AAAAAAAA', 'VVVVVVVV', 'export const a=(f)=>f();'));
    const b = firstScreenFiles(dist('Zq9_x-2k', 'p0Lm7NbQ', 'export const a=(f)=>f();'));
    const r = compareFirstScreen(a, b);
    expect(r.same).toBe(true);
    expect(r.changed).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it('내용이 다르면 증가 0이 기준', () => {
    const a = firstScreenFiles(dist('AAAAAAAA', 'VVVVVVVV', 'export const a=(f)=>f();'));
    const bigger = compareFirstScreen(a, firstScreenFiles(dist('BBBBBBBB', 'VVVVVVVV', 'export const a=(f)=>{console.log("새 코드가 첫 화면에 들어옴");return f()};')));
    expect(bigger.same).toBe(false);
    expect(bigger.changed).toEqual(['assets/vendor-HASH.js']);
    expect(bigger.ok).toBe(false);
    const smaller = compareFirstScreen(firstScreenFiles(dist('BBBBBBBB', 'VVVVVVVV', 'export const a=(f)=>{console.log("x".repeat(200));return f()};')), a);
    expect(smaller.ok).toBe(true);
  });
});
