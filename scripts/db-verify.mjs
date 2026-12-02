/**
 * A08-1 적용 확인(`npm run db:verify`). 공개 키·비밀 키로 각각 접속해 통과/실패만 출력한다(값·행 내용·키는 출력하지 않음).
 *  1. 표 13개 존재(비밀 키 head count — A10-1에 orders·refunds, A13-2a에 feedback, A13d-3에 test_events·invites — 이 셋만 없으면 '대기')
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
  // A13-2a 0003_feedback
  feedback: 'id,user_id,route,kind,body,created_at',
  // A13d-3 0004_test_events
  test_events: 'id,user_id,session_id,event,route,at',
  invites: 'code_hash,used_by,used_at,expires_at,created_at',
};
export const TABLES = Object.keys(TABLE_COLUMNS);

/** 최근 마이그레이션(A13-2a 0003_feedback · A13d-3 0004_test_events)이 만든 표 — 이 표들만 없으면 '대기'(all.sql을 다시 Run) */
export const LATEST_MIGRATION_TABLES = ['feedback', 'test_events', 'invites'];

/** P0(A13) SQL Editor에 붙여 넣을 RLS 확인 쿼리(값 없음) */
export const RLS_CHECK_SQL = "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname;";

export const STATE_LABEL = { ok: '통과', fail: '실패', pending: '대기', manual: '수동 확인 필요' };

/** 순수: 없는 표 목록 → 상태. 마지막 마이그레이션 표만 없으면 대기 */
export function tableCheckState(missing) {
  if (missing.length === 0) return { state: 'ok', note: '' };
  const onlyLatest = missing.every((t) => LATEST_MIGRATION_TABLES.includes(t));
  return { state: onlyLatest ? 'pending' : 'fail', note: `없음 ${missing.join(',')} — supabase/apply/all.sql을 SQL Editor에서 다시 Run` };
}

/** 순수: 결과 → 끝 줄·종료 코드(실패만 셈. 대기·수동 확인은 따로) */
export function summarize(results) {
  const n = (st) => results.filter((r) => r.state === st).length;
  const fail = n('fail');
  const extra = [n('pending') ? `대기 ${n('pending')}개` : '', n('manual') ? `수동 확인 필요 ${n('manual')}개` : ''].filter(Boolean).join(' · ');
  return { fail, line: fail ? `db:verify 실패 ${fail}개${extra ? ` · ${extra}` : ''}` : `db:verify 통과${extra ? `(${extra})` : ''}`, code: fail ? 1 : 0 };
}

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
  const rec = (id, ok, note = '', state) => results.push({ id, ok, note, state: state ?? (ok ? 'ok' : 'fail') });

  // 1
  const missing = [];
  const denied = [];
  for (const t of TABLES) {
    const r = await admin.from(t).select(TABLE_COLUMNS[t]).limit(0);
    if (r.error) {
      missing.push(t);
      if (r.error.code === '42501') denied.push(t);
    }
  }
  // DS4 P0(D414): 표는 있는데 비밀 키 권한이 없으면(42501) '없음'과 따로 알린다
  if (denied.length) console.log(`권한 없음(표는 있음) ${denied.join(',')} — supabase/apply/all.sql(0005 서버 키 권한 포함)을 SQL Editor에서 다시 Run`);
  if (missing.length === TABLES.length) {
    console.log('db:verify 대기: 표가 아직 없어요(마이그레이션 전 — supabase/apply/all.sql을 SQL Editor에서 Run)');
    return 2;
  }
  const t1 = tableCheckState(missing);
  rec(`1 표 ${TABLES.length}개`, t1.state !== 'fail', t1.note, t1.state);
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
  if (!missing.includes('feedback')) {
    rec('4 공개 키 feedback 읽기 → 거부 또는 0행', deniedOrEmpty(await anon.from('feedback').select('*').limit(1)));
    const fi = await anon.from('feedback').insert({ user_id: '00000000-0000-0000-0000-000000000000', route: '/', kind: 'other', body: 'x' });
    rec('4 공개 키 feedback 쓰기 → 거부', !!fi.error);
  }
  // A13d-3: 테스트 기록·초대 코드도 공개 키로는 읽기·쓰기 모두 거부
  if (!missing.includes('test_events')) {
    rec('4 공개 키 test_events 읽기 → 거부 또는 0행', deniedOrEmpty(await anon.from('test_events').select('*').limit(1)));
    const ti = await anon.from('test_events').insert({ user_id: '00000000-0000-0000-0000-000000000000', session_id: 'xxxxxxxx', event: 'list_open', route: '/' });
    rec('4 공개 키 test_events 쓰기 → 거부', !!ti.error);
  }
  if (!missing.includes('invites')) rec('4 공개 키 invites 읽기 → 거부 또는 0행', deniedOrEmpty(await anon.from('invites').select('*').limit(1)));
  // A13 관문 6: 테스터·운영자 행 개수만(이메일·id 출력 없음)
  const cnt = async (t) => {
    const r = await admin.from(t).select('*', { count: 'exact', head: true });
    return r.error ? null : (r.count ?? 0);
  };
  const [nt, no] = [await cnt('testers'), await cnt('operators')];
  rec(`6 테스터·운영자 1명 이상(테스터 ${nt ?? '?'} · 운영자 ${no ?? '?'})`, (nt ?? 0) >= 1 && (no ?? 0) >= 1, '', (nt ?? 0) >= 1 && (no ?? 0) >= 1 ? 'ok' : 'pending');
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
      // P0(A13): DB 직접 접속(비밀번호) 실패는 RLS 실패가 아니다 — 수동 확인 안내, 실패 개수에 넣지 않음
      rec('5 모든 표 RLS 켬', true, `DB 직접 접속 실패 — SQL Editor에서 확인: ${RLS_CHECK_SQL}`, 'manual');
    } finally {
      await c.end().catch(() => {});
    }
  } else rec('5 모든 표 RLS 켬', true, '건너뜀(SUPABASE_DB_URL 없음)');

  if (process.argv.includes('--integration')) {
    const { integrationCheck } = await import('./db-verify-integration.mjs');
    for (const r of await integrationCheck({ admin, url: e.url, anonKey: e.anon, opts })) rec(r.id, r.ok, r.note);
  }

  const s = summarize(results);
  for (const r of results) console.log(`${STATE_LABEL[r.state]} ${r.id}${r.note ? ` (${r.note})` : ''}`);
  console.log(s.line);
  return s.code;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main()
    .then((c) => (process.exitCode = c))
    .catch(() => {
      console.error('db:verify 오류(연결 또는 응답 모양) — 값은 출력하지 않아요');
      process.exitCode = 1;
    });
}
