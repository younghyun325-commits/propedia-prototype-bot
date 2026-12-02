/** A13d-3 테스트 기록(/api/test-event)·1회용 초대 코드(/api/invite/redeem) — 서버 처리 + 0004(PGlite, 공개 키 거부). 네트워크 없음. */
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { formatInvite, INVITE_ALPHABET, INVITE_EXPIRES_AT, inviteHash, newInviteCode, normalizeInvite } from '../../src/shared/invite';
import { TEST_EVENTS, testEventsOpen, testEventsUntil } from '../../src/shared/testEvents';
import { addUser, fakeDeps, fakeState, req, type FakeState } from '../a08/fakeDb';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { expectedFiles, ALL_SQL } from '../../scripts/db-bundle.mjs';

let s: FakeState;
const NOW = () => new Date('2026-12-23T05:00:00Z');
beforeEach(() => {
  s = fakeState();
  addUser(s, 'tok', 'u1', { tester: true });
  addUser(s, 'nobody', 'u2', { kakao: 'kakao-sub-2' });
  addUser(s, 'mail', 'u3', { email: 'mail@example.invalid' });
  addUser(s, 'ghost', 'u4');
});
const ev = (body: unknown, token = 'tok', deps = fakeDeps(s, { now: NOW })) => handleServerRoute(req('/api/test-event', { token, body }), 'test-event', deps);
const redeem = (code: unknown, token = 'nobody', deps = fakeDeps(s, { now: NOW })) => handleServerRoute(req('/api/invite/redeem', { token, body: { code } }), 'invite-redeem', deps);
const GOOD = { session_id: 'a1b2c3d4-0000-4000-8000-000000000000', event: 'list_open', route: '/list?type=apt' };

describe('기간·허용 목록(순수)', () => {
  it('기본 2027-01-10, 환경 변수는 앞당기기만', () => {
    expect(testEventsUntil(undefined)).toBe('2027-01-10');
    expect(testEventsUntil('2026-12-31')).toBe('2026-12-31');
    expect(testEventsUntil('2027-03-01')).toBe('2027-01-10');
    expect(testEventsUntil('nope')).toBe('2027-01-10');
    expect(testEventsOpen(new Date('2027-01-10T14:59:00Z'), '2027-01-10')).toBe(true);
    expect(testEventsOpen(new Date('2027-01-10T15:00:00Z'), '2027-01-10')).toBe(false);
  });
  it('이벤트 18개 = 0004 마이그레이션 check 목록', () => {
    const sql = fs.readFileSync('supabase/migrations/0004_test_events.sql', 'utf8');
    const inSql = [...sql.matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]!).filter((x) => (TEST_EVENTS as readonly string[]).includes(x));
    expect(new Set(inSql)).toEqual(new Set(TEST_EVENTS));
    expect(TEST_EVENTS).toHaveLength(18);
  });
});

describe('POST /api/test-event', () => {
  it('테스터: 201, 경로는 쿼리 없이·칸 세 개만 저장', async () => {
    expect((await ev(GOOD)).status).toBe(201);
    expect(s.testEvents).toEqual([{ user_id: 'u1', session_id: GOOD.session_id, event: 'list_open', route: '/list', at: NOW().toISOString() }]);
  });
  it('테스터 아님 403 · 로그인 없음 401', async () => {
    expect((await ev(GOOD, 'nobody')).status).toBe(403);
    expect((await ev(GOOD, 'nope')).status).toBe(401);
  });
  it('허용 목록 밖 이벤트·다른 칸(값)·세션 id 모양 → 400', async () => {
    expect(await (await ev({ ...GOOD, event: 'price_typed' })).json()).toMatchObject({ error: 'BAD_BODY', fields: ['event'] });
    expect(await (await ev({ ...GOOD, value: '12억' })).json()).toMatchObject({ error: 'BAD_BODY', fields: ['value'] });
    expect((await ev({ ...GOOD, session_id: 'X' })).status).toBe(400);
    expect(s.testEvents).toHaveLength(0);
  });
  it('기간 지나면 410(로그인 전에 판정)', async () => {
    const late = fakeDeps(s, { now: () => new Date('2027-01-11T00:00:00Z'), testEventsUntil: '2027-01-10' });
    expect((await ev(GOOD, 'nope', late)).status).toBe(410);
    const early = fakeDeps(s, { now: NOW, testEventsUntil: '2026-12-20' });
    expect((await ev(GOOD, 'tok', early)).status).toBe(410);
  });
  it('1분 30개 넘으면 429', async () => {
    const deps = fakeDeps(s, { now: NOW });
    for (let i = 0; i < 30; i++) expect((await ev(GOOD, 'tok', deps)).status).toBe(201);
    expect((await ev(GOOD, 'tok', deps)).status).toBe(429);
  });
});

describe('초대 코드', () => {
  it('모양·정규화·해시(원문 아님)', async () => {
    const c = newInviteCode();
    expect(c).toHaveLength(10);
    for (const ch of c) expect(INVITE_ALPHABET).toContain(ch);
    expect(normalizeInvite(formatInvite(c).toLowerCase())).toBe(c);
    expect(normalizeInvite('ABCDE-FGHJ1')).toBeNull(); // 1은 없는 글자
    const h = await inviteHash(c);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain(c.toLowerCase());
  });
  const seed = async (code: string, expires = INVITE_EXPIRES_AT) => s.invites.push({ code_hash: await inviteHash(code), used_by: null, used_at: null, expires_at: expires });

  it('카카오 사용자: 201 → testers에 kakao_sub(이메일 아님), 다음 요청부터 테스터', async () => {
    await seed('ABCDEFGHJK');
    expect((await redeem('abcde-fghjk')).status).toBe(201);
    expect(s.testerRows).toEqual([{ kakao_sub: 'kakao-sub-2', email: null, note: 'invite' }]);
    expect(s.invites[0]).toMatchObject({ used_by: 'u2' });
    expect((await ev(GOOD, 'nobody')).status).toBe(201);
  });
  it('코드는 한 번만 — 두 번째 사용자는 INVALID_CODE', async () => {
    await seed('ABCDEFGHJK');
    expect((await redeem('ABCDEFGHJK', 'nobody')).status).toBe(201);
    const r = await redeem('ABCDEFGHJK', 'mail');
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ error: 'INVALID_CODE' });
  });
  it('만료·잘못된 코드 → 같은 INVALID_CODE, 모양 틀림 → BAD_BODY', async () => {
    await seed('ABCDEFGHJK', '2026-12-01T00:00:00.000Z');
    expect(await (await redeem('ABCDEFGHJK')).json()).toMatchObject({ error: 'INVALID_CODE' });
    expect(await (await redeem('ZZZZZZZZZZ')).json()).toMatchObject({ error: 'INVALID_CODE' });
    expect(await (await redeem('short')).json()).toMatchObject({ error: 'BAD_BODY' });
    expect(s.testerRows).toEqual([]);
  });
  it('이미 테스터 → 409, 코드는 쓰지 않음', async () => {
    await seed('ABCDEFGHJK');
    expect((await redeem('ABCDEFGHJK', 'tok')).status).toBe(409);
    expect(s.invites[0]!.used_at).toBeNull();
  });
  it('이메일 사용자 → email로, 카카오·이메일 둘 다 없으면 코드를 되돌림(500)', async () => {
    await seed('ABCDEFGHJK');
    await seed('MNPQRSTUVW');
    expect((await redeem('ABCDEFGHJK', 'mail')).status).toBe(201);
    expect(s.testerRows.at(-1)).toEqual({ kakao_sub: null, email: 'mail@example.invalid', note: 'invite' });
    expect((await redeem('MNPQRSTUVW', 'ghost')).status).toBe(500);
    expect(s.invites[1]!.used_at).toBeNull();
  });
  it('시간당 5회(맞든 틀리든) → 429', async () => {
    const deps = fakeDeps(s, { now: NOW });
    for (let i = 0; i < 5; i++) expect((await redeem('ZZZZZZZZZZ', 'nobody', deps)).status).toBe(400);
    expect((await redeem('ZZZZZZZZZZ', 'nobody', deps)).status).toBe(429);
  });
  it('로그에 코드 원문 없음', async () => {
    await seed('ABCDEFGHJK');
    const deps = fakeDeps(s, { now: NOW });
    await redeem('ABCDEFGHJK', 'nobody', deps);
    expect(deps.logs.join('\n')).not.toMatch(/ABCDE|abcde/i);
  });
  it('S3: 초대 코드 없이 testers에 넣는 서버 경로 없음(testers insert는 addTesterFromInvite 하나, 부르는 곳은 초대 처리뿐)', () => {
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    const srv = walk('src/server').filter((f) => f.endsWith('.ts'));
    const inserts = srv.filter((f) => /from\('testers'\)\.(insert|upsert)/.test(fs.readFileSync(f, 'utf8')));
    expect(inserts.map((f) => f.split(path.sep).join('/'))).toEqual(['src/server/db.ts']);
    const callers = srv.filter((f) => !f.endsWith('db.ts') && fs.readFileSync(f, 'utf8').includes('addTesterFromInvite('));
    expect(callers.map((f) => f.split(path.sep).join('/'))).toEqual(['src/server/handlers/testOps.ts']);
    expect(fs.readFileSync('src/server/handlers/testOps.ts', 'utf8').indexOf('claimInvite(')).toBeLessThan(fs.readFileSync('src/server/handlers/testOps.ts', 'utf8').indexOf('addTesterFromInvite('));
  });
});

describe('0004_test_events(PGlite)', () => {
  const allText = (expectedFiles() as { file: string; text: string }[]).find((f) => f.file === ALL_SQL)!.text;
  let db: PGlite;
  const U1 = '11111111-1111-1111-1111-111111111111';
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon nologin; create role authenticated nologin;
      create schema auth;
      create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
      grant usage on schema public to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant all on sequences to anon, authenticated;
    `);
    await db.exec(allText);
    await db.exec(allText); // 다시 실행해도 안전
    await db.exec(`insert into auth.users (id) values ('${U1}');`);
  }, 60_000);
  const as = async (role: 'anon' | 'authenticated', q: string) => {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${U1}', false); set role ${role};`);
    try {
      return await db.query(q);
    } finally {
      await db.exec('reset role;');
    }
  };
  it('RLS 켬, 공개 키 읽기·쓰기 거부(두 표)', async () => {
    for (const t of ['test_events', 'invites']) {
      expect((await db.query<{ relrowsecurity: boolean }>(`select relrowsecurity from pg_class where relname = '${t}'`)).rows[0]!.relrowsecurity).toBe(true);
      for (const role of ['anon', 'authenticated'] as const) await expect(as(role, `select * from public.${t}`)).rejects.toThrow();
    }
    await expect(as('authenticated', `insert into public.test_events (user_id, session_id, event, route) values ('${U1}', 'abcdefgh', 'list_open', '/list')`)).rejects.toThrow();
    await expect(as('anon', `insert into public.invites (code_hash, expires_at) values ('${'a'.repeat(64)}', now())`)).rejects.toThrow();
  });
  it('제약: 허용 목록 밖 이벤트·쿼리 있는 경로·해시 아닌 코드는 거부', async () => {
    await db.exec(`insert into public.test_events (user_id, session_id, event, route) values ('${U1}', 'abcdefgh', 'list_open', '/list')`);
    await expect(db.exec(`insert into public.test_events (user_id, session_id, event, route) values ('${U1}', 'abcdefgh', 'typed_price', '/list')`)).rejects.toThrow();
    await expect(db.exec(`insert into public.test_events (user_id, session_id, event, route) values ('${U1}', 'abcdefgh', 'list_open', '/list?x=1')`)).rejects.toThrow();
    await expect(db.exec(`insert into public.invites (code_hash, expires_at) values ('ABCDEFGHJK', now())`)).rejects.toThrow();
  });
});
