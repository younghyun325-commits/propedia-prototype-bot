/**
 * A13d-1 `npm run check:deploy -- --url <주소>` — 배포 뒤 점검. **읽기만 한다(GET만, 쓰기 요청 0회).**
 * 주소를 주지 않으면 docs/pivot/DEPLOY_URL.txt 한 줄. 값(키·이메일·응답 본문)은 출력하지 않고 통과/실패와 이유 한 줄, 실패면 "고치는 곳".
 *
 * 요청 수(목록대로): health 1 · `/` 1 · 화면 5 · `/pro` 1 · 정적 자료 1 · 막혀야 할 파일 4 · 첫 화면 JS 1~3 = 14~16회.
 * 막혀야 할 파일은 404면 통과, 200인데 앱 첫 화면(index.html)과 같은 글이면 '주의'(실패 아님 — SPA 다시 쓰기가 받은 것, vercel.json 404 규칙이 배포에 반영되기 전, D382·D392),
 * 그 밖의 200은 실패. 주소는 `https://` 없이 적어도 받는다(D392).
 * 판정은 순수 함수(`runDeployChecks`, fetch를 넣어 줌) — 시험은 가짜 fetch. report:gate-p0 12번도 이 함수를 부른다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkFunctionCount } from './check-function-count';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEPLOY_URL_FILE = path.join(ROOT, 'docs', 'pivot', 'DEPLOY_URL.txt');

/** 상세 화면 표본(은마) — tests/app/complex/samples.ts와 같음 */
export const SAMPLE_COMPLEX_URL_ID = 'kapt-A13583507';
export const STATIC_DATA_PATH = '/data/gangnam/complex-master.json';
export const SPA_PATHS = ['/list', `/complex/${SAMPLE_COMPLEX_URL_ID}`, '/login', '/me', '/ops'] as const;
export const BLOCKED_PATHS = ['/.env', '/.env.local', '/supabase/apply/all.sql', '/docs/pivot/USER_TODO.md'] as const;
/** 첫 화면 JS에 있으면 안 되는 글(서버 비밀 키 모양·이름) */
export const SECRET_NEEDLES = ['sb_secret_', 'SUPABASE_SERVICE_ROLE_KEY', 'test_sk_'] as const;
export const MAX_JS_FILES = 3;

export const FIX = {
  health: 'Vercel → Settings → Environment Variables: SERVER_ENABLED=true · SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY · PAYMENT_PROVIDER(비우거나 fake) — docs/pivot/VERCEL_SETUP.md',
  bundle: '로컬과 배포 커밋이 다름 — Vercel Deployments에서 최신 main 커밋으로 다시 배포했는지(또는 로컬에서 npm run build:server)',
  provider: 'PAYMENT_PROVIDER를 비우거나 fake로(S7 — 팀원 테스트에서 toss는 쓰지 않음)',
  headers: 'vercel.json headers(X-Robots-Tag · Content-Security-Policy-Report-Only)가 배포에 반영됐는지 — 저장소 루트 vercel.json',
  spa: 'vercel.json rewrites(SPA 다시 쓰기) · Vercel 프로젝트의 Root Directory가 저장소 루트인지 · Output Directory dist',
  data: 'Vercel 빌드 명령 npm run build · Output Directory dist(public/data가 dist/data로 복사됨)',
  blocked: '저장소 파일이 그대로 공개됨 — Output Directory가 dist인지(저장소 루트가 아님)',
  secrets: '서버 키가 브라우저 묶음에 들어감 — VITE_ 이름으로 비밀 키를 넣지 않았는지(Vercel 환경 변수), npm run check:secrets',
  supabase: '로그인 돌아오는 주소: Supabase → Authentication → URL Configuration(Site URL·Redirect URLs에 배포 주소)',
  vworld: '지도 배경·WMS: 브이월드 키 서비스 URL에 배포 주소 등록(VWORLD_DOMAIN)',
} as const;

export interface DeployCheck {
  n: number;
  item: string;
  ok: boolean;
  /** 통과지만 살펴볼 것(D392 — 막혀야 할 파일이 404가 아니라 앱 첫 화면으로 옴) */
  warn?: boolean;
  reason: string;
  fix?: string;
}

export interface FetchLike {
  (url: string, init?: { method?: string; signal?: AbortSignal; redirect?: 'manual' | 'follow' }): Promise<{
    status: number;
    headers: { get(name: string): string | null };
    text(): Promise<string>;
  }>;
}

/** 순수: `/api/health` 본문 판정 */
export function judgeHealth(body: unknown, localVersion: string | null): { ok: boolean; reason: string; fix?: string } {
  const h = body as { ok?: unknown; serverEnabled?: unknown; provider?: unknown; bundleVersion?: unknown; build?: unknown } | null;
  if (!h || h.ok !== true) return { ok: false, reason: 'ok:true가 아님', fix: FIX.health };
  if (h.serverEnabled !== true) return { ok: false, reason: 'serverEnabled가 true가 아님', fix: FIX.health };
  if (h.provider !== 'fake') return { ok: false, reason: `provider가 fake가 아님(${String(h.provider)})`, fix: FIX.provider };
  if (localVersion && h.bundleVersion !== localVersion) return { ok: false, reason: `서버 묶음 버전이 로컬(${localVersion})과 다름(${String(h.bundleVersion)})`, fix: FIX.bundle };
  // DS7 P0(D429): 배포된 커밋 앞 7자리(없으면 옛 빌드 — 정보만)
  return { ok: true, reason: `serverEnabled · provider fake · 묶음 ${String(h.bundleVersion)} · 커밋 ${typeof h.build === 'string' ? h.build : '(표시 없음)'}` };
}

/** 순수: 첫 화면 HTML에서 JS 묶음 주소(엔트리 + modulepreload) 최대 n개 */
export function firstScreenScripts(html: string, n = MAX_JS_FILES): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<script[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g)) out.push(m[1]!);
  for (const m of html.matchAll(/<link[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+)"/g)) out.push(m[1]!);
  return [...new Set(out)].filter((u) => u.startsWith('/')).slice(0, n);
}

/** 순수: 앱 루트(index.html의 #root) */
export const hasAppRoot = (html: string) => /<div id="root"/.test(html);

/** 순수: JS 글에 비밀 모양이 있으면 그 이름들 */
export const secretsIn = (js: string): string[] => SECRET_NEEDLES.filter((s) => js.includes(s));

/** 서버 묶음 버전(api/_lib/serverBundle.js의 define) — 없으면 null */
export function localServerVersion(root = ROOT): string | null {
  try {
    const t = fs.readFileSync(path.join(root, 'api', '_lib', 'serverBundle.js'), 'utf8');
    return /SERVER_BUNDLE_VERSION = true \? "([0-9a-f]+)"/.exec(t)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function normalizeBase(raw: string): string | null {
  let s = raw.trim().split(/\r?\n/)[0]!.trim().replace(/\/+$/, '');
  // D392: 스킴 없이 적은 호스트 이름(예: x.vercel.app)은 https로 본다
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(s)) s = `https://${s}`;
  return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(s) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(s) ? s : null;
}

/** 점검 전체(읽기만). fetchFn은 GET만 받는다 — 시험에서 가짜로 바꾼다. */
export async function runDeployChecks(base: string, fetchFn: FetchLike, localVersion: string | null): Promise<{ checks: DeployCheck[]; requests: number }> {
  const checks: DeployCheck[] = [];
  let requests = 0;
  const get = async (p: string) => {
    requests++;
    try {
      const r = await fetchFn(`${base}${p}`, { method: 'GET', signal: AbortSignal.timeout(15_000), redirect: 'manual' });
      return { status: r.status, headers: r.headers, body: await r.text() };
    } catch {
      return null;
    }
  };
  const add = (n: number, item: string, ok: boolean, reason: string, fix?: string) => checks.push({ n, item, ok, reason, ...(ok ? {} : fix ? { fix } : {}) });

  // 1 health
  const h = await get('/api/health');
  if (!h) add(1, '/api/health', false, '접속 실패', FIX.health);
  else if (h.status !== 200) add(1, '/api/health', false, `HTTP ${h.status}`, FIX.health);
  else {
    let body: unknown = null;
    try {
      body = JSON.parse(h.body);
    } catch {
      /* JSON 아님 */
    }
    const j = judgeHealth(body, localVersion);
    add(1, '/api/health', j.ok, j.reason, j.fix);
  }

  // 2 `/` + 헤더
  const home = await get('/');
  const homeHtml = home?.status === 200 ? home.body : '';
  if (!home) add(2, '/ 첫 화면', false, '접속 실패', FIX.spa);
  else if (home.status !== 200 || !hasAppRoot(home.body)) add(2, '/ 첫 화면', false, home.status !== 200 ? `HTTP ${home.status}` : '앱 루트(#root) 없음', FIX.spa);
  else add(2, '/ 첫 화면', true, '200 · 앱 루트 있음');
  if (home) {
    const csp = home.headers.get('content-security-policy-report-only');
    const robots = (home.headers.get('x-robots-tag') ?? '').toLowerCase();
    const ok = !!csp && robots.includes('noindex');
    add(2, '/ 응답 헤더(CSP 보고 전용 · noindex)', ok, ok ? 'CSP 보고 전용 · X-Robots-Tag noindex' : [!csp && 'CSP 보고 전용 없음', !robots.includes('noindex') && 'X-Robots-Tag noindex 없음'].filter(Boolean).join(' · '), FIX.headers);
  }

  // 3 SPA 경로
  for (const p of SPA_PATHS) {
    const r = await get(p);
    const ok = !!r && r.status === 200 && hasAppRoot(r.body);
    add(3, `${p.startsWith('/complex/') ? '/complex/<표본>' : p} (SPA)`, ok, ok ? '200 · 앱 루트' : r ? `HTTP ${r.status}` : '접속 실패', p === '/login' ? `${FIX.spa} · ${FIX.supabase}` : FIX.spa);
  }

  // 4 /pro
  const pro = await get('/pro');
  add(4, '/pro (옛 투자 지도)', !!pro && pro.status === 200 && hasAppRoot(pro.body), pro ? `HTTP ${pro.status}` : '접속 실패', `${FIX.spa} · ${FIX.vworld}`);

  // 5 정적 자료
  const data = await get(STATIC_DATA_PATH);
  let dataOk = false;
  if (data?.status === 200) {
    try {
      JSON.parse(data.body);
      dataOk = true;
    } catch {
      /* 앱 HTML이 대신 옴 */
    }
  }
  add(5, `정적 자료 ${STATIC_DATA_PATH}`, dataOk, data ? (dataOk ? '200 · JSON' : data.status === 200 ? '200이지만 JSON 아님(HTML 대신 옴)' : `HTTP ${data.status}`) : '접속 실패', FIX.data);

  // 6 막혀야 할 파일
  for (const p of BLOCKED_PATHS) {
    const r = await get(p);
    const spaShell = !!r && r.status === 200 && !!homeHtml && r.body === homeHtml;
    const ok = !!r && (r.status === 404 || spaShell);
    add(6, `${p} 공개 안 됨`, ok, !r ? '접속 실패' : r.status === 404 ? '404' : spaShell ? '주의: 200이지만 앱 첫 화면(파일 아님) — 404 규칙이 배포에 반영됐는지' : `HTTP ${r.status} — 파일 내용이 보일 수 있음`, FIX.blocked);
    if (ok && spaShell) checks[checks.length - 1]!.warn = true;
  }

  // 7 첫 화면 JS 비밀 문자열
  const scripts = homeHtml ? firstScreenScripts(homeHtml) : [];
  if (scripts.length === 0) add(7, '첫 화면 JS 비밀 문자열', false, '첫 화면 HTML에서 JS 묶음을 찾지 못함', FIX.spa);
  else {
    const found = new Set<string>();
    let fetched = 0;
    for (const s of scripts) {
      const r = await get(s);
      if (r?.status === 200) {
        fetched++;
        for (const x of secretsIn(r.body)) found.add(x);
      }
    }
    const ok = fetched > 0 && found.size === 0;
    add(7, '첫 화면 JS 비밀 문자열', ok, found.size ? `발견: ${[...found].join(', ')}` : fetched === 0 ? 'JS 묶음을 받지 못함' : `묶음 ${fetched}개 검사 · 없음`, FIX.secrets);
  }
  return { checks, requests };
}

export function deployReport(base: string, r: { checks: DeployCheck[]; requests: number }): string {
  const lines = [`check:deploy ${base} (GET ${r.requests}회, 쓰기 0회)`];
  for (const c of r.checks) {
    lines.push(`${c.ok ? (c.warn ? '주의' : '통과') : '실패'} ${c.n} ${c.item} — ${c.reason}`);
    if (!c.ok && c.fix) lines.push(`    고치는 곳: ${c.fix}`);
  }
  const fail = r.checks.filter((c) => !c.ok).length;
  const warn = r.checks.filter((c) => c.ok && c.warn).length;
  const tail = warn ? ` · 주의 ${warn}개` : '';
  lines.push(fail ? `check:deploy 실패 ${fail}개 · 통과 ${r.checks.length - fail}개${tail}` : `check:deploy 통과(${r.checks.length}개${tail})`);
  return lines.join('\n');
}

export function baseFromArgs(argv: string[], file = DEPLOY_URL_FILE): { base: string | null; why: string } {
  const i = argv.indexOf('--url');
  const raw = i >= 0 ? argv[i + 1] ?? '' : fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (!raw.trim()) return { base: null, why: '주소 없음: --url <주소> 또는 docs/pivot/DEPLOY_URL.txt에 한 줄' };
  const base = normalizeBase(raw);
  return base ? { base, why: '' } : { base: null, why: '주소 모양이 아님(https://….vercel.app 한 줄)' };
}

async function main() {
  // HF1(D417): 로컬 서버 함수 수(네트워크 없음 — GET 횟수 규칙 밖). 넘으면 배포가 함수 단계에서 막힌다.
  const fn = checkFunctionCount();
  console.log(fn.line);
  if (!fn.ok) process.exitCode = 1;
  const { base, why } = baseFromArgs(process.argv.slice(2));
  if (!base) {
    console.log(`check:deploy 대기 — ${why}`);
    return;
  }
  const r = await runDeployChecks(base, fetch as unknown as FetchLike, localServerVersion());
  console.log(deployReport(base, r));
  if (r.checks.some((c) => !c.ok)) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) void main();
