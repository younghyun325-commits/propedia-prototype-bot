/**
 * P42 A-1 서버 함수(api/*.ts·api/_lib/*.ts·생성 묶음 api/_lib/mcpBundle.js)가 실행 중에 부르는 바깥 패키지는 모두 package.json dependencies에 있다
 * (Vercel이 devDependencies 없이 설치해도 돈다). 고른 방법: SDK·zod를 묶으면 1.68MB(1MB 넘음)라 dependencies에 둔다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { describe, expect, it } from 'vitest';
import { MCP_EXTERNAL } from '../scripts/mcp/bundle';

const ROOT = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const apiFiles = walk(path.join(ROOT, 'api')).filter((f) => /\.(ts|js)$/.test(f) && !f.endsWith('.d.ts'));

/** 실행 중 import(타입만 가져오는 import type은 뺌)의 바깥 패키지 이름 */
export function runtimePackages(src: string): string[] {
  const out = new Set<string>();
  const re = /^\s*(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?["']([^"'./][^"']*)["']/gm;
  for (const m of src.matchAll(re)) {
    const spec = m[1]!;
    if (spec.startsWith('node:') || builtinModules.includes(spec)) continue;
    out.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]!);
  }
  for (const m of src.matchAll(/\bimport\(\s*["']([^"'./][^"']*)["']\s*\)/g)) {
    const spec = m[1]!;
    if (!spec.startsWith('node:') && !builtinModules.includes(spec)) out.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]!);
  }
  return [...out].sort();
}

describe('P42 A-1 서버 런타임 의존성', () => {
  it('api/ 파일과 묶음이 부르는 바깥 패키지는 모두 dependencies에 있다(devDependencies만이면 실패)', () => {
    const found = new Map<string, string[]>();
    for (const f of apiFiles) for (const p of runtimePackages(fs.readFileSync(f, 'utf8'))) found.set(p, [...(found.get(p) ?? []), path.relative(ROOT, f)]);
    // A08-2 서버 묶음(serverBundle.js)이 Supabase SDK를 묶지 않고 부른다
    expect([...found.keys()].sort()).toEqual(['@modelcontextprotocol/sdk', '@supabase/supabase-js', 'zod']);
    for (const [p, files] of found) expect(pkg.dependencies[p], `${p}(${files.join(', ')})가 dependencies에 없어요`).toBeTruthy();
  });

  it('묶지 않는 패키지(MCP_EXTERNAL) = dependencies, zod는 devDependencies에 없다', () => {
    for (const p of MCP_EXTERNAL) expect(pkg.dependencies[p], p).toBeTruthy();
    expect(pkg.devDependencies.zod).toBeUndefined();
  });

  it('검사 함수가 type import·상대 경로·node 내장은 세지 않는다', () => {
    expect(runtimePackages("import type { X } from 'zod';\nimport fs from 'node:fs';\nimport { a } from './_lib/x.js';\nimport { b } from \"@scope/pkg/sub.js\";\n")).toEqual(['@scope/pkg']);
  });
});
