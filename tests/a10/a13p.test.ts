/** A13p 배포 준비: /api/health 모양, CSP Supabase, 서버 묶음 ↔ api 경로(정적), 환경 변수 표 = 코드 스캔, smoke:server 흐름. 네트워크 없음. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { handleHealth, healthBody } from '../../src/server/health';
import { smokeServer } from '../../scripts/smoke-server';
// @ts-expect-error — .mjs
import { VERCEL_NAMES } from '../../scripts/env-check.mjs';

const ROOT = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const walk = (dir: string): string[] =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : /\.tsx?$/.test(d.name) ? [`${dir}/${d.name}`] : []));

describe('/api/health', () => {
  it('{ok, serverEnabled, provider, bundleVersion}만 — 값·키·주소 없음', async () => {
    const env = { SERVER_ENABLED: 'true', SUPABASE_URL: 'https://abcd.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_zzzz', PAYMENT_PROVIDER: 'fake' };
    const r = handleHealth(new Request('http://localhost/api/health'), env);
    const text = await r.text();
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(['build', 'bundleVersion', 'ok', 'provider', 'serverEnabled']);
    expect(JSON.parse(text)).toMatchObject({ ok: true, serverEnabled: true, provider: 'fake' });
    expect(text).not.toMatch(/key|secret|url|supabase|sb_/i);
  });
  it('꺼짐·live 키는 serverEnabled false · provider blocked', () => {
    expect(healthBody({}).serverEnabled).toBe(false);
    expect(healthBody({ PAYMENT_PROVIDER: 'toss', TOSS_SECRET_KEY: 'live_sk_x' }).provider).toBe('blocked');
  });
  it('POST는 405', () => expect(handleHealth(new Request('http://localhost/api/health', { method: 'POST' }), {}).status).toBe(405));
});

describe('CSP(보고 전용)', () => {
  it('connect-src에 https·wss Supabase, 기존 항목 그대로, 막는 CSP 없음', () => {
    const v = JSON.parse(read('vercel.json')) as { headers: { headers: { key: string; value: string }[] }[] };
    const all = v.headers.flatMap((h) => h.headers);
    const ro = all.find((x) => x.key === 'Content-Security-Policy-Report-Only')!.value;
    const connect = ro.split(';').map((s) => s.trim()).find((s) => s.startsWith('connect-src'))!;
    // A13-3(D373) 토스 결제위젯 호스트 추가(기존 항목 유지)
    expect(connect).toBe("connect-src 'self' https://api.vworld.kr https://*.supabase.co wss://*.supabase.co https://*.tosspayments.com");
    expect(ro).toContain("script-src 'self' https://*.tosspayments.com");
    expect(ro).toContain('frame-src https://*.tosspayments.com');
    expect(ro).toContain("img-src 'self' data: blob: https://api.vworld.kr");
    expect(all.some((x) => x.key === 'Content-Security-Policy')).toBe(false);
  });
});

describe('서버 묶음 ↔ api 함수(정적)', () => {
  it('api/*.ts가 넘기는 경로 이름은 모두 묶음이 처리한다', () => {
    const bundle = read('api/_lib/serverBundle.js');
    const files = walk('api').filter((f) => read(f).includes("from '../_lib/serverBundle.js'") || read(f).includes("from './_lib/serverBundle.js'"));
    // me · check/create · ops/call-result · ops/brokers · ops/refund · pay/create-order · pay/confirm · health · A13-2a feedback · ops/feedback · A13d-3 test-event · invite/redeem
    expect(files.length).toBe(12);
    for (const f of files) {
      const m = /handleServerFromEnv\(req, process\.env, '([a-z-]+)'\)/.exec(read(f));
      expect(m, f).not.toBeNull();
      const route = m![1]!;
      expect(bundle.includes(`route === "${route}"`), `${f} → ${route}`).toBe(true);
      expect(read('api/_lib/serverBundle.d.ts')).toContain(`'${route}'`);
    }
    expect(bundle).toContain('export {');
    expect(bundle).toMatch(/handleServerFromEnv/);
  });
});

describe('환경 변수 표', () => {
  it('서버·MCP 코드가 읽는 이름은 모두 표(넣음·넣지 않음·Vercel 자동)에 있다', () => {
    const src = [...walk('api'), ...walk('src/server'), ...walk('src/mcp')].map(read).join('\n');
    const names = new Set([...src.matchAll(/(?:process\.env|env)\.([A-Z][A-Z0-9_]+)/g)].map((m) => m[1]!));
    const auto = ['VERCEL_URL', 'VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_GIT_COMMIT_SHA', 'VERCEL_REGION', 'PROPEDIA_DIAG', 'NODE_ENV'];
    const known = new Set([...VERCEL_NAMES.required, ...VERCEL_NAMES.optional, ...VERCEL_NAMES.never, ...auto]);
    expect([...names].filter((n) => !known.has(n))).toEqual([]);
  });
  it('VERCEL_SETUP.md가 모든 이름을 적고, 넣지 않는 것에 DB 주소·OIDC·오디세이', () => {
    const doc = read('docs/pivot/VERCEL_SETUP.md');
    for (const n of [...VERCEL_NAMES.required, ...VERCEL_NAMES.optional, ...VERCEL_NAMES.never]) expect(doc, n).toContain(`\`${n}\``);
    expect(VERCEL_NAMES.never).toEqual(expect.arrayContaining(['SUPABASE_DB_URL', 'VERCEL_OIDC_TOKEN', 'ODSAY_API_KEY']));
    expect(doc).toContain('PAYMENT_PROVIDER=fake');
  });
});

describe('smoke:server', () => {
  it('요청 → 주문 → 가짜 결제 → 운영 결과 → 완료 → 리포트 읽기 → 환불 모두 통과', async () => {
    const rows = await smokeServer();
    expect(rows.filter((r) => !r.ok)).toEqual([]);
    expect(rows).toHaveLength(10); // HF1: 10 게이트웨이 경유 12개 경로
  });
});
