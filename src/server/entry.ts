/**
 * A08 서버 묶음 입구(`npm run build:server` → api/_lib/serverBundle.js). Vercel은 api/*.ts에서 src/를 import하지 못해 MCP처럼 한 파일로 묶는다(D341).
 * 경로: me(GET /api/me) · check-create(POST /api/check/create) · ops-call-result(POST /api/ops/call-result)
 *   · A10 pay-create-order(POST /api/pay/create-order) · pay-confirm(POST /api/pay/confirm) · ops-refund(POST /api/ops/refund)
 *   · A13-2a feedback(POST /api/feedback, 테스터만) · ops-feedback(GET /api/ops/feedback, 운영자만).
 * SERVER_ENABLED가 'true'가 아니거나 Supabase 키가 없으면 모든 경로 503 SERVER_DISABLED. H-62b 전에는 테스터만 쓰기(H62B_APPROVED — 코드 상수).
 */
import { H62B_APPROVED } from './config/gates';
import { supabaseDb } from './db';
import { handleMe } from './handlers/me';
import { handleCheckCreate } from './handlers/checkCreate';
import { handleOpsCallResult, type OpsEnv } from './handlers/opsCallResult';
import { handleOpsBrokers } from './handlers/opsBrokers';
import { handleConfirm, handleCreateOrder } from './handlers/pay';
import { handleOpsRefund } from './handlers/opsRefund';
import { handleFeedback, handleOpsFeedback } from './handlers/feedback';
import type { ServerDeps } from './handlers/common';
import { fail } from './http';
import { serverLog } from './log';
import { getProvider } from './pay/provider';
import { handleHealth } from './health';
import { serverEnabled, supabaseAdminFrom, type ServerEnv } from './supabaseAdmin';
import { getRateLimiter } from './rateLimit';
import { testEventsUntil } from '../shared/testEvents';
import { handleInviteRedeem, handleTestEvent } from './handlers/testOps';

export type ServerRoute = 'me' | 'check-create' | 'ops-call-result' | 'ops-brokers' | 'pay-create-order' | 'pay-confirm' | 'ops-refund' | 'feedback' | 'ops-feedback' | 'test-event' | 'invite-redeem';

export function depsFromEnv(env: ServerEnv): ServerDeps {
  const admin = serverEnabled(env) ? supabaseAdminFrom(env) : null;
  const ck = (env.TOSS_CLIENT_KEY ?? '').trim();
  return { db: admin ? supabaseDb(admin) : null, now: () => new Date(), log: serverLog, h62bApproved: H62B_APPROVED, pay: () => getProvider(env), tossClientKey: ck.startsWith('test_') ? ck : null, rateLimiter: getRateLimiter(env), testEventsUntil: testEventsUntil(env.TEST_EVENTS_UNTIL) };
}

/** 허용 전화번호(쉼표) — 값은 출력하지 않는다 */
export const opsEnvFrom = (env: ServerEnv): OpsEnv => ({ allowlist: (env.CALL_ALLOWLIST ?? '').split(',').map((x) => x.trim()).filter(Boolean) });

export async function handleServerRoute(req: Request, route: ServerRoute, deps: ServerDeps, opsEnv: OpsEnv = { allowlist: [] }): Promise<Response> {
  try {
    if (route === 'me') return await handleMe(req, deps);
    if (route === 'check-create') return await handleCheckCreate(req, deps);
    if (route === 'ops-call-result') return await handleOpsCallResult(req, deps, opsEnv);
    if (route === 'ops-brokers') return await handleOpsBrokers(req, deps);
    if (route === 'pay-create-order') return await handleCreateOrder(req, deps);
    if (route === 'pay-confirm') return await handleConfirm(req, deps);
    if (route === 'ops-refund') return await handleOpsRefund(req, deps);
    if (route === 'feedback') return await handleFeedback(req, deps);
    if (route === 'ops-feedback') return await handleOpsFeedback(req, deps);
    if (route === 'test-event') return await handleTestEvent(req, deps);
    if (route === 'invite-redeem') return await handleInviteRedeem(req, deps);
    return fail(404, 'NOT_FOUND');
  } catch {
    deps.log(`route ${route}`, { status: 500 });
    return fail(500, 'SERVER_ERROR');
  }
}

export function handleServerFromEnv(req: Request, env: ServerEnv, route: ServerRoute | 'health'): Promise<Response> {
  if (route === 'health') return Promise.resolve(handleHealth(req, env));
  return handleServerRoute(req, route, depsFromEnv(env), opsEnvFrom(env));
}
