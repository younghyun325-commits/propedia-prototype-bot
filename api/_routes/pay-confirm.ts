/**
 * A10-2 `POST /api/pay/confirm` — 테스트 결제 확인(금액 대조 → 공급자 confirm → 주문·요청 paid). 처리는 api/_lib/serverBundle.js.
 * 응답·로그에 결제 키를 넣지 않는다.
 */
import { handleServerFromEnv } from '../_lib/serverBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleServerFromEnv(req, process.env, 'pay-confirm');
}
