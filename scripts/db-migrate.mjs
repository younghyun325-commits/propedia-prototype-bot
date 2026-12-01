/**
 * A08-1 마이그레이션 적용(`npm run db:migrate`).
 * 방법 A: .env.local에 SUPABASE_DB_URL이 있으면 `pg`로 supabase/migrations/*.sql을 파일 이름 순서대로, 아직 안 한 것만 한 번씩(트랜잭션) 적용하고
 *        public.schema_migrations(version, applied_at)에 남긴다.
 * 방법 B: 없으면 아무 데도 접속하지 않고 supabase/apply/<version>.sql(SQL Editor에 그대로 붙여 넣을 한 파일)만 만든다.
 * `-- --write-apply`는 접속하지 않고 붙여 넣기 파일만 다시 만든다(테스트가 같은지 본다).
 * 접속 문자열·비밀번호는 출력하지 않는다(오류 글에서 postgres://*** 로 가림).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from './env-check.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
export const APPLY_DIR = path.join(ROOT, 'supabase', 'apply');

export const SCHEMA_MIGRATIONS_SQL = `create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;`;

export function listMigrations(dir = MIGRATIONS_DIR) {
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f))
    .sort()
    .map((f) => ({ version: f.replace(/\.sql$/, ''), file: path.join(dir, f) }));
}

/** 순수: 붙여 넣기 파일 글(한 트랜잭션, 이미 적용됐어도 다시 실행 안전) */
export function applyFileText(version, sql) {
  const body = sql.replace(/\r\n/g, '\n').trimEnd();
  return [
    `-- ${version} — npm run db:migrate가 supabase/migrations/${version}.sql로 만든 붙여 넣기 파일(손으로 고치지 않음).`,
    '-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 다시 실행해도 안전합니다.',
    'begin;',
    SCHEMA_MIGRATIONS_SQL,
    '',
    body,
    '',
    `insert into public.schema_migrations (version) values ('${version}') on conflict (version) do nothing;`,
    'commit;',
    '',
  ].join('\n');
}

/** 순수: 오류 글에서 접속 문자열을 가린다 */
export function maskSecrets(text, secrets = []) {
  let out = String(text).replace(/postgres(ql)?:\/\/[^\s'"]+/gi, 'postgres://***');
  for (const s of secrets) if (s && s.length >= 6) out = out.split(s).join('***');
  return out;
}

export function writeApplyFiles() {
  fs.mkdirSync(APPLY_DIR, { recursive: true });
  const out = [];
  for (const m of listMigrations()) {
    const f = path.join(APPLY_DIR, `${m.version}.sql`);
    fs.writeFileSync(f, applyFileText(m.version, fs.readFileSync(m.file, 'utf8')));
    out.push(path.relative(ROOT, f));
  }
  return out;
}

async function migrateWithPg(dbUrl) {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query(SCHEMA_MIGRATIONS_SQL);
    const done = new Set((await client.query('select version from public.schema_migrations')).rows.map((r) => r.version));
    let n = 0;
    for (const m of listMigrations()) {
      if (done.has(m.version)) continue;
      await client.query('begin');
      try {
        await client.query(fs.readFileSync(m.file, 'utf8'));
        await client.query('insert into public.schema_migrations (version) values ($1)', [m.version]);
        await client.query('commit');
        n += 1;
        console.log(`적용 ${m.version}`);
      } catch (e) {
        await client.query('rollback');
        throw e;
      }
    }
    console.log(n ? `db:migrate 적용 ${n}개` : 'db:migrate 적용할 것 없음');
  } finally {
    await client.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const f = path.join(ROOT, '.env.local');
  const env = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const dbUrl = process.env.SUPABASE_DB_URL || env.SUPABASE_DB_URL;
  const files = writeApplyFiles();
  if (process.argv.includes('--write-apply') || !dbUrl) {
    console.log(`붙여 넣기 파일: ${files.join(', ')}`);
    if (!dbUrl && !process.argv.includes('--write-apply')) {
      console.log('SUPABASE_DB_URL이 없어 접속하지 않았어요(방법 B). Supabase SQL Editor에 위 파일을 붙여 넣고 Run 하세요.');
    }
  } else {
    try {
      await migrateWithPg(dbUrl);
    } catch (e) {
      let pw = '';
      try {
        pw = decodeURIComponent(new URL(dbUrl).password);
      } catch {
        /* 모양이 틀려도 접속 문자열 전체는 가린다 */
      }
      console.error(`db:migrate 실패: ${maskSecrets(e && e.message ? e.message : e, [dbUrl, pw])}`);
      process.exitCode = 1;
    }
  }
}
