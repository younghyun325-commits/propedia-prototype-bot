/**
 * HF1 정답지: 앱(src/)·스크립트가 부르는 서버 API 12개 주소 = 옛 api 파일 = serverBundle 경로 이름.
 * oldFile은 HF1 전 함수 파일(지금은 api/_routes/로 옮김, 기록용).
 */
import type { ServerRoute } from '../../src/server/entry';

export const ENDPOINTS: { path: string; method: 'GET' | 'POST'; route: ServerRoute | 'health'; oldFile: string }[] = [
  { path: '/api/me', method: 'GET', route: 'me', oldFile: 'api/me.ts' },
  { path: '/api/health', method: 'GET', route: 'health', oldFile: 'api/health.ts' },
  { path: '/api/check/create', method: 'POST', route: 'check-create', oldFile: 'api/check/create.ts' },
  { path: '/api/ops/brokers', method: 'GET', route: 'ops-brokers', oldFile: 'api/ops/brokers.ts' },
  { path: '/api/ops/call-result', method: 'POST', route: 'ops-call-result', oldFile: 'api/ops/call-result.ts' },
  { path: '/api/ops/refund', method: 'POST', route: 'ops-refund', oldFile: 'api/ops/refund.ts' },
  { path: '/api/pay/confirm', method: 'POST', route: 'pay-confirm', oldFile: 'api/pay/confirm.ts' },
  { path: '/api/pay/create-order', method: 'POST', route: 'pay-create-order', oldFile: 'api/pay/create-order.ts' },
  { path: '/api/feedback', method: 'POST', route: 'feedback', oldFile: 'api/feedback.ts' },
  { path: '/api/ops/feedback', method: 'GET', route: 'ops-feedback', oldFile: 'api/ops/feedback.ts' },
  { path: '/api/invite/redeem', method: 'POST', route: 'invite-redeem', oldFile: 'api/invite/redeem.ts' },
  { path: '/api/test-event', method: 'POST', route: 'test-event', oldFile: 'api/test-event.ts' },
];
