// @vitest-environment jsdom
/** A13-1 검사 전용 가짜 세션: RLS처럼 자기 행만, 결제 키 칸 없음, 가짜 값만, 스위치는 키가 있을 때만. 네트워크 없음. */
import { afterEach, describe, expect, it } from 'vitest';
import { fakeApi, fakeQuery, parseSelect } from '../../src/features/auth/devSession';
import { demoState, REVIEW_BROKERS, REVIEW_REQUEST_IDS, REVIEW_USERS } from '../../src/features/review/fixtures';
import { reviewRole, serverFlagOn } from '../../src/lib/reviewSession';
import { CheckPayloadSchema } from '../../src/engine/check/payloadSchema';
import { cxScriptHash } from '../../src/shared/scriptHashInput';

const NOW = new Date('2026-12-02T05:00:00Z');
afterEach(() => localStorage.clear());

describe('스위치', () => {
  it('키가 없으면 꺼짐, tester·operator만 켬', () => {
    expect(reviewRole()).toBeNull();
    localStorage.setItem('propedia-review-session', 'admin');
    expect(reviewRole()).toBeNull();
    localStorage.setItem('propedia-review-session', 'operator');
    expect(reviewRole()).toBe('operator');
    expect(serverFlagOn()).toBe(true);
  });
});

describe('가짜 자료', () => {
  it('요청 4건 상태·결과 수준 L1~L3·환불 표시', async () => {
    const st = await demoState(REVIEW_USERS.tester.id, NOW);
    expect(st.check_requests.map((r) => r.status)).toEqual(['submitted', 'in_progress', 'done', 'done']);
    const done = st.check_items.filter((i) => i.request_id === REVIEW_REQUEST_IDS.done).map((i) => i.level);
    expect(done).toEqual(['L1', 'L2', 'L3']);
    expect(st.check_items.some((i) => (i.result as { refunded?: boolean } | null)?.refunded)).toBe(true);
    for (const r of st.check_requests) {
      expect(CheckPayloadSchema.safeParse(r.payload).success).toBe(true);
      for (const id of r.payload.cx_ids) expect(r.payload.script_hash[id]).toBe(await cxScriptHash(r.payload, id));
      expect(r.is_test).toBe(true);
    }
  });
  it('연락처·이메일은 명백한 가짜', () => {
    for (const b of REVIEW_BROKERS) expect(b.phone).toMatch(/^010-0000-000\d$/);
    for (const u of Object.values(REVIEW_USERS)) expect(u.email).toMatch(/^test\+[a-z]+@example\.invalid$/);
  });
});

describe('가짜 표 읽기(RLS 흉내)', () => {
  it('parseSelect: 끼워 넣는 표', () => {
    expect(parseSelect('id,status,check_items(id,level)')).toEqual({ cols: ['id', 'status'], embed: { table: 'check_items', cols: ['id', 'level'] } });
  });
  it('테스터는 자기 요청만, 운영자는 전부 · eq·in·order·limit·maybeSingle', async () => {
    const st = await demoState(REVIEW_USERS.tester.id, NOW);
    const other = { ...st.check_requests[0]!, id: 'someone-else', user_id: 'x' };
    st.check_requests.push(other);
    const mine = await fakeQuery(st, 'tester', 'check_requests').select('id').order('created_at', { ascending: false }).limit(20);
    expect(mine.data.map((r) => r.id)).not.toContain('someone-else');
    const all = await fakeQuery(st, 'operator', 'check_requests').select('id,status').in('status', ['paid', 'in_progress', 'done']);
    expect(all.data.length).toBe(3);
    const one = await fakeQuery(st, 'tester', 'check_requests').select('id,check_items(id,level)').eq('id', REVIEW_REQUEST_IDS.done).maybeSingle();
    expect((one.data as { check_items: unknown[] }).check_items).toHaveLength(3);
  });
  it('orders는 결제 키 칸 없이', async () => {
    const st = await demoState(REVIEW_USERS.tester.id, NOW);
    const o = await fakeQuery(st, 'tester', 'orders').select('*');
    expect(o.data.length).toBeGreaterThan(0);
    for (const r of o.data) expect(Object.keys(r)).not.toContain('provider_payment_key');
  });
});

describe('가짜 /api', () => {
  it('테스터는 /api/ops/* 404, 운영자는 사무소 목록', async () => {
    const st = await demoState(REVIEW_USERS.tester.id, NOW);
    expect((await fakeApi(st, 'tester', '/api/ops/brokers', 'GET', undefined, 'fake')).status).toBe(404);
    const r = await fakeApi(st, 'operator', '/api/ops/brokers', 'GET', undefined, 'fake');
    const j = (await r.json()) as { brokers: { counts: { today: number; week: number } }[] };
    expect(j.brokers[0]!.counts).toEqual({ today: 0, week: 0 });
  });
  it('/api/health는 이름 4칸', async () => {
    const st = await demoState(REVIEW_USERS.tester.id, NOW);
    expect(Object.keys(await (await fakeApi(st, 'tester', '/api/health', 'GET', undefined, 'toss')).json()).sort()).toEqual(['build', 'bundleVersion', 'ok', 'provider', 'serverEnabled']);
  });
});
