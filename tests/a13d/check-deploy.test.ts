/** A13d-1 check:deploy — 가짜 fetch로 통과·실패 판정, 막혀야 할 파일, 비밀 문자열, GET만(쓰기 0회), noindex·robots.txt. */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BLOCKED_PATHS,
  baseFromArgs,
  deployReport,
  firstScreenScripts,
  judgeHealth,
  localServerVersion,
  normalizeBase,
  runDeployChecks,
  secretsIn,
  type FetchLike,
} from '../../scripts/check-deploy';

const BASE = 'https://propedia-bot-test.vercel.app';
const HTML = '<!doctype html><html><head><script type="module" crossorigin src="/assets/index-abc.js"></script><link rel="modulepreload" crossorigin href="/assets/vendor-def.js"></head><body><div id="root"></div></body></html>';
const OK_HEADERS: Record<string, string> = {
  'x-robots-tag': 'noindex, nofollow',
  'content-security-policy-report-only': "default-src 'self'",
};

type Route = { status: number; body: string; headers?: Record<string, string> };
function fakeFetch(over: Record<string, Route | 'throw'> = {}, log: { url: string; method?: string }[] = []): FetchLike {
  return async (url, init) => {
    log.push({ url, method: init?.method });
    const p = url.slice(BASE.length);
    const o = over[p];
    if (o === 'throw') throw new Error('net');
    const r: Route =
      o ??
      (p === '/api/health'
        ? { status: 200, body: JSON.stringify({ ok: true, serverEnabled: true, provider: 'fake', bundleVersion: 'v1' }) }
        : p === '/data/gangnam/complex-master.json'
          ? { status: 200, body: '{"rows":[]}' }
          : p.startsWith('/assets/')
            ? { status: 200, body: 'const a=1;' }
            : { status: 200, body: HTML, headers: OK_HEADERS });
    const h = r.headers ?? {};
    return { status: r.status, headers: { get: (n: string) => h[n.toLowerCase()] ?? null }, text: async () => r.body };
  };
}

describe('판정', () => {
  it('모두 정상 → 통과, GET만', async () => {
    const log: { url: string; method?: string }[] = [];
    const r = await runDeployChecks(BASE, fakeFetch({}, log), 'v1');
    expect(r.checks.filter((c) => !c.ok)).toEqual([]);
    expect(log.every((l) => l.method === 'GET')).toBe(true);
    expect(r.requests).toBe(log.length);
    expect(r.requests).toBeLessThanOrEqual(16);
    expect(deployReport(BASE, r)).toMatch(/check:deploy 통과/);
  });
  it('health: provider toss·묶음 버전 다름·serverEnabled false → 실패(고치는 곳 포함)', () => {
    expect(judgeHealth({ ok: true, serverEnabled: true, provider: 'toss', bundleVersion: 'v1' }, 'v1')).toMatchObject({ ok: false, fix: expect.stringMatching(/PAYMENT_PROVIDER/) });
    expect(judgeHealth({ ok: true, serverEnabled: true, provider: 'fake', bundleVersion: 'v0' }, 'v1').ok).toBe(false);
    expect(judgeHealth({ ok: true, serverEnabled: false, provider: 'fake' }, null)).toMatchObject({ ok: false, fix: expect.stringMatching(/SERVER_ENABLED/) });
    expect(judgeHealth(null, null).ok).toBe(false);
  });
  it('noindex 헤더가 없으면 실패', async () => {
    const r = await runDeployChecks(BASE, fakeFetch({ '/': { status: 200, body: HTML, headers: { 'content-security-policy-report-only': 'x' } } }), 'v1');
    expect(r.checks.find((c) => c.item.includes('응답 헤더'))).toMatchObject({ ok: false, reason: expect.stringMatching(/X-Robots-Tag/) });
  });
  it('막혀야 할 파일: 404 통과 · 앱 첫 화면과 같은 200 통과 · 다른 200 실패', async () => {
    const r = await runDeployChecks(BASE, fakeFetch({ '/.env': { status: 404, body: '' }, '/supabase/apply/all.sql': { status: 200, body: 'create table testers();' } }), 'v1');
    const six = r.checks.filter((c) => c.n === 6);
    expect(six).toHaveLength(BLOCKED_PATHS.length);
    expect(six.find((c) => c.item.startsWith('/.env '))?.ok).toBe(true);
    expect(six.find((c) => c.item.startsWith('/.env '))?.warn).toBeUndefined();
    // D392: 200 + 앱 첫 화면은 '주의'(실패 아님)
    expect(six.find((c) => c.item.startsWith('/.env.local'))).toMatchObject({ ok: true, warn: true, reason: expect.stringMatching(/주의.*앱 첫 화면/) });
    expect(deployReport(BASE, r)).toMatch(/주의 6 \/\.env\.local/);
    expect(six.find((c) => c.item.startsWith('/supabase'))).toMatchObject({ ok: false, fix: expect.stringMatching(/Output Directory/) });
  });
  it('비밀 문자열 검출', async () => {
    expect(secretsIn('x="sb_secret_abc";SUPABASE_SERVICE_ROLE_KEY')).toEqual(['sb_secret_', 'SUPABASE_SERVICE_ROLE_KEY']);
    const r = await runDeployChecks(BASE, fakeFetch({ '/assets/vendor-def.js': { status: 200, body: 'k="test_sk_zzz"' } }), 'v1');
    expect(r.checks.find((c) => c.n === 7)).toMatchObject({ ok: false, reason: '발견: test_sk_' });
  });
  it('정적 자료 대신 HTML이 오면 실패, 접속 실패도 실패', async () => {
    const r = await runDeployChecks(BASE, fakeFetch({ '/data/gangnam/complex-master.json': { status: 200, body: HTML }, '/login': 'throw' }), 'v1');
    expect(r.checks.find((c) => c.n === 5)?.ok).toBe(false);
    expect(r.checks.find((c) => c.item.startsWith('/login'))).toMatchObject({ ok: false, reason: '접속 실패', fix: expect.stringMatching(/URL Configuration/) });
  });
  it('JS 주소 추출 최대 3개 · 같은 출처만', () => {
    const h = `${HTML}<link rel="modulepreload" href="/assets/a.js"><link rel="modulepreload" href="/assets/b.js"><link rel="modulepreload" href="https://cdn.example/x.js">`;
    expect(firstScreenScripts(h)).toEqual(['/assets/index-abc.js', '/assets/vendor-def.js', '/assets/a.js']);
  });
});

describe('주소·버전·검색 막기', () => {
  it('주소 모양', () => {
    expect(normalizeBase('https://x.vercel.app/\n')).toBe('https://x.vercel.app');
    // D392: 스킴 없는 호스트는 https로
    expect(normalizeBase('x.vercel.app')).toBe('https://x.vercel.app');
    expect(normalizeBase('nope')).toBeNull();
    expect(normalizeBase('ftp://x.vercel.app')).toBeNull();
    expect(baseFromArgs(['--url', 'nope']).base).toBeNull();
    expect(baseFromArgs([], 'docs/pivot/__없는_파일__.txt')).toEqual({ base: null, why: expect.stringMatching(/DEPLOY_URL/) });
  });
  it('로컬 서버 묶음 버전을 읽음', () => expect(localServerVersion()).toMatch(/^[0-9a-f]{12}$/));
  it('vercel.json 모든 경로 noindex · robots.txt Disallow: /', () => {
    const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const all = v.headers.find((h) => h.source === '/(.*)');
    expect(all?.headers.find((h) => h.key === 'X-Robots-Tag')?.value).toBe('noindex, nofollow');
    expect(fs.readFileSync('public/robots.txt', 'utf8')).toBe('User-agent: *\nDisallow: /\n');
  });
  it('check:dist의 .txt 막기 예외는 루트 robots.txt 하나', async () => {
    const { FORBIDDEN_FILES } = await import('../../scripts/check-dist');
    const re = FORBIDDEN_FILES[0]!.re;
    expect(re.test('robots.txt')).toBe(false);
    expect(re.test('data/robots.txt')).toBe(true);
    expect(re.test('notes.txt')).toBe(true);
    expect(re.test('data/x.yaml')).toBe(true);
  });
  it('D392: vercel.json SPA 다시 쓰기가 민감 경로를 받지 않음(파일 없음 → 404), 앱 주소는 그대로', () => {
    const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8')) as { rewrites: { source: string; destination: string }[] };
    // 민감 경로를 빼는 규칙은 SPA 규칙 자체(첫 번째이자 유일한 catch-all) 안에 있어 그보다 앞서 판정된다
    // HF1(D415): 둘째 규칙은 서버 API 12개 → api/gateway(api/ 경로만 받음 — SPA 규칙과 겹치지 않음, tests/hf1/gateway.test.ts)
    expect(v.rewrites).toHaveLength(2);
    expect(v.rewrites[1]!.destination).toMatch(/^\/api\/gateway\?/);
    const spa = v.rewrites[0]!;
    expect(spa.destination).toBe('/index.html');
    const inner = /^\/\((.*)\)$/.exec(spa.source)?.[1];
    expect(inner).toBeTruthy();
    const re = new RegExp(`^/${inner}$`);
    for (const p of ['/.env', '/.env.local', '/supabase/apply/all.sql', '/docs/pivot/USER_TODO.md', ...BLOCKED_PATHS]) expect(re.test(p), p).toBe(false);
    for (const p of ['/', '/list', '/complex/kapt-A13583507', '/login', '/me', '/ops', '/pro', '/start']) expect(re.test(p), p).toBe(true);
    expect(re.test('/data/x.json')).toBe(false);
  });
  it('쓰기 요청 코드 없음(POST·PUT·DELETE)', () => {
    const src = fs.readFileSync('scripts/check-deploy.ts', 'utf8');
    expect(src).not.toMatch(/method:\s*'(POST|PUT|PATCH|DELETE)'/);
  });
});
