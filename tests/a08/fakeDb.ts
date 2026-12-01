/** A08 시험용 메모리 저장소(ServerDb 가짜). 실제 Supabase에 접속하지 않는다. */
import type { AuthUser, BrokerRow, CallLogRow, ItemRowIn, OpsItem, RequestRowIn, ServerDb } from '../../src/server/db';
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
}

export function fakeState(): FakeState {
  return { users: new Map(), testers: new Set(), operators: new Set(), consents: [], requests: [], items: [], brokers: [], callLogs: [], audits: [], failInsertItems: false };
}

let seq = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

export function fakeDb(s: FakeState, now: () => Date = () => new Date()): ServerDb {
  return {
    async getUser(token) {
      return s.users.get(token) ?? null;
    },
    async isTester(u) {
      return s.testers.has(u.id);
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
      };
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

export const addUser = (s: FakeState, token: string, id: string, opts: { tester?: boolean; operator?: boolean; email?: string } = {}) => {
  s.users.set(token, { id, email: opts.email ?? null, identities: [] });
  if (opts.tester) s.testers.add(id);
  if (opts.operator) s.operators.add(id);
};

export const req = (path: string, init: { method?: string; token?: string; body?: unknown } = {}) =>
  new Request(`http://localhost${path}`, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers: { ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), ...(init.body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(init.body === undefined ? {} : { body: typeof init.body === 'string' ? init.body : JSON.stringify(init.body) }),
  });
