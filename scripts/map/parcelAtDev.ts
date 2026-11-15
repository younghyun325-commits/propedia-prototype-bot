/**
 * P14 B-2 개발 서버 미들웨어: /api/parcel-at(api/_lib/parcelAt.ts와 같은 처리). 배경 키 미들웨어(mapConfig.ts)처럼
 * 개발 서버에만 붙는다(apply: 'serve', 미리보기·빌드·dist에 없음 — check:dist가 플러그인 이름을 찾는다).
 * 키는 .env.local의 VWORLD_API_KEY·VWORLD_DOMAIN을 요청마다 읽는다. 값은 출력하지 않는다.
 */
import type { Plugin } from 'vite';
import { readEnvFile } from '../lib/env';
import { clientIp, createParcelAtHandler, PARCEL_AT_PATH } from '../../api/_lib/parcelAt';
import { httpFetcher, PARCEL_UNAVAILABLE_NOTE } from '../../api/_lib/vworld';

export const PARCEL_AT_PLUGIN = 'propedia-parcel-at-middleware';

export function parcelAtDevPlugin(): Plugin {
  const env = () => readEnvFile();
  const handler = createParcelAtHandler({
    fetch: httpFetcher,
    key: () => env().VWORLD_API_KEY ?? process.env.VWORLD_API_KEY,
    domain: () => env().VWORLD_DOMAIN ?? process.env.VWORLD_DOMAIN,
  });
  return {
    name: PARCEL_AT_PLUGIN,
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(PARCEL_AT_PATH, (req, res) => {
        const send = (status: number, body: unknown, headers: Record<string, string> = {}) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
          res.end(JSON.stringify(body));
        };
        if (req.method !== 'GET') return send(405, { status: 'bad_request', message: 'GET만 받아요' });
        const url = new URL(req.url ?? '/', 'http://localhost');
        const get = (h: string) => {
          const v = req.headers[h];
          return Array.isArray(v) ? v[0] : v;
        };
        handler
          .handle(url.searchParams, clientIp(get, req.socket.remoteAddress))
          .then((r) => send(r.status, r.body, r.headers))
          .catch(() => send(500, { status: 'unavailable', message: PARCEL_UNAVAILABLE_NOTE }));
      });
    },
  };
}
