/** A08-4 운영 콘솔 API: 운영자 아님 404, 막힘이 있으면 저장 거부, 저장 뒤 level 갱신, 대표자명·전화번호 없는 응답. 저장소는 메모리 가짜. */
import { beforeEach, describe, expect, it } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { emptyResult, seoulIso } from '../../src/engine/calls/resultSchema';
import { addUser, fakeDeps, fakeState, req, type FakeState } from './fakeDb';

const H = 'a'.repeat(64);
const WEEKDAY = new Date('2026-12-02T05:00:00Z'); // 서울 수요일 14:00
let s: FakeState;
let itemId: string;

beforeEach(async () => {
  s = fakeState();
  addUser(s, 'op', 'op1', { operator: true });
  addUser(s, 'user', 'u1', { tester: true });
  s.consents.push({ id: 'c1', user_id: 'u1', text_version: 'v', text_hash: 'h', items: ['server_store', 'call_proxy'] });
  // A11b: 결제된 요청(주문 paid) + 승인된 대본 버전
  s.requests.push({ id: 'r1', user_id: 'u1', payload: { script_hash: { 'kapt:A1': H }, script_version: 'check-script-v1' }, payload_hash: 'p', consent_id: 'c1', script_hash: 's', is_test: true, status: 'paid', created_at: WEEKDAY.toISOString() });
  s.orders.push({ id: 'o1', request_id: 'r1', user_id: 'u1', provider_order_id: 'pb_1', amount_krw: 4900, status: 'paid', provider: 'fake', provider_payment_key: 'fake_k', created_at: WEEKDAY.toISOString(), paid_at: WEEKDAY.toISOString(), is_test: true });
  s.items.push({ id: 'i1', request_id: 'r1', complex_id: 'kapt:A1', area_band: '30', status: 'queued', level: null, result: null });
  itemId = 'i1';
  s.brokers.push(
    { id: 'b1', office_name: '[테스트] 사무소 1', phone: '010-0000-0001', opted_out: false, is_test: true },
    { id: 'b2', office_name: '[테스트] 사무소 2', phone: '010-0000-0002', opted_out: false, is_test: true },
    { id: 'real', office_name: '진짜 사무소', phone: '02-555-0000', opted_out: false, is_test: false },
  );
});

const answered = (over: Record<string, unknown> = {}) => ({
  ...emptyResult({ area_band: '30', called_at: seoulIso(WEEKDAY) }),
  outcome: 'answered',
  listing_exists: 'yes',
  listing_count_band: '1',
  asking_min: 2_000_000_000,
  asking_max: 2_100_000_000,
  asking_readback_ok: true,
  duration_sec: 60,
  ...over,
});
const post = (body: unknown, token = 'op', now = WEEKDAY) => handleServerRoute(req('/api/ops/call-result', { token, body }), 'ops-call-result', fakeDeps(s, { now: () => now }));

describe('POST /api/ops/call-result', () => {
  it('운영자가 아니면 404(있는지도 알리지 않음)', async () => {
    const r = await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered() }, 'user');
    expect(r.status).toBe(404);
    expect(s.callLogs).toHaveLength(0);
  });
  it('저장 뒤 통화 기록·항목 상태·level 갱신, 감사 기록(id만)', async () => {
    const r = await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered() });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ item_status: 'calling', level: 'L1', request_status: 'in_progress' });
    expect(s.callLogs).toHaveLength(1);
    expect(s.items[0]!.level).toBe('L1');
    expect(s.audits).toEqual([{ actor: 'op1', action: 'ops.call-result', target: 'i1' }]);
    const r2 = await post({ item_id: itemId, broker_id: 'b2', script_hash: H, result: answered() });
    expect((await r2.json()).item_status).toBe('done');
  });
  it('막힘 — 대본 해시가 승인한 것과 다르면 409 BLOCKED', async () => {
    const r = await post({ item_id: itemId, broker_id: 'b1', script_hash: 'b'.repeat(64), result: answered() });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'BLOCKED', blocks: ['SCRIPT_HASH_MISMATCH'] });
    expect(s.callLogs).toHaveLength(0);
  });
  it('막힘 — 영업시간 밖·공휴일이면 거부', async () => {
    const night = new Date('2026-12-02T13:00:00Z'); // 서울 22:00
    expect((await (await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered({ called_at: seoulIso(night) }) }, 'op', night)).json()).blocks).toContain('OUTSIDE_HOURS');
    const xmas = new Date('2026-12-25T05:00:00Z');
    expect((await (await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered({ called_at: seoulIso(xmas) }) }, 'op', xmas)).json()).blocks).toContain('HOLIDAY');
  });
  it('막힘 — 수신 거부 사무소, 하루 상한', async () => {
    s.brokers[0]!.opted_out = true;
    expect((await (await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered() })).json()).blocks).toContain('BROKER_OPTED_OUT');
    s.brokers[0]!.opted_out = false;
    s.callLogs.push({ item_id: 'other', broker_id: 'b1', operator_id: 'op1', outcome: 'no_answer', result: {}, script_hash: H, placed_at: WEEKDAY.toISOString() });
    expect((await (await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered() })).json()).blocks).toContain('BROKER_DAILY_CAP');
  });
  it('테스트 사무소가 아니면 400, 없는 항목 404', async () => {
    expect((await post({ item_id: itemId, broker_id: 'real', script_hash: H, result: answered() })).status).toBe(400);
    expect((await post({ item_id: 'nope', broker_id: 'b1', script_hash: H, result: answered() })).status).toBe(404);
  });
  it('resultSchema 틀림 → 400 BAD_RESULT + 칸 경로만', async () => {
    const r = await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered({ asking_readback_ok: false }) });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toBe('BAD_RESULT');
  });
  it('항목 결과(result)는 사용자 공개용 칸만 — 설명 notes 없음', async () => {
    await post({ item_id: itemId, broker_id: 'b1', script_hash: H, result: answered() });
    const keys = Object.keys(s.items[0]!.result as object).sort();
    expect(keys).not.toContain('notes');
    expect(keys).toContain('level');
  });
});

describe('GET /api/ops/brokers', () => {
  it('운영자만, 테스트 사무소만, 대표자명 칸 없음', async () => {
    expect((await handleServerRoute(req('/api/ops/brokers', { token: 'user' }), 'ops-brokers', fakeDeps(s))).status).toBe(404);
    const r = await handleServerRoute(req('/api/ops/brokers', { token: 'op' }), 'ops-brokers', fakeDeps(s));
    const j = (await r.json()) as { brokers: Record<string, unknown>[] };
    expect(j.brokers.map((b) => b.id)).toEqual(['b1', 'b2']);
    for (const b of j.brokers) expect(Object.keys(b).sort()).toEqual(['counts', 'id', 'office_name', 'opted_out', 'phone']);
    expect(JSON.stringify(j)).not.toMatch(/rep_name|대표/);
  });
});
