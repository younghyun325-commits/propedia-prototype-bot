/**
 * A08-2 테스터·운영자 등록(비밀 키). 입력값(이메일·카카오 id)은 출력하지 않고 "추가됨 n건"만.
 *   npm run tester:add -- --email <주소>     → 로그인 계정이 없으면 만들고(이메일 확인됨, D351 — 매직링크는 이미 있는 계정만 받음) testers에 추가
 *   npm run tester:add -- --kakao <sub>      → testers에 카카오 id(auth.identities.provider_id) 추가(그 계정은 카카오로 처음 로그인할 때 생김)
 *   npm run tester:add -- --user <코드>       → /me의 "테스터 등록용 코드"(사용자 id 앞 8자)로 그 계정의 카카오 provider_id(없으면 이메일)를 추가(P00-4·A13-2c)
 *   npm run operator:add -- --email <주소>   → 이미 가입한 사용자를 operators(admin)에 추가(없으면 실패)
 * H-62b 전: 테스터 계정은 테스트 데이터로만 쓴다(D342).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv, supabaseOrigin } from './env-check.mjs';

export function argOf(argv, k) {
  const i = argv.indexOf(k);
  return i >= 0 ? (argv[i + 1] ?? null) : null;
}

async function admin() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const f = path.join(root, '.env.local');
  const env = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const url = supabaseOrigin(process.env.SUPABASE_URL || env.SUPABASE_URL || '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('Supabase 주소·비밀 키가 없어요(npm run env:check)');
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function findUserIdByEmail(a, email) {
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await a.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error('사용자 목록을 읽지 못했어요');
    const u = data.users.find((x) => (x.email ?? '').toLowerCase() === email);
    if (u) return u.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** 순수: 테스터 등록용 코드(사용자 id 앞 8자 — /me에 보임, src/features/auth/authModel testerCode와 같은 규칙) */
export const codeOfUserId = (id) => String(id).replace(/-/g, '').slice(0, 8).toLowerCase();

/** 순수: 카카오 provider_id(= identity 객체의 id 칸, src/server/identity.ts identitiesOf와 같은 값) */
export const kakaoSubsOfUser = (u) =>
  (u?.identities ?? []).filter((i) => i && i.provider === 'kakao' && typeof i.id === 'string' && i.id).map((i) => i.id);

/** 순수: 코드로 사용자 고르기 — 정확히 하나일 때만 */
export function pickUserByCode(users, code) {
  const c = String(code ?? '').trim().toLowerCase();
  if (!/^[0-9a-f]{8}$/.test(c)) return { ok: false, why: 'bad_code' };
  const hits = users.filter((u) => codeOfUserId(u.id) === c);
  if (hits.length === 0) return { ok: false, why: 'not_found' };
  if (hits.length > 1) return { ok: false, why: 'ambiguous' };
  return { ok: true, user: hits[0] };
}

async function listAllUsers(a) {
  const out = [];
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await a.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error('사용자 목록을 읽지 못했어요');
    out.push(...data.users);
    if (data.users.length < 200) break;
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const operator = argv.includes('--operator');
  let email = argOf(argv, '--email')?.trim().toLowerCase() ?? null;
  let kakao = argOf(argv, '--kakao')?.trim() ?? null;
  const userCode = argOf(argv, '--user');
  if (!email && !kakao && !userCode) {
    console.error('사용법: npm run tester:add -- --email <주소> | --kakao <sub> | --user <코드 8자>  ·  npm run operator:add -- --email <주소>');
    return 1;
  }
  const a = await admin();
  if (userCode && !operator) {
    const picked = pickUserByCode(await listAllUsers(a), userCode);
    if (!picked.ok) {
      console.error(picked.why === 'bad_code' ? '코드는 /me에 보이는 8자예요' : picked.why === 'ambiguous' ? '같은 코드의 계정이 여럿이에요(--kakao로 등록)' : '그 코드의 계정이 없어요(먼저 한 번 로그인)');
      return 1;
    }
    const subs = kakaoSubsOfUser(picked.user);
    if (subs.length) kakao = subs[0];
    else if (picked.user.email) email = String(picked.user.email).toLowerCase();
    else {
      console.error('그 계정에는 카카오 연결·이메일이 없어요');
      return 1;
    }
  }
  if (operator) {
    if (!email) {
      console.error('운영자는 --email로만 등록해요');
      return 1;
    }
    const id = await findUserIdByEmail(a, email);
    if (!id) {
      console.error('그 이메일로 가입한 계정이 없어요(먼저 tester:add 또는 로그인)');
      return 1;
    }
    const r = await a.from('operators').upsert({ user_id: id, role: 'admin' }, { onConflict: 'user_id' });
    if (r.error) throw new Error('운영자를 추가하지 못했어요(표가 있는지 db:verify)');
    console.log('운영자 추가됨 1건');
    return 0;
  }
  if (email) {
    const existing = await findUserIdByEmail(a, email);
    if (!existing) {
      const c = await a.auth.admin.createUser({ email, email_confirm: true });
      if (c.error) throw new Error('로그인 계정을 만들지 못했어요');
    }
    const r = await a.from('testers').upsert({ email, note: 'tester:add' }, { onConflict: 'email' });
    if (r.error) throw new Error('테스터를 추가하지 못했어요(표가 있는지 db:verify)');
  } else {
    const r = await a.from('testers').upsert({ kakao_sub: kakao, note: 'tester:add' }, { onConflict: 'kakao_sub' });
    if (r.error) throw new Error('테스터를 추가하지 못했어요(표가 있는지 db:verify)');
  }
  console.log('테스터 추가됨 1건');
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main()
    .then((c) => (process.exitCode = c))
    .catch((e) => {
      console.error(e instanceof Error ? e.message : '실패');
      process.exitCode = 1;
    });
}
