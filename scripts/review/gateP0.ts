/**
 * A13-4 `npm run report:gate-p0` — A13 내부 관문(팀원 사용 테스트 H-69 직전) 점검표 → docs/pivot/GATE_A13.md(생성 파일, 손으로 고치지 않음).
 * 항목마다 자동 판정(✅ 통과 · ❌ 실패 · 대기)과 근거 명령. 값(이메일·키·주소)은 쓰지 않고 판정·개수만.
 * 바깥 접속: 1번 GitHub(gh) · 5·6번 Supabase(db:verify) — 표에 적힌 명령 그대로. 12번은 docs/pivot/DEPLOY_URL.txt가 있을 때만 `check:deploy`(GET만, A13d-1).
 * 실행 시각은 쓰지 않는다(같은 상태면 같은 글). 종료 코드는 늘 0(보고 전용).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { baseFromArgs, localServerVersion, runDeployChecks, type FetchLike } from '../check-deploy';
import { FIRST_SCREEN_JS_BUDGET_KB } from '../check-dist';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const GATE_FILE = path.join(ROOT, 'docs', 'pivot', 'GATE_A13.md');
export const DEPLOY_URL_FILE = path.join(ROOT, 'docs', 'pivot', 'DEPLOY_URL.txt');

export type Verdict = 'pass' | 'fail' | 'wait';
export interface GateRow {
  n: number;
  item: string;
  verdict: Verdict;
  how: string;
  note: string;
}

const MARK: Record<Verdict, string> = { pass: '✅', fail: '❌', wait: '대기' };

function run(cmd: string, args: string[]): { code: number; out: string } {
  // npm·npx는 Windows에서 .cmd라 셸이 필요하고, git·gh는 실행 파일이라 셸 없이(인자 따옴표가 깨지지 않게)
  const shell = process.platform === 'win32' && (cmd === 'npm' || cmd === 'npx');
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell, timeout: 600_000 });
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}\n${r.stderr ?? ''}` };
}
const vitest = (files: string[]) => run('npx', ['vitest', 'run', ...files]);

/** 순수: db:verify 출력 → 5번(표·RLS)·6번(테스터·운영자) 판정 */
export function parseDbVerify(out: string, code: number): { tables: { verdict: Verdict; note: string }; people: { verdict: Verdict; note: string } } {
  if (/db:verify 대기/.test(out)) return { tables: { verdict: 'wait', note: '표가 아직 없음(all.sql Run 전)' }, people: { verdict: 'wait', note: '표가 아직 없음' } };
  const pending = /^대기 1 표/m.test(out);
  const manual = /^수동 확인 필요 5/m.test(out);
  const tables: { verdict: Verdict; note: string } =
    code !== 0 ? { verdict: 'fail', note: '실패 항목 있음(db:verify 출력 확인)' } : pending ? { verdict: 'wait', note: '0003·0004 표(feedback·test_events·invites) 중 없는 것 있음 — SQL Editor에서 all.sql 다시 Run' } : { verdict: 'pass', note: manual ? 'RLS는 SQL Editor 수동 확인(DB 직접 접속 실패)' : '' };
  const m = /6 테스터·운영자 1명 이상\(테스터 (\S+) · 운영자 (\S+)\)/.exec(out);
  const people: { verdict: Verdict; note: string } = !m
    ? { verdict: 'wait', note: '개수를 읽지 못함' }
    : Number(m[1]) >= 1 && Number(m[2]) >= 1
      ? { verdict: 'pass', note: `테스터 ${m[1]} · 운영자 ${m[2]}` }
      : { verdict: 'wait', note: `테스터 ${m[1]} · 운영자 ${m[2]}` };
  return { tables, people };
}

/** 순수: /api/health 응답 → 12번 판정 */
export function parseHealth(body: unknown): { verdict: Verdict; note: string } {
  const b = body as { ok?: unknown; serverEnabled?: unknown; provider?: unknown } | null;
  if (!b || b.ok !== true) return { verdict: 'fail', note: '응답 모양이 다름' };
  return b.serverEnabled === true && (b.provider === 'fake' || b.provider === 'toss') ? { verdict: 'pass', note: `serverEnabled true · provider ${String(b.provider)}` } : { verdict: 'fail', note: `serverEnabled ${String(b.serverEnabled)} · provider ${String(b.provider)}` };
}

/** 순수: 표 → 마크다운 */
export function gateMarkdown(rows: readonly GateRow[]): string {
  const count = (v: Verdict) => rows.filter((r) => r.verdict === v).length;
  return [
    '# A13 내부 관문 점검(GATE_A13)',
    '',
    '`npm run report:gate-p0`가 만든 파일(손으로 고치지 않음). 판정: ✅ 통과 · ❌ 실패 · 대기(사람 할 일·자료 대기). 값(이메일·키·주소)은 적지 않는다.',
    '',
    '| # | 항목 | 판정 | 근거 명령 | 메모 |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.n} | ${r.item} | ${MARK[r.verdict]} | \`${r.how}\` | ${r.note} |`),
    '',
    `통과 ${count('pass')} · 실패 ${count('fail')} · 대기 ${count('wait')} (전체 ${rows.length})`,
    '',
  ].join('\n');
}

async function main(): Promise<number> {
  const rows: GateRow[] = [];
  const add = (n: number, item: string, verdict: Verdict, how: string, note = '') => rows.push({ n, item, verdict, how, note });

  // 1
  const gh = run('gh', ['repo', 'view', '--json', 'visibility']);
  const vis = /"visibility"\s*:\s*"(\w+)"/.exec(gh.out)?.[1];
  add(1, '저장소 비공개', vis === 'PRIVATE' ? 'pass' : vis ? 'fail' : 'wait', 'gh repo view --json visibility', vis ?? 'gh로 확인하지 못함');
  // 2
  const tracked = run('git', ['ls-files']).out.split(/\r?\n/);
  const leaked = tracked.filter((f) => /(^|\/)\.env(\.local|\.production)?$/.test(f) || f.startsWith('.vercel/') || f.includes('_sources/'));
  const sec = fs.existsSync(path.join(ROOT, 'dist')) ? run('npm', ['run', 'check:secrets']) : { code: 0, out: '' };
  add(2, '비밀 값 추적 없음', leaked.length === 0 && sec.code === 0 ? 'pass' : 'fail', 'git ls-files · npm run check:secrets', leaked.length ? `추적 중 ${leaked.length}개` : '');
  // 3
  add(3, 'H62B_APPROVED === false', vitest(['tests/a08/gates-lock.test.ts']).code === 0 ? 'pass' : 'fail', 'vitest tests/a08/gates-lock');
  // 4
  add(4, '실결제 가드(test_ 키만·LIVE_KEY_BLOCKED·화면도 막음)', vitest(['tests/a10/pay-provider.test.ts', 'tests/a13/a13-3-toss.test.tsx']).code === 0 ? 'pass' : 'fail', 'vitest tests/a10/pay-provider tests/a13/a13-3-toss');
  // 5·6
  const dv = run('npm', ['run', 'db:verify']);
  const p = parseDbVerify(dv.out, dv.code);
  add(5, 'DB 표·RLS 적용', p.tables.verdict, 'npm run db:verify', p.tables.note);
  add(6, '테스터·운영자 1명 이상', p.people.verdict, 'npm run db:verify(6번 — 개수만)', p.people.note);
  // 7
  add(7, '서버 흐름(요청→결제→결과→리포트→환불)', run('npm', ['run', 'smoke:server']).code === 0 ? 'pass' : 'fail', 'npm run smoke:server');
  // 8
  const tag = run('git', ['tag', '-l', 'review-full-a13']).out.trim();
  add(8, '전체 화면 검사 0·0', tag.includes('review-full-a13') ? 'pass' : 'wait', 'npm run review:screens(전체) → 태그 review-full-a13', tag ? '태그 있음' : 'A13-5 전')
  ;
  // 9
  // tel: 링크는 글자 'tel:' 또는 도움 함수 telHref(src/data/brokers.ts) 호출로만 만들어진다 — 로그인·내 요청·리포트·운영·결제·의견 화면에 없어야(a13-auth 규칙).
  // 단지 상세 '주변 중개사무소'(src/app/complex)는 A07에서 정한 공개 사무소 전화 링크라 이 항목 밖.
  const telGrep = run('git', ['grep', '-l', '-E', "[`'\"]tel:|telHref\\(", '--', 'src/features/auth', 'src/features/report', 'src/features/pay', 'src/features/feedback', 'src/app/ops', 'src/app/check', 'src/app/report']);
  const appSrc = telGrep.out.includes('fatal') ? 'grep 오류' : telGrep.out.trim();
  const ok9 = vitest(['tests/pivot/no-score.test.ts', 'tests/a08/schema-pglite.test.ts']).code === 0 && !appSrc;
  add(9, '점수·순위·추천 없음 · 대표자명 없음 · 새 화면 tel: 링크 없음', ok9 ? 'pass' : 'fail', 'vitest tests/pivot/no-score tests/a08/schema-pglite · git grep tel:', appSrc ? `tel: 링크 파일 ${appSrc.split(/\r?\n/).length}개` : '');
  // 10
  if (fs.existsSync(path.join(ROOT, 'dist'))) {
    const cd = run('npx', ['tsx', 'scripts/check-dist.ts', '--strict']);
    const kb = /첫 화면 JS\([^)]*\): gzip ([\d.]+)KB/.exec(cd.out)?.[1];
    add(10, `크기 상한(첫 화면 ${FIRST_SCREEN_JS_BUDGET_KB}KB·화면별)`, cd.code === 0 ? 'pass' : 'fail', 'npm run build → check:dist --strict', kb ? `첫 화면 ${kb}KB` : '');
  } else add(10, `크기 상한(첫 화면 ${FIRST_SCREEN_JS_BUDGET_KB}KB·화면별)`, 'wait', 'npm run build → check:dist --strict', 'dist 없음(npm run build 먼저)');
  // 11
  add(11, '공시가격 공개 규칙(H-67)', vitest(['tests/a13/p1-pubprice-publish.test.ts']).code === 0 ? 'pass' : 'fail', 'vitest tests/a13/p1-pubprice-publish');
  // 12
  // A13d-1: 주소가 있으면 check:deploy(읽기만) 전체를 돌려 판정
  const dep = baseFromArgs([], DEPLOY_URL_FILE);
  if (dep.base) {
    const r = await runDeployChecks(dep.base, fetch as unknown as FetchLike, localServerVersion(ROOT));
    const fails = r.checks.filter((c) => !c.ok);
    add(12, 'Vercel 새 프로젝트(배포 점검)', fails.length ? 'fail' : 'pass', 'npm run check:deploy', fails.length ? `실패 ${fails.length}개: ${fails.map((c) => c.n).join('·')}번` : `통과 ${r.checks.length}개`);
  } else add(12, 'Vercel 새 프로젝트(배포 점검)', 'wait', '수동(영현 님) — docs/pivot/DEPLOY_URL.txt에 주소 → npm run check:deploy', 'VERCEL_SETUP.md 순서, 배포는 영현 님이 Vercel 화면에서');
  // 13
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  const files = ['docs/pivot/TEAM_TEST_GUIDE.md', 'src/server/handlers/feedback.ts', 'supabase/migrations/0003_feedback.sql', 'scripts/seed-demo.ts'];
  const missing = [...files.filter((f) => !fs.existsSync(path.join(ROOT, f))), ...(['seed:demo', 'tester:add'].filter((s) => !pkg.scripts[s]).map((s) => `npm run ${s}`))];
  add(13, '팀원 안내서·의견 보내기·시연 자료', missing.length ? 'fail' : 'pass', 'TEAM_TEST_GUIDE.md · /api/feedback · seed:demo', missing.join(', '));

  fs.writeFileSync(GATE_FILE, gateMarkdown(rows));
  for (const r of rows) console.log(`${MARK[r.verdict]} ${r.n} ${r.item}${r.note ? ` — ${r.note}` : ''}`);
  console.log(`report:gate-p0 → ${path.relative(ROOT, GATE_FILE)}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) void main().then((c) => (process.exitCode = c));
