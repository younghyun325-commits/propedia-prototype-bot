/**
 * A13d-3a `POST /api/test-event` — 팀원 테스트 화면 단계 기록(테스터만, 허용 이벤트만, 값 저장 없음, 기본 2027-01-10까지). 처리는 api/_lib/serverBundle.js.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'test-event');
}
