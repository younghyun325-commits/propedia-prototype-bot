/** A13-3 토스 결제위젯(테스트 키만): 순수 규칙 · 위젯 화면(가짜 SDK) · 성공/실패 화면(쿼리 즉시 지움) · 서버 클라이언트 키 거름 · 로그. 네트워크 없음. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { preloadAllScreens } from '../../src/lazyScreens';
import { __setSupabaseForTest } from '../../src/lib/supabase/client';
import { __setTossLoaderForTest, type TossWidgets } from '../../src/features/pay/tossSdk';
import { customerKeyOf, failParams, isTestClientKey, PAY_RID_KEY, successParams } from '../../src/features/pay/tossModel';
import { handleServerRoute } from '../../src/server/entry';
import { depsFromEnv } from '../../src/server/entry';
import { addUser, fakeDeps, fakeState, req } from '../a08/fakeDb';

const USER = '9a9a9a9a-0000-4000-8000-000000000009';
const RID = '7b7b7b7b-0000-4000-8000-000000000007';
const ORDER = 'pb_' + 'A'.repeat(32);
const PKEY = 'tgen_SECRETPAYMENTKEY123';

const client = () => ({
  auth: {
    getSession: async () => ({ data: { session: { access_token: 'tok', user: { id: USER } } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
});

let calls: { url: string; body: unknown }[] = [];
const stubFetch = (order: Record<string, unknown>) =>
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ url, body });
    if (url === '/api/pay/create-order') return new Response(JSON.stringify(order), { status: 201 });
    if (url === '/api/pay/confirm') return new Response(JSON.stringify({ ok: true, status: 'paid', request_id: RID }), { status: 200 });
    return new Response('{}', { status: 404 });
  });

const open = async (path: string) => {
  await preloadAllScreens();
  const r = createMemoryRouter(buildRoutes(false), { initialEntries: [path] });
  render(<RouterProvider router={r} />);
  return r;
};

beforeEach(() => {
  calls = [];
  __setSupabaseForTest(client() as never);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  __setSupabaseForTest(undefined);
  __setTossLoaderForTest(null);
  sessionStorage.clear();
});

describe('순수 규칙', () => {
  it('customerKey: cu_ + SHA-256 앞 32자(원래 id 없음, 22~255자·허용 문자)', async () => {
    const k = await customerKeyOf(USER);
    expect(k).toMatch(/^cu_[0-9a-f]{32}$/);
    expect(k).not.toContain(USER.slice(0, 8));
    expect(await customerKeyOf(USER)).toBe(k);
  });
  it('test_ 키만', () => {
    expect(isTestClientKey('test_gck_x')).toBe(true);
    for (const k of ['live_gck_x', '', undefined, null, 'gck_test_x']) expect(isTestClientKey(k)).toBe(false);
  });
  it('성공·실패 쿼리 읽기(모양 검사, 코드 정리)', () => {
    expect(successParams(`?paymentType=NORMAL&orderId=${ORDER}&paymentKey=${PKEY}&amount=4900`)).toEqual({ orderId: ORDER, paymentKey: PKEY, amount: 4900 });
    expect(successParams('?orderId=x&paymentKey=y&amount=-1')).toBeNull();
    expect(failParams('?code=PAY_PROCESS_CANCELED&message=%EC%B7%A8%EC%86%8C%3Cb%3E')).toEqual({ code: 'PAY_PROCESS_CANCELED', message: '취소b' });
    expect(failParams('?code=<script>').code).toBe('UNKNOWN');
  });
});

// DS8(D511): 옛 결제 화면(src/features/pay/PayPage·PayResultPage)을 지워 새 결제 화면(src/app/v2/req/PayV2 — 같은 서버 API·같은 SDK 로더)을 본다
describe('/pay/:requestId 위젯(가짜 SDK)', () => {
  beforeEach(() => vi.stubEnv('VITE_SERVER_ENABLED', 'true'));
  afterEach(() => vi.unstubAllEnvs());
  it('test_ 키: 금액 = 서버 값, 위젯 2개 그림, requestPayment 인자(주문 id·이름·성공/실패 주소), customerKey는 해시', async () => {
    stubFetch({ orderId: ORDER, amount: 9800, orderName: '확인 요청 2건', provider: 'toss', clientKey: 'test_gck_abc' });
    const seen: Record<string, unknown> = {};
    const w: TossWidgets = {
      setAmount: async (a) => void (seen.amount = a),
      renderPaymentMethods: async (o) => void (seen.methods = o),
      renderAgreement: async (o) => void (seen.agreement = o),
      requestPayment: async (o) => void (seen.request = o),
    };
    __setTossLoaderForTest(async (ck) => {
      seen.clientKey = ck;
      return { widgets: (o) => ((seen.customer = o), w) };
    });
    await open(`/pay/${RID}`);
    await waitFor(() => expect(screen.getByTestId('v2p-page').getAttribute('data-state')).toBe('ready'));
    expect(calls[0]).toEqual({ url: '/api/pay/create-order', body: { request_id: RID } });
    expect(seen.clientKey).toBe('test_gck_abc');
    expect(seen.amount).toEqual({ currency: 'KRW', value: 9800 });
    expect(seen.methods).toMatchObject({ selector: '#pay-methods' });
    expect(seen.agreement).toMatchObject({ selector: '#pay-agreement' });
    expect((seen.customer as { customerKey: string }).customerKey).toBe(await customerKeyOf(USER));
    expect(screen.getByTestId('v2p-test-badge').textContent).toContain('테스트 결제');
    fireEvent.click(screen.getByTestId('v2p-pay'));
    await waitFor(() => expect(seen.request).toBeTruthy());
    const r = seen.request as { orderId: string; orderName: string; successUrl: string; failUrl: string };
    expect(r.orderId).toBe(ORDER);
    expect(r.orderName).toBe('확인 요청 2건');
    expect(new URL(r.successUrl).pathname).toBe('/pay/success');
    expect(new URL(r.failUrl).pathname).toBe('/pay/fail');
    expect(JSON.stringify(r)).not.toContain(USER);
    expect(sessionStorage.getItem(PAY_RID_KEY)).toBe(RID);
  });
  it('test_가 아닌 키(live_ 등)·키 없음이면 위젯을 띄우지 않고 "결제 준비 중"(SDK 안 부름)', async () => {
    for (const clientKey of ['live_gck_abc', undefined]) {
      stubFetch({ orderId: ORDER, amount: 4900, orderName: '확인 요청 1건', provider: 'toss', ...(clientKey ? { clientKey } : {}) });
      let loaded = 0;
      __setTossLoaderForTest(async () => {
        loaded += 1;
        throw new Error('부르면 안 됨');
      });
      await open(`/pay/${RID}`);
      await waitFor(() => expect(screen.getByTestId('v2p-page').getAttribute('data-state')).toBe('not_ready'));
      expect(loaded).toBe(0);
      expect(screen.queryByTestId('pay-methods')).toBeNull();
      cleanup();
    }
  });
  it('공급자가 fake면 SDK를 부르지 않고 바로 결제할 수 있음(가짜 결제 — 새 화면은 그 자리에서 확인)', async () => {
    stubFetch({ orderId: ORDER, amount: 4900, orderName: '확인 요청 1건', provider: 'fake' });
    let loaded = 0;
    __setTossLoaderForTest(async () => {
      loaded += 1;
      throw new Error('부르면 안 됨');
    });
    await open(`/pay/${RID}`);
    await waitFor(() => expect(screen.getByTestId('v2p-page').getAttribute('data-state')).toBe('ready'));
    expect(loaded).toBe(0);
  });
});

describe('/pay/success · /pay/fail', () => {
  beforeEach(() => vi.stubEnv('VITE_SERVER_ENABLED', 'true'));
  afterEach(() => vi.unstubAllEnvs());
  it('성공: 쿼리를 바로 지우고 confirm(서버 대조), 결제 키는 화면에 없음', async () => {
    stubFetch({});
    const q = `?paymentType=NORMAL&orderId=${ORDER}&paymentKey=${PKEY}&amount=4900`;
    window.history.replaceState(null, '', `/pay/success${q}`);
    await open(`/pay/success${q}`);
    await waitFor(() => expect(window.location.search).toBe(''));
    await waitFor(() => expect(screen.getByTestId('v2p-page').getAttribute('data-state')).toBe('done'));
    expect(calls.find((c) => c.url === '/api/pay/confirm')!.body).toEqual({ orderId: ORDER, paymentKey: PKEY, amount: 4900 });
    expect(document.body.textContent).not.toContain(PKEY);
  });
  it('실패: 쉬운 말 이유·쿼리 지움(원문 코드는 화면에 없음)', async () => {
    sessionStorage.setItem(PAY_RID_KEY, RID);
    window.history.replaceState(null, '', '/pay/fail?code=PAY_PROCESS_CANCELED&message=x');
    await open('/pay/fail?code=PAY_PROCESS_CANCELED&message=x');
    await waitFor(() => expect(screen.getByTestId('v2p-fail')).toBeInTheDocument());
    expect(window.location.search).toBe('');
    expect(screen.getByTestId('v2p-reason').textContent).not.toMatch(/PAY_PROCESS_CANCELED/);
  });
});

describe('서버: 클라이언트 키 거름 · 로그', () => {
  it('test_ 키만 deps에 들어감(live_·빈 값은 null)', () => {
    expect(depsFromEnv({ TOSS_CLIENT_KEY: 'test_gck_x' }).tossClientKey).toBe('test_gck_x');
    expect(depsFromEnv({ TOSS_CLIENT_KEY: 'live_gck_x' }).tossClientKey).toBeNull();
    expect(depsFromEnv({}).tossClientKey).toBeNull();
  });
  it('create-order: toss 주문에만 clientKey, fake 주문에는 없음', async () => {
    const s = fakeState();
    addUser(s, 't1', 'u1', { tester: true });
    s.consents.push({ id: 'c1', user_id: 'u1', text_version: 'v', text_hash: 'h', items: ['server_store'] });
    s.requests.push({ id: RID, user_id: 'u1', payload: {}, payload_hash: 'p', consent_id: 'c1', script_hash: 's', is_test: true, status: 'submitted', created_at: new Date().toISOString() });
    s.items.push({ id: 'i1', request_id: RID, complex_id: 'kapt:A1', area_band: '30', status: 'queued', level: null, result: null });
    const tossish = { name: 'toss' as const, confirm: async () => ({ ok: true as const, paymentKey: PKEY }), cancel: async () => ({ ok: true as const }) };
    const r = await handleServerRoute(req('/api/pay/create-order', { token: 't1', body: { request_id: RID } }), 'pay-create-order', fakeDeps(s, { pay: () => tossish, tossClientKey: 'test_gck_x' }));
    expect((await r.json()).clientKey).toBe('test_gck_x');
    const s2 = fakeState();
    Object.assign(s2, { users: s.users, testers: s.testers, consents: s.consents, requests: s.requests.map((x) => ({ ...x })), items: s.items });
    const r2 = await handleServerRoute(req('/api/pay/create-order', { token: 't1', body: { request_id: RID } }), 'pay-create-order', fakeDeps(s2, { tossClientKey: 'test_gck_x' }));
    expect(await r2.json()).not.toHaveProperty('clientKey');
  });
  it('서버 로그(serverLog)에 결제 키·쿼리 글이 없음', async () => {
    const lines: string[] = [];
    for (const m of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void lines.push(a.map(String).join(' ')));
    const { serverLog } = await import('../../src/server/log');
    serverLog('pay.confirm', { paymentKey: PKEY, url: `/pay/success?paymentKey=${PKEY}&orderId=${ORDER}`, status: 200 });
    expect(lines.join('\n')).not.toContain(PKEY);
    vi.restoreAllMocks();
  });
});
