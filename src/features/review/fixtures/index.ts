/**
 * A13-1 검사 전용 가짜 자료(REVIEW_FIXTURE) — 개발 서버·화면 검사 빌드에서만 불러온다(src/features/auth/devSession.ts가 동적 import).
 * 운영 빌드에는 들어가지 않는다(check:dist가 'REVIEW_FIXTURE'·'propedia-review-session'을 막음).
 * 사용자 2명(테스터·운영자), 요청 4건(submitted · paid 진행 중 · done L1~L3 · 일부 환불). 금액·연락처는 명백한 가짜.
 * 항목 결과는 서버와 같은 엔진(verifyItem)으로 만든다 — 화면이 서버 자료와 같은 모양을 읽는다.
 * A13-2b `seed:demo`도 같은 함수(demoRequestRows)로 DB에 넣는다.
 */
import { verifyItem, type VerifyCall } from '../../../engine/verification/level';
import { emptyResult, seoulIso } from '../../../engine/calls/resultSchema';
import { CHECK_TEXTS } from '../../../engine/check/questions';
import { defaultToggles } from '../../../engine/check/toggles';
import { cxScriptHash } from '../../../shared/scriptHashInput';
import type { CheckPayload } from '../../../engine/check/payloadSchema';

export const REVIEW_FIXTURE = 'REVIEW_FIXTURE';
/** 화면 검사·개발 서버가 고르는 가짜 로그인(localStorage) — 'tester' | 'operator'(없으면 가짜 세션 꺼짐) */
export const REVIEW_SESSION_KEY = 'propedia-review-session';
/** 가짜 결제 공급자 이름(localStorage, 없으면 fake) — A13-3 `/api/health`의 provider */
export const REVIEW_PROVIDER_KEY = 'propedia-review-provider';
/** DS7 화면 검사: 요청 0건·2건 고르기(localStorage, 없으면 4건) */
export const REVIEW_FIXTURE_SET_KEY = 'propedia-review-fixture';
/** DS7 화면 검사: 가짜 결제 확인 답을 늦춰 진행 중 화면을 잡음(localStorage '1') */
export const REVIEW_PAY_SLOW_KEY = 'propedia-review-pay-slow';

export type ReviewRole = 'tester' | 'operator';

export const REVIEW_USERS: Record<ReviewRole, { id: string; email: string; nickname: string; isTester: boolean; isOperator: boolean }> = {
  tester: { id: '7e57e570-0000-4000-8000-000000000001', email: 'test+tester@example.invalid', nickname: '[검사] 테스터', isTester: true, isOperator: false },
  operator: { id: '7e57e570-0000-4000-8000-000000000002', email: 'test+ops@example.invalid', nickname: '[검사] 운영자', isTester: true, isOperator: true },
};

export const REVIEW_BROKERS = [
  { id: 'rv-broker-1', office_name: '[테스트] 사무소 1', phone: '010-0000-0001', opted_out: false, is_test: true },
  { id: 'rv-broker-2', office_name: '[테스트] 사무소 2', phone: '010-0000-0002', opted_out: false, is_test: true },
  { id: 'rv-broker-3', office_name: '[테스트] 사무소 3', phone: '010-0000-0003', opted_out: false, is_test: true },
];

/** 화면 검사 주소에 쓰는 요청 id(검사 설정 a13-auth와 같음) */
export const REVIEW_REQUEST_IDS = {
  submitted: 'rv-req-submitted',
  paid: 'rv-req-paid',
  done: 'rv-req-done',
  refund: 'rv-req-refund',
} as const;

/** 실제 단지 id(이름은 마스터에서 — 은마·강남자곡힐스테이트·골든카운티) */
const CX = { a: 'kapt:A13583507', b: 'kapt:A10027985', c: 'aptseq:11680-4795', d: 'OF-1168010100-69ae6031' } as const;

export interface FixtureItem {
  id: string;
  request_id: string;
  complex_id: string;
  area_band: string | null;
  status: 'queued' | 'calling' | 'done' | 'unreachable' | 'skipped';
  level: string | null;
  result: Record<string, unknown> | null;
  updated_at: string;
}
export interface FixtureRequest {
  id: string;
  user_id: string;
  status: 'submitted' | 'paid' | 'in_progress' | 'done' | 'refunded' | 'cancelled';
  created_at: string;
  payload: CheckPayload;
  is_test: true;
}
export interface FixtureOrder {
  id: string;
  request_id: string;
  amount_krw: number;
  status: 'created' | 'paid' | 'partial_refund' | 'refunded';
  provider: 'fake';
  is_test: true;
  paid_at: string | null;
  created_at: string;
}
export interface FixtureState {
  check_requests: FixtureRequest[];
  check_items: FixtureItem[];
  orders: FixtureOrder[];
}

const call = (reg: string, band: string, at: Date, over: Partial<VerifyCall> = {}): VerifyCall =>
  ({ ...emptyResult({ area_band: band as VerifyCall['area_band'], called_at: seoulIso(at) }), reg_no: reg, ...over }) as VerifyCall;
const yes = (reg: string, band: string, at: Date, minEok: number, maxEok: number, over: Partial<VerifyCall> = {}) =>
  call(reg, band, at, { outcome: 'answered', listing_exists: 'yes', listing_count_band: '1', asking_min: minEok * 1e8, asking_max: maxEok * 1e8, asking_readback_ok: true, duration_sec: 95, ...over });

/** 서버 opsCallResult publicVerify와 같은 칸(사용자 공개용) */
function publicResult(calls: VerifyCall[], now: Date): Record<string, unknown> {
  const { level, consistency, freshness, price_position, next_actions, refund, counts, median_asking, latest_answer_at } = verifyItem({ results: calls, estimate: null, now });
  return { level, consistency, freshness, price_position, next_actions, refund, counts, median_asking, latest_answer_at };
}

async function payloadFor(ids: string[], bands: (string | null)[]): Promise<CheckPayload> {
  const base = {
    cx_ids: ids,
    area_band: Object.fromEntries(ids.map((id, i) => [id, bands[i] ?? null])) as CheckPayload['area_band'],
    budget_band: '12',
    move_in_by: '2027-06',
    use: 'live' as const,
    homes_band: '0' as const,
    toggles: defaultToggles(),
    questions: ['listing_exists', 'asking_price'] as CheckPayload['questions'],
    script_version: CHECK_TEXTS.script.version,
  };
  const script_hash = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await cxScriptHash(base, id)] as const)));
  return { ...base, script_hash, contact: null };
}

/**
 * A13-2b `seed:demo`용 계획(순수에 가까움 — 시각만 받음): ① 제출 요청 1건 ② 가짜 결제 완료 + 운영자 결과가 든 완료 요청 1건(L1·L2·L3 각 1항목 + 무응답 환불 1항목).
 * 행 id는 DB가 만들고, 항목은 순서(index)로 가리킨다. 모든 요청 is_test = true.
 */
export async function demoSeedPlan(now: Date) {
  const st = await demoState('seed', now, { submitted: 's', paid: 'p', done: 'd', refund: 'r' });
  const sub = st.check_requests.find((r) => r.id === 's')!;
  const done = st.check_requests.find((r) => r.id === 'd')!;
  const gone = st.check_items.find((i) => i.request_id === 'r' && (i.result as { refunded?: boolean } | null)?.refunded)!;
  // 무응답 환불 항목은 네 번째 단지(오피스텔 — 강남역 우정에쉐르)로
  const doneItems = [...st.check_items.filter((i) => i.request_id === 'd'), { ...gone, request_id: 'd', complex_id: CX.d, area_band: 'O2' }];
  const ids = doneItems.map((i) => i.complex_id);
  const donePayload: CheckPayload = { ...done.payload, cx_ids: ids, area_band: Object.fromEntries(doneItems.map((i) => [i.complex_id, i.area_band])) as CheckPayload['area_band'], script_hash: {} };
  donePayload.script_hash = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await cxScriptHash(donePayload, id)] as const)));
  return {
    requests: [
      { key: 'submitted', status: 'submitted' as const, payload: sub.payload, items: st.check_items.filter((i) => i.request_id === 's').map(({ complex_id, area_band, status, level, result }) => ({ complex_id, area_band, status, level, result })), order: null },
      {
        key: 'done',
        status: 'done' as const,
        payload: donePayload,
        items: doneItems.map(({ complex_id, area_band, status, level, result }) => ({ complex_id, area_band, status, level, result })),
        order: { amount_krw: 4900 * doneItems.length, status: 'partial_refund' as const, refundItemIndex: doneItems.length - 1, refundKrw: 4900 },
      },
    ],
  };
}

/** 순수(시각만 받음): 요청 4건 상태. now 기준 몇 시간 전으로 시각을 만든다. */
export async function demoState(userId: string, now: Date, ids: { submitted: string; paid: string; done: string; refund: string } = REVIEW_REQUEST_IDS): Promise<FixtureState> {
  const h = (n: number) => new Date(now.getTime() - n * 3600_000);
  const iso = (d: Date) => d.toISOString();
  const req = async (id: string, status: FixtureRequest['status'], ago: number, cx: string[], bands: (string | null)[]): Promise<FixtureRequest> => ({
    id,
    user_id: userId,
    status,
    created_at: iso(h(ago)),
    payload: await payloadFor(cx, bands),
    is_test: true,
  });
  const item = (rid: string, n: number, complex_id: string, area_band: string | null, status: FixtureItem['status'], result: Record<string, unknown> | null, ago: number): FixtureItem => ({
    id: `${rid}-i${n}`,
    request_id: rid,
    complex_id,
    area_band,
    status,
    level: result ? String(result.level) : null,
    result,
    updated_at: iso(h(ago)),
  });
  const order = (rid: string, status: FixtureOrder['status'], ago: number): FixtureOrder => ({ id: `${rid}-o`, request_id: rid, amount_krw: 4900, status, provider: 'fake', is_test: true, paid_at: status === 'created' ? null : iso(h(ago)), created_at: iso(h(ago)) });

  const r1 = await req(ids.submitted, 'submitted', 2, [CX.a], ['30']);
  const r2 = await req(ids.paid, 'in_progress', 30, [CX.a, CX.b], ['30', '30']);
  const r3 = await req(ids.done, 'done', 60, [CX.a, CX.b, CX.c], ['30', '30', '20']);
  const r4 = await req(ids.refund, 'done', 50, [CX.a, CX.b, CX.c], ['30', '30', '20']);

  const L1 = publicResult([yes('rv-broker-1', '30', h(58), 31, 33), call('rv-broker-2', '30', h(57))], now);
  const L2 = publicResult([yes('rv-broker-1', '30', h(57), 21, 23), yes('rv-broker-2', '30', h(56), 21.5, 23.5)], now);
  const L3 = publicResult([yes('rv-broker-1', '20', h(56), 18, 19, { visit_slots: '토요일 오전' }), yes('rv-broker-3', '20', h(55), 18.2, 19.2)], now);
  const gone = { ...publicResult([call('rv-broker-1', '30', h(48)), call('rv-broker-2', '30', h(47)), call('rv-broker-3', '30', h(46))], now), refunded: true };

  return {
    check_requests: [r1, r2, r3, r4],
    check_items: [
      item(r1.id, 1, CX.a, '30', 'queued', null, 2),
      item(r2.id, 1, CX.a, '30', 'calling', publicResult([yes('rv-broker-1', '30', h(5), 31, 33)], now), 5),
      item(r2.id, 2, CX.b, '30', 'queued', null, 30),
      item(r3.id, 1, CX.a, '30', 'done', L1, 57),
      item(r3.id, 2, CX.b, '30', 'done', L2, 56),
      item(r3.id, 3, CX.c, '20', 'done', L3, 55),
      item(r4.id, 1, CX.a, '30', 'done', L2, 48),
      item(r4.id, 2, CX.b, '30', 'unreachable', gone, 46),
      // 무응답 — 아직 환불하지 않음(운영 콘솔 환불 확인 창 장면)
      item(r4.id, 3, CX.c, '20', 'unreachable', publicResult([call('rv-broker-1', '20', h(45)), call('rv-broker-3', '20', h(44))], now), 44),
    ],
    orders: [order(r2.id, 'paid', 29), order(r3.id, 'paid', 59), order(r4.id, 'partial_refund', 49)],
  };
}
