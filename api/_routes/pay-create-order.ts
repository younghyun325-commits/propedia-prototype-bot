/**
 * A10-2 `POST /api/pay/create-order` — 테스트 결제 주문 만들기(금액은 서버가 계산). 처리는 api/_lib/serverBundle.js(npm run build:server).
 * 환경 변수: SERVER_ENABLED, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY(서버만), PAYMENT_PROVIDER(기본 fake), TOSS_SECRET_KEY(test_만).
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'pay-create-order');
}
