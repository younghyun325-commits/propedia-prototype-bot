/**
 * A08-3 `POST /api/check/create` — 확인 요청 만들기(테스트 데이터만, 테스터 계정만 — H-62b 전). 처리는 api/_lib/serverBundle.js(npm run build:server).
 * 환경 변수: SERVER_ENABLED('true'일 때만), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY(서버만). 응답은 { id, status }만, 로그는 값을 가림.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'check-create');
}
