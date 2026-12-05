/**
 * P11 C-1 운영 빌드(dist/) 검사. npm run build 뒤에 npm run check:dist.
 * 다음이 dist에 있으면 실패(exit 1):
 *   - /dev 화면 코드(라우트 경로 문자열 '/dev/rules' 등, 개발 데이터 경로 '/data/dev/')
 *   - evals/*.json 내용·이름(price_backtest, estimate_selection_log, goldset)
 *   - data-src/manual/ 파일(GIS 건물 SHP·공시가격 압축·사람 검수 양식 gosi-review.yaml 등)
 *   - 사람 검수 파일(*.yaml·*.csv)과 원자료 표식
 *   - P13: vendor/ 원본 지도 코드(옮기지 않은 TopBar·타임라인 표식), 원본 서버 경로(/api/v1/), 원문 쪽 이미지 경로(/pages/D),
 *     배경 지도 키 이름·개발 미들웨어(vite.config.ts, 개발 서버 전용)
 * P41: 원격 MCP 서버 코드(MCP_DIST_NEEDLES — SDK·서버 처리·api/_lib 묶음)가 dist에 없어야 한다.
 * P26 H-06: FEATURES.refLayers가 false면 공식 참고 레이어 2종(REF_LAYER_DIST_FILES)이 dist에 없어야 한다.
 * 문자열 검색만 한다(파일을 고치지 않는다).
 * P15 A-4: 첫 화면 JS(index.html 엔트리 + 정적 import, 동적 import 제외) gzip 합계를 출력하고
 *   FIRST_SCREEN_JS_BUDGET_KB를 넘으면 경고. `--strict`일 때만 실패(exit 1).
 * P18 A: 상한 250 → 200KB. 빌드가 남긴 .vite/chunk-report.json(vite.config.ts chunkReport)으로
 *   첫 화면 묶음에 엔진 파일(src/engine/, flow.ts·types 제외)이 없는지 검사하고(있으면 실패) 화면 묶음별 gzip 크기를 출력한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { BUILDING_FILES_DIST_DIR, FEATURES, REF_LAYER_DIST_FILES } from '../src/config/features';

const ROOT = process.cwd();

/**
 * P37 F 가상 예시 모드 표식: 가상 자료 파일 이름, 가상 사업 이름 접두, 가상 분기 코드에만 있는 말(카드 띠·화면 검사 키·환경 변수 이름).
 * 배포 빌드는 __FUTURE_FIXTURE__ = false라 이 말들이 묶음에서 빠진다(남아 있으면 가상 분기가 켜진 채 빌드된 것).
 */
export const FUTURE_FIXTURE_NEEDLES = [
  'future-projects.fixture',
  'future-buildings.fixture',
  'gosi-feed-inbox.fixture',
  '[가상]',
  '가상 예시 — 화면 검사용',
  'propedia-review-real-future',
  'VITE_FUTURE_FIXTURE',
] as const;

/** dist 파일 내용에 있으면 안 되는 문자열 */
/**
 * P41 D-1 서버 함수 코드가 앱 묶음(dist)에 들어가면 안 된다: MCP SDK·서버 처리·api/ 도움 파일 표식.
 * 앱 화면(설정 '내 AI 연결')은 MCP 주소 `/api/mcp` 글자만 보이므로 그 글자는 표식에 넣지 않는다.
 */
export const MCP_DIST_NEEDLES = [
  '@modelcontextprotocol',
  'WebStandardStreamableHTTPServerTransport',
  'McpServer',
  'registerTool',
  'handleMcpRequest',
  'handleRequestFromEnv',
  'mcpBundle',
  'api/_lib',
  'propedia-conditions',
  'build_condition_link',
  // P42 연결 코드 서버 코드·저장소 토큰 이름(앱은 /api/connect 주소만 부른다)
  'send_conditions',
  'handleConnectRequest',
  'handleConnectFromEnv',
  'UPSTASH_REDIS_REST',
  'UpstashConnectStore',
  'MemoryConnectStore',
  'propedia-connect-dev-middleware',
];

/** re가 있으면 needle 대신 정규식으로 찾는다(보고에는 needle을 적는다) */
export const FORBIDDEN_CONTENT: { needle: string; why: string; except?: string[]; re?: RegExp }[] = [
  ...[
    '/dev/rules',
    '/dev/calc',
    '/dev/data',
    '/dev/complexes',
    '/dev/goldset',
    '/dev/estimates',
    '/dev/gosi',
    '/dev/map-status',
    '/dev/map',
    // P19 B·E 검토용 프리셋·데이터 현황
    '/dev/preset',
    '/dev/status',
    // A11a-2 운영자 통화 결과 입력 개발 화면
    '/dev/ops-call',
    // DS1-2 새 디자인 부품 전시
    '/dev/ui',
    // P14 A-2 흐림 개발 키(운영 빌드는 늘 꺼짐)
    'propedia-dev-map-blur',
  ].map((n) => ({ needle: n, why: '/dev 화면 라우트' })),
  { needle: '/data/dev/', why: '개발 서버 전용 데이터 경로' },
  // P19 B 검토용 프리셋(src/dev/presets.ts DEV_PRESET_MARKER)·프리셋 시나리오 이름·데이터 현황 모듈
  { needle: 'propedia-dev-preset-v1', why: '검토용 프리셋(src/dev/presets.ts)' },
  { needle: 'preset-baseline-1', why: '검토용 프리셋 통화 기록 id' },
  { needle: 'data-status.json', why: '데이터 현황(개발 전용)' },
  // P40 화면 검사용 빌드에서만 여는 붙여넣기 흐름 입구(components/conditions/ConditionOverlays)
  { needle: '__propediaPaste', why: '화면 검사용 붙여넣기 입구(build:review 전용)' },
  { needle: '__propediaListMap', why: 'DS5-1 화면 검사용 새 리스트 지도 줌 바꾸기(build:review 전용)' },
  // A09a-2 확인 요청 "보낼 값 보기" 접힘은 개발 모드에서만(import.meta.env.DEV)
  { needle: 'check-dev-payload', why: 'A09a-2 보낼 값 보기(개발 모드 전용)' },
  // A11a-2 운영자 통화 결과 입력 — A08-4부터 `/ops`(운영자만)가 부품을 쓰므로 부품 줄(call-result-form)은 뺐다. 개발 픽스처는 계속 막는다
  { needle: 'propedia-dev-ops-call-fixture', why: 'A11a-2 /dev/ops-call 개발 픽스처(src/dev/opsCallFixture.ts)' },
  // DS1-2 새 디자인 부품 전시(src/pages/dev/UiGalleryPage.tsx UI_GALLERY_MARKER)
  { needle: 'propedia-dev-ui-gallery', why: 'DS1 /dev/ui 부품 전시(개발 전용)' },
  // A12a 리포트 개발 픽스처(`/report/dev-…`는 개발 빌드에서만 그림)
  { needle: 'propedia-dev-report-fixture', why: 'A12a 리포트 개발 픽스처(src/dev/reportFixtures.ts)' },
  { needle: '[가상] 가나부동산', why: 'A12a 리포트 개발 픽스처 사무소 이름' },
  // A13-1 검사 전용 가짜 세션(개발·화면 검사 빌드만)
  { needle: 'propedia-review-session', why: 'A13-1 가짜 세션 스위치 키(src/lib/reviewSession.ts)' },
  { needle: 'REVIEW_FIXTURE', why: 'A13-1 검사 전용 가짜 자료(src/features/review/fixtures)' },
  { needle: 'startDevSession', why: 'A13-1 가짜 세션 공급자(src/features/auth/devSession.ts)' },
  { needle: 'devSession', why: 'A13-1 가짜 세션 묶음 이름' },
  { needle: '[검사] 테스터', why: 'A13-1 가짜 사용자 이름' },
  { needle: '__propediaAutoLayers', why: 'P48 화면 검사용 자동 레이어 상태 읽기(build:review 전용)' },
  { needle: '__propediaWms', why: 'P51 화면 검사용 WMS 실패 셈 읽기(build:review 전용)' },
  { needle: 'review-placeholder', why: 'P51 화면 검사용 WMS 자리표 키(build:review 전용)' },
  { needle: 'buildDataStatus', why: '데이터 현황 모듈(scripts/review/dataStatus.ts)' },
  { needle: 'price_backtest', why: 'evals 백테스트 결과' },
  { needle: 'estimate_selection_log', why: 'evals 설정 선택 기록' },
  { needle: 'human_checked', why: 'evals 골드셋' },
  // gosi-review.yaml은 gosi.json review.file에 경로 문자열로만 나온다(내용 아님). 파일 자체는 FORBIDDEN_FILES가 막는다
  { needle: 'decision: accept', why: '사람 검수 양식 내용(gosi-review.yaml)' },
  { needle: 'AL_D010_11', why: 'data-src/manual GIS 건물 파일' },
  { needle: 'CO_AP_PRC', why: 'data-src/manual 공시가격 파일' },
  // P13 지도 이식
  { needle: 'vendor/map-origin', why: 'vendor 원본 지도 코드' },
  { needle: 'legacy-lookup', why: 'vendor 원본 지도 코드(TopBar)' },
  { needle: 'tl-scrubber', why: 'vendor 원본 지도 코드(타임라인)' },
  { needle: '/api/v1/', why: '원본 지도 서버 경로(vendor 코드)' },
  // P9 결정: gosi.json 검수 대기 항목(pending_review)의 page_path는 사람이 원문을 찾는 텍스트 경로로만 남긴다(이미지는 없음, /dev/gosi만 표시)
  // P45 C-2: 옛 원본 주소 모양(/pages/D…)은 계속 막는다. 새 복사본 경로 /data/pages/D…는 아래 checkPagesDir가 manifest로 본다
  {
    needle: '/pages/D',
    re: /(?<!\/data)\/pages\/D/,
    why: '원본 /pages/ 원문 쪽 이미지 경로',
    except: ['data/gangnam/gosi.json'],
  },
  // P36 테스트 전용 가상 사업(tests/fixtures/future/)·고시 PDF 경로·뽑은 글자 전체는 배포 자료에 없어야 한다
  { needle: 'fixture-sample', why: '가상 미래 사업(테스트 전용)' },
  { needle: 'example.invalid/fixture', why: '가상 고시 주소(테스트 전용)' },
  { needle: 'data-src/raw/gosi', why: '고시 PDF 원본 경로' },
  // P37 F 가상 예시 모드(화면 검사용 빌드 dist-review만): 가상 자료·가상 분기 코드가 배포 묶음에 남으면 실패
  ...FUTURE_FIXTURE_NEEDLES.map((needle) => ({ needle, why: '가상 예시 모드(화면 검사 전용, build:review만)' })),
  { needle: 'gosi-text/', why: '고시 PDF에서 뽑은 글자 전체(data-src/derived/gosi-text)' },
  { needle: 'VWORLD_WMTS_KEY', why: '배경 지도 키 이름(키는 개발 미들웨어만 읽는다)' },
  { needle: 'propedia-map-config-middleware', why: '배경 키 개발 미들웨어(운영 빌드에 없어야 함)' },
  // P14 필지 조회 서버 함수: 개발 미들웨어·서버 코드·키 이름은 dist(브라우저 번들)에 없어야 한다
  { needle: 'propedia-parcel-at-middleware', why: '필지 조회 개발 미들웨어' },
  // P51R WMS 그림 전달: 개발 미들웨어·서버가 부르는 브이월드 WMS 주소는 브라우저 번들에 없어야 한다(브라우저는 같은 출처 /api/wms만)
  { needle: 'propedia-wms-middleware', why: 'WMS 그림 전달 개발 미들웨어' },
  { needle: 'api.vworld.kr/req/wms', why: '브이월드 WMS 주소(서버 함수만 부른다 — 브라우저는 /api/wms)' },
  { needle: 'VWORLD_API_KEY', why: '브이월드 데이터 API 키 이름(서버 전용)' },
  { needle: 'VWORLD_DOMAIN', why: '브이월드 서비스 URL 환경 변수 이름(서버 전용)' },
  { needle: 'getLandUseAttr', why: '브이월드 토지 API 호출 코드(서버 전용)' },
  { needle: 'api.vworld.kr/ned', why: '브이월드 데이터 API 주소(서버 전용)' },
  ...MCP_DIST_NEEDLES.map((needle) => ({ needle, why: 'P41 원격 MCP 서버 코드(api/·src/mcp — 서버 함수 묶음에만)' })),
];

/** dist에 있으면 안 되는 파일 이름 패턴 */
export const FORBIDDEN_FILES: { re: RegExp; why: string }[] = [
  // A13d-1(D381): 루트 robots.txt 하나만 예외(검색 노출 막기)
  { re: /^(?!robots\.txt$).*\.(ya?ml|csv|shp|dbf|shx|prj|cpg|zip|txt)$/i, why: '사람 관리·원자료 파일 형식' },
  { re: /(^|[\\/])evals([\\/]|$)/, why: 'evals 폴더' },
  { re: /(^|[\\/])data[\\/]dev([\\/]|$)/, why: '개발 데이터 폴더' },
  { re: /(price_backtest|estimate_selection_log|goldset|gosi-review)/i, why: '검수·평가 파일' },
  { re: /(^|[\\/])vendor([\\/]|$)/, why: 'vendor 폴더' },
  // P45 C-2: 옛 원본 위치(pages/D…)는 계속 막는다. data/pages/D…는 checkPagesDir가 manifest 목록으로 본다
  { re: /(^|[\\/])(?<!data[\\/])pages[\\/]D\d+/, why: '원본 원문 쪽 이미지' },
  // P36 고시 PDF 원본은 data-src/raw/gosi/(git 제외)에만 — 배포 묶음에 섞이면 안 된다
  { re: /\.pdf$/i, why: '고시 PDF 원본(data-src/raw/gosi, git·배포 제외)' },
  // P37 F 가상 예시 모드 자료(화면 검사용 빌드 dist-review만)
  { re: /\.fixture\.(json|geojson)$/i, why: '가상 예시 모드 자료(build:review만)' },
];

export interface DistHit {
  file: string;
  why: string;
  needle?: string;
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** dir(보통 dist) 검사. 텍스트 파일(js·css·html·json·svg·map)만 내용 검색 */
export function checkDist(dir: string, opts: { refLayers?: boolean; buildingFiles?: boolean } = {}): DistHit[] {
  const hits: DistHit[] = [];
  // P34 H-54: 동별 건물 도형은 재배포 조건 확인 전이라 dist에 없어야 한다
  if (!(opts.buildingFiles ?? FEATURES.buildingFiles) && fs.existsSync(path.join(dir, ...BUILDING_FILES_DIST_DIR.split('/'))))
    hits.push({ file: BUILDING_FILES_DIST_DIR, why: '동별 건물 도형(GIS건물통합정보, H-54 확인 전)이 dist에 있음(FEATURES.buildingFiles false)' });
  if (!(opts.refLayers ?? FEATURES.refLayers))
    for (const f of REF_LAYER_DIST_FILES)
      if (fs.existsSync(path.join(dir, ...f.split('/'))))
        hits.push({ file: f, why: '꺼 둔 공식 참고 레이어(공공누리 4유형, H-06)가 dist에 있음(FEATURES.refLayers false)' });
  for (const f of walk(dir)) {
    const rel = path.relative(dir, f);
    for (const x of FORBIDDEN_FILES) if (x.re.test(rel)) hits.push({ file: rel, why: x.why });
    if (!/\.(js|mjs|css|html|json|svg|map|webmanifest)$/i.test(f)) continue;
    const text = fs.readFileSync(f, 'utf8');
    const relPosix = rel.split(path.sep).join('/');
    for (const x of FORBIDDEN_CONTENT)
      if ((x.re ? x.re.test(text) : text.includes(x.needle)) && !x.except?.includes(relPosix))
        hits.push({ file: rel, why: x.why, needle: x.needle });
  }
  hits.push(...checkPagesDir(dir));
  return hits;
}

/** P45 C-2 원문 쪽 이미지 복사본 폴더(dist 기준) */
export const PAGES_DIST_DIR = 'data/pages';

/**
 * P45 C-2(D106·D107): dist의 data/pages/ 안에는 manifest.json과 manifest `pages[].path`에 적힌 파일만 있어야 한다.
 * manifest가 없는데 폴더가 있거나, 목록 밖 파일이 있으면 실패.
 */
export function checkPagesDir(dir: string): DistHit[] {
  const root = path.join(dir, ...PAGES_DIST_DIR.split('/'));
  if (!fs.existsSync(root)) return [];
  const manifestFile = path.join(root, 'manifest.json');
  let allowed: Set<string>;
  try {
    const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8')) as { pages?: { path?: string }[] };
    allowed = new Set((m.pages ?? []).map((p) => String(p.path ?? '').replace(/^\//, '')));
  } catch {
    return [{ file: `${PAGES_DIST_DIR}/manifest.json`, why: '원문 쪽 이미지 폴더에 읽을 수 있는 manifest.json이 없음' }];
  }
  const hits: DistHit[] = [];
  for (const f of walk(root)) {
    const relPosix = path.relative(dir, f).split(path.sep).join('/');
    if (relPosix === `${PAGES_DIST_DIR}/manifest.json`) continue;
    if (!allowed.has(relPosix)) hits.push({ file: relPosix, why: '원문 쪽 이미지 manifest(public/data/pages/manifest.json) 밖의 파일' });
  }
  return hits;
}

/**
 * P15 A-4 첫 화면 JS gzip 상한(KB, 1KB = 1,000 bytes). 표시·검사 기준이라 규제 값이 아니다.
 * A01 F-5: 첫 화면이 `/`(새 시작 화면)로 바뀌어 상한을 A01 직전 첫 화면 크기 113.66KB로 낮췄다(P18 200KB → A01 113.66KB). 넘지 않게 유지한다.
 */
// A13(D374): 지시 상한 102.8KB로 낮춤(A13 시작 101.9KB)
// DS8(D524): `/pro`·옛 화면을 지워 82.4KB → 상한 = 새 크기 + 10%(올림) 90.7KB
export const FIRST_SCREEN_JS_BUDGET_KB = 90.7;

/** A01 F-5 `/` 첫 화면 묶음에 들어가면 안 되는 모듈(지도·MapLibre·지도 대시보드 상태). A07-2: 단지 상세(`src/app/complex/`)도 */
export const ENTRY_FORBIDDEN_MODULE_PREFIXES = ['node_modules/maplibre-gl/', 'node_modules/react-map-gl/', 'node_modules/@vis.gl/react-maplibre/', 'src/features/map/', 'src/app/complex/'];

/** P18 A 첫 화면 묶음에 있어도 되는 엔진 파일(화면 경로 계산은 사이드바·상단 바가 쓴다) */
export const ENTRY_ENGINE_ALLOW = ['src/engine/flow.ts', 'src/engine/types.ts'];

export interface ChunkInfo {
  file: string;
  isEntry: boolean;
  imports: string[];
  dynamicImports: string[];
  facade: string | null;
  modules: string[];
}

/** 엔트리에서 정적 import로 닿는 묶음들 */
export function entryChunks(chunks: ChunkInfo[]): ChunkInfo[] {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const out: ChunkInfo[] = [];
  const seen = new Set<string>();
  const queue = chunks.filter((c) => c.isEntry).map((c) => c.file);
  while (queue.length) {
    const f = queue.shift()!;
    if (seen.has(f)) continue;
    seen.add(f);
    const c = byFile.get(f);
    if (!c) continue;
    out.push(c);
    queue.push(...c.imports);
  }
  return out;
}

/** A01 F-5 첫 화면 묶음에 들어간 지도 모듈(있으면 실패) */
export function entryForbiddenModules(chunks: ChunkInfo[]): string[] {
  return entryChunks(chunks)
    .flatMap((c) => c.modules)
    .filter((m) => ENTRY_FORBIDDEN_MODULE_PREFIXES.some((p) => m.startsWith(p)));
}

/**
 * A01 F-5 `/pro`(기존 지도 대시보드) 첫 묶음: 엔트리 + 대시보드 껍데기·대시보드 화면 묶음과 그 정적 import(지연으로 받는 지도 묶음은 빼고).
 * 기록용 숫자(상한 없음).
 */
export const PRO_FIRST_MODULES = ['src/components/DashboardShell.tsx', 'src/pages/dashboard/DashboardPage.tsx'];
export function proFirstChunks(chunks: ChunkInfo[]): ChunkInfo[] {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const seen = new Set<string>();
  const out: ChunkInfo[] = [];
  const queue = [...chunks.filter((c) => c.isEntry).map((c) => c.file), ...chunks.filter((c) => c.modules.some((m) => PRO_FIRST_MODULES.includes(m))).map((c) => c.file)];
  while (queue.length) {
    const f = queue.shift()!;
    if (seen.has(f)) continue;
    seen.add(f);
    const c = byFile.get(f);
    if (!c) continue;
    out.push(c);
    queue.push(...c.imports);
  }
  return out;
}

/** 첫 화면 묶음에 들어간 엔진 파일(허용 목록 밖) */
export function entryEngineModules(chunks: ChunkInfo[]): string[] {
  return entryChunks(chunks)
    .flatMap((c) => c.modules)
    .filter((m) => m.startsWith('src/engine/') && !ENTRY_ENGINE_ALLOW.includes(m));
}

/** 화면 묶음별 크기: 화면 파일 묶음 + 그 묶음이 정적 import하는 묶음 중 첫 화면에 없는 것(gzip 합) */
export function screenBundleSizes(
  dir: string,
  chunks: ChunkInfo[],
): { screen: string; file: string; gzip: number }[] {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const entry = new Set(entryChunks(chunks).map((c) => c.file));
  const gz = (f: string) => {
    const abs = path.join(dir, f);
    return fs.existsSync(abs) ? zlib.gzipSync(fs.readFileSync(abs), { level: 9 }).length : 0;
  };
  return chunks
    .filter((c) => c.facade && /src\/(pages\/analyze\/S\d\d\w*|pages\/NotFoundPage|app\/listup\/ListPage)\.tsx$/.test(c.facade))
    .map((c) => {
      const seen = new Set<string>();
      const queue = [c.file];
      while (queue.length) {
        const f = queue.shift()!;
        if (seen.has(f) || entry.has(f)) continue;
        seen.add(f);
        queue.push(...(byFile.get(f)?.imports ?? []));
      }
      const screen = path.posix.basename(c.facade!).replace(/\.tsx$/, '');
      return { screen, file: c.file, gzip: [...seen].reduce((a, f) => a + gz(f), 0) };
    })
    .sort((a, b) => a.screen.localeCompare(b.screen));
}

export const CHUNK_REPORT_PATH = path.join(ROOT, '.vite', 'chunk-report.json');

/** JS 본문의 정적 import 경로(동적 import(...)는 뺀다) */
export function staticImports(code: string): string[] {
  const out = new Set<string>();
  const re = /\b(?:import|export)\s*(?:[\w*{}\s,$]+\s*from\s*)?["']([^"']+\.js)["']/g;
  for (const m of code.matchAll(re)) {
    const before = code.slice(Math.max(0, m.index - 1), m.index);
    if (before === '.') continue;
    out.add(m[1]!);
  }
  return [...out];
}

/** index.html 엔트리 모듈부터 정적 import를 따라간 JS 파일(dist 기준 상대 경로)과 gzip 합계 */
export function firstScreenJs(dir: string): {
  files: { file: string; gzip: number }[];
  gzipTotal: number;
} {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const entries = [...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map(
    (m) => m[1]!,
  );
  const seen = new Set<string>();
  const queue = entries.map((e) => e.replace(/^\//, ''));
  const files: { file: string; gzip: number }[] = [];
  while (queue.length) {
    const rel = queue.shift()!;
    if (seen.has(rel)) continue;
    seen.add(rel);
    const abs = path.join(dir, rel);
    if (!fs.existsSync(abs)) continue;
    const buf = fs.readFileSync(abs);
    files.push({ file: rel, gzip: zlib.gzipSync(buf, { level: 9 }).length });
    for (const imp of staticImports(buf.toString('utf8'))) {
      const next = imp.startsWith('/')
        ? imp.slice(1)
        : path.posix.join(path.posix.dirname(rel), imp);
      queue.push(next);
    }
  }
  return { files, gzipTotal: files.reduce((a, f) => a + f.gzip, 0) };
}

/** A05-1 `/list` 화면 묶음 상한(gzip KB, 자기 몫) */
export const LIST_SCREEN_BUDGET_KB = 60;
/**
 * A06-0 A-4 화면 묶음 **전체** 상한(gzip KB, 첫 화면 묶음 제외). 데이터 파일(상품·금리·마스터 JSON)은 화면 묶음이 아니라 빼고 잰다(fetch로 받는 정적 자료).
 *  - `/list` 전체 140KB(A05 끝 127.7KB)
 *  - `/profile` 전체 = A05 끝(3a4813e4 빌드) 측정값 87.0KB + 15% ≈ 100KB
 */
export const LIST_SCREEN_TOTAL_BUDGET_KB = 140;
export const PROFILE_SCREEN_TOTAL_BUDGET_KB = 100;

/**
 * A05-1 `/list` 묶음 크기: total = ListPage에서 닿는 묶음 − 첫 화면, own = total − `/profile`(ProfilePage) 묶음에서도 닿는 것.
 * `/list`는 `/profile`(조건 확인) 다음에 여는 화면이라 저장(zustand)·zod·돈 계산 엔진 묶음은 이미 받아 둔 상태다 — 그것을 빼고 `/list`만 새로 받는 몫을 잰다.
 */
export function listOwnSize(dir: string, chunks: ChunkInfo[]): { total: number; own: number; sharedWithProfile: number } | null {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const entry = new Set(entryChunks(chunks).map((c) => c.file));
  const closure = (start: string) => {
    const seen = new Set<string>();
    const queue = [start];
    while (queue.length) {
      const f = queue.shift()!;
      if (seen.has(f) || entry.has(f)) continue;
      seen.add(f);
      queue.push(...(byFile.get(f)?.imports ?? []));
    }
    return seen;
  };
  const list = chunks.find((c) => c.facade?.endsWith('src/app/listup/ListPage.tsx'));
  if (!list) return null;
  const prof = chunks.find((c) => c.facade?.endsWith('src/app/intake/ProfilePage.tsx'));
  const mine = closure(list.file);
  const theirs = prof ? closure(prof.file) : new Set<string>();
  const gz = (f: string) => {
    const abs = path.join(dir, f);
    return fs.existsSync(abs) ? zlib.gzipSync(fs.readFileSync(abs), { level: 9 }).length : 0;
  };
  let total = 0;
  let shared = 0;
  for (const f of mine) {
    const n = gz(f);
    total += n;
    if (theirs.has(f)) shared += n;
  }
  return { total, own: total - shared, sharedWithProfile: shared };
}

/** A06-2 `/list` 카드 설명 엔진 지연 묶음(src/app/listup/explainRun) 상한(gzip KB) — 카드가 그려진 뒤 받는다. `/list` 정적 묶음(자기 몫·전체)과 따로 잰다 */
export const LIST_EXPLAIN_BUDGET_KB = 15;
/** DS5-5 D(D509) 새 화면만의 묶음 = 우리 코드 모듈이 모두 새 화면 폴더·새 문구·새 부품인 묶음(src/app/v2 모듈이 하나 이상) */
const V2_ONLY_MODULE = /^src\/(app\/v2\/|copy\/plain[^/]*\.ts$|ui\/)/;
export const PRO_LINK_RE = /["'`]\/pro(?:[/"'`#?])/;
export function proLinkHits(dist: string, chunks: readonly { file: string; modules: string[] }[]): { checked: number; hits: string[] } {
  const hits: string[] = [];
  let checked = 0;
  for (const c of chunks) {
    const own = c.modules.map((m) => m.replace(/\\/g, '/')).filter((m) => m.startsWith('src/'));
    if (!own.some((m) => m.startsWith('src/app/v2/')) || !own.every((m) => V2_ONLY_MODULE.test(m))) continue;
    const abs = path.join(dist, c.file);
    if (!fs.existsSync(abs)) continue;
    checked++;
    if (PRO_LINK_RE.test(fs.readFileSync(abs, 'utf8'))) hits.push(c.file);
  }
  return { checked, hits };
}

/** DS5-5 C(D507) 새 상세 아래쪽 구역 덩어리 상한(KB) — 첫 측정 9.4KB + 15%(올림). DS8(D524): 8.6KB + 10% = 9.5 */
// DS14-A(D626): 허가 확인 상태 함수를 이 덩어리로 옮겨 11.0KB(11,004바이트) → 측정값 + 10%(올림) = 12
export const DETAIL_LOWER_KB = 12;

/**
 * A07-0 A-4(D310 결정): 화면마다 세 값 — 자기 몫 · 전체(늦게 불러오는 묶음 제외) · **늦게 불러오는 것까지 합친 크기**.
 * 늦게 불러오는 묶음은 화면이 정한 목록(facade 끝 경로)만 센다(공용 부품의 동적 import — `/pro` 화면 전체 등 — 를 끌어오지 않게).
 */
export const SCREEN_BUDGETS = {
  // DS9 P0(D526): DS8에서 지운 옛 화면을 되살려 그 상한도 되살림(옛 값 그대로)
  // A07b B-3(D321): 빠진 단지 탭·완화 제안·확인 담기 시트를 늦게 불러옴 — 합친 크기에 함께 센다
  list: { page: 'src/app/listup/ListPage.tsx', own: 60, total: 140, withLazy: 160, lazy: ['src/app/listup/explainRun.ts', 'src/app/listup/ExcludedTab.tsx', 'src/app/listup/RelaxPanel.tsx', 'src/app/listup/CartSheet.tsx'] },
  // A07-1 B-6: 자기 몫 80 · 전체 160. A07-2(D316): 합친 크기(설명 12.7 + 아래쪽 섹션 26.2 + 차트 22.1 + 미니 지도·MapLibre 302.2 + 전체 145.0 = 508.2KB) + 15% ≈ 585KB
  complex: {
    // DS7(D435): 옛 상세는 넘기기 입구(ComplexGate)가 정적으로 품는다 — 같은 묶음을 잰다
    page: 'src/app/v2/ComplexGate.tsx',
    own: 80,
    total: 160,
    withLazy: 585 as number | null,
    lazy: ['src/app/listup/explainRun.ts', 'src/app/complex/LowerSections.tsx', 'src/features/map/inspector/AptChart.tsx', 'src/app/complex/MiniMap.tsx'],
  },
  // A09a-2(D329): 첫 측정 자기 몫 35.2 · 전체 107.0KB + 15%(올림). 지연 묶음 없음(합친 크기는 기록만)
  'check/new': { page: 'src/app/check/CheckNewPage.tsx', own: 41, total: 124, withLazy: null as number | null, lazy: [] as string[] },
  // A12a(D340): `/report/:id` 첫 측정 자기 몫 15.0 · 전체 17.1KB + 15%(올림). 개발 픽스처는 운영 빌드에 없음
  report: { page: 'src/app/report/ReportPage.tsx', own: 18, total: 20, withLazy: null as number | null, lazy: [] as string[] },
  // A08-2(D352): 로그인·내 계정 — 자기 몫 40KB 이하(지시). Supabase SDK는 동적 import라 합친 크기(늦게 불러오는 것까지)에 셈
  login: { page: 'src/features/auth/LoginPage.tsx', own: 40, total: 60, withLazy: 120 as number | null, lazy: ['src/lib/supabase/client.ts'] },
  me: { page: 'src/features/auth/MePage.tsx', own: 40, total: 60, withLazy: 120 as number | null, lazy: ['src/lib/supabase/client.ts'] },
  // A12b `/me/requests/:id/report`(지시 자기 몫 45KB, Supabase SDK는 동적 import)
  'me/report': { page: 'src/features/report/MeReportPage.tsx', own: 45, total: 80, withLazy: 140 as number | null, lazy: ['src/lib/supabase/client.ts'] },
  // A10-2 `/me/requests/:id`(결제 영역은 지연 묶음 PaySection)
  'me/requests': { page: 'src/features/auth/MeRequestPage.tsx', own: 15, total: 80, withLazy: 140 as number | null, lazy: ['src/lib/supabase/client.ts', 'src/features/auth/PaySection.tsx'] },
  // A08-4 운영 콘솔(통화 결과 입력 부품 포함). DS9 P0(D526): 옛 화면을 되살리며 DS8 이전 값으로(되살린 뒤 측정 18.0KB = DS8 이전과 같음)
  ops: { page: 'src/features/auth/OpsPage.tsx', own: 20, total: 80, withLazy: 140 as number | null, lazy: ['src/lib/supabase/client.ts'] },
  // A13-3 토스 결제위젯 화면(자기 몫 20KB — SDK는 화면 안 동적 import라 따로 잼)
  pay: { page: 'src/features/pay/PayPage.tsx', own: 20, total: 80, withLazy: 140 as number | null, lazy: ['src/lib/supabase/client.ts'] },
} as const;

export interface ScreenSize {
  total: number;
  own: number;
  sharedWithProfile: number;
  /** 늦게 불러오는 것까지 합친 크기(첫 화면 제외) */
  withLazy: number;
}

/** 화면 묶음 크기(첫 화면 제외 · `/profile`과 함께 쓰는 묶음은 자기 몫에서 뺌 · 지정한 지연 묶음까지 합친 값) */
export function screenSize(dir: string, chunks: ChunkInfo[], page: string, lazy: readonly string[]): ScreenSize | null {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const entry = new Set(entryChunks(chunks).map((c) => c.file));
  const closure = (starts: string[]) => {
    const seen = new Set<string>();
    const queue = [...starts];
    while (queue.length) {
      const f = queue.shift()!;
      if (seen.has(f) || entry.has(f)) continue;
      seen.add(f);
      queue.push(...(byFile.get(f)?.imports ?? []));
    }
    return seen;
  };
  const pageChunk = chunks.find((c) => c.facade?.endsWith(page));
  if (!pageChunk) return null;
  const prof = chunks.find((c) => c.facade?.endsWith('src/app/intake/ProfilePage.tsx'));
  const mine = closure([pageChunk.file]);
  const theirs = prof ? closure([prof.file]) : new Set<string>();
  const lazyFiles = lazy.map((l) => chunks.find((c) => c.facade?.endsWith(l))?.file).filter((x): x is string => !!x);
  const all = closure([pageChunk.file, ...lazyFiles]);
  const gz = (f: string) => {
    const abs = path.join(dir, f);
    return fs.existsSync(abs) ? zlib.gzipSync(fs.readFileSync(abs), { level: 9 }).length : 0;
  };
  let total = 0;
  let shared = 0;
  for (const f of mine) {
    const n = gz(f);
    total += n;
    if (theirs.has(f)) shared += n;
  }
  let withLazy = 0;
  for (const f of all) withLazy += gz(f);
  return { total, own: total - shared, sharedWithProfile: shared, withLazy };
}

/** A06-2 설명 지연 묶음 크기 = explainRun 묶음에서 닿는 JS − 첫 화면 − `/list` 정적 묶음(이미 받은 것) */
export function listExplainSize(dir: string, chunks: ChunkInfo[]): number | null {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const entry = new Set(entryChunks(chunks).map((c) => c.file));
  const closure = (start: string) => {
    const seen = new Set<string>();
    const queue = [start];
    while (queue.length) {
      const f = queue.shift()!;
      if (seen.has(f) || entry.has(f)) continue;
      seen.add(f);
      queue.push(...(byFile.get(f)?.imports ?? []));
    }
    return seen;
  };
  const ex = chunks.find((c) => c.facade?.endsWith('src/app/listup/explainRun.ts'));
  const list = chunks.find((c) => c.facade?.endsWith('src/app/listup/ListPage.tsx'));
  if (!ex || !list) return null;
  const have = closure(list.file);
  let total = 0;
  for (const f of closure(ex.file)) {
    if (have.has(f)) continue;
    const abs = path.join(dir, f);
    if (fs.existsSync(abs)) total += zlib.gzipSync(fs.readFileSync(abs), { level: 9 }).length;
  }
  return total;
}

/**
 * DS6(D426) 새 디자인 덩어리 크기: `lazy` 묶음들이 `base` 화면 묶음 위에 더 받는 gzip(첫 화면·base가 이미 받은 묶음 제외 — listExplainSize와 같은 방식).
 * base가 null이면 첫 화면 제외 전체.
 */
export function extraOver(dir: string, chunks: ChunkInfo[], base: string | readonly string[] | null, lazy: readonly string[]): number | null {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const entry = new Set(entryChunks(chunks).map((c) => c.file));
  const closure = (start: string) => {
    const seen = new Set<string>();
    const queue = [start];
    while (queue.length) {
      const f = queue.shift()!;
      if (seen.has(f) || entry.has(f)) continue;
      seen.add(f);
      queue.push(...(byFile.get(f)?.imports ?? []));
    }
    return seen;
  };
  const find = (p: string) => chunks.find((c) => c.facade?.endsWith(p));
  const have = new Set<string>();
  // DS7: 기준 묶음 여러 개(새 셸 V2Pages + 먼저 지나오는 화면) — 하나라도 못 찾으면 null
  for (const one of base === null ? [] : typeof base === 'string' ? [base] : base) {
    const b = find(one);
    if (!b) return null;
    for (const f of closure(b.file)) have.add(f);
  }
  const want = new Set<string>();
  for (const p of lazy) {
    const c = find(p);
    if (!c) return null;
    for (const f of closure(c.file)) if (!have.has(f)) want.add(f);
  }
  let total = 0;
  for (const f of want) {
    const abs = path.join(dir, f);
    if (fs.existsSync(abs)) total += zlib.gzipSync(fs.readFileSync(abs), { level: 9 }).length;
  }
  return total;
}

/** 새 셸 묶음(새 디자인 화면이면 늘 받음) */
const V2P = 'src/app/v2/V2Pages.tsx';
/** DS6(D426) 새 디자인 덩어리 상한(KB) — 첫 측정 + 여유, 상한을 올려서 통과시키지 않는다 */
// DS9 P0(D526): DS8(D524)에서 낮춘 값을 DS8 이전 값으로 되돌림 — 옛 화면이 돌아와 같이 쓰는 묶음이 바뀌어 DS8 측정 기준이 맞지 않음. `/` 상한(90.7KB)만 DS8 값 유지
export const V2_EXTRA_BUDGETS = [
  // `/list` 새 화면 전체(MapLibre 지연 묶음 제외 — ListMap은 정적 import가 아님) — 기존 `/list` 상한 60KB 그대로
  { name: "'/list'(새 화면) 묶음", base: null, lazy: ['src/app/v2/list/ListV2.tsx'], kb: 60, ownOnly: true },
  // 상세 + 담기 시트(열 때만 받음)
  // DS5-5 C(D507): 머리·가격·비교·고정 바만 남기고 아래쪽 구역을 따로 덩어리로 — 13.9 → 9.3KB, 상한 15 → 11(내림)
  // DS14-A(D626) 상세 = 단지 사이드바(틀 · 옆 칸 틀 · 규칙 · 요약 탭 = 옛 상세(`/list` 첫 묶음에서 옮겨 온 비교 줄 0.6 포함) · 담기). 첫 측정 15.8KB + 10%(올림)
  { name: "'/list' 단지 사이드바 + 담기 시트 지연 묶음", base: 'src/app/v2/list/ListV2.tsx', lazy: ['src/app/v2/list/ComplexSidebar.tsx', 'src/app/v2/list/ListDetail.tsx', 'src/app/v2/list/CartSheetV2.tsx'], kb: 18, ownOnly: false },
  // DS14-A(D626) 실거래가 탭(그래프 · 표 · 계산 — 탭을 처음 열 때). 기준 = 사이드바 + 요약 탭 덩어리(사이드바가 받자마자 미리 받음). 첫 측정 + 10%(올림)
  { name: "'/list' 사이드바 실거래가 탭 묶음", base: ['src/app/v2/list/ListV2.tsx', 'src/app/v2/list/ComplexSidebar.tsx', 'src/app/v2/list/ListDetail.tsx'], lazy: ['src/app/v2/list/TradeTab.tsx'], kb: 6, ownOnly: false },
  // DS14-B(D630) 공시가격 탭(탭을 처음 열 때 — 칩 경계 tradeModel·땅 공시지가 로더·동 이름·지번 포함, 실거래가 탭을 먼저 봤으면 tradeModel은 이미 받음). 첫 측정 7.7KB + 10%(올림)
  { name: "'/list' 사이드바 공시가격 탭 묶음", base: ['src/app/v2/list/ListV2.tsx', 'src/app/v2/list/ComplexSidebar.tsx', 'src/app/v2/list/ListDetail.tsx'], lazy: ['src/app/v2/list/PubTab.tsx'], kb: 9, ownOnly: false },
  // DS14-C(D640) 고른 단지 카드(단지를 고를 때 — `/list` 첫 묶음에서 옮김, 더보기 줄 부품 포함). 첫 측정 1.6KB + 10%(올림)
  { name: "'/list' 고른 단지 카드 묶음", base: 'src/app/v2/list/ListV2.tsx', lazy: ['src/app/v2/list/SelectedCard.tsx'], kb: 2, ownOnly: false },
  // DS14-C(D638) 추정가 자료 받기(카드·머리줄 — 그린 뒤) · 공시가격 탭 추정가 상자. 첫 측정 0.7 · 0.7KB + 10%(올림)
  { name: "'/list' 추정가 자료 받기 묶음", base: 'src/app/v2/list/ListV2.tsx', lazy: ['src/app/v2/list/estLoad.ts'], kb: 1, ownOnly: false },
  { name: "'/list' 공시가격 탭 추정가 상자 묶음", base: ['src/app/v2/list/ListV2.tsx', 'src/app/v2/list/ComplexSidebar.tsx', 'src/app/v2/list/ListDetail.tsx', 'src/app/v2/list/PubTab.tsx', 'src/app/v2/list/estLoad.ts'], lazy: ['src/app/v2/list/EstBox.tsx'], kb: 1, ownOnly: false },
  // DS5-5 C(D507) 상세 아래쪽 구역(상세가 열리는 순간 미리 받음) — 첫 측정 + 여유
  { name: "'/list' 상세 아래쪽 구역 덩어리(미리 받음)", base: ['src/app/v2/list/ListV2.tsx', 'src/app/v2/list/ListDetail.tsx'], lazy: ['src/app/v2/list/DetailLower.tsx'], kb: DETAIL_LOWER_KB, ownOnly: false },
  // DS5-5 A(D503) 근처 중개사무소 펼친 내용(펼칠 때만) — 첫 측정 3.3KB + 15%(올림)
  { name: "'/list' 상세 근처 중개사무소 펼침 묶음", base: ['src/app/v2/list/ListV2.tsx', 'src/app/v2/list/ListDetail.tsx', 'src/app/v2/list/DetailLower.tsx'], lazy: ['src/app/v2/list/BrokersBody.tsx'], kb: 4, ownOnly: false },
  // DS5-2(D474) 상세에서 펼칠 때 받는 가격 흐름 그래프·전세·월세·평수별 정보(상세·아래쪽 구역이 이미 받은 것 제외)
  { name: "'/list' 상세 펼침 묶음(가격 흐름 그래프·전세·월세·평수)", base: ['src/app/v2/list/ListV2.tsx', 'src/app/v2/list/ListDetail.tsx', 'src/app/v2/list/DetailLower.tsx'], lazy: ['src/app/v2/list/PriceFlowBody.tsx', 'src/app/v2/list/DetailMoreBody.tsx'], kb: 12, ownOnly: false },
  // `/watch` 화면만의 몫(리스트와 같이 쓰는 엔진·자료 묶음 제외)
  { name: "'/watch' 묶음(리스트와 같이 쓰는 것 제외)", base: 'src/app/v2/list/ListV2.tsx', lazy: ['src/app/v2/watch/WatchV2.tsx'], kb: 8, ownOnly: false },
  // DS7(D438) 기준 = 새 셸 묶음(V2Pages — 새 화면이면 늘 받음) + 그 앞에 지나오는 화면. 첫 측정 9.9 · 19.0 · 4.9 · 10.7 · 3.6KB
  { name: "'/check/new' 요청 만들기(첫 그림 — 셸·리스트와 같이 쓰는 것 제외)", base: [V2P, 'src/app/v2/list/ListV2.tsx'], lazy: ['src/app/v2/req/CheckNewV2.tsx'], kb: 15, ownOnly: false },
  { name: "'/check/new' 요청 엔진 지연 묶음(대본·사무소 자료 — 그린 뒤 받음)", base: [V2P, 'src/app/v2/list/ListV2.tsx', 'src/app/v2/req/CheckNewV2.tsx'], lazy: ['src/app/v2/req/reqEngine.ts'], kb: 25, ownOnly: false },
  { name: "'/pay/*' 결제 화면(요청 화면과 같이 쓰는 것 제외)", base: [V2P, 'src/app/v2/req/CheckNewV2.tsx'], lazy: ['src/app/v2/req/PayV2.tsx'], kb: 8, ownOnly: false },
  { name: "'/me' + 요청 상세(셸·리스트와 같이 쓰는 것 제외)", base: [V2P, 'src/app/v2/list/ListV2.tsx'], lazy: ['src/app/v2/req/MeV2.tsx', 'src/app/v2/req/RequestV2.tsx'], kb: 12, ownOnly: false },
  { name: "'/report/:id' 보고서(요청 상세와 같이 쓰는 것 제외)", base: [V2P, 'src/app/v2/req/RequestV2.tsx'], lazy: ['src/app/v2/req/ReportV2.tsx'], kb: 10, ownOnly: false },
] as const;

/** A06-0 A-4 `/profile`(ProfilePage) 화면 묶음 전체 gzip — 첫 화면 묶음 제외(listOwnSize total과 같은 방식) */
export function profileTotalSize(dir: string, chunks: ChunkInfo[]): number | null {
  const byFile = new Map(chunks.map((c) => [c.file, c]));
  const entry = new Set(entryChunks(chunks).map((c) => c.file));
  const prof = chunks.find((c) => c.facade?.endsWith('src/app/intake/ProfilePage.tsx'));
  if (!prof) return null;
  const seen = new Set<string>();
  const queue = [prof.file];
  while (queue.length) {
    const f = queue.shift()!;
    if (seen.has(f) || entry.has(f)) continue;
    seen.add(f);
    queue.push(...(byFile.get(f)?.imports ?? []));
  }
  let total = 0;
  for (const f of seen) {
    const abs = path.join(dir, f);
    if (fs.existsSync(abs)) total += zlib.gzipSync(fs.readFileSync(abs), { level: 9 }).length;
  }
  return total;
}

/** P22 첫 화면 JS에 들어가면 안 되는 말(은행 로고 경로·manifest는 상품 화면 묶음에만) */
export const FIRST_SCREEN_FORBIDDEN = [
  'logos/banks',
  // A03 단지 마스터·단지별 사실 파일은 /list·/complex에서만 받는다(첫 화면 묶음에 주소·코드가 없어야 함)
  'complex-master',
  'complex-facts/',
];

/** 첫 화면 JS(firstScreenJs 파일들)에서 FIRST_SCREEN_FORBIDDEN이 나오는 곳 */
export function firstScreenForbidden(dir: string): { file: string; needle: string }[] {
  const out: { file: string; needle: string }[] = [];
  for (const f of firstScreenJs(dir).files) {
    const text = fs.readFileSync(path.join(dir, f.file), 'utf8');
    for (const n of FIRST_SCREEN_FORBIDDEN) if (text.includes(n)) out.push({ file: f.file, needle: n });
  }
  return out;
}

function main() {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(dist)) {
    console.error('dist/가 없어요. npm run build 먼저 실행하세요.');
    process.exit(1);
  }
  const hits = checkDist(dist);
  const files = walk(dist).length;
  if (hits.length) {
    console.error(`check:dist 실패: ${hits.length}건`);
    for (const h of hits)
      console.error(`  ${h.file}: ${h.why}${h.needle ? ` ('${h.needle}')` : ''}`);
    process.exit(1);
  }
  console.log(
    `check:dist 통과: dist 파일 ${files}개에 /dev 화면·evals·data-src/manual·검수 파일·vendor 코드·키 이름·원문 쪽 이미지·배경 키 미들웨어 없음`,
  );
  const js = firstScreenJs(dist);
  const kb = js.gzipTotal / 1000;
  const fsHits = firstScreenForbidden(dist);
  if (fsHits.length) {
    console.error(`실패: 첫 화면 JS에 은행 로고 경로가 있어요: ${fsHits.map((h) => `${h.file}('${h.needle}')`).join(', ')}`);
    process.exit(1);
  }
  console.log(
    `첫 화면 JS(엔트리 + 정적 import ${js.files.length}개 파일): gzip ${kb.toFixed(1)}KB / 상한 ${FIRST_SCREEN_JS_BUDGET_KB}KB`,
  );
  const strict = process.argv.includes('--strict');
  if (fs.existsSync(CHUNK_REPORT_PATH)) {
    const { chunks } = JSON.parse(fs.readFileSync(CHUNK_REPORT_PATH, 'utf8')) as {
      chunks: ChunkInfo[];
    };
    const eng = entryEngineModules(chunks);
    if (eng.length) {
      console.error(`실패: 첫 화면 묶음에 엔진 파일이 있어요: ${eng.join(', ')}`);
      process.exit(1);
    }
    const mapMods = entryForbiddenModules(chunks);
    if (mapMods.length) {
      console.error(`실패: '/' 첫 화면 묶음에 지도 모듈이 있어요: ${mapMods.slice(0, 5).join(', ')}${mapMods.length > 5 ? ' …' : ''}`);
      process.exit(1);
    }
    // A09a-2 K: 확인 요청 화면(`/check/new`)·확인 요청 엔진은 그 화면 묶음에만(첫 화면에 없어야 함)
    const checkMods = entryChunks(chunks)
      .flatMap((c) => c.modules)
      .filter((m) => m.startsWith('src/app/check/') || m.startsWith('src/engine/check/') || m.startsWith('src/engine/brokers/'));
    if (checkMods.length) {
      console.error(`실패: '/' 첫 화면 묶음에 확인 요청 묶음이 있어요: ${checkMods.slice(0, 5).join(', ')}`);
      process.exit(1);
    }
    // A08-2: Supabase SDK는 로그인·요청·운영 화면에서만 동적으로 받는다 — `/` 첫 화면 묶음(모듈·글자)에 없어야 함
    const entry = entryChunks(chunks);
    const sbMods = entry.flatMap((c) => c.modules).filter((m) => m.includes('@supabase') || m.startsWith('src/lib/supabase/') || m.startsWith('src/features/auth/'));
    const sbText = entry.filter((c) => {
      const f = path.join(dist, c.file);
      return fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('@supabase');
    });
    if (sbMods.length || sbText.length) {
      console.error(`실패: '/' 첫 화면 묶음에 Supabase가 있어요: ${[...sbMods, ...sbText.map((c) => c.file)].slice(0, 5).join(', ')}`);
      process.exit(1);
    }
    console.log("'/' 첫 화면 묶음에 Supabase(@supabase) 없음");
    // A13-3: 토스 결제위젯 SDK는 `/pay/:id` 화면 안에서만 동적으로 — 첫 화면 묶음(모듈·글자)에 없어야 함
    const tossMods = entry.flatMap((c) => c.modules).filter((m) => m.includes('@tosspayments') || m.startsWith('src/features/pay/'));
    const tossText = entry.filter((c) => {
      const f = path.join(dist, c.file);
      return fs.existsSync(f) && /tosspayments/.test(fs.readFileSync(f, 'utf8'));
    });
    if (tossMods.length || tossText.length) {
      console.error(`실패: '/' 첫 화면 묶음에 토스 결제 SDK가 있어요: ${[...tossMods, ...tossText.map((c) => c.file)].slice(0, 5).join(', ')}`);
      process.exit(1);
    }
    console.log("'/' 첫 화면 묶음에 토스 결제 SDK(@tosspayments) 없음");
    const proGz = proFirstChunks(chunks).reduce((n, c) => {
      const f = path.join(dist, c.file);
      return n + (fs.existsSync(f) ? zlib.gzipSync(fs.readFileSync(f), { level: 9 }).length : 0);
    }, 0);
    console.log(`'/' 첫 화면 묶음에 지도(MapLibre) 없음. '/pro' 첫 묶음(엔트리 + 대시보드 껍데기·화면, 지도 지연 묶음 제외): gzip ${(proGz / 1000).toFixed(1)}KB(기록)`);
    console.log('첫 화면 묶음에 엔진 파일 없음(flow.ts 제외). 화면 묶음별 gzip(첫 화면 묶음과 겹치는 부분 제외):');
    const sizes = screenBundleSizes(dist, chunks);
    for (const r of sizes) console.log(`  ${r.screen.padEnd(26)} ${(r.gzip / 1000).toFixed(1).padStart(7)}KB`);
    // A05-1 G `/list` 화면 묶음 상한 — 자기 몫 = `/list` 묶음 − 첫 화면 − `/profile` 묶음이 이미 받는 공용 묶음(저장·zod·돈 계산 엔진)
    const own = listOwnSize(dist, chunks);
    if (!own) {
      console.error('실패: `/list` 화면 묶음(src/app/listup/ListPage)을 찾지 못했어요');
      process.exit(1);
    }
    console.log(`'/list' 화면 묶음 gzip 전체 ${(own.total / 1000).toFixed(1)}KB(첫 화면 제외) · 자기 몫 ${(own.own / 1000).toFixed(1)}KB / 상한 ${LIST_SCREEN_BUDGET_KB}KB(\`/profile\`과 함께 쓰는 묶음 ${(own.sharedWithProfile / 1000).toFixed(1)}KB 제외)`);
    if (own.own / 1000 > LIST_SCREEN_BUDGET_KB) {
      console.error(`실패: \`/list\` 화면 묶음 자기 몫 gzip ${(own.own / 1000).toFixed(1)}KB가 상한 ${LIST_SCREEN_BUDGET_KB}KB를 넘어요`);
      process.exit(1);
    }
    // A06-0 A-4 전체 상한(데이터 파일은 묶음이 아니라 빠짐)
    console.log(`'/list' 화면 묶음 전체 상한 ${LIST_SCREEN_TOTAL_BUDGET_KB}KB`);
    if (own.total / 1000 > LIST_SCREEN_TOTAL_BUDGET_KB) {
      console.error(`실패: \`/list\` 화면 묶음 전체 gzip ${(own.total / 1000).toFixed(1)}KB가 상한 ${LIST_SCREEN_TOTAL_BUDGET_KB}KB를 넘어요`);
      process.exit(1);
    }
    const explain = listExplainSize(dist, chunks);
    if (explain === null) {
      console.error('실패: `/list` 설명 지연 묶음(src/app/listup/explainRun)을 찾지 못했어요');
      process.exit(1);
    }
    console.log(`'/list' 카드 설명 지연 묶음 gzip ${(explain / 1000).toFixed(1)}KB(카드가 그려진 뒤 받음, /list 정적 묶음 밖) / 상한 ${LIST_EXPLAIN_BUDGET_KB}KB`);
    if (explain / 1000 > LIST_EXPLAIN_BUDGET_KB) {
      console.error(`실패: \`/list\` 설명 지연 묶음 gzip ${(explain / 1000).toFixed(1)}KB가 상한 ${LIST_EXPLAIN_BUDGET_KB}KB를 넘어요`);
      process.exit(1);
    }
    // A07-0 A-4(D310): 화면마다 자기 몫 · 전체(지연 묶음 제외) · 늦게 불러오는 것까지 합친 크기
    for (const [name, b] of Object.entries(SCREEN_BUDGETS)) {
      const s = screenSize(dist, chunks, b.page, b.lazy);
      if (!s) {
        console.error(`실패: \`/${name}\` 화면 묶음(${b.page})을 찾지 못했어요`);
        process.exit(1);
      }
      const kb = (n: number) => (n / 1000).toFixed(1);
      console.log(
        `'/${name}' 크기 기록: 자기 몫 ${kb(s.own)}KB / ${b.own} · 전체(지연 제외) ${kb(s.total)}KB / ${b.total} · 늦게 불러오는 것까지 ${kb(s.withLazy)}KB / ${b.withLazy ?? '기록만'}`,
      );
      const over: string[] = [];
      if (s.own / 1000 > b.own) over.push(`자기 몫 ${kb(s.own)}KB > ${b.own}KB`);
      if (s.total / 1000 > b.total) over.push(`전체 ${kb(s.total)}KB > ${b.total}KB`);
      if (b.withLazy != null && s.withLazy / 1000 > b.withLazy) over.push(`합친 크기 ${kb(s.withLazy)}KB > ${b.withLazy}KB`);
      if (over.length) {
        console.error(`실패: \`/${name}\` 화면 묶음 상한을 넘어요 — ${over.join(' · ')}`);
        process.exit(1);
      }
    }
    // DS6(D426): 새 디자인 `/list`(자기 몫)·상세 + 담기 시트·`/watch`
    for (const b of V2_EXTRA_BUDGETS) {
      const n = b.ownOnly ? (screenSize(dist, chunks, b.lazy[0]!, [])?.own ?? null) : extraOver(dist, chunks, b.base, b.lazy);
      if (n === null) {
        console.error(`실패: ${b.name}을 찾지 못했어요`);
        process.exit(1);
      }
      console.log(`${b.name} gzip ${(n / 1000).toFixed(1)}KB / 상한 ${b.kb}KB`);
      if (n / 1000 > b.kb) {
        console.error(`실패: ${b.name} gzip ${(n / 1000).toFixed(1)}KB가 상한 ${b.kb}KB를 넘어요`);
        process.exit(1);
      }
    }
    const prof = profileTotalSize(dist, chunks);
    if (prof === null) {
      console.error('실패: `/profile` 화면 묶음(src/app/intake/ProfilePage)을 찾지 못했어요');
      process.exit(1);
    }
    console.log(`'/profile' 화면 묶음 gzip 전체 ${(prof / 1000).toFixed(1)}KB(첫 화면 제외) / 상한 ${PROFILE_SCREEN_TOTAL_BUDGET_KB}KB`);
    if (prof / 1000 > PROFILE_SCREEN_TOTAL_BUDGET_KB) {
      console.error(`실패: \`/profile\` 화면 묶음 전체 gzip ${(prof / 1000).toFixed(1)}KB가 상한 ${PROFILE_SCREEN_TOTAL_BUDGET_KB}KB를 넘어요`);
      process.exit(1);
    }
    // DS5-5 D(D509): 새 화면 묶음에 `/pro`로 가는 링크 글자가 없어야 한다(`/pro`는 주소로 직접 올 때만 — 지우기는 DS8)
    const pro = proLinkHits(dist, chunks);
    console.log(`새 화면 묶음 ${pro.checked}개에 '/pro' 링크 글자 ${pro.hits.length}개`);
    if (pro.hits.length > 0) {
      console.error(`실패: 새 화면 묶음에 '/pro' 링크가 있어요: ${pro.hits.join(', ')}`);
      process.exit(1);
    }
  } else {
    console.warn('경고: .vite/chunk-report.json이 없어 엔진 파일·화면 묶음 검사를 건너뛰어요(npm run build 뒤에 실행).');
    if (strict) process.exit(1);
  }
  if (kb > FIRST_SCREEN_JS_BUDGET_KB) {
    console[strict ? 'error' : 'warn'](
      `${strict ? '실패' : '경고'}: 첫 화면 JS가 상한을 넘어요. 큰 파일: ${[...js.files]
        .sort((a, b) => b.gzip - a.gzip)
        .slice(0, 3)
        .map((f) => `${f.file} ${(f.gzip / 1000).toFixed(1)}KB`)
        .join(' · ')}`,
    );
    if (strict) process.exit(1);
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
