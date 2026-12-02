// @vitest-environment node
/**
 * HF1 게이트웨이(api/gateway.ts) — 라우트 표 ↔ vercel.json rewrite ↔ 앱이 부르는 주소가 같은지, 옛 7개 함수는 가로채지 않는지,
 * 경로 읽기 두 방식·404·405 Allow·예외 500. 함수 수 검사는 tests/hf1/function-count.test.ts.
 * 12개 경로 각각의 응답이 합치기 전과 같은지는 tests/hf1/api-behavior.test.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GATEWAY_ROUTES } from '../../api/_routes/index';
import * as gw from '../../api/gateway';
import { ENDPOINTS } from './endpoints';

const ROOT = path.resolve(__dirname, '../..');
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as { rewrites: { source: string; destination: string }[] };
const gatewayRewrite = vercel.rewrites.find((r) => r.destination.startsWith('/api/gateway'))!;
/** path-to-regexp `/api/:r(a|b)` → JS 정규식 `^/api/(a|b)$` */
const rewriteRe = new RegExp(`^${gatewayRewrite.source.replace(':r(', '(')}$`);
/** 옛 7개 함수(MCP·지도·연결 코드) — rewrite가 가로채면 안 된다 */
const KEEP = ['/api/mcp', '/api/wms', '/api/parcel-at', '/api/map-config', '/api/connect', '/api/connect/status', '/api/connect/take'];

afterEach(() => vi.restoreAllMocks());

describe('HF1 라우트 표 한 곳', () => {
  it('표 = P1 정답지(앱이 부르는 12개 주소·메서드)', () => {
    expect(GATEWAY_ROUTES.map((r) => `${r.methods.join(',')} ${r.path}`).sort()).toEqual(ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort());
  });

  it('앱(src/)·스크립트가 부르는 서버 API 주소는 모두 표에 있다(옛 7개 함수·원본 지도 주소 제외)', () => {
    const files = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        return e.isDirectory() ? files(p) : /\.(ts|tsx|mjs)$/.test(e.name) ? [p] : [];
      });
    const found = new Set<string>();
    for (const f of [...files(path.join(ROOT, 'src')), ...files(path.join(ROOT, 'scripts'))])
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/['"`](\/api\/(?:me|health|check|ops|pay|feedback|invite|test-event)[a-z/-]*)/g)) found.add(m[1]!.replace(/\/$/, ''));
    const known = new Set(GATEWAY_ROUTES.map((r) => r.path));
    // '/api/ops/' 같은 앞부분(주소 조립용)은 표 경로의 앞부분이면 된다
    for (const p of found) expect(known.has(p) || [...known].some((k) => k.startsWith(`${p}/`)), p).toBe(true);
  });

  it('vercel.json rewrite: 표의 모든 경로가 맞고, 옛 7개 함수·게이트웨이 자신·비슷한 경로는 맞지 않는다', () => {
    for (const r of GATEWAY_ROUTES) expect(rewriteRe.test(r.path), r.path).toBe(true);
    for (const p of [...KEEP, '/api/gateway', '/api/mex', '/api/me/x', '/api/ME', '/api/ops', '/api/pay', '/me', '/api/_routes/me']) expect(rewriteRe.test(p), p).toBe(false);
    // rewrite 패턴의 경로 수 = 표 경로 수(빠진 것·남는 것 없음)
    const inner = /:r\((.*)\)$/.exec(gatewayRewrite.source)![1]!.split('|').map((x) => `/api/${x}`).sort();
    expect(inner).toEqual(GATEWAY_ROUTES.map((r) => r.path).sort());
    expect(gatewayRewrite.destination).toBe('/api/gateway?__r=:r');
  });

  it('SPA 규칙은 그대로 첫째, api/ 경로는 받지 않는다', () => {
    expect(vercel.rewrites[0]!.destination).toBe('/index.html');
    const spa = new RegExp(`^${vercel.rewrites[0]!.source}$`);
    for (const r of GATEWAY_ROUTES) expect(spa.test(r.path), r.path).toBe(false);
  });
});

describe('HF1 경로 읽기', () => {
  const at = (url: string, method = 'GET') => new Request(url, { method });
  it('pathname과 __r 둘 다 같은 처리 함수로', () => {
    for (const r of GATEWAY_ROUTES) {
      const sub = r.path.slice('/api/'.length);
      expect(gw.resolveGatewayRoute(at(`http://x${r.path}`))).toBe(r);
      expect(gw.resolveGatewayRoute(at(`http://x/api/gateway?__r=${encodeURIComponent(sub)}`))).toBe(r);
      expect(gw.resolveGatewayRoute(at(`http://x/api/gateway?__r=${sub}&a=1`))).toBe(r);
    }
  });
  it('끝 / 하나는 무시, 대소문자는 구분, 모르는 경로는 없음', () => {
    expect(gw.resolveGatewayRoute(at('http://x/api/me/'))?.path).toBe('/api/me');
    expect(gw.resolveGatewayRoute(at('http://x/api/gateway?__r=me/'))?.path).toBe('/api/me');
    expect(gw.resolveGatewayRoute(at('http://x/api/ME'))).toBeNull();
    expect(gw.resolveGatewayRoute(at('http://x/api/me//'))).toBeNull();
    expect(gw.resolveGatewayRoute(at('http://x/api/gateway'))).toBeNull();
    expect(gw.resolveGatewayRoute(at('http://x/api/gateway?__r=mcp'))).toBeNull();
    expect(gw.resolveGatewayRoute(at('http://x/api/gateway?__r='))).toBeNull();
  });
});

describe('HF1 게이트웨이 응답', () => {
  it('표에 없는 경로 → 404 { error: not_found }', async () => {
    for (const u of ['http://x/api/gateway', 'http://x/api/gateway?__r=nope', 'http://x/api/nope']) {
      const r = await gw.GET(new Request(u));
      expect(r.status).toBe(404);
      expect(r.headers.get('content-type')).toBe('application/json; charset=utf-8');
      expect(await r.json()).toEqual({ error: 'not_found' });
    }
  });

  it('메서드가 다르면 405 + Allow(처리 함수를 부르지 않음), 모든 메서드 이름을 내보낸다', async () => {
    for (const m of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']) expect(typeof (gw as Record<string, unknown>)[m], m).toBe('function');
    for (const r of GATEWAY_ROUTES) {
      const spy = vi.spyOn(r, 'handler');
      for (const m of ['GET', 'POST', 'PUT', 'DELETE', 'HEAD', 'OPTIONS'].filter((x) => !(r.methods as readonly string[]).includes(x))) {
        const fn = (gw as unknown as Record<string, (q: Request) => Promise<Response>>)[m]!;
        const res = await fn(new Request(`http://x${r.path}`, { method: m }));
        expect(res.status, `${m} ${r.path}`).toBe(405);
        expect(res.headers.get('allow')).toBe(r.methods.join(', '));
      }
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it('처리 함수 응답은 그대로(같은 객체), 요청도 그대로 넘긴다', async () => {
    const r = GATEWAY_ROUTES.find((x) => x.path === '/api/me')!;
    const out = new Response('x', { status: 418, headers: { 'x-a': '1' } });
    const spy = vi.spyOn(r, 'handler').mockResolvedValue(out);
    const q = new Request('http://x/api/gateway?__r=me');
    expect(await gw.GET(q)).toBe(out);
    expect(spy).toHaveBeenCalledWith(q);
  });

  it('처리 함수가 던지면 500 SERVER_ERROR(스택·메시지는 응답·로그에 없음)', async () => {
    const r = GATEWAY_ROUTES.find((x) => x.path === '/api/check/create')!;
    vi.spyOn(r, 'handler').mockRejectedValue(new Error('secret-value-xyz at stack'));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const res = await gw.POST(new Request('http://x/api/check/create', { method: 'POST', body: '{}' }));
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ error: 'SERVER_ERROR' });
    expect(text).not.toContain('secret');
    expect(log.mock.calls.flat().join(' ')).not.toContain('secret');
  });
});
