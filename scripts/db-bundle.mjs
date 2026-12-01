/**
 * A10-1 `npm run db:bundle` — supabase/migrations/*.sql을 순서대로 붙여 넣기 파일 하나(supabase/apply/all.sql)로.
 * 마이그레이션마다 db:migrate와 같은 한 트랜잭션 글(applyFileText)이라 이미 0001을 Run한 사용자도 all.sql만 한 번 붙여 넣으면 된다(다시 실행 안전).
 * 마이그레이션별 붙여 넣기 파일(supabase/apply/<version>.sql)도 함께 다시 만든다. 접속하지 않는다. `-- --check`면 쓰지 않고 같은지만.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { APPLY_DIR, applyFileText, listMigrations } from './db-migrate.mjs';

export const ALL_SQL = path.join(APPLY_DIR, 'all.sql');

/** 순수: 마이그레이션 목록 → all.sql 글 */
export function bundleText(migrations) {
  const head = [
    '-- all — npm run db:bundle이 supabase/migrations/*.sql을 순서대로 이어 붙인 붙여 넣기 파일(손으로 고치지 않음).',
    '-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 마이그레이션마다 한 트랜잭션이고 다시 실행해도 안전합니다.',
    `-- 포함: ${migrations.map((m) => m.version).join(', ')}`,
    '',
  ].join('\n');
  return head + migrations.map((m) => applyFileText(m.version, m.sql)).join('\n');
}

export function expectedFiles() {
  const ms = listMigrations().map((m) => ({ version: m.version, sql: fs.readFileSync(m.file, 'utf8') }));
  const files = ms.map((m) => ({ file: path.join(APPLY_DIR, `${m.version}.sql`), text: applyFileText(m.version, m.sql) }));
  files.push({ file: ALL_SQL, text: bundleText(ms) });
  return files;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const check = process.argv.includes('--check');
  let stale = 0;
  fs.mkdirSync(APPLY_DIR, { recursive: true });
  for (const { file, text } of expectedFiles()) {
    const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (cur === text) continue;
    stale += 1;
    if (!check) fs.writeFileSync(file, text);
    console.log(`${check ? '다름' : '씀'} ${path.basename(file)}`);
  }
  if (check && stale) {
    console.error('db:bundle: 붙여 넣기 파일이 마이그레이션과 달라요 — npm run db:bundle');
    process.exit(1);
  }
  console.log(`db:bundle: ${stale ? `${stale}개 ${check ? '다름' : '씀'}` : '같아요'} → supabase/apply/all.sql`);
}
