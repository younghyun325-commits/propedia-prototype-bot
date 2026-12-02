/**
 * A13-2a `POST /api/feedback` — 테스터 의견 저장(테스터만, 시간당 20회, 본문 전화번호·이메일 모양은 가려 저장). 처리는 api/_lib/serverBundle.js.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'feedback');
}
