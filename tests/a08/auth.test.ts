/** A08-2 로그인: 돌아갈 주소 허용 목록·이메일 가리기·/api/me·서버 꺼짐 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { displayName, maskEmail, safeNext } from '../../src/features/auth/authModel';
import { supabaseConfigFrom } from '../../src/lib/supabase/client';
import { handleServerRoute } from '../../src/server/entry';
import { addUser, fakeDeps, fakeState, req } from './fakeDb';

describe('돌아갈 주소(?next=) 허용 목록', () => {
  it.each([
    ['/check/new', '/check/new'],
    ['/me', '/me'],
    ['/ops', '/ops'],
    ['/check/new?step=5', '/check/new'],
    ['//evil.com', '/me'],
    ['https://evil.com/me', '/me'],
    ['/\\evil.com', '/me'],
    ['/me\n', '/me'],
    ['javascript:alert(1)', '/me'],
    ['/list', '/me'],
    ['/me/../ops', '/ops'],
    [null, '/me'],
    ['', '/me'],
  ])('%s → %s', (input, want) => expect(safeNext(input as string | null)).toBe(want));
});

describe('표시 이름', () => {
  it('이메일은 가운데를 가린다', () => {
    expect(maskEmail('younghyun@gmail.com')).toBe('yo***@gmail.com');
    expect(maskEmail('ab@x.co')).toBe('a***@x.co');
    expect(maskEmail('noat')).toBe('***');
  });
  it('카카오 닉네임 → 가린 이메일', () => {
    expect(displayName({ user_metadata: { nickname: '영' }, email: 'a@b.co' })).toBe('영');
    expect(displayName({ user_metadata: {}, email: 'tester@example.invalid' })).toBe('te***@example.invalid');
  });
});

describe('브라우저 Supabase 설정', () => {
  it('환경 변수가 없으면 null(화면은 준비 중)', () => {
    expect(supabaseConfigFrom({})).toBeNull();
    expect(supabaseConfigFrom({ VITE_SUPABASE_URL: 'https://a.supabase.co' })).toBeNull();
  });
  it('주소 뒤 경로는 버리고 origin만(D347)', () => {
    expect(supabaseConfigFrom({ VITE_SUPABASE_URL: 'https://a.supabase.co/rest/v1/', VITE_SUPABASE_ANON_KEY: 'k' })).toEqual({ url: 'https://a.supabase.co', anonKey: 'k' });
  });
  it('http 외부 주소는 거부', () => expect(supabaseConfigFrom({ VITE_SUPABASE_URL: 'http://a.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull());
});

describe('GET /api/me', () => {
  it('서버 꺼짐 → 503 SERVER_DISABLED', async () => {
    const r = await handleServerRoute(req('/api/me', { token: 't' }), 'me', { ...fakeDeps(fakeState()), db: null });
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'SERVER_DISABLED' });
  });
  it('토큰 없음·틀림 → 401', async () => {
    const s = fakeState();
    expect((await handleServerRoute(req('/api/me'), 'me', fakeDeps(s))).status).toBe(401);
    expect((await handleServerRoute(req('/api/me', { token: 'nope' }), 'me', fakeDeps(s))).status).toBe(401);
  });
  it('테스터·운영자 여부만 돌려준다(이메일 없음)', async () => {
    const s = fakeState();
    addUser(s, 'tok', 'u1', { tester: true, email: 'tester@example.invalid' });
    const r = await handleServerRoute(req('/api/me', { token: 'tok' }), 'me', fakeDeps(s));
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body).toEqual({ isTester: true, isOperator: false });
    expect(JSON.stringify(body)).not.toContain('example.invalid');
  });
  it('POST는 405', async () => {
    const s = fakeState();
    addUser(s, 'tok', 'u1');
    expect((await handleServerRoute(req('/api/me', { token: 'tok', body: {} }), 'me', fakeDeps(s))).status).toBe(405);
  });
});

describe('서버 전용 코드 분리', () => {
  const ROOT = path.join(__dirname, '..', '..');
  it('eslint 규칙이 화면 코드에서 서버 비밀 키 코드를 막는다', () => {
    const cfg = fs.readFileSync(path.join(ROOT, 'eslint.config.js'), 'utf8');
    expect(cfg).toMatch(/no-restricted-imports/);
    expect(cfg).toMatch(/\*\*\/server\/supabaseAdmin/);
  });
  it('화면 코드(src/ 중 server 밖)는 서버 전용 파일을 import하지 않는다', () => {
    const offenders: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) {
          if (p.endsWith(`${path.sep}server`)) continue;
          walk(p);
        } else if (/\.tsx?$/.test(e.name) && /from '[^']*server\/(supabaseAdmin|db|entry|handlers)/.test(fs.readFileSync(p, 'utf8'))) offenders.push(p);
      }
    };
    walk(path.join(ROOT, 'src'));
    expect(offenders).toEqual([]);
  });
  it('브라우저 Supabase는 동적 import만', () => {
    const t = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'supabase', 'client.ts'), 'utf8');
    expect(t).toMatch(/import\('@supabase\/supabase-js'\)/);
    expect(t).not.toMatch(/^import \{[^}]*\} from '@supabase\/supabase-js'/m);
  });
});
