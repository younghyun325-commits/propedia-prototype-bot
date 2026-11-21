/**
 * P42 개발·미리보기 서버 전용 /api/mcp · /api/connect · /api/connect/status · /api/connect/take(운영은 api/*.ts Vercel 함수).
 * 환경 변수 PROPEDIA_CONNECT_DEV=memory일 때만 붙는다(메모리 저장소 — 프로세스가 끝나면 사라짐). 없으면 붙지 않아 앱은 연결 코드 기능을 숨긴다.
 * - 화면 검사(review:screens)는 미리보기를 이 값으로 띄워 연결 코드 탭을 찍는다(검사용 빌드도 dist도 이 코드를 싣지 않음 — vite 설정의 플러그인).
 * - 쿠키 `propedia-review-connect=off`가 있으면 status만 { enabled: false }(저장소 없음 화면 캡처용).
 * - /api/mcp 자료는 디스크의 public/data(fsDataLoader) — 운영처럼 배포 주소에서 받지 않는다. 로컬 mcp:check-remote 대상.
 * 저장하지 않는다: 메모리 저장소만, 로그는 경로·상태만.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, PreviewServer, ViteDevServer } from 'vite';
import { MemoryConnectStore } from '../../api/_lib/connectStore';
import { handleConnectRequest, type ConnectRoute } from '../../src/mcp/connect';
import { handleMcpRequest } from '../../src/mcp/server';
import { fsDataLoader } from '../../src/mcp/dataFs';

export const CONNECT_DEV_ENV = 'PROPEDIA_CONNECT_DEV';
export const CONNECT_DEV_PLUGIN = 'propedia-connect-dev-middleware';
export const REVIEW_CONNECT_OFF_COOKIE = 'propedia-review-connect=off';

const ROUTES: [string, ConnectRoute][] = [
  ['/api/connect/status', 'status'],
  ['/api/connect/take', 'take'],
  ['/api/connect', 'issue'],
];

async function toRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host ?? 'localhost';
  const url = `http://${host}${req.url ?? '/'}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  headers.set('x-forwarded-for', req.socket.remoteAddress ?? '127.0.0.1');
  const method = req.method ?? 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return new Request(url, { method, headers });
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return new Request(url, { method, headers, body: Buffer.concat(chunks) });
}

async function send(res: ServerResponse, r: Response): Promise<void> {
  res.statusCode = r.status;
  r.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await r.arrayBuffer()));
}

export function connectDevPlugin(env: Record<string, string | undefined> = process.env): Plugin {
  const on = env[CONNECT_DEV_ENV] === 'memory';
  const store = new MemoryConnectStore();
  const loadData = fsDataLoader(process.cwd());
  const attach = (server: ViteDevServer | PreviewServer) => {
    if (!on) return;
    server.middlewares.use('/api/mcp', (req, res) => {
      void (async () => send(res, await handleMcpRequest(await toRequest(req), { loadData: () => loadData(), connectStore: store, log: () => {} })))();
    });
    for (const [base, route] of ROUTES)
      server.middlewares.use((req, res, next) => {
        const p = (req.url ?? '').split('?')[0];
        if (p !== base) return next();
        void (async () => {
          const off = route === 'status' && (req.headers.cookie ?? '').includes(REVIEW_CONNECT_OFF_COOKIE);
          await send(res, await handleConnectRequest(await toRequest(req), route, { store: off ? null : store }));
        })();
      });
  };
  return { name: CONNECT_DEV_PLUGIN, configureServer: attach, configurePreviewServer: attach };
}
