/**
 * A08-4 `GET /api/ops/brokers` — 운영자만, 테스트 사무소 목록. 처리는 api/_lib/serverBundle.js(npm run build:server).
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function GET(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'ops-brokers');
}
