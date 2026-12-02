/**
 * A08-2 `GET /api/me` → `{ isTester, isOperator }`. 처리는 api/_lib/serverBundle.js(npm run build:server 생성 파일).
 * 환경 변수: SERVER_ENABLED('true'일 때만), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY(서버만). 로그는 경로·상태만.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function GET(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'me');
}
