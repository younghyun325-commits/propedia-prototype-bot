/**
 * P41 D-1 서버 함수 묶음 입구(npm run build:mcp가 esbuild로 묶어 api/_lib/mcpBundle.js를 만든다 — api/mcp.ts가 부름).
 * Vercel은 api/*.ts를 파일마다 바꿔 실행해 src/의 확장자 없는 import를 찾지 못하므로(P27), 앱 코드를 한 파일로 묶어 api/_lib에 둔다.
 * MCP SDK·zod는 묶지 않는다(node_modules에서 읽음).
 */
import { handleMcpRequest, parseAllowedOrigins, type McpDeps } from './server';
import { httpDataLoader } from './data';

const loader = httpDataLoader();

/** 환경 변수(ALLOWED_ORIGINS·PUBLIC_ORIGIN)를 읽어 요청 하나 처리 */
export function handleRequestFromEnv(req: Request, env: Record<string, string | undefined>): Promise<Response> {
  const deps: McpDeps = {
    loadData: loader,
    allowedOrigins: parseAllowedOrigins(env.ALLOWED_ORIGINS),
    publicOrigin: env.PUBLIC_ORIGIN ?? null,
  };
  return handleMcpRequest(req, deps);
}
