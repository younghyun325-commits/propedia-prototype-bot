/**
 * A10-2 `POST /api/ops/refund` — 운영자 환불(응답 없음 항목 1건 단가, 항목당 한 번). 처리는 api/_lib/serverBundle.js.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'ops-refund');
}
