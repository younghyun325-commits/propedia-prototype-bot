/**
 * P41 D-1 서버 함수 묶음(api/_lib/mcpBundle.js)이 지금 코드로 묶은 결과와 같다(src를 고치고 npm run build:mcp를 잊으면 실패).
 * 그리고 Vercel처럼 api/mcp.ts를 파일 하나만 바꿔(묶지 않음) node가 가져와 initialize·tools/list·OPTIONS에 답한다(네트워크·포트 없음).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { MCP_BUNDLE_OUT, inputsHash, readBundleStamp, readRepoFile } from '../scripts/mcp/bundle';
import { MCP_TOOL_NAMES } from '../src/mcp/tools';
import { V10_TOOL_NAMES } from '../src/mcp/tools10';

const ROOT = process.cwd();

describe('P41 D-1 묶음', () => {
  // P42 A-6: 묶음을 다시 만들지 않고 머리의 원본 해시만 비교한다(실제 다시 묶기 비교는 verify의 build:mcp --check)
  it('저장소의 묶음 머리 해시 = 지금 원본 해시(줄바꿈 LF, 생성 파일 머리말)', () => {
    const cur = fs.readFileSync(path.join(ROOT, MCP_BUNDLE_OUT), 'utf8');
    expect(cur.includes('\r\n')).toBe(false);
    expect(cur.startsWith('// 생성 파일: npm run build:mcp')).toBe(true);
    const stamp = readBundleStamp(cur)!;
    expect(stamp, '머리에 해시가 없어요 — npm run build:mcp').not.toBeNull();
    expect(inputsHash(stamp.inputs, readRepoFile(ROOT)) === stamp.hash, 'npm run build:mcp를 돌려 주세요').toBe(true);
  });

  it('Vercel처럼 파일마다 바꾼 api/mcp.ts가 묶음을 불러 답한다(저장소 안 임시 폴더 — node_modules를 찾게)', () => {
    const out = fs.mkdtempSync(path.join(ROOT, 'node_modules', '.p41-api-'));
    try {
      fs.writeFileSync(path.join(out, 'package.json'), '{"type":"module"}');
      fs.mkdirSync(path.join(out, '_lib'));
      fs.writeFileSync(path.join(out, 'mcp.js'), transformSync(fs.readFileSync(path.join(ROOT, 'api', 'mcp.ts'), 'utf8'), { loader: 'ts', format: 'esm', target: 'node20' }).code);
      fs.copyFileSync(path.join(ROOT, MCP_BUNDLE_OUT), path.join(out, '_lib', 'mcpBundle.js'));
      const script = `
        const m = await import('./mcp.js');
        const post = (body) => m.POST(new Request('http://localhost:3000/api/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) }));
        const a = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
        const b = await post({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
        const o = await m.OPTIONS(new Request('http://localhost:3000/api/mcp', { method: 'OPTIONS' }));
        const g = await m.GET(new Request('http://localhost:3000/api/mcp'));
        console.log(JSON.stringify({ a: a.status, b: (await b.json()).result.tools.map((t) => t.name), o: [o.status, o.headers.get('access-control-allow-origin'), o.headers.get('access-control-allow-credentials')], g: g.status, def: typeof m.default }));`;
      const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: out, encoding: 'utf8', env: { PATH: process.env.PATH ?? '' } });
      expect(res.stderr).toBe('');
      const r = JSON.parse(res.stdout.trim().split('\n').at(-1)!);
      expect(r.a).toBe(200);
      expect([...r.b].sort()).toEqual([...MCP_TOOL_NAMES, ...V10_TOOL_NAMES].sort());
      expect(r.o).toEqual([204, '*', null]);
      expect(r.g).toBe(405);
      expect(r.def).toBe('undefined');
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  }, 60_000);
});
