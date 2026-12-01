/**
 * A08-1 마이그레이션을 메모리 Postgres(PGlite)에서 실제로 돌려 본다 — Supabase 없이 SQL 문법·두 번 실행·RLS·권한을 확인.
 * Supabase가 미리 만들어 두는 것(auth 스키마·auth.users·auth.uid()·anon/authenticated 역할·기본 권한)을 흉내 낸 뒤 붙여 넣기 파일 그대로 실행한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { applyFileText } from '../../scripts/db-migrate.mjs';

const ROOT = path.join(__dirname, '..', '..');
const sql = fs.readFileSync(path.join(ROOT, 'supabase', 'migrations', '0001_core.sql'), 'utf8');
const applyText: string = applyFileText('0001_core', sql);

const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';
const OP = '33333333-3333-3333-3333-333333333333';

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
  await db.exec(applyText);
  await db.exec(applyText); // 두 번 실행해도 안전
  await db.exec(`
    insert into auth.users (id) values ('${U1}'), ('${U2}'), ('${OP}');
    insert into public.operators (user_id, role) values ('${OP}', 'admin');
    insert into public.consents (id, user_id, text_version, text_hash, items) values
      ('aaaaaaaa-0000-0000-0000-000000000001', '${U1}', 'draft-2026-12b', 'h', '["server_store"]');
    insert into public.check_requests (id, user_id, payload, payload_hash, consent_id, script_hash) values
      ('bbbbbbbb-0000-0000-0000-000000000001', '${U1}', '{}', 'p', 'aaaaaaaa-0000-0000-0000-000000000001', 's');
    insert into public.check_items (request_id, complex_id) values ('bbbbbbbb-0000-0000-0000-000000000001', 'kapt:A1');
    insert into public.brokers (office_name, phone) values ('[테스트] 사무소', '010-0000-0001');
  `);
}, 60_000);

describe('0001_core 마이그레이션(PGlite)', () => {
  it('적용 기록 한 줄, 모든 표 RLS 켬', async () => {
    expect((await db.query('select version from public.schema_migrations')).rows).toEqual([{ version: '0001_core' }]);
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    expect(r.rows.length).toBe(9);
    expect(r.rows.every((x) => x.relrowsecurity)).toBe(true);
  });
  it('대표자명 칸이 없다', async () => {
    const r = await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_schema = 'public'");
    expect(r.rows.map((x) => x.column_name).filter((c) => /rep|대표|owner_name|ceo/i.test(c))).toEqual([]);
  });
  it('공개 키(anon)는 아무 표도 못 읽고 못 쓴다', async () => {
    await expect(as('anon', null, 'select * from public.check_requests')).rejects.toThrow(/permission denied/);
    await expect(as('anon', null, "insert into public.testers (email) values ('x@example.invalid')")).rejects.toThrow(/permission denied/);
  });
  it('로그인 사용자는 자기 요청·항목·동의만 읽는다', async () => {
    expect((await as('authenticated', U1, 'select id from public.check_requests')).rows.length).toBe(1);
    expect((await as('authenticated', U1, 'select id from public.check_items')).rows.length).toBe(1);
    expect((await as('authenticated', U1, 'select id from public.consents')).rows.length).toBe(1);
    expect((await as('authenticated', U2, 'select id from public.check_requests')).rows.length).toBe(0);
    expect((await as('authenticated', U2, 'select id from public.check_items')).rows.length).toBe(0);
  });
  it('로그인 사용자도 쓰기는 거부(쓰기는 서버 함수만)', async () => {
    await expect(
      as('authenticated', U1, `insert into public.check_requests (user_id, payload, payload_hash, consent_id, script_hash) values ('${U1}', '{}', 'p', 'aaaaaaaa-0000-0000-0000-000000000001', 's')`),
    ).rejects.toThrow(/permission denied/);
    await expect(as('authenticated', U1, "update public.check_requests set status = 'done'")).rejects.toThrow(/permission denied/);
  });
  it('운영 전용 표는 로그인 사용자도 못 읽는다', async () => {
    for (const t of ['brokers', 'call_logs', 'audit_events', 'testers', 'operators']) {
      await expect(as('authenticated', U1, `select * from public.${t}`)).rejects.toThrow(/permission denied/);
    }
  });
  it('운영자는 요청·항목을 모두 읽는다', async () => {
    expect((await as('authenticated', OP, 'select id from public.check_requests')).rows.length).toBe(1);
    expect((await as('authenticated', OP, 'select id from public.check_items')).rows.length).toBe(1);
  });
  it('updated_at 트리거', async () => {
    const before = (await db.query<{ updated_at: Date }>('select updated_at from public.check_items')).rows[0]!.updated_at;
    await new Promise((r) => setTimeout(r, 5));
    await db.exec("update public.check_items set status = 'calling'");
    const after = (await db.query<{ updated_at: Date }>('select updated_at from public.check_items')).rows[0]!.updated_at;
    expect(after.getTime()).toBeGreaterThan(before.getTime());
  });
  it('붙여 넣기 파일은 마이그레이션에서 만든 글과 같다', () => {
    expect(fs.readFileSync(path.join(ROOT, 'supabase', 'apply', '0001_core.sql'), 'utf8')).toBe(applyText);
  });
});
