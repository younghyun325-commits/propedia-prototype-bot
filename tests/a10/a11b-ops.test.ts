/** A11b 운영 연결: 결제 판단은 주문 상태, 대본 승인 목록, 요청 완료, 운영 대기열·환불 버튼 규칙. 메모리 가짜 DB. */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { emptyResult, seoulIso } from '../../src/engine/calls/resultSchema';
import { APPROVED_SCRIPTS, isApprovedScript, requestScriptApproved, scriptTemplateHash } from '../../src/server/approvedScripts';
import { MANUAL_TOLERATED, requestDone } from '../../src/server/handlers/opsCallResult';
import { opsStatuses, refundable } from '../../src/features/auth/opsModel';
import { approvedScriptsText, APPROVED_SCRIPTS_OUT } from '../../scripts/server/bundle';
import { CHECK_TEXTS } from '../../src/engine/check/questions';
import { addUser, fakeDeps, fakeState, req, type FakeState } from '../a08/fakeDb';

const ROOT = path.join(__dirname, '..', '..');
const H = 'a'.repeat(64);
const NOW = new Date('2026-12-02T05:00:00Z');
let s: FakeState;

beforeEach(() => {
  s = fakeState();
  addUser(s, 'op', 'op1', { operator: true });
  s.consents.push({ id: 'c1', user_id: 'u1', text_version: 'v', text_hash: 'h', items: ['server_store', 'call_proxy'] });
  s.requests.push({ id: 'r1', user_id: 'u1', payload: { script_hash: { 'kapt:A1': H, 'kapt:A2': H }, script_version: CHECK_TEXTS.script.version }, payload_hash: 'p', consent_id: 'c1', script_hash: 's', is_test: true, status: 'submitted', created_at: NOW.toISOString() });
  s.items.push(
    { id: 'i1', request_id: 'r1', complex_id: 'kapt:A1', area_band: '30', status: 'queued', level: null, result: null },
    { id: 'i2', request_id: 'r1', complex_id: 'kapt:A2', area_band: '30', status: 'skipped', level: null, result: null },
  );
  s.brokers.push(
    { id: 'b1', office_name: '[테스트] 1', phone: '010-0000-0001', opted_out: false, is_test: true },
    { id: 'b2', office_name: '[테스트] 2', phone: '010-0000-0002', opted_out: false, is_test: true },
  );
});

const pay = () => {
  s.requests[0]!.status = 'paid';
  s.orders.push({ id: 'o1', request_id: 'r1', user_id: 'u1', provider_order_id: 'pb_1', amount_krw: 4900, status: 'paid', provider: 'fake', provider_payment_key: 'fake_k', created_at: NOW.toISOString(), paid_at: NOW.toISOString(), is_test: true });
};
const answered = () => ({
  ...emptyResult({ area_band: '30', called_at: seoulIso(NOW) }),
  outcome: 'answered',
  listing_exists: 'yes',
  listing_count_band: '1',
  asking_min: 2_000_000_000,
  asking_max: 2_100_000_000,
  asking_readback_ok: true,
  duration_sec: 60,
});
const post = (body: Record<string, unknown>, over = {}) => handleServerRoute(req('/api/ops/call-result', { token: 'op', body }), 'ops-call-result', fakeDeps(s, { now: () => NOW, ...over }));
const call = (broker: string, over = {}) => post({ item_id: 'i1', broker_id: broker, script_hash: H, result: answered() }, over);

describe('A11b-1 NOT_PAID 넘김 없앰', () => {
  it('넘길 수 있는 막힘은 CALLS_DISABLED 하나', () => expect(MANUAL_TOLERATED).toEqual(['CALLS_DISABLED']));
  it('미결제 요청은 저장 거부(NOT_PAID)', async () => {
    const r = await call('b1');
    expect(r.status).toBe(409);
    expect((await r.json()).blocks).toEqual(['NOT_PAID']);
    expect(s.callLogs).toHaveLength(0);
  });
  it('요청 상태만 paid이고 주문이 없으면 여전히 NOT_PAID(결제 판단은 주문)', async () => {
    s.requests[0]!.status = 'paid';
    expect((await (await call('b1')).json()).blocks).toEqual(['NOT_PAID']);
  });
  it('결제 뒤 저장 성공', async () => {
    pay();
    expect((await call('b1')).status).toBe(200);
  });
  it('환불된 항목은 저장 거부', async () => {
    pay();
    s.items[0]!.result = { refund: true, refunded: true };
    expect((await (await call('b1')).json()).error).toBe('ITEM_REFUNDED');
  });
});

describe('A11b-2 대본 승인 목록', () => {
  it('생성 파일 = 대본 yaml로 만든 글, 지금 틀 해시가 목록에 있음', async () => {
    expect(fs.readFileSync(path.join(ROOT, APPROVED_SCRIPTS_OUT), 'utf8')).toBe(approvedScriptsText(ROOT));
    expect(APPROVED_SCRIPTS).toEqual([{ version: CHECK_TEXTS.script.version, hash: await scriptTemplateHash() }]);
    expect(await requestScriptApproved(CHECK_TEXTS.script.version)).toBe(true);
  });
  it('변조된 해시·다른 버전 거부, 목록이 비면 거부', async () => {
    const h = await scriptTemplateHash();
    expect(isApprovedScript(CHECK_TEXTS.script.version, h.replace(/^./, (c) => (c === '0' ? '1' : '0')))).toBe(false);
    expect(isApprovedScript('check-script-v0', h)).toBe(false);
    expect(isApprovedScript(CHECK_TEXTS.script.version, h, [])).toBe(false);
    expect(await requestScriptApproved(CHECK_TEXTS.script.version, [])).toBe(false);
  });
  it('통화 기록: 목록이 비면 409 SCRIPT_MISMATCH, 승인 버전이 아니면 거부', async () => {
    pay();
    expect((await (await call('b1', { approvedScripts: [] })).json()).error).toBe('SCRIPT_MISMATCH');
    (s.requests[0]!.payload as { script_version: string }).script_version = 'check-script-v0';
    expect((await (await call('b1')).json()).error).toBe('SCRIPT_MISMATCH');
  });
  it('통화 기록: 단지 대본 해시가 승인한 것과 다르면 SCRIPT_HASH_MISMATCH', async () => {
    pay();
    const r = await post({ item_id: 'i1', broker_id: 'b1', script_hash: 'b'.repeat(64), result: answered() });
    expect((await r.json()).blocks).toEqual(['SCRIPT_HASH_MISMATCH']);
  });
});

describe('A11b-3 요청 완료·대기열', () => {
  it('모든 항목이 done·unreachable·skipped면 요청 done(그 전에는 in_progress)', async () => {
    pay();
    const r1 = await call('b1');
    expect((await r1.json()).request_status).toBe('in_progress');
    expect(s.requests[0]!.status).toBe('in_progress');
    const r2 = await call('b2');
    expect(await r2.json()).toMatchObject({ item_status: 'done', request_status: 'done' });
    expect(s.requests[0]!.status).toBe('done');
  });
  it('requestDone 규칙', () => {
    expect(requestDone(['done', 'unreachable', 'skipped'])).toBe(true);
    expect(requestDone(['done', 'calling'])).toBe(false);
    expect(requestDone([])).toBe(false);
  });
  it('대기열 기본은 결제된 요청만, 켜면 접수 포함', () => {
    expect(opsStatuses(false)).toEqual(['paid', 'in_progress', 'done']);
    expect(opsStatuses(true)).toEqual(['submitted', 'paid', 'in_progress', 'done']);
  });
  it('환불 버튼은 refund === true이고 아직 환불 안 했을 때만', () => {
    expect(refundable({ refund: true })).toBe(true);
    expect(refundable({ refund: true, refunded: true })).toBe(false);
    expect(refundable({ refund: false })).toBe(false);
    expect(refundable(null)).toBe(false);
  });
});
