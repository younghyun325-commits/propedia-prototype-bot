/**
 * DS10 S13(보충 3 #10) 새 화면 어디에도 `/pro`로 가는 링크가 없다 — 새 화면 코드(src/app/v2 · src/ui · 새 문구 src/copy)에서 주석을 뺀 글에
 * `/pro` 주소 글자(따옴표·백틱 안 `/pro`, `/pro/…`, `/pro?…`, `/pro#…`)가 0개. `/pro`를 지우지는 않는다(영현 님 확인 뒤 별도 단계) —
 * 옛 주소 → 새 화면 넘기기 표(src/app/routes/legacyRedirects.ts)는 새 화면이 아니라 이 시험 밖.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');
const DIRS = ['src/app/v2', 'src/ui', 'src/copy'];
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const PRO = /['"`]\/pro(?:['"`/?#])/;

describe('새 화면에 /pro 링크 없음', () => {
  it('src/app/v2 · src/ui · src/copy 주석 밖 /pro 주소 0', () => {
    const files = DIRS.flatMap((d) => walk(path.join(ROOT, d)));
    expect(files.length).toBeGreaterThan(50);
    const hits = files.filter((f) => PRO.test(stripComments(fs.readFileSync(f, 'utf8')))).map((f) => path.relative(ROOT, f));
    expect(hits).toEqual([]);
  });
  it('검사식이 실제 링크는 잡음', () => {
    expect(PRO.test(stripComments('<Link to="/pro">옛 화면</Link>'))).toBe(true);
    expect(PRO.test(stripComments("navigate('/pro/settings')"))).toBe(true);
    expect(PRO.test(stripComments('// 옛 `/pro` 기록'))).toBe(false);
    expect(PRO.test(stripComments('"/profile"'))).toBe(false);
  });
});
