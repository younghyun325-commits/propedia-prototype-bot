/**
 * A13d-3c `POST /api/invite/redeem` — 1회용 초대 코드로 테스터 되기(로그인만, 사용자당 시간당 5회, 코드는 해시로만 대조). 처리는 api/_lib/serverBundle.js.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'invite-redeem');
}
