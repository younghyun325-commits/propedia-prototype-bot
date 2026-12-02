/**
 * A13d-3c `npm run tester:invite -- --count 5` — 1회용 초대 코드 n개(1~20)를 만들어 **출력만** 한다(비밀 키).
 * invites 표에는 SHA-256 해시·만료(2027-01-10, 서울 끝)만 넣고 코드 원문은 어디에도 저장하지 않는다.
 * 팀원은 카카오 로그인 → `/me` "초대 코드 입력"에 코드를 넣으면 테스터가 된다(`POST /api/invite/redeem`). 기존 `tester:add`는 그대로.
 * 표가 없으면 "표 없음: all.sql 먼저"로 0 종료.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { formatInvite, INVITE_EXPIRES_AT, inviteHash, newInviteCode } from '../src/shared/invite';
// @ts-expect-error — .mjs
import { parseEnv, supabaseOrigin } from './env-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const INVITE_MAX_COUNT = 20;

/** 순수: --count 읽기(기본 5, 1~20 밖이면 null) */
export function countFrom(argv: string[]): number | null {
  const i = argv.indexOf('--count');
  if (i < 0) return 5;
  const n = Number(argv[i + 1]);
  return Number.isInteger(n) && n >= 1 && n <= INVITE_MAX_COUNT ? n : null;
}

/** 순수(무작위만 바깥): 코드 n개 + 저장할 행(해시만) */
export async function makeInvites(n: number, gen: () => string = () => newInviteCode()): Promise<{ codes: string[]; rows: { code_hash: string; expires_at: string }[] }> {
  const codes = new Set<string>();
  while (codes.size < n) codes.add(gen());
  const list = [...codes];
  return { codes: list.map(formatInvite), rows: await Promise.all(list.map(async (c) => ({ code_hash: await inviteHash(c), expires_at: INVITE_EXPIRES_AT }))) };
}

async function main(): Promise<number> {
  const n = countFrom(process.argv.slice(2));
  if (n === null) {
    console.error(`사용법: npm run tester:invite -- --count <1~${INVITE_MAX_COUNT}>`);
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
  if ((await a.from('invites').select('code_hash').limit(0)).error) {
    console.log('표 없음: all.sql 먼저(SQL Editor에서 supabase/apply/all.sql 다시 Run)');
    return 0;
  }
  const { codes, rows } = await makeInvites(n);
  const r = await a.from('invites').insert(rows);
  if (r.error) {
    console.error('초대 코드를 저장하지 못했어요(다시 실행해 주세요) — 값은 출력하지 않아요');
    return 1;
  }
  console.log(`초대 코드 ${codes.length}개(1회용, 2027-01-10까지 — 원문은 저장하지 않아 지금만 보여요):`);
  for (const c of codes) console.log(`  ${c}`);
  console.log('팀원: 카카오 로그인 → /me → "초대 코드 입력"에 하나씩.');
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main()
    .then((c) => (process.exitCode = c))
    .catch(() => {
      console.error('tester:invite 실패(연결 또는 표 모양) — 값은 출력하지 않아요');
      process.exitCode = 1;
    });
}
