/**
 * HF1 서버 API 라우트 표 한 곳(D415). Vercel Hobby는 함수 12개까지라 이 경로들은 함수 하나(api/gateway.ts)가 나눠 부른다.
 * 처리 파일은 옛 api/*.ts 얇은 파일을 그대로 옮긴 것(메서드 이름 내보내기 하나, 처리는 api/_lib/serverBundle.js).
 * 새 API: 이 폴더에 파일 하나 + 아래 표 한 줄 + vercel.json 게이트웨이 rewrite 패턴에 경로 한 개(tests/hf1/gateway.test.ts가 셋이 같은지 본다).
 */
import * as checkCreate from './check-create.js';
import * as feedback from './feedback.js';
import * as health from './health.js';
import * as inviteRedeem from './invite-redeem.js';
import * as me from './me.js';
import * as opsBrokers from './ops-brokers.js';
import * as opsCallResult from './ops-call-result.js';
import * as opsFeedback from './ops-feedback.js';
import * as opsRefund from './ops-refund.js';
import * as payConfirm from './pay-confirm.js';
import * as payCreateOrder from './pay-create-order.js';
import * as testEvent from './test-event.js';

export type RouteHandler = (req: Request) => Promise<Response>;
export type GatewayRoute = { path: string; methods: readonly ('GET' | 'POST')[]; handler: RouteHandler };

export const GATEWAY_ROUTES: readonly GatewayRoute[] = [
  { path: '/api/me', methods: ['GET'], handler: me.GET },
  { path: '/api/health', methods: ['GET'], handler: health.GET },
  { path: '/api/check/create', methods: ['POST'], handler: checkCreate.POST },
  { path: '/api/ops/brokers', methods: ['GET'], handler: opsBrokers.GET },
  { path: '/api/ops/call-result', methods: ['POST'], handler: opsCallResult.POST },
  { path: '/api/ops/refund', methods: ['POST'], handler: opsRefund.POST },
  { path: '/api/pay/confirm', methods: ['POST'], handler: payConfirm.POST },
  { path: '/api/pay/create-order', methods: ['POST'], handler: payCreateOrder.POST },
  { path: '/api/feedback', methods: ['POST'], handler: feedback.POST },
  { path: '/api/ops/feedback', methods: ['GET'], handler: opsFeedback.GET },
  { path: '/api/invite/redeem', methods: ['POST'], handler: inviteRedeem.POST },
  { path: '/api/test-event', methods: ['POST'], handler: testEvent.POST },
];
