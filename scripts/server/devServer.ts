/**
 * A08 개발 서버 전용 `/api/me` · `/api/check/create` · `/api/ops/call-result`(운영은 api/*.ts Vercel 함수 + serverBundle.js).
 * 같은 처리(src/server/entry.ts)를 .env.local 값으로 돌린다. SERVER_ENABLED가 'true'가 아니면 503 SERVER_DISABLED(기본 꺼짐).
 * dist·미리보기 묶음에 실리지 않는다(vite 설정의 플러그인). 로그는 src/server/log.ts만(값 가림).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { readEnvFile } from '../lib/env';
import { depsFromEnv, handleServerRoute, opsEnvFrom, type ServerRoute } from '../../src/server/entry';
import { handleHealth } from '../../src/server/health';

export const SERVER_DEV_PLUGIN = 'propedia-server-dev-middleware';
const ROUTES: [string, ServerRoute | 'health'][] = [
  ['/api/me', 'me'],
  ['/api/check/create', 'check-create'],
  ['/api/ops/call-result', 'ops-call-result'],
  ['/api/ops/brokers', 'ops-brokers'],
  ['/api/pay/create-order', 'pay-create-order'],
  ['/api/pay/confirm', 'pay-confirm'],
  ['/api/ops/refund', 'ops-refund'],
  ['/api/feedback', 'feedback'],
  ['/api/ops/feedback', 'ops-feedback'],
  ['/api/test-event', 'test-event'],
  ['/api/invite/redeem', 'invite-redeem'],
  ['/api/health', 'health'],
];

async function toRequest(req: IncomingMessage): Promise<Request> {
  const url = `http://${req.headers.host ?? 'localhost'}${req.url ?? '/'}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  const method = req.method ?? 'GET';
  if (method === 'GET' || method === 'HEAD') return new Request(url, { method, headers });
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return new Request(url, { method, headers, body: Buffer.concat(chunks) });
}

async function send(res: ServerResponse, r: Response): Promise<void> {
  res.statusCode = r.status;
  r.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await r.arrayBuffer()));
}

export function serverDevPlugin(): Plugin {
  return {
    name: SERVER_DEV_PLUGIN,
    configureServer(server: ViteDevServer) {
      const env = { ...readEnvFile(), ...process.env };
      const deps = depsFromEnv(env);
      const opsEnv = opsEnvFrom(env);
      for (const [base, route] of ROUTES)
        server.middlewares.use((req, res, next) => {
          if ((req.url ?? '').split('?')[0] !== base) return next();
          if (route === 'health') return void (async () => send(res, handleHealth(await toRequest(req), env)))();
          void (async () => send(res, await handleServerRoute(await toRequest(req), route, deps, opsEnv)))();
        });
    },
  };
}
