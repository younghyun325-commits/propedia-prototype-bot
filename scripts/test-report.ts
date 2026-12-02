/**
 * A13d-3b `npm run test:report` — 팀원 테스트(H-69) 결과 묶음(비밀 키). test_events + feedback을 읽어
 * docs/pivot/TEAM_TEST_RESULT.md(생성 파일, **git 무시**)를 쓴다. A14 지시문의 입력.
 * - 테스터별이 아니라 **세션별 익명 번호**(T1, T2… — 처음 기록 시각 순). 이메일·user_id·세션 id 원문은 쓰지 않는다.
 * - 세션마다: 과제 5개 도달 여부 · 걸린 시간(분) · 가장 오래 머문 화면 · 중간에 그만둔 단계.
 * - 의견: 유형별 개수 + 본문(서버가 이미 전화번호·이메일 모양을 가린 것) 목록.
 * 표가 없으면 "표 없음: all.sql 먼저"를 출력하고 0으로 끝낸다. 순수 함수(`buildTestReport`)는 시험이 부른다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FEEDBACK_KIND_LABEL, type FeedbackKind } from '../src/shared/feedback';
// @ts-expect-error — .mjs
import { parseEnv, supabaseOrigin } from './env-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RESULT_FILE = path.join(ROOT, 'docs', 'pivot', 'TEAM_TEST_RESULT.md');

export interface EventRow {
  session_id: string;
  event: string;
  route: string;
  at: string;
}
export interface FeedbackRow {
  kind: string;
  route: string;
  body: string;
  created_at: string;
}

/** 과제 5개(TEAM_TEST_GUIDE 2절) ↔ 도달로 보는 이벤트 */
export const TASKS = [
  { n: 1, name: '7문항으로 조건 만들기', reach: ['start_done'] },
  { n: 2, name: '리스트에서 비교', reach: ['list_open'] },
  { n: 3, name: '단지 상세', reach: ['complex_open'] },
  { n: 4, name: '확인 담기 → 요청 → 테스트 결제', reach: ['check_submit'] },
  { n: 5, name: '리포트 읽기', reach: ['report_open'] },
] as const;

/** 순수: 화면 경로를 묶음 이름으로(단지·요청 id는 지움) */
export function screenOf(route: string): string {
  return route
    .replace(/^\/complex\/[^/]+/, '/complex/:id')
    .replace(/^\/me\/requests\/[^/]+/, '/me/requests/:id')
    .replace(/^\/pay\/(?!success$|fail$)[^/]+/, '/pay/:id')
    .replace(/^\/report\/[^/]+/, '/report/:id');
}

export interface SessionSummary {
  label: string;
  reached: boolean[];
  paid: boolean;
  minutes: number;
  longest: { screen: string; minutes: number } | null;
  quitAt: string | null;
  events: number;
}

/** 순수: 세션 하나 요약 */
export function summarizeSession(label: string, rows: EventRow[]): SessionSummary {
  const ev = [...rows].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const names = new Set(ev.map((e) => e.event));
  const reached = TASKS.map((t) => t.reach.some((r) => names.has(r)));
  const t0 = Date.parse(ev[0]!.at);
  const t1 = Date.parse(ev.at(-1)!.at);
  const dwell = new Map<string, number>();
  for (let i = 0; i < ev.length - 1; i += 1) {
    const s = screenOf(ev[i]!.route);
    dwell.set(s, (dwell.get(s) ?? 0) + (Date.parse(ev[i + 1]!.at) - Date.parse(ev[i]!.at)));
  }
  let longest: SessionSummary['longest'] = null;
  for (const [screen, ms] of [...dwell].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    longest = { screen, minutes: Math.round(ms / 6000) / 10 };
    break;
  }
  const done = reached[4] === true;
  return { label, reached, paid: names.has('pay_done'), minutes: Math.round((t1 - t0) / 6000) / 10, longest, quitAt: done ? null : ev.at(-1)!.event, events: ev.length };
}

/** 순수: 전체 → Markdown(값·id 없음) */
export function buildTestReport(events: EventRow[], feedback: FeedbackRow[], asOf: string): string {
  const bySession = new Map<string, EventRow[]>();
  for (const e of events) bySession.set(e.session_id, [...(bySession.get(e.session_id) ?? []), e]);
  const ordered = [...bySession.values()].sort((a, b) => {
    const fa = a.map((x) => x.at).sort()[0]!;
    const fb = b.map((x) => x.at).sort()[0]!;
    return fa < fb ? -1 : fa > fb ? 1 : 0;
  });
  const sessions = ordered.map((rows, i) => summarizeSession(`T${i + 1}`, rows));
  const L: string[] = [
    '# 팀원 테스트 결과 (생성 파일 — `npm run test:report`, git에 넣지 않음)',
    '',
    `- 기준: ${asOf} · 세션 ${sessions.length}개 · 화면 기록 ${events.length}건 · 의견 ${feedback.length}건`,
    '- 세션은 탭마다 무작위 번호라 한 사람이 여러 세션일 수 있다. 번호(T1…)는 처음 기록 순이고 사람과 연결하지 않는다.',
    `- 과제 도달 기준: ${TASKS.map((t) => `${t.n} ${t.name} = \`${t.reach.join('`·`')}\``).join(' · ')}`,
    '',
    '## 1. 세션별',
    '',
    '| 세션 | 과제1 | 과제2 | 과제3 | 과제4 | 과제5 | 테스트 결제 | 걸린 시간(분) | 가장 오래 머문 화면 | 그만둔 단계 | 기록 수 |',
    '|---|---|---|---|---|---|---|---:|---|---|---:|',
  ];
  for (const s of sessions)
    L.push(
      `| ${s.label} | ${s.reached.map((r) => (r ? '✓' : '—')).join(' | ')} | ${s.paid ? '✓' : '—'} | ${s.minutes} | ${s.longest ? `${s.longest.screen} (${s.longest.minutes}분)` : '—'} | ${s.quitAt ?? '끝까지'} | ${s.events} |`,
    );
  if (!sessions.length) L.push('| (기록 없음) | | | | | | | | | | |');
  L.push('', '## 2. 과제별 도달', '', '| 과제 | 도달 세션 | 비율 |', '|---|---:|---:|');
  for (const [i, t] of TASKS.entries()) {
    const n = sessions.filter((s) => s.reached[i]).length;
    L.push(`| ${t.n} ${t.name} | ${n} | ${sessions.length ? Math.round((n / sessions.length) * 100) : 0}% |`);
  }
  const quits = new Map<string, number>();
  for (const s of sessions) if (s.quitAt) quits.set(s.quitAt, (quits.get(s.quitAt) ?? 0) + 1);
  L.push('', '## 3. 그만둔 단계(마지막 기록)', '');
  if (!quits.size) L.push('- 없음');
  for (const [k, n] of [...quits].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) L.push(`- \`${k}\` ${n}세션`);

  L.push('', '## 4. 의견', '', '| 유형 | 개수 |', '|---|---:|');
  const kinds = Object.keys(FEEDBACK_KIND_LABEL) as FeedbackKind[];
  for (const k of kinds) L.push(`| ${FEEDBACK_KIND_LABEL[k]} | ${feedback.filter((f) => f.kind === k).length} |`);
  L.push('', '본문(서버가 전화번호·이메일 모양을 `[가림]`으로 바꿔 저장한 것 그대로):', '');
  const sorted = [...feedback].sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  if (!sorted.length) L.push('- 없음');
  for (const f of sorted) L.push(`- [${FEEDBACK_KIND_LABEL[f.kind as FeedbackKind] ?? f.kind}] ${screenOf(f.route)} — ${f.body.replace(/\s+/g, ' ').replace(/\|/g, '\\|')}`);
  L.push('');
  return L.join('\n');
}

type Admin = { from: (t: string) => { select: (c: string) => { order: (c: string, o: { ascending: boolean }) => { range: (a: number, b: number) => Promise<{ data: unknown[] | null; error: unknown }> } } } };

async function readAll<T>(a: Admin, table: string, cols: string, orderBy: string): Promise<T[] | null> {
  const out: T[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const r = await a.from(table).select(cols).order(orderBy, { ascending: true }).range(from, from + 999);
    if (r.error) return null;
    out.push(...((r.data ?? []) as T[]));
    if ((r.data ?? []).length < 1000) break;
  }
  return out;
}

async function main(): Promise<number> {
  const f = path.join(ROOT, '.env.local');
  const env = fs.existsSync(f) ? (parseEnv(fs.readFileSync(f, 'utf8')) as Record<string, string>) : {};
  const url = supabaseOrigin(process.env.SUPABASE_URL || env.SUPABASE_URL || '') as string;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    console.error('Supabase 주소·비밀 키가 없어요(npm run env:check)');
    return 1;
  }
  const { createClient } = await import('@supabase/supabase-js');
  const a = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) as unknown as Admin;
  const events = await readAll<EventRow>(a, 'test_events', 'session_id,event,route,at', 'at');
  const feedback = await readAll<FeedbackRow>(a, 'feedback', 'kind,route,body,created_at', 'created_at');
  if (!events || !feedback) {
    console.log('표 없음: all.sql 먼저(SQL Editor에서 supabase/apply/all.sql 다시 Run)');
    return 0;
  }
  fs.writeFileSync(RESULT_FILE, buildTestReport(events, feedback, new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'));
  console.log(`test:report → docs/pivot/TEAM_TEST_RESULT.md (세션 ${new Set(events.map((e) => e.session_id)).size}개 · 기록 ${events.length}건 · 의견 ${feedback.length}건)`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main()
    .then((c) => (process.exitCode = c))
    .catch(() => {
      console.error('test:report 실패(연결 또는 표 모양) — 값은 출력하지 않아요');
      process.exitCode = 1;
    });
}
