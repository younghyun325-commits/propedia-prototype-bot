/** A10-2 결제 API(가짜 결제·메모리 DB). 네트워크 없음. */
import { beforeEach, describe, expect, it } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { FAKE_FAIL_KEY, fakeProvider, LiveKeyBlockedError, type PaymentProvider } from '../../src/server/pay/provider';
import { newProviderOrderId } from '../../src/server/handlers/pay';
import { redact, redactText } from '../../src/server/log';
import { addUser, fakeDeps, fakeState, req, type FakeState } from '../a08/fakeDb';

const U1 = 'u1000000-0000-4000-8000-000000000001';
const U2 = 'u2000000-0000-4000-8000-000000000002';
const OP = 'u3000000-0000-4000-8000-000000000003';
const RQ = 'a0000000-0000-4000-8000-000000000001';
const RQ2 = 'a0000000-0000-4000-8000-000000000002';

let s: FakeState;
function seed(items = 2, status = 'submitted') {
  s.requests.push({ id: RQ, user_id: U1, payload: {}, payload_hash: 'h', consent_id: 'c', script_hash: 's', is_test: true, status, created_at: '2026-12-02T04:00:00Z' });
  for (let i = 0; i < items; i++) s.items.push({ id: `b000000${i}-0000-4000-8000-000000000000`, request_id: RQ, complex_id: `kapt:A${i}`, area_band: '30', status: 'queued', level: null, result: null });
}
beforeEach(() => {
  s = fakeState();
  addUser(s, 't1', U1, { tester: true });
  addUser(s, 't2', U2, { tester: true });
  addUser(s, 'tn', 'u9000000-0000-4000-8000-000000000009');
  addUser(s, 'top', OP, { tester: true, operator: true });
});

const create = (token: string | undefined, body: unknown, deps = fakeDeps(s)) => handleServerRoute(req('/api/pay/create-order', { token, body }), 'pay-create-order', deps);
const confirm = (token: string | undefined, body: unknown, deps = fakeDeps(s)) => handleServerRoute(req('/api/pay/confirm', { token, body }), 'pay-confirm', deps);
const refund = (token: string | undefined, body: unknown, deps = fakeDeps(s)) => handleServerRoute(req('/api/ops/refund', { token, body }), 'ops-refund', deps);

async function payFlow(key = 'fake_abc123') {
  const o = (await (await create('t1', { request_id: RQ })).json()) as { orderId: string; amount: number };
  const r = await confirm('t1', { orderId: o.orderId, paymentKey: key, amount: o.amount });
  return { o, r };
}

describe('create-order', () => {
  it('금액은 서버 계산(skipped 뺀 항목 수 × 4,900원), 응답에 개인 값 없음', async () => {
    seed(3);
    s.items[2]!.status = 'skipped';
    const r = await create('t1', { request_id: RQ, amount: 1 }); // 클라이언트 금액은 받지 않음
    expect(r.status).toBe(400);
    const ok = await create('t1', { request_id: RQ });
    expect(ok.status).toBe(201);
    const b = (await ok.json()) as Record<string, unknown>;
    expect(b).toMatchObject({ amount: 9800, orderName: '확인 요청 2건', provider: 'fake' });
    expect(Object.keys(b).sort()).toEqual(['amount', 'orderId', 'orderName', 'provider']);
    expect(b.orderId).toMatch(/^pb_[A-Za-z0-9]{32}$/);
    expect(s.orders[0]).toMatchObject({ amount_krw: 9800, is_test: true, status: 'created' });
  });
  it('항목 수 범위: 0건 409 NO_ITEMS', async () => {
    seed(0);
    expect((await (await create('t1', { request_id: RQ })).json()).error).toBe('NO_ITEMS');
  });
  it('멱등: created 주문이 있으면 그 주문을 돌려줌', async () => {
    seed();
    const a = (await (await create('t1', { request_id: RQ })).json()) as { orderId: string };
    const b2 = await create('t1', { request_id: RQ });
    expect(b2.status).toBe(200);
    expect(((await b2.json()) as { orderId: string }).orderId).toBe(a.orderId);
    expect(s.orders).toHaveLength(1);
  });
  it('미로그인 401 · 서버 꺼짐 503 · 테스터 아님 403 BETA_ONLY', async () => {
    seed();
    expect((await create(undefined, { request_id: RQ })).status).toBe(401);
    expect((await create('t1', { request_id: RQ }, fakeDeps(s, { db: null }))).status).toBe(503);
    const r = await create('tn', { request_id: RQ });
    expect(r.status).toBe(403);
    expect((await r.json()).error).toBe('BETA_ONLY');
  });
  it('남의 요청 404', async () => {
    seed();
    expect((await create('t2', { request_id: RQ })).status).toBe(404);
    expect((await create('t1', { request_id: RQ2 })).status).toBe(404);
  });
  it('submitted가 아니면 409', async () => {
    seed(2, 'paid');
    expect((await (await create('t1', { request_id: RQ })).json()).error).toBe('NOT_SUBMITTED');
  });
  it('시간당 10회', async () => {
    seed();
    for (let i = 0; i < 10; i++) s.orders.push({ id: `o${i}`, request_id: `x${i}`, user_id: U1, provider_order_id: `pb_${i}`, amount_krw: 1, status: 'failed', provider: 'fake', provider_payment_key: null, created_at: '2026-12-02T04:30:00Z', paid_at: null, is_test: true });
    expect((await create('t1', { request_id: RQ })).status).toBe(429);
  });
  it('공급자가 막히면(live 키) 503 PAYMENT_BLOCKED', async () => {
    seed();
    const deps = fakeDeps(s, {
      pay: () => {
        throw new LiveKeyBlockedError();
      },
    });
    const r = await create('t1', { request_id: RQ }, deps);
    expect(r.status).toBe(503);
    expect((await r.json()).error).toBe('PAYMENT_BLOCKED');
    expect(s.orders).toHaveLength(0);
  });
  it('주문번호는 pb_ + 32자 영숫자', () => {
    expect(newProviderOrderId()).toMatch(/^pb_[A-Za-z0-9]{32}$/);
    expect(newProviderOrderId()).not.toBe(newProviderOrderId());
  });
});

describe('confirm', () => {
  it('가짜 결제 성공 → 주문 paid · 요청 paid, 응답에 결제 키 없음', async () => {
    seed();
    const { r } = await payFlow('fake_secretpaykey');
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(JSON.parse(text)).toEqual({ ok: true, status: 'paid', request_id: RQ });
    expect(text).not.toContain('fake_secretpaykey');
    expect(s.orders[0]).toMatchObject({ status: 'paid', provider_payment_key: 'fake_secretpaykey' });
    expect(s.requests[0]!.status).toBe('paid');
  });
  it('금액이 다르면 400 AMOUNT_MISMATCH — 결제사를 부르지 않음, audit 이름만', async () => {
    seed();
    const o = (await (await create('t1', { request_id: RQ })).json()) as { orderId: string; amount: number };
    let called = 0;
    const spy: PaymentProvider = { ...fakeProvider, confirm: async (x) => (called++, fakeProvider.confirm(x)) };
    const r = await confirm('t1', { orderId: o.orderId, paymentKey: 'fake_x1', amount: o.amount - 1 }, fakeDeps(s, { pay: () => spy }));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toBe('AMOUNT_MISMATCH');
    expect(called).toBe(0);
    expect(s.audits.map((a) => a.action)).toContain('pay.amount_mismatch');
    expect(s.orders[0]!.status).toBe('created');
  });
  it('멱등: 이미 paid면 같은 결과', async () => {
    seed();
    const { o } = await payFlow();
    const again = await confirm('t1', { orderId: o.orderId, paymentKey: 'fake_other1', amount: o.amount });
    expect(await again.json()).toEqual({ ok: true, status: 'paid', request_id: RQ });
    expect(s.orders[0]!.provider_payment_key).toBe('fake_abc123');
  });
  it('fake_fail → 주문 failed, 402 { ok:false, code }', async () => {
    seed();
    const { r } = await payFlow(FAKE_FAIL_KEY);
    expect(r.status).toBe(402);
    expect(await r.json()).toEqual({ ok: false, code: 'FAKE_DECLINED' });
    expect(s.orders[0]!.status).toBe('failed');
    expect(s.requests[0]!.status).toBe('submitted');
    // 실패 뒤 새 주문을 만들 수 있다
    expect((await create('t1', { request_id: RQ })).status).toBe(201);
  });
  it('남의 주문 404, 미로그인 401', async () => {
    seed();
    const o = (await (await create('t1', { request_id: RQ })).json()) as { orderId: string; amount: number };
    expect((await confirm('t2', { orderId: o.orderId, paymentKey: 'fake_x1', amount: o.amount })).status).toBe(404);
    expect((await confirm(undefined, { orderId: o.orderId, paymentKey: 'fake_x1', amount: o.amount })).status).toBe(401);
  });
  it('DB 실패면 reconcile_needed 기록 + 500', async () => {
    seed();
    s.failMarkPaid = true;
    const { r } = await payFlow();
    expect(r.status).toBe(500);
    expect(s.audits.map((a) => a.action)).toContain('pay.reconcile_needed');
  });
});

describe('ops/refund', () => {
  async function paidWithRefundable(n = 2) {
    seed(n);
    await payFlow();
    for (const it of s.items) Object.assign(it, { status: 'unreachable', result: { refund: true } });
  }
  it('운영자 아니면 404', async () => {
    await paidWithRefundable();
    expect((await refund('t1', { item_id: s.items[0]!.id, reason: '응답 없음' })).status).toBe(404);
  });
  it('환불 대상이 아니면 409 NOT_REFUNDABLE', async () => {
    seed();
    await payFlow();
    s.items[0]!.result = { refund: false };
    expect((await (await refund('top', { item_id: s.items[0]!.id, reason: 'x' })).json()).error).toBe('NOT_REFUNDABLE');
  });
  it('결제 전이면 409 NOT_PAID', async () => {
    seed();
    s.items[0]!.result = { refund: true };
    expect((await (await refund('top', { item_id: s.items[0]!.id, reason: 'x' })).json()).error).toBe('NOT_PAID');
  });
  it('일부 → partial_refund, 전부 → refunded + 요청 refunded, 중복 거부', async () => {
    await paidWithRefundable(2);
    const r1 = await refund('top', { item_id: s.items[0]!.id, reason: '응답 없음' });
    expect(await r1.json()).toEqual({ ok: true, order_status: 'partial_refund', amount: 4900 });
    expect(s.orders[0]!.status).toBe('partial_refund');
    expect((await (await refund('top', { item_id: s.items[0]!.id, reason: '다시' })).json()).error).toBe('ALREADY_REFUNDED');
    const r2 = await refund('top', { item_id: s.items[1]!.id, reason: '응답 없음' });
    expect(((await r2.json()) as { order_status: string }).order_status).toBe('refunded');
    expect(s.orders[0]!.status).toBe('refunded');
    expect(s.requests[0]!.status).toBe('refunded');
    expect(s.refunds.map((f) => f.amount_krw)).toEqual([4900, 4900]);
  });
});

describe('로그에 결제 키가 나오지 않음', () => {
  it('가짜 결제 흐름 로그 전체', async () => {
    seed();
    const deps = fakeDeps(s);
    const o = (await (await create('t1', { request_id: RQ }, deps)).json()) as { orderId: string; amount: number };
    await confirm('t1', { orderId: o.orderId, paymentKey: 'fake_neverlogme', amount: o.amount }, deps);
    expect(deps.logs.join('\n')).not.toContain('fake_neverlogme');
  });
  it('redact: paymentKey·provider_payment_key·secret·authorization 이름, 글 속 키 모양', () => {
    const out = JSON.stringify(redact({ paymentKey: 'fake_a', provider_payment_key: 'fake_b', secret: 'x', authorization: 'Basic y', nested: { TOSS_SECRET_KEY: 'test_sk_z' } }));
    expect(out).not.toMatch(/fake_a|fake_b|test_sk_z|Basic y/);
    expect(redactText('key fake_abcd1234 and test_sk_9999 and live_sk_1')).toBe('key [paykey] and [paykey] and [paykey]');
  });
});
