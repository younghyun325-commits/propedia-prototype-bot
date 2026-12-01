/**
 * A08-1 적용 확인(`npm run db:verify`). 공개 키·비밀 키로 각각 접속해 통과/실패만 출력한다(값·행 내용·키는 출력하지 않음).
 *  1. 표 10개 존재(비밀 키 head count — A10-1에 orders·refunds)
 *  2. 공개 키(로그인 없음) check_requests select → 0행 또는 권한 오류
 *  3. 공개 키 check_requests insert → 거부
 *  4. 공개 키 brokers·call_logs·testers select → 거부 또는 0행
 *  5. 모든 표 relrowsecurity(SUPABASE_DB_URL이 있을 때만 — 없으면 '건너뜀')
 *  6. (A08-3) `-- --integration`: 테스트 사용자로 요청 1건 → 본인은 읽힘 · 다른 사용자는 안 읽힘 → 정리
 * 표가 없으면(마이그레이션 전) '대기'로 끝낸다(종료 코드 2).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv, supabaseOrigin } from './env-check.mjs';
import { ROOT } from './db-migrate.mjs';

/** 표 → 확인할 칸(마이그레이션 0001_core와 같게). head 요청은 없는 표에도 오류를 주지 않아 `select(칸).limit(0)`으로 본다 */
export const TABLE_COLUMNS = {
  operators: 'user_id,role,created_at',
  testers: 'id,email,kakao_sub,note,created_at',
  consents: 'id,user_id,text_version,text_hash,items,agreed_at',
  check_requests: 'id,user_id,status,payload,payload_hash,consent_id,script_hash,is_test,created_at,updated_at',
  check_items: 'id,request_id,complex_id,area_band,status,level,result,updated_at',
  brokers: 'id,office_name,phone,opted_out,is_test,created_at',
  call_logs: 'id,item_id,broker_id,operator_id,placed_at,outcome,result,script_hash',
  audit_events: 'id,actor,action,target,at',
  // A10-1 0002_orders
  orders: 'id,request_id,user_id,provider_order_id,amount_krw,status,provider,provider_payment_key,is_test,paid_at,created_at,updated_at',
  refunds: 'id,order_id,item_id,amount_krw,reason,operator_id,created_at',
};
export const TABLES = Object.keys(TABLE_COLUMNS);

/** 순수: 거부로 볼 응답(오류가 있거나, 데이터가 없거나 0행) */
export function deniedOrEmpty(res) {
  return !!res.error || !res.data || (Array.isArray(res.data) && res.data.length === 0);
}

function readEnv() {
  const f = path.join(ROOT, '.env.local');
  const env = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const g = (n) => process.env[n] || env[n] || '';
  return { url: supabaseOrigin(g('SUPABASE_URL')), anon: g('VITE_SUPABASE_ANON_KEY'), service: g('SUPABASE_SERVICE_ROLE_KEY'), dbUrl: g('SUPABASE_DB_URL') };
}

async function main() {
  const e = readEnv();
  if (!e.url || !e.anon || !e.service) {
    console.log('db:verify 대기: Supabase 주소·키가 없어요(npm run env:check)');
    return 2;
  }
  const { createClient } = await import('@supabase/supabase-js');
  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(e.url, e.service, opts);
  const anon = createClient(e.url, e.anon, opts);
  const results = [];
  const rec = (id, ok, note = '') => results.push({ id, ok, note });

  // 1
  const missing = [];
  for (const t of TABLES) {
    const r = await admin.from(t).select(TABLE_COLUMNS[t]).limit(0);
    if (r.error) missing.push(t);
  }
  if (missing.length === TABLES.length) {
    console.log('db:verify 대기: 표가 아직 없어요(마이그레이션 전 — supabase/apply/all.sql을 SQL Editor에서 Run)');
    return 2;
  }
  rec(`1 표 ${TABLES.length}개`, missing.length === 0, missing.length ? `없음 ${missing.join(',')} — supabase/apply/all.sql을 Run` : '');
  // 2
  rec('2 공개 키 check_requests 읽기 → 0행 또는 거부', deniedOrEmpty(await anon.from('check_requests').select('id').limit(1)));
  // 3
  const ins = await anon.from('check_requests').insert({ user_id: '00000000-0000-0000-0000-000000000000', payload: {}, payload_hash: 'x', consent_id: '00000000-0000-0000-0000-000000000000', script_hash: 'x' });
  rec('3 공개 키 check_requests 쓰기 → 거부', !!ins.error);
  // 4
  for (const t of ['brokers', 'call_logs', 'testers']) rec(`4 공개 키 ${t} 읽기 → 거부 또는 0행`, deniedOrEmpty(await anon.from(t).select('*').limit(1)));
  // A10-1: 결제 표(로그인 없음)는 읽기·쓰기 모두 거부, 결제 키 열은 따로 골라도 거부
  if (!missing.includes('orders')) {
    rec('4 공개 키 orders 읽기 → 거부 또는 0행', deniedOrEmpty(await anon.from('orders').select('id').limit(1)));
    rec('4 공개 키 orders 결제 키 열 → 거부 또는 0행', deniedOrEmpty(await anon.from('orders').select('provider_payment_key').limit(1)));
    const oi = await anon.from('orders').insert({ request_id: '00000000-0000-0000-0000-000000000000', user_id: '00000000-0000-0000-0000-000000000000', provider_order_id: 'pb_x', amount_krw: 1, provider: 'fake' });
    rec('4 공개 키 orders 쓰기 → 거부', !!oi.error);
  }
  if (!missing.includes('refunds')) rec('4 공개 키 refunds 읽기 → 거부 또는 0행', deniedOrEmpty(await anon.from('refunds').select('*').limit(1)));
  // 5
  if (e.dbUrl) {
    const { default: pg } = await import('pg');
    const c = new pg.Client({ connectionString: e.dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await c.connect();
      const r = await c.query("select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1)", [TABLES]);
      const off = r.rows.filter((x) => !x.relrowsecurity).map((x) => x.relname);
      rec('5 모든 표 RLS 켬', off.length === 0 && r.rows.length === TABLES.length, off.join(','));
    } catch {
      rec('5 모든 표 RLS 켬', false, '접속 실패');
    } finally {
      await c.end().catch(() => {});
    }
  } else rec('5 모든 표 RLS 켬', true, '건너뜀(SUPABASE_DB_URL 없음)');

  if (process.argv.includes('--integration')) {
    const { integrationCheck } = await import('./db-verify-integration.mjs');
    for (const r of await integrationCheck({ admin, url: e.url, anonKey: e.anon, opts })) rec(r.id, r.ok, r.note);
  }

  let fail = 0;
  for (const r of results) {
    if (!r.ok) fail += 1;
    console.log(`${r.ok ? '통과' : '실패'} ${r.id}${r.note ? ` (${r.note})` : ''}`);
  }
  console.log(fail ? `db:verify 실패 ${fail}개` : 'db:verify 통과');
  return fail ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main()
    .then((c) => (process.exitCode = c))
    .catch(() => {
      console.error('db:verify 오류(연결 또는 응답 모양) — 값은 출력하지 않아요');
      process.exitCode = 1;
    });
}
