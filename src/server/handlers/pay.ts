/**
 * A10-2 결제 API(테스트 모드). **금액은 서버가 정한다** — 클라이언트 금액은 대조용(AMOUNT_MISMATCH).
 * `POST /api/pay/create-order` { request_id } → { orderId, amount, orderName, provider }
 *   순서: 서버 켜짐(503) → 로그인(401) → 테스터(403 BETA_ONLY, H-62b 전) → 본문 → 본인 요청(404)·submitted(409 NOT_SUBMITTED)
 *   → 금액 = skipped 아닌 항목 수 × 단가(pricing.json) → 이미 created 주문이면 그대로(멱등) → 시간당 10회(429) → 공급자(503 PAYMENT_BLOCKED) → 주문 insert(is_test true)
 * `POST /api/pay/confirm` { orderId, paymentKey, amount }
 *   → 본인 주문(404) → amount ≠ DB 금액이면 400 AMOUNT_MISMATCH(결제사 부르기 전, audit 이름만) → 이미 paid면 같은 결과(멱등)
 *   → created 아님(409) → 공급자 이름이 주문과 다르면 409 → confirm 성공: 주문 paid + 요청 paid(실패하면 audit pay.reconcile_needed, 500) / 실패: 주문 failed, 402 { ok:false, code }
 * 응답·로그에 결제 키를 넣지 않는다(로그는 src/server/log.ts — paymentKey·provider_payment_key 가림).
 */
import type { OrderRow } from '../db';
import { fail, json, readJson } from '../http';
import { amountFor, orderNameFor, PRICING } from '../pay/pricing';
import { authenticate, payProvider, testerGate, type ServerDeps } from './common';
import { hitLimit } from '../rateLimit';

export const PAY_LIMITS = { ordersPerHour: 10 } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ORDER_ID = /^pb_[A-Za-z0-9]{32}$/;
const PAYMENT_KEY = /^[A-Za-z0-9_-]{1,200}$/;
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** pb_ + 무작위 32자(영숫자) */
export function newProviderOrderId(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const b = rand(32);
  let s = '';
  for (let i = 0; i < 32; i++) s += ALNUM[b[i]! % ALNUM.length];
  return `pb_${s}`;
}

/** A13-3: 토스 주문이면 클라이언트 키(공개 값)를 함께 — `test_` 키일 때만(depsFromEnv가 거름). 시크릿 키는 내보내지 않는다 */
const orderOut = (o: OrderRow, deps: ServerDeps) => ({
  orderId: o.provider_order_id,
  amount: o.amount_krw,
  orderName: orderNameFor(o.amount_krw / PRICING.unit_price_per_item),
  provider: o.provider,
  ...(o.provider === 'toss' && deps.tossClientKey?.startsWith('test_') ? { clientKey: deps.tossClientKey } : {}),
});

export async function handleCreateOrder(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  const gate = await testerGate(user, db, deps, 'pay.create-order');
  if (gate) return gate;
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some((k) => k !== 'request_id') || typeof b.request_id !== 'string' || !UUID.test(b.request_id)) {
    return fail(400, 'BAD_BODY', { fields: ['request_id'] });
  }
  const r = await db.getPayRequest(user.id, b.request_id);
  if (!r) return fail(404, 'NO_REQUEST');
  if (r.status !== 'submitted') return fail(409, 'NOT_SUBMITTED');
  const amt = amountFor(r.billable_items);
  if (!amt.ok) return fail(409, amt.code);

  const existing = await db.findActiveOrder(r.id);
  if (existing) {
    if (existing.status !== 'created') return fail(409, 'NOT_SUBMITTED');
    deps.log('pay.create-order', { status: 200, reuse: true });
    return json(200, orderOut(existing, deps));
  }
  const rl = await hitLimit(deps, { feature: 'order', userId: user.id, limit: PAY_LIMITS.ordersPerHour, windowSec: 3600, dbCount: (since) => db.countOrdersSince(user.id, since), audit: (a) => db.audit(null, a, null) });
  if (!rl.ok) {
    deps.log('pay.create-order', { status: 429 });
    return fail(429, 'RATE_LIMITED');
  }
  const p = payProvider(deps);
  if (!p.ok) return p.res;
  try {
    const o = await db.insertOrder({ request_id: r.id, user_id: user.id, provider_order_id: newProviderOrderId(), amount_krw: amt.amount, provider: p.provider.name, is_test: true });
    await db.audit(user.id, 'pay.create-order', o.id);
    deps.log('pay.create-order', { status: 201, items: amt.count });
    return json(201, orderOut(o, deps));
  } catch {
    deps.log('pay.create-order', { status: 500 });
    return fail(500, 'SERVER_ERROR');
  }
}

export async function handleConfirm(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  const gate = await testerGate(user, db, deps, 'pay.confirm');
  if (gate) return gate;
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as Record<string, unknown> | null;
  if (
    !b ||
    typeof b !== 'object' ||
    Array.isArray(b) ||
    Object.keys(b).some((k) => !['orderId', 'paymentKey', 'amount'].includes(k)) ||
    typeof b.orderId !== 'string' ||
    !ORDER_ID.test(b.orderId) ||
    typeof b.paymentKey !== 'string' ||
    !PAYMENT_KEY.test(b.paymentKey) ||
    typeof b.amount !== 'number' ||
    !Number.isInteger(b.amount)
  ) {
    return fail(400, 'BAD_BODY', { fields: ['orderId', 'paymentKey', 'amount'] });
  }
  const order = await db.getOrderByProviderId(b.orderId);
  if (!order || order.user_id !== user.id) return fail(404, 'NO_ORDER');
  if (b.amount !== order.amount_krw) {
    await db.audit(user.id, 'pay.amount_mismatch', order.id);
    deps.log('pay.confirm', { status: 400, mismatch: true });
    return fail(400, 'AMOUNT_MISMATCH');
  }
  if (order.status === 'paid' || order.status === 'partial_refund') return json(200, { ok: true, status: 'paid', request_id: order.request_id });
  if (order.status !== 'created') return fail(409, 'ORDER_NOT_PENDING');
  const p = payProvider(deps);
  if (!p.ok) return p.res;
  if (p.provider.name !== order.provider) return fail(409, 'PROVIDER_MISMATCH');

  const res = await p.provider.confirm({ orderId: order.provider_order_id, paymentKey: b.paymentKey, amount: order.amount_krw });
  if (!res.ok) {
    await db.markOrderFailed(order.id).catch(() => {});
    await db.audit(user.id, 'pay.failed', order.id).catch(() => {});
    deps.log('pay.confirm', { status: 402, code: res.code });
    return json(402, { ok: false, code: res.code });
  }
  try {
    await db.markOrderPaid(order, res.paymentKey, deps.now().toISOString());
    await db.audit(user.id, 'pay.paid', order.id);
  } catch {
    // 결제는 됐는데 DB가 실패 — 사람이 맞춰야 함(이름·id만)
    await db.audit(user.id, 'pay.reconcile_needed', order.id).catch(() => {});
    deps.log('pay.confirm', { status: 500, reconcile: true });
    return fail(500, 'SERVER_ERROR');
  }
  deps.log('pay.confirm', { status: 200 });
  // A13-3: 토스 성공 화면이 돌아갈 요청 id(본인 주문이라 본인 것)
  return json(200, { ok: true, status: 'paid', request_id: order.request_id });
}
