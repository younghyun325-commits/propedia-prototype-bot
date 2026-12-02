// @vitest-environment node
/**
 * HF1 P1 — 서버 API 12개의 지금 동작을 고정한다(게이트웨이로 합치기 전·뒤에 같은 결과여야 한다).
 * `invoke`는 Vercel과 같은 방식으로 부른다: 그 HTTP 메서드 이름으로 내보낸 함수를 부르고, 내보내지 않은 메서드면 405(플랫폼 응답).
 * 각 경로마다 ① 맞는 메서드 + 서버 환경 변수 없음(SERVER_DISABLED, health는 200) ② 틀린 메서드 405 ③ 로그인 없음(가짜 저장소, 경로 이름 그대로)을 본다.
 * 정상 성공 흐름(테스터·운영자·결제)은 tests/a08·a10·a13·a13d와 `npm run smoke:server`가 이미 본다(같은 처리 함수 handleServerRoute).
 */
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleServerRoute, type ServerRoute } from '../../src/server/entry';
import { fakeDeps, fakeState, req } from '../a08/fakeDb';

const routesSeen: string[] = [];
vi.mock('../../api/_lib/serverBundle.js', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../../api/_lib/serverBundle.js')>();
  return {
    ...orig,
    handleServerFromEnv: (r: Request, env: Record<string, string | undefined>, route: Parameters<typeof orig.handleServerFromEnv>[2]) => {
      routesSeen.push(route);
      return orig.handleServerFromEnv(r, env, route);
    },
  };
});

const ROOT = path.resolve(__dirname, '../..');

/** 정답지: 앱(src/)·스크립트가 부르는 주소 = 옛 api 파일 = serverBundle 경로 이름 */
export const ENDPOINTS: { path: string; method: 'GET' | 'POST'; route: ServerRoute | 'health'; oldFile: string }[] = [
  { path: '/api/me', method: 'GET', route: 'me', oldFile: 'api/me.ts' },
  { path: '/api/health', method: 'GET', route: 'health', oldFile: 'api/health.ts' },
  { path: '/api/check/create', method: 'POST', route: 'check-create', oldFile: 'api/check/create.ts' },
  { path: '/api/ops/brokers', method: 'GET', route: 'ops-brokers', oldFile: 'api/ops/brokers.ts' },
  { path: '/api/ops/call-result', method: 'POST', route: 'ops-call-result', oldFile: 'api/ops/call-result.ts' },
  { path: '/api/ops/refund', method: 'POST', route: 'ops-refund', oldFile: 'api/ops/refund.ts' },
  { path: '/api/pay/confirm', method: 'POST', route: 'pay-confirm', oldFile: 'api/pay/confirm.ts' },
  { path: '/api/pay/create-order', method: 'POST', route: 'pay-create-order', oldFile: 'api/pay/create-order.ts' },
  { path: '/api/feedback', method: 'POST', route: 'feedback', oldFile: 'api/feedback.ts' },
  { path: '/api/ops/feedback', method: 'GET', route: 'ops-feedback', oldFile: 'api/ops/feedback.ts' },
  { path: '/api/invite/redeem', method: 'POST', route: 'invite-redeem', oldFile: 'api/invite/redeem.ts' },
  { path: '/api/test-event', method: 'POST', route: 'test-event', oldFile: 'api/test-event.ts' },
];

type Handler = (r: Request) => Promise<Response>;
/** Vercel 방식 호출: 경로 → 함수 파일 → 메서드 이름 내보내기 */
async function invoke(p: string, method: string, body?: unknown): Promise<Response> {
  const e = ENDPOINTS.find((x) => x.path === p);
  if (!e) throw new Error(`표에 없는 경로 ${p}`);
  const mod = (await import(path.join(ROOT, e.oldFile))) as Record<string, unknown>;
  const h = mod[method] as Handler | undefined;
  if (typeof h !== 'function') return new Response('Method Not Allowed', { status: 405 }); // 플랫폼 405(내보내지 않은 메서드)
  return h(new Request(`http://localhost${p}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }) }));
}

const SERVER_ENV = ['SERVER_ENABLED', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY', 'PAYMENT_PROVIDER', 'TOSS_SECRET_KEY', 'TOSS_CLIENT_KEY', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'];
beforeEach(() => {
  routesSeen.length = 0;
  for (const k of SERVER_ENV) vi.stubEnv(k, '');
});
afterEach(() => vi.unstubAllEnvs());

describe('HF1 P1 서버 API 12개 지금 동작', () => {
  it('경로는 12개, 겹침 없음', () => {
    expect(ENDPOINTS).toHaveLength(12);
    expect(new Set(ENDPOINTS.map((e) => e.path)).size).toBe(12);
    expect(new Set(ENDPOINTS.map((e) => e.route)).size).toBe(12);
  });

  for (const e of ENDPOINTS) {
    describe(`${e.method} ${e.path}`, () => {
      it('맞는 메서드 + 서버 환경 변수 없음 → 묶음의 그 경로 이름으로 넘기고 응답을 그대로 돌려준다', async () => {
        const r = await invoke(e.path, e.method, e.method === 'POST' ? {} : undefined);
        expect(routesSeen).toEqual([e.route]);
        expect(r.headers.get('content-type')).toBe('application/json; charset=utf-8');
        expect(r.headers.get('cache-control')).toBe('no-store');
        if (e.route === 'health') {
          expect(r.status).toBe(200);
          const b = (await r.json()) as Record<string, unknown>;
          expect(Object.keys(b).sort()).toEqual(['bundleVersion', 'ok', 'provider', 'serverEnabled']);
          expect(b.ok).toBe(true);
          expect(b.serverEnabled).toBe(false);
        } else {
          expect(r.status).toBe(503);
          expect(await r.json()).toEqual({ error: 'SERVER_DISABLED' });
        }
      });

      it('틀린 메서드 → 405', async () => {
        const wrong = e.method === 'GET' ? 'POST' : 'GET';
        const r = await invoke(e.path, wrong, wrong === 'POST' ? {} : undefined);
        expect(r.status).toBe(405);
        expect(routesSeen).toEqual([]); // 처리 함수까지 가지 않는다
      });

      if (e.route !== 'health') {
        it('로그인 없음(가짜 저장소) → 401', async () => {
          const r = await handleServerRoute(req(e.path, { method: e.method, ...(e.method === 'POST' ? { body: {} } : {}) }), e.route as ServerRoute, fakeDeps(fakeState()));
          expect(r.status).toBe(401);
        });
      }
    });
  }
});
