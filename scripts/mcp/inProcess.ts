/**
 * P41 D-3 포트 없이 MCP 서버를 부르기: SDK 클라이언트(StreamableHTTPClientTransport)의 fetch를 handleMcpRequest로 바로 잇는다.
 * mcp:smoke와 테스트가 같이 쓴다(네트워크·포트 없음).
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { handleMcpRequest, type McpDeps } from '../../src/mcp/server';
import { PREVIEW_PORT } from '../../api/_lib/ports';

/** A01 D270: 로컬 미리보기 포트(api/_lib/ports.ts) */
export const LOCAL_MCP_URL = `http://localhost:${PREVIEW_PORT}/api/mcp`;

/** fetch 자리에 넣을 함수(요청을 handleMcpRequest로) */
export function inProcessFetch(deps: McpDeps) {
  return async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const req = input instanceof Request ? input : new Request(String(input), init);
    return handleMcpRequest(req, deps);
  };
}

/** 연결한 SDK 클라이언트 */
export async function inProcessClient(deps: McpDeps, url = LOCAL_MCP_URL): Promise<Client> {
  const client = new Client({ name: 'propedia-mcp-smoke', version: '0.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(url), { fetch: inProcessFetch(deps) });
  await client.connect(transport);
  return client;
}

/** 도구 결과의 structuredContent(없으면 글을 JSON으로) */
export function structured<T = Record<string, unknown>>(res: unknown): T {
  const r = res as { structuredContent?: unknown; content?: unknown };
  if (r.structuredContent) return r.structuredContent as T;
  const c = (r.content as { type: string; text?: string }[] | undefined)?.find((x) => x.type === 'text');
  return JSON.parse(c?.text ?? '{}') as T;
}
