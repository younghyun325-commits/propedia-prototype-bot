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
import { ENDPOINTS } from './endpoints';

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


type Handler = (r: Request) => Promise<Response>;
/**
 * Vercel 방식 호출: 경로 → 함수 파일 → 메서드 이름 내보내기.
 * HF1 뒤: 12개 경로의 함수 파일은 api/gateway.ts 하나(vercel.json rewrite). `via`로 rewrite 뒤 주소 두 모양(원래 pathname · `/api/gateway?__r=`)을 다 본다.
 * (P1 커밋에서는 옛 파일 api/<경로>.ts를 불렀다 — oldFile 칸, 기대값은 그때와 같다.)
 */
async function invoke(p: string, method: string, body?: unknown, via: 'path' | 'query' = 'path'): Promise<Response> {
  const e = ENDPOINTS.find((x) => x.path === p);
  if (!e) throw new Error(`표에 없는 경로 ${p}`);
  const mod = (await import(path.join(ROOT, 'api/gateway.ts'))) as Record<string, unknown>;
  const h = mod[method] as Handler | undefined;
  if (typeof h !== 'function') return new Response('Method Not Allowed', { status: 405 }); // 플랫폼 405(내보내지 않은 메서드)
  const url = via === 'path' ? `http://localhost${p}` : `http://localhost/api/gateway?__r=${encodeURIComponent(p.slice('/api/'.length))}`;
  return h(new Request(url, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }) }));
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
      it.each(['path', 'query'] as const)('맞는 메서드 + 서버 환경 변수 없음 → 묶음의 그 경로 이름으로 넘기고 응답을 그대로 돌려준다(%s)', async (via) => {
        const r = await invoke(e.path, e.method, e.method === 'POST' ? {} : undefined, via);
        expect(routesSeen).toEqual([e.route]);
        expect(r.headers.get('content-type')).toBe('application/json; charset=utf-8');
        expect(r.headers.get('cache-control')).toBe('no-store');
        if (e.route === 'health') {
          expect(r.status).toBe(200);
          const b = (await r.json()) as Record<string, unknown>;
          expect(Object.keys(b).sort()).toEqual(['build', 'bundleVersion', 'ok', 'provider', 'serverEnabled']);
          expect(b.ok).toBe(true);
          expect(b.serverEnabled).toBe(false);
        } else {
          expect(r.status).toBe(503);
          expect(await r.json()).toEqual({ error: 'SERVER_DISABLED' });
        }
      });

      it.each(['path', 'query'] as const)('틀린 메서드 → 405(%s)', async (via) => {
        const wrong = e.method === 'GET' ? 'POST' : 'GET';
        const r = await invoke(e.path, wrong, wrong === 'POST' ? {} : undefined, via);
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
