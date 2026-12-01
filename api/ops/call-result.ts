/**
 * A08-4 `POST /api/ops/call-result` — 운영자 수동 통화 기록 저장(테스트 사무소만, 실제 발신 없음). 처리는 api/_lib/serverBundle.js(npm run build:server).
 * 환경 변수: SERVER_ENABLED, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY(서버만), CALL_ALLOWLIST(선택). 응답·로그에 전화번호·호가 없음.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'ops-call-result');
}
