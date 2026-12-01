/** A13-2a 테스터 의견: 서버 처리(테스터만·본문 가림·시간당 20회·운영자 목록) + 0003_feedback(PGlite, 공개 키 접근 거부). 네트워크 없음. */
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { cleanRoute, feedbackRouteAllowed, maskFeedbackBody } from '../../src/shared/feedback';
import { addUser, fakeDeps, fakeState, req, type FakeState } from '../a08/fakeDb';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { expectedFiles, ALL_SQL } from '../../scripts/db-bundle.mjs';

let s: FakeState;
beforeEach(() => {
  s = fakeState();
  addUser(s, 'tok', 'u1', { tester: true });
  addUser(s, 'nobody', 'u2');
  addUser(s, 'op', 'op1', { operator: true });
});
const post = (body: unknown, token = 'tok', deps = fakeDeps(s)) => handleServerRoute(req('/api/feedback', { token, body }), 'feedback', deps);

describe('가림·경로 규칙(순수)', () => {
  it('전화번호·이메일 모양 → [가림]', () => {
    const out = maskFeedbackBody('연락은 010-1234-5678 또는 01012345678, +82 10 1234 5678, 02-123-4567, me.test+x@example.com 으로');
    expect(out).not.toMatch(/\d{3,4}[-\s]?\d{4}/);
    expect(out).not.toContain('@');
    expect(out.match(/\[가림\]/g)!.length).toBeGreaterThanOrEqual(5);
    expect(maskFeedbackBody('30평대 12억이 맞나요?')).toBe('30평대 12억이 맞나요?');
  });
  it('경로는 쿼리·해시를 뺌, 이상한 값은 null, 버튼 화면 목록', () => {
    expect(cleanRoute('/list?type=apt#x')).toBe('/list');
    expect(cleanRoute('//evil.com')).toBeNull();
    expect(cleanRoute('list')).toBeNull();
    expect(feedbackRouteAllowed('/')).toBe(true);
    expect(feedbackRouteAllowed('/me/requests/abc')).toBe(true);
    expect(feedbackRouteAllowed('/complex/kapt-A1')).toBe(true);
    expect(feedbackRouteAllowed('/ops')).toBe(false);
    expect(feedbackRouteAllowed('/pro')).toBe(false);
  });
});

describe('POST /api/feedback', () => {
  it('테스터: 201, 경로 쿼리 없이·본문 가려 저장, 로그에 본문 없음', async () => {
    const deps = fakeDeps(s);
    const r = await post({ route: '/list?type=apt', kind: 'confusing', body: '헷갈려요 010-9876-5432 me@example.com' }, 'tok', deps);
    expect(r.status).toBe(201);
    expect(s.feedback).toHaveLength(1);
    expect(s.feedback[0]!.route).toBe('/list');
    expect(s.feedback[0]!.body).toBe('헷갈려요 [가림] [가림]');
    expect(deps.logs.join('\n')).not.toMatch(/9876|example|헷갈려요/);
  });
  it('테스터가 아니면 403, 로그인 없으면 401', async () => {
    expect((await post({ route: '/', kind: 'other', body: 'x' }, 'nobody')).status).toBe(403);
    expect((await post({ route: '/', kind: 'other', body: 'x' }, '')).status).toBe(401);
    expect(s.feedback).toHaveLength(0);
  });
  it('H-62b 승인값과 상관없이 테스터만', async () => {
    expect((await post({ route: '/', kind: 'other', body: 'x' }, 'nobody', { ...fakeDeps(s), h62bApproved: true })).status).toBe(403);
  });
  it('본문 칸 검사: 모르는 칸·유형·501자·빈 본문 → 400 칸 이름만', async () => {
    const r = await post({ route: '/', kind: 'nope', body: 'x'.repeat(501), email: 'a@b.c' });
    expect(r.status).toBe(400);
    expect((await r.json()).fields).toEqual(['body', 'email', 'kind']);
    expect((await post({ route: '/', kind: 'other', body: '   ' })).status).toBe(400);
  });
  it('시간당 20회 넘으면 429', async () => {
    const deps = fakeDeps(s);
    for (let i = 0; i < 20; i += 1) expect((await post({ route: '/', kind: 'liked', body: `좋아요 ${i}` }, 'tok', deps)).status).toBe(201);
    expect((await post({ route: '/', kind: 'liked', body: '하나 더' }, 'tok', deps)).status).toBe(429);
  });
});

describe('GET /api/ops/feedback', () => {
  it('운영자만(아니면 404), 사용자 id 없이 최근 순', async () => {
    await post({ route: '/', kind: 'error', body: '첫째' });
    const no = await handleServerRoute(req('/api/ops/feedback', { token: 'tok' }), 'ops-feedback', fakeDeps(s));
    expect(no.status).toBe(404);
    const r = await handleServerRoute(req('/api/ops/feedback', { token: 'op' }), 'ops-feedback', fakeDeps(s));
    expect(r.status).toBe(200);
    const j = (await r.json()) as { feedback: Record<string, unknown>[] };
    expect(j.feedback).toHaveLength(1);
    expect(Object.keys(j.feedback[0]!).sort()).toEqual(['body', 'created_at', 'id', 'kind', 'route']);
  });
});

describe('0003_feedback(PGlite)', () => {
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
    await db.exec(allText);
    await db.exec(`insert into auth.users (id) values ('${U1}'); insert into public.feedback (user_id, route, kind, body) values ('${U1}', '/', 'other', '서버가 넣은 의견');`);
  }, 60_000);
  const as = async (role: 'anon' | 'authenticated', q: string) => {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${U1}', false); set role ${role};`);
    try {
      return await db.query(q);
    } finally {
      await db.exec('reset role;');
    }
  };
  it('RLS 켬, 공개 키(anon·authenticated) 읽기·쓰기 거부(본인 행이어도)', async () => {
    expect((await db.query<{ relrowsecurity: boolean }>("select relrowsecurity from pg_class where relname = 'feedback'")).rows[0]!.relrowsecurity).toBe(true);
    for (const role of ['anon', 'authenticated'] as const) {
      await expect(as(role, 'select * from public.feedback')).rejects.toThrow();
      await expect(as(role, `insert into public.feedback (user_id, route, kind, body) values ('${U1}', '/', 'other', 'x')`)).rejects.toThrow();
    }
  });
  it('유형·길이 제약', async () => {
    await expect(db.exec(`insert into public.feedback (user_id, route, kind, body) values ('${U1}', '/', 'score', 'x')`)).rejects.toThrow();
    await expect(db.exec(`insert into public.feedback (user_id, route, kind, body) values ('${U1}', '/', 'other', '${'x'.repeat(501)}')`)).rejects.toThrow();
  });
});
