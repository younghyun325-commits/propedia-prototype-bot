/**
 * A08 서버 저장소 포트. 처리 함수(handlers/*)는 이 인터페이스만 쓴다 — 시험은 메모리 가짜(tests/a08/fakeDb.ts), 운영은 Supabase(비밀 키) 구현.
 * 읽고 쓰는 칸은 0001_core 표 그대로. 대표자명 칸은 없다(D7). 예산 원값·연락처 값은 다루지 않는다(payload는 허용 목록 통과 값).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { identitiesOf, kakaoSubsOf } from './identity';

export interface AuthUser {
  id: string;
  email: string | null;
  /** 로그인 제공자별 id(카카오 sub 등) */
  identities: { provider: string; sub: string }[];
}

export interface RequestRowIn {
  user_id: string;
  payload: unknown;
  payload_hash: string;
  consent_id: string;
  script_hash: string;
  is_test: true;
}
export interface ItemRowIn {
  request_id: string;
  complex_id: string;
  area_band: string | null;
}
export interface OpsItem {
  id: string;
  request_id: string;
  complex_id: string;
  area_band: string | null;
  status: string;
  request_status: string;
  /** 사용자가 승인한 이 단지 대본 해시(payload.script_hash[complex_id]) */
  approved_script_hash: string | null;
  /** 요청 때 동의한 항목 */
  consents: string[];
  /** A11b: 요청의 활성 주문 상태(created·paid·partial_refund) — 없으면 null. 결제 판단(NOT_PAID)은 이것으로 */
  order_status: string | null;
  /** A11b: 요청 때 대본 버전(payload.script_version) */
  script_version: string | null;
  /** A11b: 이미 환불된 항목(결과의 refunded) */
  refunded: boolean;
}
export interface BrokerRow {
  id: string;
  office_name: string;
  phone: string;
  opted_out: boolean;
  is_test: boolean;
}
export interface CallLogRow {
  item_id: string;
  broker_id: string;
  operator_id: string;
  outcome: string;
  result: unknown;
  script_hash: string;
  placed_at?: string;
}

/** A10 결제 — 사용자 요청 요약(본인 것일 때만) */
export interface PayRequest {
  id: string;
  status: string;
  /** skipped가 아닌 항목 수(금액 계산) */
  billable_items: number;
}
export interface OrderRow {
  id: string;
  request_id: string;
  user_id: string;
  provider_order_id: string;
  amount_krw: number;
  status: string;
  provider: string;
  /** 서버 안에서만(응답·로그에 넣지 않음) */
  provider_payment_key: string | null;
}
export interface OrderIn {
  request_id: string;
  user_id: string;
  provider_order_id: string;
  amount_krw: number;
  provider: string;
  is_test: true;
}
export interface RefundContext {
  item: { id: string; request_id: string; status: string; level: string | null; result: unknown };
  /** 그 요청의 활성 주문(paid·partial_refund·created) — 없으면 null */
  order: OrderRow | null;
  /** 이 주문에 이미 있는 환불 합계(원) */
  refunded_krw: number;
  /** 이 항목에 이미 환불이 있는지 */
  item_refunded: boolean;
}

export interface ServerDb {
  // A10 결제
  getPayRequest(userId: string, requestId: string): Promise<PayRequest | null>;
  findActiveOrder(requestId: string): Promise<OrderRow | null>;
  countOrdersSince(userId: string, sinceIso: string): Promise<number>;
  insertOrder(row: OrderIn): Promise<OrderRow>;
  getOrderByProviderId(providerOrderId: string): Promise<OrderRow | null>;
  /** 주문 paid(결제 키·시각) → 요청 paid. 실패하면 던진다(처리 함수가 보상 기록) */
  markOrderPaid(order: OrderRow, paymentKey: string, paidAtIso: string): Promise<void>;
  markOrderFailed(orderId: string): Promise<void>;
  getRefundContext(itemId: string): Promise<RefundContext | null>;
  insertRefund(row: { order_id: string; item_id: string; amount_krw: number; reason: string; operator_id: string }): Promise<void>;
  setOrderStatus(orderId: string, status: string): Promise<void>;
  setRequestStatus(requestId: string, status: string): Promise<void>;
  getUser(token: string): Promise<AuthUser | null>;
  isTester(user: AuthUser): Promise<boolean>;
  isOperator(userId: string): Promise<boolean>;
  // A08-3
  countRequestsSince(userId: string, sinceIso: string): Promise<number>;
  findRequestByHash(userId: string, payloadHash: string, sinceIso: string): Promise<{ id: string; status: string } | null>;
  insertConsent(row: { user_id: string; text_version: string; text_hash: string; items: string[] }): Promise<string>;
  insertRequest(row: RequestRowIn): Promise<{ id: string; status: string }>;
  insertItems(rows: ItemRowIn[]): Promise<void>;
  deleteRequest(id: string): Promise<void>;
  deleteConsent(id: string): Promise<void>;
  audit(actor: string | null, action: string, target: string | null): Promise<void>;
  // A08-4
  getOpsItem(itemId: string): Promise<OpsItem | null>;
  getBroker(id: string): Promise<BrokerRow | null>;
  listTestBrokers(): Promise<BrokerRow[]>;
  brokerCallTimes(brokerId: string): Promise<string[]>;
  itemCallLogs(itemId: string): Promise<{ broker_id: string; outcome: string; result: unknown; placed_at: string }[]>;
  insertCallLog(row: CallLogRow): Promise<void>;
  updateItem(id: string, patch: { status: string; level: string | null; result: unknown }): Promise<void>;
  /** A11b-3 요청 안 항목 상태들(요청 끝 판단) */
  requestItemStatuses(requestId: string): Promise<string[]>;
  // A13-2a 테스터 의견
  insertFeedback(row: FeedbackRowIn): Promise<void>;
  countFeedbackSince(userId: string, sinceIso: string): Promise<number>;
  listFeedback(limit: number): Promise<FeedbackRow[]>;
  // A13d-3 테스트 기록·초대 코드
  insertTestEvent(row: { user_id: string; session_id: string; event: string; route: string }): Promise<void>;
  countTestEventsSince(userId: string, sinceIso: string): Promise<number>;
  /** 이 사람의 이 동작 기록 수(초대 코드 시도 세기 — DB 속도 제한) */
  countAuditSince(actor: string, action: string, sinceIso: string): Promise<number>;
  /** 쓰지 않았고 만료 전인 코드를 이 사용자 것으로 한 번에 표시 — 성공하면 true(같은 코드를 두 번 못 씀) */
  claimInvite(codeHash: string, userId: string, nowIso: string): Promise<boolean>;
  /** 테스터 추가 실패 때 되돌림 */
  releaseInvite(codeHash: string, userId: string): Promise<void>;
  /** 초대 코드로만 부른다 — 카카오면 kakao_sub, 아니면 email */
  addTesterFromInvite(row: { kakao_sub: string | null; email: string | null; note: string }): Promise<void>;
}

export interface FeedbackRowIn {
  user_id: string;
  route: string;
  kind: string;
  body: string;
}
export interface FeedbackRow {
  id: string;
  route: string;
  kind: string;
  body: string;
  created_at: string;
}

const must = <T>(r: { data: T | null; error: unknown }): T => {
  if (r.error || r.data === null) throw new Error('db_error');
  return r.data;
};

const ORDER_COLS = 'id,request_id,user_id,provider_order_id,amount_krw,status,provider,provider_payment_key';
const ACTIVE_ORDER = ['created', 'paid', 'partial_refund'];

/** 운영 구현(비밀 키 클라이언트). 오류 글은 밖으로 내보내지 않고 'db_error'만 던진다. */
export function supabaseDb(admin: SupabaseClient): ServerDb {
  return {
    async getPayRequest(userId, requestId) {
      const r = await admin.from('check_requests').select('id,status,user_id,check_items(status)').eq('id', requestId).maybeSingle();
      if (r.error) throw new Error('db_error');
      const d = r.data as { id: string; status: string; user_id: string; check_items: { status: string }[] } | null;
      if (!d || d.user_id !== userId) return null;
      return { id: d.id, status: d.status, billable_items: (d.check_items ?? []).filter((i) => i.status !== 'skipped').length };
    },
    async findActiveOrder(requestId) {
      const r = await admin.from('orders').select(ORDER_COLS).eq('request_id', requestId).in('status', ACTIVE_ORDER).limit(1);
      if (r.error) throw new Error('db_error');
      return ((r.data ?? [])[0] as OrderRow | undefined) ?? null;
    },
    async countOrdersSince(userId, sinceIso) {
      const r = await admin.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', sinceIso);
      if (r.error) throw new Error('db_error');
      return r.count ?? 0;
    },
    async insertOrder(row) {
      return must(await admin.from('orders').insert(row).select(ORDER_COLS).single()) as OrderRow;
    },
    async getOrderByProviderId(providerOrderId) {
      const r = await admin.from('orders').select(ORDER_COLS).eq('provider_order_id', providerOrderId).maybeSingle();
      if (r.error) throw new Error('db_error');
      return (r.data as OrderRow | null) ?? null;
    },
    async markOrderPaid(order, paymentKey, paidAtIso) {
      const a = await admin.from('orders').update({ status: 'paid', provider_payment_key: paymentKey, paid_at: paidAtIso }).eq('id', order.id).eq('status', 'created');
      if (a.error) throw new Error('db_error');
      const b = await admin.from('check_requests').update({ status: 'paid' }).eq('id', order.request_id).eq('status', 'submitted');
      if (b.error) throw new Error('db_error');
    },
    async markOrderFailed(orderId) {
      const r = await admin.from('orders').update({ status: 'failed' }).eq('id', orderId).eq('status', 'created');
      if (r.error) throw new Error('db_error');
    },
    async getRefundContext(itemId) {
      const r = await admin.from('check_items').select('id,request_id,status,level,result').eq('id', itemId).maybeSingle();
      if (r.error) throw new Error('db_error');
      const item = r.data as RefundContext['item'] | null;
      if (!item) return null;
      const o = await admin.from('orders').select(ORDER_COLS).eq('request_id', item.request_id).in('status', ACTIVE_ORDER).limit(1);
      if (o.error) throw new Error('db_error');
      const order = ((o.data ?? [])[0] as OrderRow | undefined) ?? null;
      let refunded = 0;
      let itemRefunded = false;
      if (order) {
        const f = await admin.from('refunds').select('item_id,amount_krw').eq('order_id', order.id);
        if (f.error) throw new Error('db_error');
        for (const x of (f.data ?? []) as { item_id: string | null; amount_krw: number }[]) {
          refunded += x.amount_krw;
          if (x.item_id === itemId) itemRefunded = true;
        }
      }
      return { item, order, refunded_krw: refunded, item_refunded: itemRefunded };
    },
    async insertRefund(row) {
      const r = await admin.from('refunds').insert(row);
      if (r.error) throw new Error('db_error');
    },
    async setOrderStatus(orderId, status) {
      const r = await admin.from('orders').update({ status }).eq('id', orderId);
      if (r.error) throw new Error('db_error');
    },
    async setRequestStatus(requestId, status) {
      const r = await admin.from('check_requests').update({ status }).eq('id', requestId);
      if (r.error) throw new Error('db_error');
    },
    async getUser(token) {
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return null;
      const u = data.user;
      return {
        id: u.id,
        email: u.email ? u.email.toLowerCase() : null,
        identities: identitiesOf(u.identities),
      };
    },
    async isTester(user) {
      if (user.email) {
        const r = await admin.from('testers').select('id').eq('email', user.email).limit(1);
        if (!r.error && (r.data ?? []).length) return true;
      }
      const subs = kakaoSubsOf(user.identities);
      if (subs.length) {
        const r = await admin.from('testers').select('id').in('kakao_sub', subs).limit(1);
        if (!r.error && (r.data ?? []).length) return true;
      }
      return false;
    },
    async isOperator(userId) {
      const r = await admin.from('operators').select('user_id').eq('user_id', userId).limit(1);
      return !r.error && (r.data ?? []).length > 0;
    },
    async countRequestsSince(userId, sinceIso) {
      const r = await admin.from('check_requests').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', sinceIso);
      if (r.error) throw new Error('db_error');
      return r.count ?? 0;
    },
    async findRequestByHash(userId, payloadHash, sinceIso) {
      const r = await admin
        .from('check_requests')
        .select('id,status')
        .eq('user_id', userId)
        .eq('payload_hash', payloadHash)
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false })
        .limit(1);
      if (r.error) throw new Error('db_error');
      return (r.data ?? [])[0] ?? null;
    },
    async insertConsent(row) {
      const d = must<{ id: string }>((await admin.from('consents').insert(row).select('id').single()) as { data: { id: string } | null; error: unknown });
      return d.id;
    },
    async insertRequest(row) {
      return must(await admin.from('check_requests').insert(row).select('id,status').single()) as { id: string; status: string };
    },
    async insertItems(rows) {
      const r = await admin.from('check_items').insert(rows);
      if (r.error) throw new Error('db_error');
    },
    async deleteRequest(id) {
      await admin.from('check_requests').delete().eq('id', id);
    },
    async deleteConsent(id) {
      await admin.from('consents').delete().eq('id', id);
    },
    async audit(actor, action, target) {
      await admin.from('audit_events').insert({ actor, action, target });
    },
    async getOpsItem(itemId) {
      const r = await admin
        .from('check_items')
        .select('id,request_id,complex_id,area_band,status,result,check_requests(status,payload,consent_id,consents(items))')
        .eq('id', itemId)
        .maybeSingle();
      if (r.error || !r.data) return null;
      const d = r.data as unknown as {
        id: string;
        request_id: string;
        complex_id: string;
        area_band: string | null;
        status: string;
        result: { refunded?: unknown } | null;
        check_requests: { status: string; payload: { script_hash?: Record<string, string>; script_version?: string }; consents: { items: string[] } | null } | null;
      };
      const req = d.check_requests;
      const o = await admin.from('orders').select('status').eq('request_id', d.request_id).in('status', ACTIVE_ORDER).limit(1);
      if (o.error) throw new Error('db_error');
      return {
        order_status: ((o.data ?? [])[0] as { status: string } | undefined)?.status ?? null,
        script_version: typeof req?.payload?.script_version === 'string' ? req.payload.script_version : null,
        refunded: d.result?.refunded === true,
        id: d.id,
        request_id: d.request_id,
        complex_id: d.complex_id,
        area_band: d.area_band,
        status: d.status,
        request_status: req?.status ?? 'unknown',
        approved_script_hash: req?.payload?.script_hash?.[d.complex_id] ?? null,
        consents: Array.isArray(req?.consents?.items) ? req!.consents!.items : [],
      };
    },
    async requestItemStatuses(requestId) {
      const r = await admin.from('check_items').select('status').eq('request_id', requestId);
      if (r.error) throw new Error('db_error');
      return (r.data ?? []).map((x) => (x as { status: string }).status);
    },
    async insertFeedback(row) {
      const r = await admin.from('feedback').insert(row);
      if (r.error) throw new Error('db_error');
    },
    async countFeedbackSince(userId, sinceIso) {
      const r = await admin.from('feedback').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', sinceIso);
      if (r.error) throw new Error('db_error');
      return r.count ?? 0;
    },
    async listFeedback(limit) {
      // 사용자 id는 돌려주지 않는다(운영 화면에 필요 없음)
      const r = await admin.from('feedback').select('id,route,kind,body,created_at').order('created_at', { ascending: false }).limit(limit);
      if (r.error) throw new Error('db_error');
      return (r.data ?? []) as FeedbackRow[];
    },
    async insertTestEvent(row) {
      const r = await admin.from('test_events').insert(row);
      if (r.error) throw new Error('db_error');
    },
    async countTestEventsSince(userId, sinceIso) {
      const r = await admin.from('test_events').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('at', sinceIso);
      if (r.error) throw new Error('db_error');
      return r.count ?? 0;
    },
    async countAuditSince(actor, action, sinceIso) {
      const r = await admin.from('audit_events').select('id', { count: 'exact', head: true }).eq('actor', actor).eq('action', action).gte('at', sinceIso);
      if (r.error) throw new Error('db_error');
      return r.count ?? 0;
    },
    async claimInvite(codeHash, userId, nowIso) {
      const r = await admin.from('invites').update({ used_by: userId, used_at: nowIso }).eq('code_hash', codeHash).is('used_at', null).gt('expires_at', nowIso).select('code_hash');
      if (r.error) throw new Error('db_error');
      return (r.data ?? []).length === 1;
    },
    async releaseInvite(codeHash, userId) {
      await admin.from('invites').update({ used_by: null, used_at: null }).eq('code_hash', codeHash).eq('used_by', userId);
    },
    async addTesterFromInvite(row) {
      const r = await admin.from('testers').insert(row);
      if (r.error) throw new Error('db_error');
    },
    async getBroker(id) {
      const r = await admin.from('brokers').select('id,office_name,phone,opted_out,is_test').eq('id', id).maybeSingle();
      return r.error ? null : ((r.data as BrokerRow | null) ?? null);
    },
    async listTestBrokers() {
      const r = await admin.from('brokers').select('id,office_name,phone,opted_out,is_test').eq('is_test', true).order('office_name');
      return r.error ? [] : ((r.data ?? []) as BrokerRow[]);
    },
    async brokerCallTimes(brokerId) {
      const since = new Date(Date.now() - 8 * 86_400_000).toISOString();
      const r = await admin.from('call_logs').select('placed_at').eq('broker_id', brokerId).gte('placed_at', since);
      if (r.error) throw new Error('db_error');
      return (r.data ?? []).map((x) => (x as { placed_at: string }).placed_at);
    },
    async itemCallLogs(itemId) {
      const r = await admin.from('call_logs').select('broker_id,outcome,result,placed_at').eq('item_id', itemId).order('placed_at');
      if (r.error) throw new Error('db_error');
      return (r.data ?? []) as { broker_id: string; outcome: string; result: unknown; placed_at: string }[];
    },
    async insertCallLog(row) {
      const r = await admin.from('call_logs').insert(row);
      if (r.error) throw new Error('db_error');
    },
    async updateItem(id, patch) {
      const r = await admin.from('check_items').update(patch).eq('id', id);
      if (r.error) throw new Error('db_error');
    },
  };
}
