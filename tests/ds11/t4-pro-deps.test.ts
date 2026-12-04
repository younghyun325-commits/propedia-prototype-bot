/**
 * DS11 T4(D582): `/pro` 전용 파일(proOnlyFiles.ts 83개)을 그 밖의 앱·MCP·서버·스크립트 파일이 가져오지 않는다.
 * 예외 하나: src/appRouter.tsx가 `/pro` 표를 처음 그 주소를 열 때 늦게 받는 import('./proRoutes')(D526 — 지울 때 같이 지움).
 * 이 시험이 통과하면 83개를 지워도 새 화면·MCP 묶음은 깨지지 않는다(시험 파일은 따로 — PRO_DELETE_PLAN 4절).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRO_ONLY_FILES } from './proOnlyFiles';

const norm = (p: string) => p.split(path.sep).join('/');
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
const PRO = new Set(PRO_ONLY_FILES);
const strip = (p: string) => p.replace(/\.(tsx|ts|mts|mjs|js)$/, '');
const PRO_BASE = new Set(PRO_ONLY_FILES.map(strip));
/**
 * 알려진 연결(PRO_DELETE_PLAN 4절 — 지울 때 같이 고침): appRouter의 늦은 `/pro` 표 · 시험 setup용 미리 받기(lazyScreens preloadAllScreens) ·
 * `/pro` 화면·옛 지도 화면만 쓰는 미리 받기 도움(usePrefetchScreen) · 아무도 안 쓰는 옛 묶음 파일(pages/analyze/index.ts).
 */
const KNOWN = new Set([
  'src/appRouter.tsx → src/proRoutes',
  'src/lazyScreens.tsx → src/proLazyScreens',
  'src/components/usePrefetchScreen.ts → src/proLazyScreens',
  ...PRO_ONLY_FILES.filter((f) => f.startsWith('src/pages/analyze/S')).map((f) => `src/pages/analyze/index.ts → ${strip(f)}`),
]);

function importsOf(file: string): string[] {
  const s = fs.readFileSync(file, 'utf8');
  return [...s.matchAll(/(?:from|import)\s*\(?\s*'(\.{1,2}\/[^']+)'/g)].map((m) => strip(norm(path.relative('.', path.resolve(path.dirname(file), m[1]!)))));
}

describe('DS11 T4 /pro 전용 파일 의존', () => {
  it('목록의 파일은 지금 모두 있다(목록이 낡으면 고쳐요)', () => {
    expect(PRO_ONLY_FILES.length).toBe(83);
    for (const f of PRO_ONLY_FILES) expect(fs.existsSync(f), f).toBe(true);
  });
  it('목록 밖 src·api·scripts 파일은 /pro 전용 파일을 가져오지 않는다(appRouter의 늦은 /pro 표 하나만 예외)', () => {
    const files = ['src', 'api', 'scripts'].flatMap(walk).map(norm).filter((f) => /\.(tsx?|mts|mjs)$/.test(f) && !PRO.has(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('mcpBundle.js'));
    const bad: string[] = [];
    for (const f of files)
      for (const imp of importsOf(f)) {
        if (!PRO_BASE.has(imp)) continue;
        if (KNOWN.has(`${f} → ${imp}`)) continue;
        bad.push(`${f} → ${imp}`);
      }
    expect(bad).toEqual([]);
  });
  it('새 화면·MCP·서버(src/app·src/ui·src/copy·src/mcp·src/server·api)는 위 예외 파일도 거치지 않는다', () => {
    const files = ['src/app', 'src/ui', 'src/copy', 'src/mcp', 'src/server', 'api'].flatMap(walk).map(norm).filter((f) => /\.(tsx?|mts|mjs)$/.test(f) && !PRO.has(f));
    const viaHelper = new Set(['src/components/usePrefetchScreen']);
    const bad = files.flatMap((f) => importsOf(f).filter((i) => PRO_BASE.has(i) || viaHelper.has(i)).map((i) => `${f} → ${i}`));
    expect(bad).toEqual([]);
  });
  it('MCP 묶음 안에 /pro 전용 파일이 없다', () => {
    const b = fs.readFileSync('api/_lib/mcpBundle.js', 'utf8');
    for (const f of PRO_ONLY_FILES) expect(b.includes(`// ${f}`), f).toBe(false);
  });
});
