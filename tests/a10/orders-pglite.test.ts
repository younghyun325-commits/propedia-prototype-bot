/**
 * A10-1 0002_orders를 메모리 Postgres(PGlite)에서 — all.sql(0001 + 0002)을 두 번 실행, 결제 키 열 권한·본인 행·활성 주문 하나·refunds 접근 거부.
 * Supabase가 미리 만드는 것(auth·역할·기본 권한)은 A08 시험과 같게 흉내 낸다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { expectedFiles, ALL_SQL } from '../../scripts/db-bundle.mjs';

const ROOT = path.join(__dirname, '..', '..');
const files = expectedFiles() as { file: string; text: string }[];
const allText = files.find((f) => f.file === ALL_SQL)!.text;

const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';
const OP = '33333333-3333-3333-3333-333333333333';
const REQ = 'bbbbbbbb-0000-0000-0000-000000000001';

const SUPABASE_STUB = `
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
`;

let db: PGlite;
async function as(role: 'anon' | 'authenticated', sub: string | null, q: string) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${sub ?? ''}', false); set role ${role};`);
  try {
    return await db.query<Record<string, unknown>>(q);
  } finally {
    await db.exec('reset role;');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await db.exec(allText);
  await db.exec(allText); // 다시 실행해도 안전
  await db.exec(`
    insert into auth.users (id) values ('${U1}'), ('${U2}'), ('${OP}');
    insert into public.consents (id, user_id, text_version, text_hash, items) values
      ('aaaaaaaa-0000-0000-0000-000000000001', '${U1}', 'draft-2026-12b', 'h', '["server_store"]');
    insert into public.check_requests (id, user_id, payload, payload_hash, consent_id, script_hash) values
      ('${REQ}', '${U1}', '{}', 'p', 'aaaaaaaa-0000-0000-0000-000000000001', 's');
    insert into public.orders (request_id, user_id, provider_order_id, amount_krw, provider, provider_payment_key, status)
      values ('${REQ}', '${U1}', 'pb_aaaaaaaa', 9800, 'fake', 'fake_secretkey', 'paid');
  `);
}, 60_000);

describe('0002_orders(PGlite)', () => {
  it('적용 기록 두 줄, orders·refunds RLS 켬', async () => {
    expect((await db.query<{ version: string }>('select version from public.schema_migrations order by version')).rows.map((r) => r.version)).toEqual(['0001_core', '0002_orders', '0003_feedback', '0004_test_events', '0005_service_role_grants']);
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname in ('orders','refunds')",
    );
    expect(r.rows.length).toBe(2);
    expect(r.rows.every((x) => x.relrowsecurity)).toBe(true);
  });
  it('공개 키(anon)는 orders를 못 읽고 못 쓴다', async () => {
    await expect(as('anon', null, 'select id from public.orders')).rejects.toThrow(/permission denied/);
    await expect(as('anon', null, `insert into public.orders (request_id, user_id, provider_order_id, amount_krw, provider) values ('${REQ}', '${U1}', 'pb_x', 1, 'fake')`)).rejects.toThrow(/permission denied/);
  });
  it('로그인 사용자 select * 는 거부(결제 키 열 권한 없음)', async () => {
    await expect(as('authenticated', U1, 'select * from public.orders')).rejects.toThrow(/permission denied/);
    await expect(as('authenticated', U1, 'select provider_payment_key from public.orders')).rejects.toThrow(/permission denied/);
  });
  it('허용된 열만 읽힌다 — 본인 행만', async () => {
    const own = await as('authenticated', U1, 'select id, request_id, amount_krw, status, provider, is_test, paid_at, created_at from public.orders');
    expect(own.rows.length).toBe(1);
    expect(own.rows[0]).toMatchObject({ amount_krw: 9800, status: 'paid', provider: 'fake', is_test: true });
    expect(JSON.stringify(own.rows)).not.toContain('fake_secretkey');
    expect((await as('authenticated', U2, 'select id, status from public.orders')).rows.length).toBe(0);
  });
  it('로그인 사용자도 orders 쓰기 거부', async () => {
    await expect(as('authenticated', U1, "update public.orders set status = 'refunded'")).rejects.toThrow(/permission denied/);
  });
  it('한 요청에 활성 주문(created·paid·partial_refund)은 하나만', async () => {
    await expect(
      db.exec(`insert into public.orders (request_id, user_id, provider_order_id, amount_krw, provider, status) values ('${REQ}', '${U1}', 'pb_bbbbbbbb', 9800, 'fake', 'created')`),
    ).rejects.toThrow(/duplicate key|unique/);
    // 실패한 주문은 여러 개 있어도 된다
    await db.exec(`insert into public.orders (request_id, user_id, provider_order_id, amount_krw, provider, status) values ('${REQ}', '${U1}', 'pb_cccccccc', 9800, 'fake', 'failed')`);
  });
  it('금액은 양수만', async () => {
    await expect(
      db.exec(`insert into public.orders (request_id, user_id, provider_order_id, amount_krw, provider, status) values ('${REQ}', '${U1}', 'pb_dddddddd', 0, 'fake', 'failed')`),
    ).rejects.toThrow(/check/);
  });
  it('refunds는 로그인 사용자·공개 키 모두 거부', async () => {
    await expect(as('authenticated', U1, 'select * from public.refunds')).rejects.toThrow(/permission denied/);
    await expect(as('authenticated', OP, 'select * from public.refunds')).rejects.toThrow(/permission denied/);
    await expect(as('anon', null, 'select * from public.refunds')).rejects.toThrow(/permission denied/);
  });
  it('붙여 넣기 파일(0002·all.sql)은 마이그레이션에서 만든 글과 같다', () => {
    for (const f of files) expect(fs.readFileSync(f.file, 'utf8'), path.relative(ROOT, f.file)).toBe(f.text);
  });
});
