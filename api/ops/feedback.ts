/**
 * A13-2a `GET /api/ops/feedback` — 운영자만, 최근 의견 200건(사용자 id 없이). 처리는 api/_lib/serverBundle.js.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function GET(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'ops-feedback');
}
