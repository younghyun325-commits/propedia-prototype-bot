/**
 * A08-4 `npm run seed:test-brokers` — 가짜 테스트 사무소 3곳(is_test true, 상호 "[테스트] 사무소 n", 전화 010-0000-000n — 실제 번호 아님)을 brokers 표에 넣는다.
 * 이미 있으면(같은 상호) 다시 넣지 않는다. 비밀 키 사용, 출력은 건수만. 대표자명 칸은 표에 없다(D7).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv, supabaseOrigin } from './env-check.mjs';

export const TEST_BROKERS = [1, 2, 3].map((n) => ({ office_name: `[테스트] 사무소 ${n}`, phone: `010-0000-000${n}`, is_test: true, opted_out: false }));

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const f = path.join(root, '.env.local');
  const env = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const url = supabaseOrigin(process.env.SUPABASE_URL || env.SUPABASE_URL || '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    console.error('Supabase 주소·비밀 키가 없어요(npm run env:check)');
    return 1;
  }
  const { createClient } = await import('@supabase/supabase-js');
  const a = createClient(url, key, { auth: { persistSession: false } });
  const have = await a.from('brokers').select('office_name').in('office_name', TEST_BROKERS.map((b) => b.office_name));
  if (have.error) {
    console.error('brokers 표를 읽지 못했어요(마이그레이션 전이면 db:verify)');
    return 1;
  }
  const names = new Set((have.data ?? []).map((r) => r.office_name));
  const add = TEST_BROKERS.filter((b) => !names.has(b.office_name));
  if (add.length) {
    const r = await a.from('brokers').insert(add);
    if (r.error) {
      console.error('테스트 사무소를 넣지 못했어요');
      return 1;
    }
  }
  console.log(`테스트 사무소 추가됨 ${add.length}건(이미 있음 ${names.size}건)`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().then((c) => (process.exitCode = c));
