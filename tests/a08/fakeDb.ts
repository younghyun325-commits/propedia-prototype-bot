/** A08 시험용 메모리 저장소(ServerDb 가짜). 실제 Supabase에 접속하지 않는다. */
import type { AuthUser, BrokerRow, CallLogRow, ItemRowIn, OpsItem, OrderRow, RequestRowIn, ServerDb } from '../../src/server/db';
import type { ServerDeps } from '../../src/server/handlers/common';

export interface FakeState {
  users: Map<string, AuthUser>;
  testers: Set<string>;
  operators: Set<string>;
  consents: { id: string; user_id: string; text_version: string; text_hash: string; items: string[] }[];
  requests: (RequestRowIn & { id: string; status: string; created_at: string })[];
  items: (ItemRowIn & { id: string; status: string; level: string | null; result: unknown })[];
  brokers: BrokerRow[];
  callLogs: (CallLogRow & { placed_at: string })[];
  audits: { actor: string | null; action: string; target: string | null }[];
  failInsertItems: boolean;
  // A10
  orders: (OrderRow & { created_at: string; paid_at: string | null; is_test: boolean })[];
  refunds: { order_id: string; item_id: string; amount_krw: number; reason: string; operator_id: string }[];
  failMarkPaid: boolean;
  // A13-2a
  feedback: { id: string; user_id: string; route: string; kind: string; body: string; created_at: string }[];
  // A13d-3
  testEvents: { user_id: string; session_id: string; event: string; route: string; at: string }[];
  invites: { code_hash: string; used_by: string | null; used_at: string | null; expires_at: string }[];
  testerRows: { kakao_sub: string | null; email: string | null; note: string }[];
}

export function fakeState(): FakeState {
  return {
    users: new Map(),
    testers: new Set(),
    operators: new Set(),
    consents: [],
    requests: [],
    items: [],
    brokers: [],
    callLogs: [],
    audits: [],
    failInsertItems: false,
    orders: [],
    refunds: [],
    failMarkPaid: false,
    feedback: [],
    testEvents: [],
    invites: [],
    testerRows: [],
  };
}

const ACTIVE = ['created', 'paid', 'partial_refund'];

let seq = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

export function fakeDb(s: FakeState, now: () => Date = () => new Date()): ServerDb {
  const pick = (o: FakeState['orders'][number]): OrderRow => ({
    id: o.id,
    request_id: o.request_id,
    user_id: o.user_id,
    provider_order_id: o.provider_order_id,
    amount_krw: o.amount_krw,
    status: o.status,
    provider: o.provider,
    provider_payment_key: o.provider_payment_key,
  });
  return {
    async getPayRequest(userId, requestId) {
      const r = s.requests.find((x) => x.id === requestId);
      if (!r || r.user_id !== userId) return null;
      return { id: r.id, status: r.status, billable_items: s.items.filter((i) => i.request_id === r.id && i.status !== 'skipped').length };
    },
    async findActiveOrder(requestId) {
      const o = s.orders.find((x) => x.request_id === requestId && ACTIVE.includes(x.status));
      return o ? pick(o) : null;
    },
    async countOrdersSince(userId, since) {
      return s.orders.filter((o) => o.user_id === userId && o.created_at >= since).length;
    },
    async insertOrder(row) {
      if (s.orders.some((o) => o.request_id === row.request_id && ACTIVE.includes(o.status))) throw new Error('db_error');
      const o = { ...row, id: uuid(), status: 'created', provider_payment_key: null, created_at: now().toISOString(), paid_at: null };
      s.orders.push(o);
      return pick(o);
    },
    async getOrderByProviderId(pid) {
      const o = s.orders.find((x) => x.provider_order_id === pid);
      return o ? pick(o) : null;
    },
    async markOrderPaid(order, paymentKey, paidAt) {
      if (s.failMarkPaid) throw new Error('db_error');
      const o = s.orders.find((x) => x.id === order.id && x.status === 'created');
      if (o) Object.assign(o, { status: 'paid', provider_payment_key: paymentKey, paid_at: paidAt });
      const r = s.requests.find((x) => x.id === order.request_id && x.status === 'submitted');
      if (r) r.status = 'paid';
    },
    async markOrderFailed(id) {
      const o = s.orders.find((x) => x.id === id && x.status === 'created');
      if (o) o.status = 'failed';
    },
    async getRefundContext(itemId) {
      const it = s.items.find((i) => i.id === itemId);
      if (!it) return null;
      const o = s.orders.find((x) => x.request_id === it.request_id && ACTIVE.includes(x.status));
      const rs = o ? s.refunds.filter((f) => f.order_id === o.id) : [];
      return {
        item: { id: it.id, request_id: it.request_id, status: it.status, level: it.level, result: it.result },
        order: o ? pick(o) : null,
        refunded_krw: rs.reduce((a, f) => a + f.amount_krw, 0),
        item_refunded: rs.some((f) => f.item_id === itemId),
      };
    },
    async insertRefund(row) {
      if (s.refunds.some((f) => f.item_id === row.item_id)) throw new Error('db_error');
      s.refunds.push(row);
    },
    async setOrderStatus(id, status) {
      const o = s.orders.find((x) => x.id === id);
      if (o) o.status = status;
    },
    async setRequestStatus(id, status) {
      const r = s.requests.find((x) => x.id === id);
      if (r) r.status = status;
    },
    async getUser(token) {
      return s.users.get(token) ?? null;
    },
    async isTester(u) {
      const subs = u.identities.filter((i) => i.provider === 'kakao').map((i) => i.sub);
      return s.testers.has(u.id) || s.testerRows.some((t) => (t.email && t.email === u.email) || (t.kakao_sub && subs.includes(t.kakao_sub)));
    },
    async isOperator(id) {
      return s.operators.has(id);
    },
    async countRequestsSince(userId, since) {
      return s.requests.filter((r) => r.user_id === userId && r.created_at >= since).length;
    },
    async findRequestByHash(userId, hash, since) {
      const r = [...s.requests].reverse().find((x) => x.user_id === userId && x.payload_hash === hash && x.created_at >= since);
      return r ? { id: r.id, status: r.status } : null;
    },
    async insertConsent(row) {
      const id = uuid();
      s.consents.push({ id, ...row });
      return id;
    },
    async insertRequest(row) {
      const id = uuid();
      s.requests.push({ ...row, id, status: 'submitted', created_at: now().toISOString() });
      return { id, status: 'submitted' };
    },
    async insertItems(rows) {
      if (s.failInsertItems) throw new Error('db_error');
      for (const r of rows) s.items.push({ ...r, id: uuid(), status: 'queued', level: null, result: null });
    },
    async deleteRequest(id) {
      s.requests = s.requests.filter((r) => r.id !== id);
      s.items = s.items.filter((i) => i.request_id !== id);
    },
    async deleteConsent(id) {
      s.consents = s.consents.filter((c) => c.id !== id);
    },
    async audit(actor, action, target) {
      s.audits.push({ actor, action, target });
    },
    async getOpsItem(itemId): Promise<OpsItem | null> {
      const it = s.items.find((i) => i.id === itemId);
      if (!it) return null;
      const req = s.requests.find((r) => r.id === it.request_id)!;
      const consent = s.consents.find((c) => c.id === req.consent_id);
      const hashes = (req.payload as { script_hash?: Record<string, string> }).script_hash ?? {};
      return {
        id: it.id,
        request_id: it.request_id,
        complex_id: it.complex_id,
        area_band: it.area_band,
        status: it.status,
        request_status: req.status,
        approved_script_hash: hashes[it.complex_id] ?? null,
        consents: consent?.items ?? [],
        order_status: s.orders.find((o) => o.request_id === it.request_id && ACTIVE.includes(o.status))?.status ?? null,
        script_version: (req.payload as { script_version?: string }).script_version ?? null,
        refunded: (it.result as { refunded?: unknown } | null)?.refunded === true,
      };
    },
    async requestItemStatuses(requestId) {
      return s.items.filter((i) => i.request_id === requestId).map((i) => i.status);
    },
    async insertFeedback(row) {
      s.feedback.push({ ...row, id: `f${s.feedback.length + 1}`, created_at: now().toISOString() });
    },
    async countFeedbackSince(userId, sinceIso) {
      return s.feedback.filter((f) => f.user_id === userId && f.created_at >= sinceIso).length;
    },
    async listFeedback(limit) {
      return [...s.feedback]
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, limit)
        .map(({ id, route, kind, body, created_at }) => ({ id, route, kind, body, created_at }));
    },
    async insertTestEvent(row) {
      s.testEvents.push({ ...row, at: now().toISOString() });
    },
    async countTestEventsSince(userId, sinceIso) {
      return s.testEvents.filter((e) => e.user_id === userId && e.at >= sinceIso).length;
    },
    async countAuditSince(actor, action) {
      // 가짜 기록에는 시각이 없어 이 사람의 이 동작 전체를 센다(시험 창 안)
      return s.audits.filter((x) => x.actor === actor && x.action === action).length;
    },
    async claimInvite(codeHash, userId, nowIso) {
      const i = s.invites.find((x) => x.code_hash === codeHash && x.used_at === null && x.expires_at > nowIso);
      if (!i) return false;
      i.used_by = userId;
      i.used_at = nowIso;
      return true;
    },
    async releaseInvite(codeHash, userId) {
      const i = s.invites.find((x) => x.code_hash === codeHash && x.used_by === userId);
      if (i) Object.assign(i, { used_by: null, used_at: null });
    },
    async addTesterFromInvite(row) {
      if (!row.kakao_sub && !row.email) throw new Error('db_error');
      s.testerRows.push(row);
    },
    async getBroker(id) {
      return s.brokers.find((b) => b.id === id) ?? null;
    },
    async listTestBrokers() {
      return s.brokers.filter((b) => b.is_test);
    },
    async brokerCallTimes(brokerId) {
      return s.callLogs.filter((c) => c.broker_id === brokerId).map((c) => c.placed_at);
    },
    async itemCallLogs(itemId) {
      return s.callLogs.filter((c) => c.item_id === itemId).map((c) => ({ broker_id: c.broker_id, outcome: c.outcome, result: c.result, placed_at: c.placed_at }));
    },
    async insertCallLog(row) {
      s.callLogs.push({ ...row, placed_at: row.placed_at ?? now().toISOString() });
    },
    async updateItem(id, patch) {
      const it = s.items.find((i) => i.id === id);
      if (it) Object.assign(it, patch);
    },
  };
}

export function fakeDeps(s: FakeState, over: Partial<ServerDeps> = {}): ServerDeps & { logs: string[] } {
  const logs: string[] = [];
  const now = over.now ?? (() => new Date('2026-12-02T05:00:00Z'));
  return { db: fakeDb(s, now), now, log: (e, f) => logs.push(`${e} ${JSON.stringify(f ?? {})}`), h62bApproved: false, ...over, logs };
}

export const addUser = (s: FakeState, token: string, id: string, opts: { tester?: boolean; operator?: boolean; email?: string; kakao?: string } = {}) => {
  s.users.set(token, { id, email: opts.email ?? null, identities: opts.kakao ? [{ provider: 'kakao', sub: opts.kakao }] : [] });
  if (opts.tester) s.testers.add(id);
  if (opts.operator) s.operators.add(id);
};

export const req = (path: string, init: { method?: string; token?: string; body?: unknown } = {}) =>
  new Request(`http://localhost${path}`, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers: { ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), ...(init.body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(init.body === undefined ? {} : { body: typeof init.body === 'string' ? init.body : JSON.stringify(init.body) }),
  });
