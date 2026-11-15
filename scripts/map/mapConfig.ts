/**
 * P13 D-6 배경 지도 키(브이월드 WMTS 브라우저용 키)를 실행 중에 주는 /api/map-config.
 * 원본 지도(/api/v1/map/config)와 같은 응답 형식 {basemap: {key, configured}}. 키를 빌드·소스·로그에 넣지 않는다.
 * - 개발: vite.config.ts가 이 플러그인을 개발 서버에만 붙인다(configureServer만, 미리보기·빌드에는 없음).
 * - 운영(P14 이후): api/map-config.ts(Vercel 함수, 아직 배포 안 함)가 같은 mapConfigBody를 쓴다.
 * 키는 .env.local의 VWORLD_WMTS_KEY. 없으면 key null → 화면은 배경 없이 그린다.
 */
import type { Plugin } from 'vite';
import { readEnvFile } from '../lib/env';

export const MAP_CONFIG_PATH = '/api/map-config';
/** 플러그인 이름(check:dist가 dist에 없는지 본다) */
export const MAP_CONFIG_PLUGIN = 'propedia-map-config-middleware';

export function mapConfigBody(key: string | undefined | null): { basemap: { key: string | null; configured: boolean } } {
  const k = (key ?? '').trim();
  return { basemap: { key: k || null, configured: Boolean(k) } };
}

export function mapConfigDevPlugin(): Plugin {
  return {
    name: MAP_CONFIG_PLUGIN,
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(MAP_CONFIG_PATH, (_req, res) => {
        // 요청마다 읽는다(키를 바꿔도 서버를 다시 띄우지 않아도 됨). 값은 출력하지 않는다
        const env = readEnvFile();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(mapConfigBody(env.VWORLD_WMTS_KEY ?? process.env.VWORLD_WMTS_KEY)));
      });
    },
  };
}
