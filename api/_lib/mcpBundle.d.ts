/**
 * P41 api/_lib/mcpBundle.js(생성 파일, npm run build:mcp)의 타입. 실제 처리는 src/mcp/entry.ts·server.ts·connect.ts.
 */
export declare function handleRequestFromEnv(req: Request, env: Record<string, string | undefined>): Promise<Response>;
/** P42 연결 코드: route = 'issue'(POST /api/connect) · 'status'(GET /api/connect/status) · 'take'(POST /api/connect/take) */
export declare function handleConnectFromEnv(req: Request, env: Record<string, string | undefined>, route: 'status' | 'issue' | 'take'): Promise<Response>;
