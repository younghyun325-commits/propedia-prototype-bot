/**
 * A13-2b `npm run seed:demo -- --email <주소>` — 팀원 테스트 시연 자료(비밀 키). 표가 있을 때만.
 *  ① 제출 상태 요청 1건 ② 가짜 결제 완료 + 운영자 결과가 든 완료 요청 1건(L1·L2·L3 각 1항목 + 무응답 환불 1항목).
 *  모든 요청 is_test = true. 자료는 화면 검사 가짜 자료와 같은 함수(src/features/review/fixtures demoSeedPlan — 결과는 verifyItem 엔진).
 *  통화 기록(call_logs)은 넣지 않는다(항목 결과는 공개용 칸만 — 운영 콘솔 시연용 테스트 사무소는 `npm run seed:test-brokers`를 그대로 씀).
 * `npm run seed:demo -- --clean --email <주소>` — 그 계정의 is_test 요청(과 딸린 항목·주문·환불·통화 기록·동의)만 지운다.
 * 출력은 "만든 행 n개 / 지운 행 n개"만(이메일·id·값 출력 없음). 표가 없으면 "표 없음: USER_TODO 2번 먼저"로 0 종료.
 * (지시의 .mjs 대신 .ts — 가짜 자료 함수(TypeScript)를 그대로 다시 쓰려고 tsx로 돈다.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { SupabaseClient } from '@supabase/supabase-js';
import { demoSeedPlan } from '../src/features/review/fixtures';
import { CONSENT_TEXTS, consentTextHash } from '../src/engine/check/consentHash';
// @ts-expect-error — .mjs
import { parseEnv, supabaseOrigin } from './env-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argOf = (argv: string[], k: string) => {
  const i = argv.indexOf(k);
  return i >= 0 ? (argv[i + 1] ?? null) : null;
};

/** 순수: 계획 → 만들 행 수(요청·항목·동의·주문·환불, 통화 기록 제외) */
export function plannedRowCount(plan: Awaited<ReturnType<typeof demoSeedPlan>>): number {
  return plan.requests.reduce((n, r) => n + 1 + 1 + r.items.length + (r.order ? 1 + 1 : 0), 0);
}

async function userIdByEmail(a: SupabaseClient, email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await a.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error('사용자 목록을 읽지 못했어요');
    const u = data.users.find((x) => (x.email ?? '').toLowerCase() === email);
    if (u) return u.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

const ok = <T>(r: { data: T | null; error: unknown }): T => {
  if (r.error || r.data === null) throw new Error('db_error');
  return r.data;
};

export async function seed(a: SupabaseClient, userId: string, now: Date): Promise<number> {
  const plan = await demoSeedPlan(now);
  const textHash = await consentTextHash();
  const ops = ok(await a.from('operators').select('user_id').limit(1)) as { user_id: string }[];
  const operatorId = ops[0]?.user_id ?? userId;
  let made = 0;
  for (const r of plan.requests) {
    const consent = ok(await a.from('consents').insert({ user_id: userId, text_version: CONSENT_TEXTS.text_version, text_hash: textHash, items: ['server_store', 'call_proxy'] }).select('id').single()) as { id: string };
    const req = ok(
      await a
        .from('check_requests')
        .insert({ user_id: userId, status: r.status, payload: r.payload, payload_hash: `seed-demo-${r.key}`, consent_id: consent.id, script_hash: 'seed-demo', is_test: true })
        .select('id')
        .single(),
    ) as { id: string };
    made += 2;
    const items = ok(await a.from('check_items').insert(r.items.map((i) => ({ ...i, request_id: req.id }))).select('id')) as { id: string }[];
    made += items.length;
    if (r.order) {
      const order = ok(
        await a
          .from('orders')
          .insert({ request_id: req.id, user_id: userId, provider_order_id: `pb_seed${crypto.randomUUID().replace(/-/g, '').slice(0, 28)}`, amount_krw: r.order.amount_krw, status: r.order.status, provider: 'fake', is_test: true, paid_at: now.toISOString() })
          .select('id')
          .single(),
      ) as { id: string };
      ok(await a.from('refunds').insert({ order_id: order.id, item_id: items[r.order.refundItemIndex]!.id, amount_krw: r.order.refundKrw, reason: '답을 받지 못해 환불', operator_id: operatorId }).select('id'));
      made += 2;
    }
  }
  return made;
}

/** 테스트 사무소가 있는가(운영 콘솔 결과 입력에 필요 — 없으면 seed:test-brokers 안내만) */
export async function hasTestBrokers(a: SupabaseClient): Promise<boolean> {
  const r = await a.from('brokers').select('id').eq('is_test', true).limit(1);
  return !r.error && (r.data ?? []).length > 0;
}

export async function clean(a: SupabaseClient, userId: string): Promise<number> {
  const reqs = ok(await a.from('check_requests').select('id,consent_id').eq('user_id', userId).eq('is_test', true)) as { id: string; consent_id: string }[];
  if (!reqs.length) return 0;
  const ids = reqs.map((r) => r.id);
  const items = ok(await a.from('check_items').select('id').in('request_id', ids)) as { id: string }[];
  const orders = ok(await a.from('orders').select('id').in('request_id', ids)) as { id: string }[];
  const itemIds = items.map((i) => i.id);
  const refunds = orders.length ? (ok(await a.from('refunds').select('id').in('order_id', orders.map((o) => o.id))) as unknown[]) : [];
  const logs = itemIds.length ? (ok(await a.from('call_logs').select('id').in('item_id', itemIds)) as unknown[]) : [];
  // 요청을 지우면 항목·주문(→ 환불)·통화 기록은 on delete cascade. 동의는 요청이 가리키므로 요청 다음에 지운다
  ok(await a.from('check_requests').delete().in('id', ids).select('id'));
  const consents = [...new Set(reqs.map((r) => r.consent_id))];
  ok(await a.from('consents').delete().in('id', consents).select('id'));
  return reqs.length + items.length + orders.length + refunds.length + logs.length + consents.length;
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const email = argOf(argv, '--email')?.trim().toLowerCase() ?? null;
  if (!email) {
    console.error('사용법: npm run seed:demo -- --email <테스터 주소>  ·  npm run seed:demo -- --clean --email <주소>');
    return 1;
  }
  const f = path.join(ROOT, '.env.local');
  const env = fs.existsSync(f) ? (parseEnv(fs.readFileSync(f, 'utf8')) as Record<string, string>) : {};
  const url = supabaseOrigin(process.env.SUPABASE_URL || env.SUPABASE_URL || '') as string;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    console.error('Supabase 주소·비밀 키가 없어요(npm run env:check)');
    return 1;
  }
  const { createClient } = await import('@supabase/supabase-js');
  const a = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const probe = await a.from('check_requests').select('id').limit(0);
  const probe2 = await a.from('orders').select('id').limit(0);
  if (probe.error || probe2.error) {
    console.log('표 없음: USER_TODO 2번 먼저');
    return 0;
  }
  const userId = await userIdByEmail(a, email);
  if (!userId) {
    console.error('그 이메일의 계정이 없어요(먼저 npm run tester:add)');
    return 1;
  }
  if (argv.includes('--clean')) {
    console.log(`지운 행 ${await clean(a, userId)}개`);
    return 0;
  }
  console.log(`만든 행 ${await seed(a, userId, new Date())}개`);
  if (!(await hasTestBrokers(a))) console.log('테스트 사무소가 없어요 — 운영 콘솔 시연 전 npm run seed:test-brokers');
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main()
    .then((c) => (process.exitCode = c))
    .catch(() => {
      console.error('seed:demo 실패(연결 또는 표 모양) — 값은 출력하지 않아요');
      process.exitCode = 1;
    });
}
