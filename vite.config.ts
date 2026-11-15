/// <reference types="vitest/config" />
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { goldsetPageData } from './scripts/gangnam/goldset';
import { mapConfigDevPlugin } from './scripts/map/mapConfig';
import { parcelAtDevPlugin } from './scripts/map/parcelAtDev';

/**
 * 개발·미리보기 서버에서만 /data/dev/goldset.json을 만들어 준다(evals/goldset/complexes.yaml + 맥락).
 * public/에 파일을 두지 않으므로 운영 빌드(dist)에는 들어가지 않는다.
 */
const GOLDSET_URL = '/data/dev/goldset.json';
const BACKTEST_URL = '/data/dev/price-backtest.json';
const SELECTION_LOG_URL = '/data/dev/estimate-selection-log.json';
function devGoldset(): Plugin {
  const root = process.cwd();
  const attach = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use(GOLDSET_URL, (_req, res) => {
      try {
        const yamlText = fs.readFileSync(
          path.join(root, 'evals', 'goldset', 'complexes.yaml'),
          'utf8',
        );
        const ctxFile = path.join(root, 'data-src', 'derived', 'goldset-context.json');
        const context = fs.existsSync(ctxFile)
          ? (JSON.parse(fs.readFileSync(ctxFile, 'utf8')) as { context: [] }).context
          : [];
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(goldsetPageData(yamlText, context)));
      } catch (e) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
      }
    });
    // P6 백테스트 요약(evals/price_backtest.json)·P8 설정 선택 기록: /dev/estimates용, 운영 빌드에 없음
    for (const [url, file] of [
      [BACKTEST_URL, 'price_backtest.json'],
      [SELECTION_LOG_URL, 'estimate_selection_log.json'],
    ] as const) {
      server.middlewares.use(url, (_req, res) => {
        const f = path.join(root, 'evals', file);
        if (!fs.existsSync(f)) {
          res.statusCode = 404;
          res.end('{}');
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(fs.readFileSync(f, 'utf8'));
      });
    }
  };
  return {
    name: 'propedia-dev-goldset',
    configureServer: attach,
    configurePreviewServer: attach,
  };
}

export default defineConfig({
  // P13 mapConfigDevPlugin: 배경 지도 키 /api/map-config(개발 서버 전용, apply: 'serve'). 지도 확인은 npm run dev -- --port 3000 --strictPort
  // P14 parcelAtDevPlugin: 필지 조회 /api/parcel-at(개발 서버 전용, 운영은 api/parcel-at.ts Vercel 함수)
  plugins: [react(), devGoldset(), mapConfigDevPlugin(), parcelAtDevPlugin()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
