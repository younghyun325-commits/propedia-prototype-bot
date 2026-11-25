/**
 * P51R 개발 서버 미들웨어: /api/wms(api/_lib/wmsRelay.ts와 같은 처리). 배경 키(mapConfig.ts)·필지 조회(parcelAtDev.ts)처럼
 * 개발 서버에만 붙는다(apply: 'serve' — 미리보기·빌드·dist에 없음, check:dist가 플러그인 이름을 찾는다).
 * 키는 .env.local VWORLD_WMTS_KEY, 도메인은 .env.local VWORLD_DOMAIN(키에 등록한 로컬 주소, 없으면 운영 주소). 요청마다 읽고 값은 출력하지 않는다.
 */
import type { Plugin } from 'vite';
import { readEnvFile } from '../lib/env';
import { getPublicOrigin } from '../../api/_lib/origin';
import { createWmsHandler, WMS_CACHE_ERROR, WMS_PATH } from '../../api/_lib/wmsRelay';

export const WMS_DEV_PLUGIN = 'propedia-wms-middleware';

export function wmsDevPlugin(): Plugin {
  const env = () => readEnvFile();
  const handler = createWmsHandler({
    fetch: (url, init) => fetch(url, init),
    key: () => env().VWORLD_WMTS_KEY ?? process.env.VWORLD_WMTS_KEY,
    domain: () => (env().VWORLD_DOMAIN ?? process.env.VWORLD_DOMAIN ?? '').trim() || getPublicOrigin('link'),
  });
  return {
    name: WMS_DEV_PLUGIN,
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(WMS_PATH, (req, res) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        handler
          .handle(url.searchParams)
          .then((r) => {
            res.statusCode = r.status;
            for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v);
            res.end(typeof r.body === 'string' ? r.body : Buffer.from(r.body));
          })
          .catch(() => {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', WMS_CACHE_ERROR);
            res.end(JSON.stringify({ reason: 'upstream_error' }));
          });
      });
    },
  };
}
