/**
 * P41 D-1 check:dist 규칙: 앱 묶음(dist)에 서버 함수 코드(api/·MCP SDK·src/mcp 처리)가 없어야 한다. 표식이 든 가짜 dist는 실패로 잡고,
 * 설정 화면이 보이는 MCP 주소(`/api/mcp`) 글자는 표식이 아니다. 지금 dist가 있으면 그 안에도 표식이 없다(npm run build 뒤).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MCP_DIST_NEEDLES, checkDist } from '../scripts/check-dist';
import { MCP_PATH } from '../src/config/publicOrigin';

const ROOT = process.cwd();

describe('P41 check:dist MCP 표식', () => {
  it('SDK·서버 처리·api/_lib 묶음 이름이 표식에 있다, MCP 주소 글자는 표식이 아니다', () => {
    for (const n of ['@modelcontextprotocol', 'WebStandardStreamableHTTPServerTransport', 'handleMcpRequest', 'mcpBundle', 'api/_lib']) expect(MCP_DIST_NEEDLES).toContain(n);
    for (const n of MCP_DIST_NEEDLES) expect(MCP_PATH.includes(n)).toBe(false);
  });
  it('표식이 든 가짜 dist는 실패, MCP 주소만 있으면 통과', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p41-dist-'));
    try {
      fs.mkdirSync(path.join(dir, 'assets'));
      fs.writeFileSync(path.join(dir, 'assets', 'ok.js'), `const u = location.origin + "${MCP_PATH}";`);
      expect(checkDist(dir).filter((h) => MCP_DIST_NEEDLES.includes(h.needle ?? ''))).toEqual([]);
      fs.writeFileSync(path.join(dir, 'assets', 'bad.js'), 'import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";');
      const hits = checkDist(dir).filter((h) => MCP_DIST_NEEDLES.includes(h.needle ?? ''));
      expect(hits.map((h) => h.needle).sort()).toEqual(['@modelcontextprotocol', 'McpServer']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it('지금 dist(있으면)에 서버 함수 코드가 없다', () => {
    const dist = path.join(ROOT, 'dist');
    if (!fs.existsSync(dist)) return;
    expect(checkDist(dist).filter((h) => MCP_DIST_NEEDLES.includes(h.needle ?? ''))).toEqual([]);
  });
});
