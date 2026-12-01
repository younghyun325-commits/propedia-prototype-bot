/**
 * A10-2 `POST /api/ops/refund` { item_id, reason } — 운영자만(아니면 404). 항목 결과가 환불 대상(verifyItem refund === true)일 때만(409 NOT_REFUNDABLE).
 * 환불 금액 = 단가 1건(pricing.json), 항목당 한 번(409 ALREADY_REFUNDED). 결제 안 된 요청은 409 NOT_PAID.
 * 공급자 cancel → refunds 저장 → 주문 상태(일부 partial_refund · 전부 refunded + 요청 refunded) → audit_events(id만).
 */
import { fail, json, readJson } from '../http';
import { PRICING } from '../pay/pricing';
import { authenticate, payProvider, type ServerDeps } from './common';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleOpsRefund(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!(await db.isOperator(user.id))) return fail(404, 'NOT_FOUND');
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as Record<string, unknown> | null;
  if (
    !b ||
    typeof b !== 'object' ||
    Array.isArray(b) ||
    Object.keys(b).some((k) => k !== 'item_id' && k !== 'reason') ||
    typeof b.item_id !== 'string' ||
    !UUID.test(b.item_id) ||
    typeof b.reason !== 'string' ||
    !b.reason.trim() ||
    b.reason.length > 200
  ) {
    return fail(400, 'BAD_BODY', { fields: ['item_id', 'reason'] });
  }
  const ctx = await db.getRefundContext(b.item_id);
  if (!ctx) return fail(404, 'NO_ITEM');
  if ((ctx.item.result as { refund?: unknown } | null)?.refund !== true) return fail(409, 'NOT_REFUNDABLE');
  const order = ctx.order;
  if (!order || (order.status !== 'paid' && order.status !== 'partial_refund') || !order.provider_payment_key) return fail(409, 'NOT_PAID');
  if (ctx.item_refunded) return fail(409, 'ALREADY_REFUNDED');
  const amount = Math.min(PRICING.unit_price_per_item, order.amount_krw - ctx.refunded_krw);
  if (amount <= 0) return fail(409, 'ALREADY_REFUNDED');
  const p = payProvider(deps);
  if (!p.ok) return p.res;
  if (p.provider.name !== order.provider) return fail(409, 'PROVIDER_MISMATCH');

  const c = await p.provider.cancel({ paymentKey: order.provider_payment_key, cancelAmount: amount, reason: b.reason.trim() });
  if (!c.ok) {
    deps.log('ops.refund', { status: 502, code: c.code });
    return fail(502, 'REFUND_FAILED', { code: c.code });
  }
  const total = ctx.refunded_krw + amount;
  const full = total >= order.amount_krw;
  try {
    await db.insertRefund({ order_id: order.id, item_id: ctx.item.id, amount_krw: amount, reason: b.reason.trim(), operator_id: user.id });
    // 사용자 화면이 항목별 환불을 알 수 있게(refunds 표는 공개 키로 못 읽음) 공개용 결과에 refunded만 더함
    await db.updateItem(ctx.item.id, { status: ctx.item.status, level: ctx.item.level, result: { ...(ctx.item.result as object), refunded: true } });
    await db.setOrderStatus(order.id, full ? 'refunded' : 'partial_refund');
    if (full) await db.setRequestStatus(order.request_id, 'refunded');
    await db.audit(user.id, 'ops.refund', ctx.item.id);
  } catch {
    await db.audit(user.id, 'pay.reconcile_needed', order.id).catch(() => {});
    deps.log('ops.refund', { status: 500, reconcile: true });
    return fail(500, 'SERVER_ERROR');
  }
  deps.log('ops.refund', { status: 200, full });
  return json(200, { ok: true, order_status: full ? 'refunded' : 'partial_refund', amount });
}
