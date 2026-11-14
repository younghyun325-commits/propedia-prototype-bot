/// <reference types="vitest/config" />
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { goldsetPageData } from './scripts/gangnam/goldset';

/**
 * 개발·미리보기 서버에서만 /data/dev/goldset.json을 만들어 준다(evals/goldset/complexes.yaml + 맥락).
 * public/에 파일을 두지 않으므로 운영 빌드(dist)에는 들어가지 않는다.
 */
const GOLDSET_URL = '/data/dev/goldset.json';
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
  };
  return {
    name: 'propedia-dev-goldset',
    configureServer: attach,
    configurePreviewServer: attach,
  };
}

export default defineConfig({
  plugins: [react(), devGoldset()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
