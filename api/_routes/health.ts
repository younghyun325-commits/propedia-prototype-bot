/**
 * A13p-2 `GET /api/health` — 배포 뒤 점검: { ok, serverEnabled, provider, bundleVersion }만(값·키·주소 없음). 처리는 api/_lib/serverBundle.js.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function GET(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'health');
}
