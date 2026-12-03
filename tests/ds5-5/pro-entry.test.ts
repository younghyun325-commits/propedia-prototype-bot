/**
 * DS5-5 D(D509) `/pro` 입구 닫기 — 새 화면 코드(src/app/v2·src/copy/plain*·src/ui)에 `/pro`로 가는 주소 글자가 없고,
 * 빌드 결과 검사(check:dist proLinkHits)는 새 화면만의 묶음에서 `/pro` 링크를 찾아낸다. 직접 들어온 `/pro` 띠는 tests/pivot/app-routes.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRO_LINK_RE, proLinkHits } from '../../scripts/check-dist';

const ROOT = path.resolve(__dirname, '../..');
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
/** 주석(// … · /* … *\/)을 뺀 코드 */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');

describe('새 화면 코드에 /pro 링크 없음', () => {
  const files = [
    ...walk(path.join(ROOT, 'src/app/v2')),
    ...walk(path.join(ROOT, 'src/ui')),
    ...fs.readdirSync(path.join(ROOT, 'src/copy')).filter((f) => /^plain.*\.ts$/.test(f)).map((f) => path.join(ROOT, 'src/copy', f)),
  ];
  it(`파일 ${files.length}개`, () => {
    expect(files.length).toBeGreaterThan(40);
    const hits = files.filter((f) => PRO_LINK_RE.test(code(fs.readFileSync(f, 'utf8')))).map((f) => path.relative(ROOT, f));
    expect(hits).toEqual([]);
  });
});

describe('빌드 결과 검사(proLinkHits)', () => {
  it('새 화면만의 묶음에 "/pro" 글자가 있으면 찾고, 옛 화면이 섞인 묶음은 대상이 아님', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pro-link-'));
    fs.mkdirSync(path.join(d, 'assets'));
    fs.writeFileSync(path.join(d, 'assets/a.js'), 'const x={to:"/pro/settings"};');
    fs.writeFileSync(path.join(d, 'assets/b.js'), 'const x={to:"/list"};');
    fs.writeFileSync(path.join(d, 'assets/c.js'), 'const x={to:"/pro"};');
    const r = proLinkHits(d, [
      { file: 'assets/a.js', modules: ['src/app/v2/list/X.tsx', 'src/copy/plainList.ts'] },
      { file: 'assets/b.js', modules: ['src/app/v2/HomeV2.tsx'] },
      { file: 'assets/c.js', modules: ['src/app/v2/Y.tsx', 'src/components/ProBanner.tsx'] },
    ]);
    expect(r).toEqual({ checked: 2, hits: ['assets/a.js'] });
    fs.rmSync(d, { recursive: true, force: true });
  });
  it('"/profile"·"/pros"는 /pro 링크가 아님', () => {
    expect(PRO_LINK_RE.test('"/profile"')).toBe(false);
    expect(PRO_LINK_RE.test("'/pro'")).toBe(true);
    expect(PRO_LINK_RE.test('`/pro#c=2.x`')).toBe(true);
  });
});
