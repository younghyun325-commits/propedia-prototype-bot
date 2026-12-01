/**
 * A08-2 테스터·운영자 등록(비밀 키). 입력값(이메일·카카오 id)은 출력하지 않고 "추가됨 n건"만.
 *   npm run tester:add -- --email <주소>     → 로그인 계정이 없으면 만들고(이메일 확인됨, D351 — 매직링크는 이미 있는 계정만 받음) testers에 추가
 *   npm run tester:add -- --kakao <sub>      → testers에 카카오 id 추가(그 계정은 카카오로 처음 로그인할 때 생김)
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

async function main() {
  const argv = process.argv.slice(2);
  const operator = argv.includes('--operator');
  const email = argOf(argv, '--email')?.trim().toLowerCase() ?? null;
  const kakao = argOf(argv, '--kakao')?.trim() ?? null;
  if (!email && !kakao) {
    console.error('사용법: npm run tester:add -- --email <주소> | --kakao <sub>  ·  npm run operator:add -- --email <주소>');
    return 1;
  }
  const a = await admin();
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
