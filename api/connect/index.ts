/**
 * P42 C-2 POST /api/connect — 새 연결 코드(6자리) + 읽기 비밀값 발급. 앱만 부른다(CORS는 앱 origin만). 응답 { code, secret, expiresAt }.
 * 저장소(UPSTASH_REDIS_REST_URL·UPSTASH_REDIS_REST_TOKEN)가 없으면 404 { enabled: false }. IP당 1분 5회. 처리는 api/_lib/mcpBundle.js(src/mcp/connect.ts).
 * (P27) 웹 표준 형식 메서드 이름 내보내기, 상대 import는 `.js`.
 */
import { handleConnectFromEnv } from '../_lib/mcpBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'issue');
}
export function OPTIONS(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'issue');
}
export function GET(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'issue');
}
