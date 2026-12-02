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

/** A10-1 선택 항목(없으면 ❌가 아니라 —). 결제 기본은 가짜(fake). */
export const OPTIONAL_NAMES = ['PAYMENT_PROVIDER', 'TOSS_CLIENT_KEY', 'TOSS_SECRET_KEY'];

/**
 * A13p-1 Vercel에 넣을 이름(값 없이). docs/pivot/VERCEL_SETUP.md 표와 같게(tests/a10/a13p가 대조).
 * required: 서버·브라우저 코드가 읽는 필수, optional: 기능을 켤 때만. SUPABASE_DB_URL·VERCEL_OIDC_TOKEN·ODSAY_API_KEY·수집 스크립트 키는 넣지 않는다.
 */
export const VERCEL_NAMES = {
  required: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SERVER_ENABLED', 'VITE_SERVER_ENABLED', 'PAYMENT_PROVIDER'],
  optional: ['PUBLIC_SITE_URL', 'VITE_PUBLIC_SITE_URL', 'VWORLD_WMTS_KEY', 'VWORLD_API_KEY', 'VWORLD_DOMAIN', 'CALL_ALLOWLIST', 'TOSS_SECRET_KEY', 'TOSS_CLIENT_KEY', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'ALLOWED_ORIGINS', 'TEST_EVENTS_UNTIL'],
  never: ['SUPABASE_DB_URL', 'VERCEL_OIDC_TOKEN', 'ODSAY_API_KEY', 'DATA_GO_KR_API_KEY', 'ECOS_API_KEY', 'FINLIFE_API_KEY', 'SEOUL_OPEN_DATA_KEY'],
};
/** 새 Vercel 프로젝트 권장 처음 값(비밀 아님) */
export const VERCEL_INITIAL = { SERVER_ENABLED: 'true', VITE_SERVER_ENABLED: 'true', PAYMENT_PROVIDER: 'fake' };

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
      // S7: 토스 키가 있으면 test_로 시작해야 하고, PAYMENT_PROVIDER=toss면 test_ 시크릿 키가 있어야 한다
      id: 'payment_test_only',
      ok:
        (!has('TOSS_SECRET_KEY') || env.TOSS_SECRET_KEY.startsWith('test_')) &&
        (!has('TOSS_CLIENT_KEY') || env.TOSS_CLIENT_KEY.startsWith('test_')) &&
        (!has('PAYMENT_PROVIDER') || env.PAYMENT_PROVIDER === 'fake' || (env.PAYMENT_PROVIDER === 'toss' && has('TOSS_SECRET_KEY') && env.TOSS_SECRET_KEY.startsWith('test_'))),
    },
    {
      id: 'db_url_format(선택)',
      optional: true,
      ok: has('SUPABASE_DB_URL') && /^postgres(ql)?:\/\//.test(env.SUPABASE_DB_URL),
    },
  ];
  return { present, checks };
}

/**
 * A10 P0-3: SUPABASE_DB_URL 인증 실패 원인 후보를 값 없이 판정한다(참·거짓만).
 * 주소 모양을 URL()로 읽지 않는다(비밀번호에 '@'·'#'가 그대로 있으면 URL()이 잘못 나누기 때문).
 */
export function diagnoseDbUrl(dbUrl, supabaseUrl) {
  const out = {
    scheme_ok: false,
    pooler_host: false,
    user_is_postgres_dot_ref: false,
    ref_matches_supabase_url: false,
    password_present: false,
    password_needs_encoding: false,
    password_has_percent_escape: false,
    at_sign_count_ok: false,
  };
  if (typeof dbUrl !== 'string' || !dbUrl) return out;
  const m = /^postgres(?:ql)?:\/\/(.*)$/.exec(dbUrl);
  if (!m) return out;
  out.scheme_ok = true;
  const rest = m[1];
  const at = rest.lastIndexOf('@');
  if (at < 0) return out;
  out.at_sign_count_ok = rest.indexOf('@') === at;
  const userinfo = rest.slice(0, at);
  const hostPart = rest.slice(at + 1).split(/[/?]/)[0] ?? '';
  const host = hostPart.split(':')[0] ?? '';
  out.pooler_host = /\.pooler\.supabase\.com$/.test(host);
  const colon = userinfo.indexOf(':');
  const user = colon < 0 ? userinfo : userinfo.slice(0, colon);
  const pw = colon < 0 ? '' : userinfo.slice(colon + 1);
  const um = /^postgres\.([a-z0-9]+)$/.exec(user);
  out.user_is_postgres_dot_ref = Boolean(um);
  try {
    const ref = new URL(supabaseUrl).hostname.split('.')[0];
    out.ref_matches_supabase_url = Boolean(um && um[1] === ref);
  } catch {
    /* 주소가 없으면 거짓 */
  }
  out.password_present = pw.length > 0;
  out.password_has_percent_escape = /%[0-9A-Fa-f]{2}/.test(pw);
  // '%xx' 꼴은 이미 인코딩된 것으로 보고, 그 밖의 특수 문자만 '인코딩 필요'로 센다
  out.password_needs_encoding = /[@#/:?]/.test(pw) || /%(?![0-9A-Fa-f]{2})/.test(pw);
  return out;
}

export function readLocalEnv(root) {
  const f = path.join(root, '.env.local');
  const fileEnv = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const out = { ...fileEnv };
  for (const n of [...NAMES, ...OPTIONAL_NAMES]) if (process.env[n]) out[n] = process.env[n];
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const localEnv = readLocalEnv(root);
  if (process.argv.includes('--target') && process.argv[process.argv.indexOf('--target') + 1] === 'vercel') {
    // 이름만(값 없이) + .env.local에 있는지. 처음 값 권장 3개는 .env.local에 없어도 Vercel에 그 값으로 넣으면 된다
    const f = path.join(root, '.env.local');
    const fileEnv = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
    console.log('Vercel에 넣을 이름(값은 출력하지 않음 — .env.local에 있는지만)');
    for (const n of VERCEL_NAMES.required) console.log(`  ${fileEnv[n] ? '✅' : n in VERCEL_INITIAL ? `— (처음 값 ${VERCEL_INITIAL[n]})` : '❌'} ${n}`);
    console.log('기능을 켤 때만(선택)');
    for (const n of VERCEL_NAMES.optional) console.log(`  ${fileEnv[n] ? '✅' : '—'} ${n}`);
    console.log(`넣지 않는 것: ${VERCEL_NAMES.never.join(', ')}`);
    process.exit(0);
  }
  const { present, checks } = checkEnv(localEnv);
  console.log('이름(값은 출력하지 않음)');
  for (const [n, ok] of Object.entries(present)) console.log(`  ${ok ? '✅' : '❌'} ${n}`);
  for (const n of OPTIONAL_NAMES) console.log(`  ${localEnv[n] ? '✅' : '—'} ${n}(선택)`);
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
  if (process.argv.includes('--db')) {
    const env = readLocalEnv(root);
    console.log('SUPABASE_DB_URL 진단(참·거짓만, 값 없음)');
    for (const [k, v] of Object.entries(diagnoseDbUrl(env.SUPABASE_DB_URL, env.SUPABASE_URL))) {
      console.log(`  ${v ? '예' : '아니요'} ${k}`);
    }
  }
  console.log(fail === 0 ? 'env:check 통과' : `env:check 실패 ${fail}개`);
  process.exit(fail === 0 ? 0 : 1);
}
