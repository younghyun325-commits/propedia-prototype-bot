/**
 * DS10 S3 MCP 규격(D530): 2026-07-28(상태 없음)·2025-11-25 둘 다 받음, 요청마다 규격 머리 확인(목록 밖 400 UnsupportedProtocolVersion),
 * server/discover, Origin 확인, 도구 8초 시간 제한, 도구마다 읽기 전용 표시, 서버 함수 수 그대로.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { handleMcpRequest, type McpDeps } from '../../src/mcp/server';
import {
  MCP_PROTOCOL_VERSIONS,
  MCP_TOOL_TIMEOUT_MS,
  STATELESS_PROTOCOL_VERSION,
  checkProtocolHeader,
  originAllowed,
  withToolTimeout,
} from '../../src/mcp/protocol';

const HOST = 'propedia.example';
const deps: McpDeps = { loadData: () => Promise.reject(new Error('안 씀')), publicOrigin: `https://${HOST}`, log: () => undefined };
const call = (body: unknown, headers: Record<string, string> = {}) =>
  handleMcpRequest(
    new Request(`https://${HOST}/api/mcp`, {
      method: 'POST',
      headers: { host: HOST, 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
      body: JSON.stringify(body),
    }),
    deps,
  );
const init = (v: string) => ({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: v, capabilities: {}, clientInfo: { name: 't', version: '0' } } });

describe('규격 버전', () => {
  it('받는 규격 = 2026-07-28 + SDK 규격(2025-11-25 포함)', () => {
    expect(MCP_PROTOCOL_VERSIONS[0]).toBe(STATELESS_PROTOCOL_VERSION);
    expect(MCP_PROTOCOL_VERSIONS).toContain('2025-11-25');
    expect(checkProtocolHeader(null)).toEqual({ ok: true, version: null });
    expect(checkProtocolHeader('2099-01-01')).toEqual({ ok: false, requested: '2099-01-01' });
  });
  it('2026-07-28 initialize → 같은 규격으로 답, 2025-11-25 → 그대로', async () => {
    const a = await (await call(init('2026-07-28'), { 'mcp-protocol-version': '2026-07-28' })).json();
    expect(a.result.protocolVersion).toBe('2026-07-28');
    const b = await (await call(init('2025-11-25'))).json();
    expect(b.result.protocolVersion).toBe('2025-11-25');
  });
  it('요청마다 머리 확인: 모르는 규격이면 400 UnsupportedProtocolVersion + 받는 목록', async () => {
    const res = await call({ jsonrpc: '2.0', id: 7, method: 'tools/list' }, { 'mcp-protocol-version': '2099-01-01' });
    expect(res.status).toBe(400);
    const j = await res.json();
    expect(j.error.message).toBe('UnsupportedProtocolVersion');
    expect(j.id).toBe(7);
    expect(j.error.data.supported).toEqual([...MCP_PROTOCOL_VERSIONS]);
  });
  it('2026-07-28 머리로 initialize 없이 tools/list(상태 없음) — 도구 5개 모두 읽기 전용 표시가 있음', async () => {
    const res = await call({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, { 'mcp-protocol-version': '2026-07-28' });
    expect(res.status).toBe(200);
    const j = await res.json();
    const tools = j.result.tools as { name: string; annotations: { readOnlyHint: boolean } }[];
    expect(tools.length).toBeGreaterThanOrEqual(5);
    for (const t of tools) expect(typeof t.annotations.readOnlyHint).toBe('boolean');
    // 저장소에 쓰는 send_conditions만 읽기 전용이 아님
    expect(tools.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name)).toEqual(['send_conditions']);
  });
  it('server/discover', async () => {
    const j = await (await call({ jsonrpc: '2.0', id: 3, method: 'server/discover' })).json();
    expect(j.id).toBe(3);
    expect(j.result.supportedVersions).toEqual([...MCP_PROTOCOL_VERSIONS]);
    expect(j.result.serverInfo.name).toBe('propedia-conditions');
    expect(j.result.capabilities.tools).toBeTruthy();
  });
});

describe('Origin 확인', () => {
  it('머리 없음(서버에서 부르는 AI 앱) → 받음, 운영·localhost·AI 앱 웹 → 받음, 그 밖 → 403', async () => {
    expect(originAllowed(null, [`https://${HOST}`], null)).toBe(true);
    expect(originAllowed(`https://${HOST}`, [`https://${HOST}`], null)).toBe(true);
    expect(originAllowed('http://localhost:6274', [], null)).toBe(true);
    expect(originAllowed('https://claude.ai', [], null)).toBe(true);
    expect(originAllowed('https://evil.example', [`https://${HOST}`], null)).toBe(false);
    expect(originAllowed('null', [], null)).toBe(false);
    expect(originAllowed('https://team.example', [], ['https://team.example'])).toBe(true);
    const res = await call({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    const ok = await call({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { origin: `https://${HOST}` });
    expect(ok.status).toBe(200);
  });
});

describe('도구 시간 제한·본문 크기·함수 수', () => {
  it('8초를 넘으면 오류 결과(던지지 않음)', async () => {
    expect(MCP_TOOL_TIMEOUT_MS).toBe(8000);
    const r = await withToolTimeout(() => new Promise<string>((res) => setTimeout(() => res('늦음'), 200)), () => '멈춤', 20);
    expect(r).toBe('멈춤');
    const q = await withToolTimeout(async () => '빠름', () => '멈춤', 50);
    expect(q).toBe('빠름');
  });
  it('본문 32KB 넘으면 413', async () => {
    const res = await call({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { pad: 'x'.repeat(40_000) } });
    expect(res.status).toBe(413);
  });
  it('MCP는 함수 하나(api/mcp.ts) — 새 함수 파일을 더하지 않음', () => {
    const root = path.resolve(__dirname, '../..');
    expect(fs.existsSync(path.join(root, 'api/mcp.ts'))).toBe(true);
    expect(fs.readdirSync(path.join(root, 'api')).filter((f) => /discover/i.test(f))).toEqual([]);
  });
});
