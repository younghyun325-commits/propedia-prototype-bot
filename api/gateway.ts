/**
 * HF1 서버 API 게이트웨이(함수 1개, D415). vercel.json rewrite가 `/api/me`·`/api/check/create` 같은 경로를 여기로 보낸다
 * (destination `/api/gateway?__r=<경로>`). 처리는 api/_routes/index.ts 표의 처리 함수 그대로 — 요청을 바꾸지 않고, 응답(상태·헤더·본문)도 가공하지 않는다.
 * 경로 읽기(D416): ① req.url의 pathname이 표에 있으면 그것 ② 아니면 쿼리 `__r`(rewrite가 붙임). 끝 `/` 하나는 무시, 대소문자는 구분.
 * 표에 없는 경로 404 `{ error: 'not_found' }`, 메서드가 다르면 405 + Allow. 처리 함수가 던지면 500 `{ error: 'SERVER_ERROR' }`(스택·값은 응답·로그에 넣지 않음, D418).
 * 모든 HTTP 메서드 이름을 내보내 405도 여기서 정한다(Vercel 기본 405 대신 Allow 헤더를 준다).
 */
import { GATEWAY_ROUTES, type GatewayRoute } from './_routes/index.js';

export const config = { runtime: 'nodejs' };

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const reply = (status: number, body: unknown, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
const trimSlash = (p: string) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p);

/** 요청 → 표의 경로(없으면 null). pathname 먼저, 그다음 `__r` */
export function resolveGatewayRoute(req: Request): GatewayRoute | null {
  const url = new URL(req.url);
  const byPath = trimSlash(url.pathname);
  const hit = GATEWAY_ROUTES.find((r) => r.path === byPath);
  if (hit) return hit;
  const r = url.searchParams.get('__r');
  if (r === null || r === '') return null;
  const byQuery = trimSlash(`/api/${r.replace(/^\/+/, '').replace(/^api\//, '')}`);
  return GATEWAY_ROUTES.find((x) => x.path === byQuery) ?? null;
}

export async function handleGateway(req: Request): Promise<Response> {
  const route = resolveGatewayRoute(req);
  if (!route) return reply(404, { error: 'not_found' });
  if (!(route.methods as readonly string[]).includes(req.method)) return reply(405, { error: 'METHOD_NOT_ALLOWED' }, { allow: route.methods.join(', ') });
  try {
    return await route.handler(req);
  } catch {
    console.log(`gateway route=${route.path} status=500`);
    return reply(500, { error: 'SERVER_ERROR' });
  }
}

export function GET(req: Request): Promise<Response> {
  return handleGateway(req);
}
export function POST(req: Request): Promise<Response> {
  return handleGateway(req);
}
export function PUT(req: Request): Promise<Response> {
  return handleGateway(req);
}
export function PATCH(req: Request): Promise<Response> {
  return handleGateway(req);
}
export function DELETE(req: Request): Promise<Response> {
  return handleGateway(req);
}
export function HEAD(req: Request): Promise<Response> {
  return handleGateway(req);
}
export function OPTIONS(req: Request): Promise<Response> {
  return handleGateway(req);
}
