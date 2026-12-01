/**
 * A08 P0-4 환경 변수 점검(`npm run env:check`). .env.local(없으면 process.env)에서 **이름이 있는지와 형식만** 본다.
 * 값·길이·앞글자는 어떤 경우에도 출력하지 않는다. 통과/실패만.
 * 순수 판정은 `checkEnv(env)`(tests/a08/env-check.test.ts가 씀).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const NAMES = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_DB_URL',
  'ODSAY_API_KEY',
];

/** KEY=VALUE만 읽는다(scripts/lib/env.ts parseEnv와 같은 규칙) */
export function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[k] = v;
  }
  return out;
}

/** D347: Supabase 주소는 origin만 쓴다(뒤에 /rest/v1 등이 붙어 있어도). 모양이 틀리면 null */
export function supabaseOrigin(v) {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' ? u.origin : null;
  } catch {
    return null;
  }
}

function supabaseUrlOk(v) {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') && u.pathname === '/' && !u.search && !u.hash;
  } catch {
    return false;
  }
}

/** 순수: 이름 있음 + 형식 검사 목록. 값은 돌려주지 않는다. */
export function checkEnv(env) {
  const has = (n) => typeof env[n] === 'string' && env[n].length > 0;
  const present = Object.fromEntries(NAMES.map((n) => [n, has(n)]));
  const checks = [
    { id: 'vite_url_format', ok: has('VITE_SUPABASE_URL') && supabaseUrlOk(env.VITE_SUPABASE_URL) },
    { id: 'server_url_format', ok: has('SUPABASE_URL') && supabaseUrlOk(env.SUPABASE_URL) },
    { id: 'urls_equal', ok: has('VITE_SUPABASE_URL') && env.VITE_SUPABASE_URL === env.SUPABASE_URL },
    {
      id: 'anon_key_format',
      ok: has('VITE_SUPABASE_ANON_KEY') && /^(sb_publishable_|eyJ)/.test(env.VITE_SUPABASE_ANON_KEY),
    },
    {
      id: 'service_key_format',
      ok: has('SUPABASE_SERVICE_ROLE_KEY') && /^(sb_secret_|eyJ)/.test(env.SUPABASE_SERVICE_ROLE_KEY),
    },
    {
      id: 'no_vite_service_copy',
      ok: !Object.keys(env).some((k) => k.startsWith('VITE_') && /SERVICE|SECRET|DB_URL/.test(k)) &&
        !(has('SUPABASE_SERVICE_ROLE_KEY') &&
          Object.entries(env).some(([k, v]) => k.startsWith('VITE_') && v === env.SUPABASE_SERVICE_ROLE_KEY)),
    },
    {
      id: 'db_url_format(선택)',
      optional: true,
      ok: has('SUPABASE_DB_URL') && /^postgres(ql)?:\/\//.test(env.SUPABASE_DB_URL),
    },
  ];
  return { present, checks };
}

export function readLocalEnv(root) {
  const f = path.join(root, '.env.local');
  const fileEnv = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const out = { ...fileEnv };
  for (const n of NAMES) if (process.env[n]) out[n] = process.env[n];
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { present, checks } = checkEnv(readLocalEnv(root));
  console.log('이름(값은 출력하지 않음)');
  for (const [n, ok] of Object.entries(present)) console.log(`  ${ok ? '✅' : '❌'} ${n}`);
  console.log('형식');
  let fail = 0;
  for (const c of checks) {
    const mark = c.ok ? '통과' : c.optional ? '없음(선택)' : '실패';
    if (!c.ok && !c.optional) fail += 1;
    console.log(`  ${mark} ${c.id}`);
  }
  if (checks.some((c) => c.id.endsWith('url_format') && !c.ok)) {
    console.log('  안내: Supabase 주소는 https://<프로젝트>.supabase.co 까지만 적어요(뒤에 /rest/v1 등을 붙이지 않음). 앱·서버 코드는 주소의 origin만 써서 그대로도 동작해요.');
  }
  console.log(fail === 0 ? 'env:check 통과' : `env:check 실패 ${fail}개`);
  process.exit(fail === 0 ? 0 : 1);
}
