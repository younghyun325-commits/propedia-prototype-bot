/// <reference types="vitest/config" />
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { goldsetPageData } from './scripts/gangnam/goldset';
import { mapConfigDevPlugin } from './scripts/map/mapConfig';
import { parcelAtDevPlugin } from './scripts/map/parcelAtDev';
import { wmsDevPlugin } from './scripts/map/wmsDev';
import { buildDataStatus } from './scripts/review/dataStatus';
import { FEATURES, REF_LAYER_DIST_FILES, BUILDING_FILES_DIST_DIR } from './src/config/features';
import { FUTURE_FIXTURE_FILES, FUTURE_FIXTURE_SRC_DIR, MASSING_FIXTURE_SRC_DIR, futureFixtureOn } from './scripts/future/fixtureMode';
import { connectDevPlugin } from './scripts/mcp/devServer';
import { serverDevPlugin } from './scripts/server/devServer';
import { DEV_PORT, PREVIEW_PORT } from './api/_lib/ports';

/**
 * 개발·미리보기 서버에서만 /data/dev/goldset.json을 만들어 준다(evals/goldset/complexes.yaml + 맥락).
 * public/에 파일을 두지 않으므로 운영 빌드(dist)에는 들어가지 않는다.
 */
const GOLDSET_URL = '/data/dev/goldset.json';
const BACKTEST_URL = '/data/dev/price-backtest.json';
const SELECTION_LOG_URL = '/data/dev/estimate-selection-log.json';
const DATA_STATUS_URL = '/data/dev/data-status.json';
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
    // P19 E 데이터 현황(/dev/status): 요청할 때마다 public/data·evals를 읽어 만든다(파일로 두지 않음)
    server.middlewares.use(DATA_STATUS_URL, (_req, res) => {
      try {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(buildDataStatus(root)));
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

/**
 * P18 A 빌드 때 묶음(chunk)별 모듈 목록을 .vite/chunk-report.json(gitignore, dist 밖)에 적는다.
 * check:dist가 첫 화면 묶음에 엔진 파일이 없는지 검사하고 화면 묶음별 크기를 출력할 때 쓴다.
 */
export const CHUNK_REPORT = path.join('.vite', 'chunk-report.json');
function chunkReport(): Plugin {
  let mode = 'production';
  return {
    name: 'propedia-chunk-report',
    apply: 'build',
    configResolved(c) {
      mode = c.mode;
    },
    generateBundle(_opts, bundle) {
      // P35 B-2 화면 검사용 빌드(dist-review)는 배포 빌드의 묶음 보고서를 덮지 않는다
      if (mode === REVIEW_BUILD_MODE) return;
      const root = process.cwd();
      const rel = (id: string) => path.relative(root, id).split(path.sep).join('/');
      const chunks = Object.values(bundle)
        .filter((c) => c.type === 'chunk')
        .map((c) => ({
          file: c.fileName,
          isEntry: c.isEntry,
          imports: c.imports,
          dynamicImports: c.dynamicImports,
          facade: c.facadeModuleId ? rel(c.facadeModuleId) : null,
          modules: (c.moduleIds ?? Object.keys(c.modules)).map(rel),
        }));
      fs.mkdirSync(path.join(root, '.vite'), { recursive: true });
      fs.writeFileSync(path.join(root, CHUNK_REPORT), JSON.stringify({ chunks }, null, 1));
    },
  };
}

/**
 * P26 H-06 공식 참고 레이어 2종(공공누리 4유형)을 끈 빌드(FEATURES.refLayers false)에서는 public에서 복사된 두 파일을 dist에서 지운다.
 * public 원본(지도 스냅샷)은 그대로 둔다. check:dist가 dist에 남아 있으면 실패한다.
 */
/** P35 B-2 화면 검사용 빌드(npm run build:review → dist-review/, git·배포 제외)만 동별 건물 파일을 남긴다 */
export const REVIEW_BUILD_MODE = 'review';
function dropRefLayers(): Plugin {
  let outDir = 'dist';
  let mode = 'production';
  return {
    name: 'propedia-drop-ref-layers',
    apply: 'build',
    configResolved(c) {
      outDir = path.resolve(c.root, c.build.outDir);
      mode = c.mode;
    },
    closeBundle() {
      // P34 동별 건물 도형(H-54 확인 전)은 폴더째 지운다. 화면 검사용 빌드(mode review)만 남긴다
      if (!FEATURES.buildingFiles && mode !== REVIEW_BUILD_MODE) fs.rmSync(path.join(outDir, ...BUILDING_FILES_DIST_DIR.split('/')), { recursive: true, force: true });
      if (FEATURES.refLayers) return;
      for (const f of REF_LAYER_DIST_FILES) fs.rmSync(path.join(outDir, ...f.split('/')), { force: true });
    },
  };
}

/**
 * P37 F 가상 예시 모드(화면 검사 전용): 화면 검사용 빌드(mode review) + VITE_FUTURE_FIXTURE=1(.env.review)일 때만 켠다.
 * 켜지면 tests/fixtures/future-view/out/의 가상 사업 결과를 dist-review/data/gangnam/에 넣고 앱은 그 파일만 읽는다(실제 사업과 섞지 않음).
 * 배포 빌드에서는 __FUTURE_FIXTURE__ = false라 가상 분기 코드가 묶음에서 빠지고, 파일·"[가상]" 글자가 dist에 있으면 check:dist --strict가 실패한다.
 */
function futureFixtureFiles(on: boolean): Plugin {
  let outDir = 'dist';
  return {
    name: 'propedia-future-fixture',
    apply: 'build',
    configResolved(c) {
      outDir = path.resolve(c.root, c.build.outDir);
    },
    closeBundle() {
      if (!on) return;
      const to = path.join(outDir, 'data', 'gangnam');
      fs.mkdirSync(to, { recursive: true });
      for (const f of FUTURE_FIXTURE_FILES) fs.copyFileSync(path.join(FUTURE_FIXTURE_SRC_DIR, f), path.join(to, f));
      // P60 가상 계획 모형(<id>.fixture.json·index.fixture.json) → data/massing/
      const mto = path.join(outDir, 'data', 'massing');
      fs.mkdirSync(mto, { recursive: true });
      for (const f of fs.existsSync(MASSING_FIXTURE_SRC_DIR) ? fs.readdirSync(MASSING_FIXTURE_SRC_DIR).filter((x) => x.endsWith('.fixture.json')) : [])
        fs.copyFileSync(path.join(MASSING_FIXTURE_SRC_DIR, f), path.join(mto, f));
    },
  };
}

export default defineConfig(({ mode }) => {
  const fixture = futureFixtureOn(mode, { ...process.env, ...loadEnv(mode, process.cwd(), 'VITE_') });
  return {
  // P37 F: 가상 예시 모드 표식(배포 빌드는 늘 false — 가상 분기는 묶음에서 빠진다)
  define: { __FUTURE_FIXTURE__: JSON.stringify(fixture) },
  // A01 C-3 (D270): 원본과 겹치지 않는 포트(원본 + 10, api/_lib/ports.ts 한 곳). 포트가 차 있으면 다른 포트로 넘어가지 않고 멈춘다
  server: { port: DEV_PORT, strictPort: true },
  preview: { port: PREVIEW_PORT, strictPort: true },
  // P13 mapConfigDevPlugin: 배경 지도 키 /api/map-config(개발 서버 전용, apply: 'serve'). 지도 확인은 npm run dev(A01부터 포트 5183, api/_lib/ports.ts)
  // P14 parcelAtDevPlugin: 필지 조회 /api/parcel-at(개발 서버 전용, 운영은 api/parcel-at.ts Vercel 함수)
  // P42 connectDevPlugin: PROPEDIA_CONNECT_DEV=memory일 때만 /api/mcp·/api/connect*(메모리 저장소, 개발·미리보기 전용 — review:screens·로컬 mcp:check-remote)
  // P51R wmsDevPlugin: 공식 참고 WMS 그림 전달 /api/wms(개발 서버 전용, 운영은 api/wms.ts Vercel 함수)
  // A08 serverDevPlugin: /api/me·/api/check/create·/api/ops/call-result(개발 서버 전용, SERVER_ENABLED='true'일 때만 동작)
  plugins: [react(), devGoldset(), mapConfigDevPlugin(), parcelAtDevPlugin(), wmsDevPlugin(), connectDevPlugin(), serverDevPlugin(), chunkReport(), dropRefLayers(), futureFixtureFiles(fixture)],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    // P18 A: 화면 테스트 파일마다 모든 화면 묶음을 미리 받아(tests/setup.ts) 병렬 실행 때 파일 검사 테스트가 느려진다
    testTimeout: 30_000,
    // P33 A-1: 작업자 수를 코어 절반으로(기본은 코어 − 1 = 15). Windows 16코어에서 다른 무거운 작업(빌드·미리보기·두 번째 테스트)과 겹치면
    // 기본값은 가장 느린 테스트가 8.7초 → 16.1초로 늘어 30초 제한에 가까워졌다(P32b 첫 verify의 시간 초과 12건). 절반이면 겹쳐도 8.3초,
    // 혼자 돌 때 전체 시간은 59초 → 65초. 시간 제한은 그대로 둔다(늘려서 덮지 않음).
    maxWorkers: '50%',
    // P39 A-1: 작업자를 프로세스(forks, 기본) 대신 스레드로. 같은 시간대·같은 부하에서 전체 121.9초 → 105.8초(파일마다 작업자를 띄우는 비용이 준다).
    // 프로세스 전용 기능(process.chdir 등)을 쓰는 테스트는 없다(threads로 2,086개 모두 통과). 시간 제한·작업자 수는 그대로.
    pool: 'threads',
    // P35 A-1: 화면이 없는 .ts 테스트(91개 파일)는 node 환경, 화면(.tsx)만 jsdom. 파일마다 jsdom을 만드는 데 테스트 시간의 41%가 들었다
    // (P34 끝 test 122초). localStorage 등 브라우저가 필요한 .ts 파일은 맨 위에 `// @vitest-environment jsdom`을 적는다.
    projects: [
      { extends: true, test: { name: 'node', environment: 'node', include: ['src/**/*.test.ts', 'tests/**/*.test.ts'] } },
      { extends: true, test: { name: 'dom', environment: 'jsdom', include: ['src/**/*.test.tsx', 'tests/**/*.test.tsx'] } },
    ],
  },
  };
});
