/**
 * A08 서버 저장소 포트. 처리 함수(handlers/*)는 이 인터페이스만 쓴다 — 시험은 메모리 가짜(tests/a08/fakeDb.ts), 운영은 Supabase(비밀 키) 구현.
 * 읽고 쓰는 칸은 0001_core 표 그대로. 대표자명 칸은 없다(D7). 예산 원값·연락처 값은 다루지 않는다(payload는 허용 목록 통과 값).
 */
import type { SupabaseClient } from '@supabase/supabase-js';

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

export interface ServerDb {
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
}

const must = <T>(r: { data: T | null; error: unknown }): T => {
  if (r.error || r.data === null) throw new Error('db_error');
  return r.data;
};

/** 운영 구현(비밀 키 클라이언트). 오류 글은 밖으로 내보내지 않고 'db_error'만 던진다. */
export function supabaseDb(admin: SupabaseClient): ServerDb {
  return {
    async getUser(token) {
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return null;
      const u = data.user;
      return {
        id: u.id,
        email: u.email ? u.email.toLowerCase() : null,
        identities: (u.identities ?? []).map((i) => ({ provider: i.provider, sub: String((i.identity_data as Record<string, unknown> | undefined)?.sub ?? i.id) })),
      };
    },
    async isTester(user) {
      if (user.email) {
        const r = await admin.from('testers').select('id').eq('email', user.email).limit(1);
        if (!r.error && (r.data ?? []).length) return true;
      }
      const subs = user.identities.filter((i) => i.provider === 'kakao').map((i) => i.sub);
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
        .select('id,request_id,complex_id,area_band,status,check_requests(status,payload,consent_id,consents(items))')
        .eq('id', itemId)
        .maybeSingle();
      if (r.error || !r.data) return null;
      const d = r.data as unknown as {
        id: string;
        request_id: string;
        complex_id: string;
        area_band: string | null;
        status: string;
        check_requests: { status: string; payload: { script_hash?: Record<string, string> }; consents: { items: string[] } | null } | null;
      };
      const req = d.check_requests;
      return {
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
