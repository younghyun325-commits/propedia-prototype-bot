/**
 * P41 D-1 서버 함수 묶음 입구(npm run build:mcp가 esbuild로 묶어 api/_lib/mcpBundle.js를 만든다 — api/mcp.ts·api/connect/*.ts가 부름).
 * Vercel은 api/*.ts를 파일마다 바꿔 실행해 src/의 확장자 없는 import를 찾지 못하므로(P27), 앱 코드를 한 파일로 묶어 api/_lib에 둔다.
 * MCP SDK·zod는 묶지 않는다(dependencies에서 읽음, P42 A-1).
 * P42: 연결 코드 저장소는 환경 변수 UPSTASH_REDIS_REST_URL·UPSTASH_REDIS_REST_TOKEN이 있을 때만(없으면 기능 꺼짐 — status enabled false).
 */
import { handleMcpRequest, parseAllowedOrigins, type McpDeps } from './server';
import { httpDataLoader } from './data';
import { handleConnectRequest, type ConnectRoute } from './connect';
import { connectStoreFromEnv, type ConnectStore } from '../../api/_lib/connectStore';

const loader = httpDataLoader();
let storeKey: string | null = null;
let store: ConnectStore | null = null;

/** 환경 변수로 저장소 하나(같은 함수 인스턴스 안에서 다시 만들지 않음) */
function storeFromEnv(env: Record<string, string | undefined>): ConnectStore | null {
  const key = `${env.UPSTASH_REDIS_REST_URL ?? ''}|${env.UPSTASH_REDIS_REST_TOKEN ? 'set' : ''}`;
  if (key !== storeKey) {
    storeKey = key;
    store = connectStoreFromEnv(env);
  }
  return store;
}

/** 환경 변수(ALLOWED_ORIGINS·PUBLIC_ORIGIN·UPSTASH_*)를 읽어 MCP 요청 하나 처리 */
export function handleRequestFromEnv(req: Request, env: Record<string, string | undefined>): Promise<Response> {
  const deps: McpDeps = {
    loadData: loader,
    allowedOrigins: parseAllowedOrigins(env.ALLOWED_ORIGINS),
    publicOrigin: env.PUBLIC_ORIGIN ?? null,
    connectStore: storeFromEnv(env),
  };
  return handleMcpRequest(req, deps);
}

/** P42 연결 코드 요청 하나(/api/connect · /api/connect/status · /api/connect/take) */
export function handleConnectFromEnv(req: Request, env: Record<string, string | undefined>, route: ConnectRoute): Promise<Response> {
  return handleConnectRequest(req, route, {
    store: storeFromEnv(env),
    allowedOrigins: parseAllowedOrigins(env.ALLOWED_ORIGINS),
    publicOrigin: env.PUBLIC_ORIGIN ?? null,
    log: (e) => console.log(`connect route=${e.route} status=${e.status} ms=${e.ms}`),
  });
}
