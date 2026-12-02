/**
 * A13-1 검사 전용 가짜 세션 공급자(개발·화면 검사 빌드만 — src/lib/supabase/client.ts getSupabase가 동적 import).
 * 한 곳에서 두 가지를 바꾼다: ① Supabase 클라이언트(세션·표 읽기 — RLS처럼 자기 행만, 운영자는 전부) ② 같은 출처 `/api/*` 호출(fetch).
 * 화면 컴포넌트는 고치지 않는다. 자료는 src/features/review/fixtures(가짜 이메일·전화·금액). 네트워크로 나가지 않는다.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { demoState, REVIEW_BROKERS, REVIEW_FIXTURE_SET_KEY, REVIEW_PAY_SLOW_KEY, REVIEW_PROVIDER_KEY, REVIEW_REQUEST_IDS, REVIEW_USERS, type FixtureState, type ReviewRole } from '../review/fixtures';

type Row = Record<string, unknown>;
type Filter = { op: 'eq' | 'in'; col: string; val: unknown };

/** 순수: select 글 → 칸 목록 + 끼워 넣을 표(`check_items(...)`) */
export function parseSelect(cols: string): { cols: string[]; embed: { table: string; cols: string[] } | null } {
  const m = /([a-z_]+)\(([^)]*)\)/.exec(cols);
  const rest = (m ? cols.replace(m[0], '') : cols)
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
  return { cols: rest, embed: m ? { table: m[1]!, cols: m[2]!.split(',').map((c) => c.trim()) } : null };
}

const pick = (r: Row, cols: string[]) => (cols.includes('*') ? { ...r } : Object.fromEntries(cols.filter((c) => c in r).map((c) => [c, r[c]])));

/** 공개 키로 읽을 수 있는 orders 칸(0002 열 권한과 같음 — 결제 키 없음) */
const ORDER_READ_COLS = ['id', 'request_id', 'amount_krw', 'status', 'provider', 'is_test', 'paid_at', 'created_at'];

export function fakeQuery(state: FixtureState, role: ReviewRole, table: string) {
  const user = REVIEW_USERS[role];
  const filters: Filter[] = [];
  let sel = parseSelect('*');
  let order: { col: string; asc: boolean } | null = null;
  let limit = Infinity;
  const visible = (): Row[] => {
    const own = (rid: unknown) => role === 'operator' || state.check_requests.some((r) => r.id === rid && r.user_id === user.id);
    if (table === 'check_requests') return state.check_requests.filter((r) => role === 'operator' || r.user_id === user.id) as unknown as Row[];
    if (table === 'check_items') return state.check_items.filter((i) => own(i.request_id)) as unknown as Row[];
    if (table === 'orders') return state.orders.filter((o) => state.check_requests.some((r) => r.id === o.request_id && r.user_id === user.id)).map((o) => pick(o as unknown as Row, ORDER_READ_COLS));
    return [];
  };
  const run = (): Row[] => {
    let rows = visible().filter((r) => filters.every((f) => (f.op === 'eq' ? r[f.col] === f.val : (f.val as unknown[]).includes(r[f.col]))));
    if (order) {
      const { col, asc } = order;
      rows = [...rows].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : String(a[col]) > String(b[col]) ? 1 : 0) * (asc ? 1 : -1));
    }
    rows = rows.slice(0, limit);
    return rows.map((r) => {
      const out = pick(r, sel.cols);
      if (sel.embed?.table === 'check_items') out.check_items = state.check_items.filter((i) => i.request_id === r.id).map((i) => pick(i as unknown as Row, sel.embed!.cols));
      return out;
    });
  };
  const q = {
    select(cols: string) {
      sel = parseSelect(cols);
      return q;
    },
    eq(col: string, val: unknown) {
      filters.push({ op: 'eq', col, val });
      return q;
    },
    in(col: string, val: unknown[]) {
      filters.push({ op: 'in', col, val });
      return q;
    },
    order(col: string, o?: { ascending?: boolean }) {
      order = { col, asc: o?.ascending !== false };
      return q;
    },
    limit(n: number) {
      limit = n;
      return q;
    },
    maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
    single: async () => {
      const r = run()[0];
      return r ? { data: r, error: null } : { data: null, error: { code: 'PGRST116' } };
    },
    then<T>(resolve: (v: { data: Row[]; error: null }) => T, reject?: (e: unknown) => T) {
      return Promise.resolve({ data: run(), error: null as null }).then(resolve, reject);
    },
  };
  return q;
}

const jsonRes = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** 순수에 가까움: 가짜 `/api/*` 응답(받은 본문 값은 되돌려주지 않음) */
export async function fakeApi(state: FixtureState, role: ReviewRole, path: string, method: string, body: unknown, provider: string): Promise<Response> {
  const u = REVIEW_USERS[role];
  const p = path.replace(/\?.*$/, '');
  const b = (body ?? {}) as Record<string, unknown>;
  switch (p) {
    case '/api/health':
      return jsonRes(200, { ok: true, serverEnabled: true, provider, bundleVersion: 'review', build: 'local' });
    case '/api/me':
      return jsonRes(200, { isTester: u.isTester, isOperator: u.isOperator });
    case '/api/check/create': {
      // DS7: 만든 요청을 가짜 자료에 더함(그다음 결제 화면이 같은 id로 주문을 만들 수 있게) — 단지 id만, 값은 되돌려주지 않음
      const p = (b.payload ?? {}) as { cx_ids?: unknown; area_band?: Record<string, string | null> };
      const ids = Array.isArray(p.cx_ids) ? p.cx_ids.filter((x): x is string => typeof x === 'string').slice(0, 5) : [];
      if (!state.check_requests.some((r) => r.id === 'rv-req-new')) {
        state.check_requests.unshift({ id: 'rv-req-new', user_id: u.id, status: 'submitted', created_at: new Date().toISOString(), payload: p as never, is_test: true });
        ids.forEach((cx, i) =>
          state.check_items.push({ id: `rv-req-new-i${i + 1}`, request_id: 'rv-req-new', complex_id: cx, area_band: p.area_band?.[cx] ?? null, status: 'queued', level: null, result: null, updated_at: new Date().toISOString() }),
        );
      }
      return jsonRes(201, { id: 'rv-req-new', status: 'submitted' });
    }
    case '/api/pay/create-order': {
      const r = state.check_requests.find((x) => x.id === b.request_id);
      if (!r) return jsonRes(404, { error: 'NOT_FOUND' });
      return jsonRes(201, { orderId: `pb_${'0'.repeat(32)}`, amount: 4900, provider, orderName: '확인 요청(테스트)' });
    }
    case '/api/pay/confirm': {
      // DS7 화면 검사: 결제 진행 중 화면을 잡으려고 답을 늦춤(localStorage propedia-review-pay-slow = '1' — 검사 전용)
      if (readFlag(REVIEW_PAY_SLOW_KEY)) return new Promise<Response>(() => {});
      const r = state.check_requests.find((x) => state.orders.every((o) => o.request_id !== x.id) && x.status === 'submitted');
      if (r) r.status = 'paid';
      return jsonRes(200, { ok: true, status: 'paid' });
    }
    case '/api/feedback':
    case '/api/test-event':
      return method === 'POST' ? jsonRes(201, { ok: true }) : jsonRes(405, { error: 'METHOD_NOT_ALLOWED' });
    case '/api/invite/redeem':
      // 검사 화면: 테스터면 이미 테스터(409), 그 밖은 코드 모양만 보고 성공
      if (u.isTester) return jsonRes(409, { error: 'ALREADY_TESTER' });
      return /^[A-Z2-9]{5}-?[A-Z2-9]{5}$/i.test(String(b.code ?? '')) ? jsonRes(201, { ok: true }) : jsonRes(400, { error: 'INVALID_CODE' });
  }
  if (!u.isOperator && p.startsWith('/api/ops/')) return jsonRes(404, { error: 'NOT_FOUND' });
  switch (p) {
    case '/api/ops/brokers':
      return jsonRes(200, { brokers: REVIEW_BROKERS.map((x) => ({ ...x, counts: { today: 0, week: 0 } })) });
    case '/api/ops/call-result':
      return jsonRes(200, { item_status: 'calling', level: 'L1', request_status: 'in_progress' });
    case '/api/ops/refund':
      return jsonRes(200, { ok: true, order_status: 'partial_refund', amount: 4900 });
    case '/api/ops/feedback':
      return jsonRes(200, {
        feedback: [
          { id: 'rv-fb-1', route: '/list', kind: 'confusing', body: '[검사] 정렬 기준이 헷갈려요.', created_at: new Date(Date.now() - 3600_000).toISOString() },
          { id: 'rv-fb-2', route: '/complex/kapt-A13583507', kind: 'liked', body: '[검사] 확인 불가 표시가 좋아요.', created_at: new Date(Date.now() - 7200_000).toISOString() },
        ],
      });
  }
  return jsonRes(404, { error: 'NOT_FOUND' });
}

const readFlag = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

/** DS7 화면 검사: 요청 0건('empty') · 2건('two' — 접수 + 결과) 고르기(없으면 4건 그대로) */
export function pickFixtureSet(st: FixtureState, set: string | null): FixtureState {
  if (set === 'empty') return { check_requests: [], check_items: [], orders: [] };
  if (set === 'two') {
    const keep = new Set([REVIEW_REQUEST_IDS.submitted, REVIEW_REQUEST_IDS.done]);
    return {
      check_requests: st.check_requests.filter((r) => keep.has(r.id as never)),
      check_items: st.check_items.filter((i) => keep.has(i.request_id as never)),
      orders: st.orders.filter((o) => keep.has(o.request_id as never)),
    };
  }
  return st;
}

function readProvider(): string {
  try {
    const v = localStorage.getItem(REVIEW_PROVIDER_KEY);
    return v === 'toss' || v === 'blocked' ? v : 'fake';
  } catch {
    return 'fake';
  }
}

/** 가짜 클라이언트 + `/api/*` fetch 바꿔 끼우기(세션당 한 번) */
export async function startDevSession(role: ReviewRole): Promise<SupabaseClient> {
  const user = REVIEW_USERS[role];
  const state = pickFixtureSet(await demoState(REVIEW_USERS.tester.id, new Date()), readFlag(REVIEW_FIXTURE_SET_KEY));
  const realFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const path = url.startsWith('/') ? url : (() => {
      try {
        const x = new URL(url);
        return x.origin === location.origin ? x.pathname + x.search : null;
      } catch {
        return null;
      }
    })();
    if (path && path.startsWith('/api/') && !path.startsWith('/api/map-config') && !path.startsWith('/api/wms') && !path.startsWith('/api/parcel-at') && !path.startsWith('/api/mcp') && !path.startsWith('/api/connect')) {
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
      return fakeApi(state, role, path, init?.method ?? 'GET', body, readProvider());
    }
    return realFetch(input, init);
  }) as typeof fetch;

  let session: Record<string, unknown> | null = {
    access_token: `review-token-${role}`,
    token_type: 'bearer',
    user: { id: user.id, email: user.email, user_metadata: { nickname: user.nickname }, app_metadata: { provider: 'kakao' }, identities: [] },
  };
  const listeners = new Set<(e: string, s: unknown) => void>();
  const client = {
    auth: {
      initialize: async () => ({ error: null }),
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        listeners.add(cb);
        return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
      },
      signOut: async () => {
        session = null;
        try {
          localStorage.removeItem('propedia-review-session');
        } catch {
          /* 저장소 없음 */
        }
        for (const l of listeners) l('SIGNED_OUT', null);
        return { error: null };
      },
      signInWithOtp: async () => ({ data: {}, error: null }),
      signInWithOAuth: async () => ({ data: {}, error: null }),
    },
    from: (table: string) => fakeQuery(state, role, table),
  };
  return client as unknown as SupabaseClient;
}
