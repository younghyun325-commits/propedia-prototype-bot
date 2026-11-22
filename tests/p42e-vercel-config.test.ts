/**
 * P42e vercel.json: api/mcp.ts 함수에 서버가 읽는 16개 파일(MCP_DATA_FILES)만 넣는다(includeFiles). 그 밖 설정(rewrites·headers)은 P26 그대로.
 * 넣는 파일은 모두 git에 들어 있어야 배포에 있다(H-54 건물 파일처럼 git·배포에서 뺀 파일은 넣지 않음).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MCP_DATA_FILES } from '../src/mcp/data';

const ROOT = process.cwd();
const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
  functions?: Record<string, { includeFiles?: string }>;
  rewrites: unknown;
  headers: unknown;
};
const rels = Object.values(MCP_DATA_FILES) as string[];

/** `public/data/{a,b,…}` 한 단계 중괄호만 펼친다(중첩·다른 glob 문자는 쓰지 않는다 — 테스트가 막음) */
function expandInclude(glob: string): string[] {
  const m = /^public\/data\/\{([^{}]+)\}$/.exec(glob);
  if (!m) throw new Error(`includeFiles 모양이 달라요: ${glob}`);
  return m[1]!.split(',').map((x) => `public/data/${x}`);
}

describe('P42e vercel.json includeFiles', () => {
  it('functions에는 api/mcp.ts 하나, includeFiles가 있다', () => {
    expect(Object.keys(v.functions ?? {})).toEqual(['api/mcp.ts']);
    expect(typeof v.functions!['api/mcp.ts']!.includeFiles).toBe('string');
    expect(Object.keys(v.functions!['api/mcp.ts']!)).toEqual(['includeFiles']);
  });
  it('서버가 읽는 파일 목록과 정확히 같다(빠짐·남음 없음, *·** 없음)', () => {
    const glob = v.functions!['api/mcp.ts']!.includeFiles!;
    expect(glob).not.toMatch(/\*/);
    expect(new Set(expandInclude(glob))).toEqual(new Set(rels.map((r) => `public/data/${r}`)));
    expect(expandInclude(glob).length).toBe(rels.length);
  });
  it('넣는 파일은 모두 git에 있다(배포에 올라감)', () => {
    const tracked = execFileSync('git', ['ls-files', '--', ...rels.map((r) => `public/data/${r}`)], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
    expect(new Set(tracked)).toEqual(new Set(rels.map((r) => `public/data/${r}`)));
    for (const r of rels) expect(r.startsWith('gangnam/buildings/'), r).toBe(false);
  });
  it('기존 설정(rewrites·headers)은 그대로', () => {
    expect(v.rewrites).toEqual([{ source: '/((?!data/|assets/|api/).*)', destination: '/index.html' }]);
    expect(v.headers).toEqual([
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      { source: '/data/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }] },
    ]);
    expect(Object.keys(v).sort()).toEqual(['$schema', 'functions', 'headers', 'rewrites']);
  });
});
