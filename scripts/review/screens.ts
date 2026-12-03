/**
 * P19 D `npm run review:screens` — 검토용 스크린샷 전체 세트(docs/screens/review/).
 * - 미리보기 서버(`vite preview`, dist)를 4180~4189 중 빈 포트로 띄우고, 헤드리스 Chrome을 DevTools 프로토콜(WebSocket)로 움직인다.
 *   끝나면(실패해도) 서버와 브라우저를 끈다. 새 패키지를 쓰지 않는다(Node 내장 WebSocket).
 * - 새 흐름 프리셋(scripts/review/intakePreset.ts)은 localStorage(propedia-analysis-v1, persist 형식)로 넣는다. dist에는 프리셋이 없으므로 이 스크립트가 직접 만든다.
 * - 먼저 `npm run build:review`가 끝나 있어야 한다(P35 B-2: dist-review — 화면 검사용 빌드, git·배포 제외).
 *   네트워크는 localhost만(배경 타일 키는 미리보기에 없어 배경 없이 찍힌다).
 * - DS8(D511): `/pro`·옛 화면 절은 화면 코드와 함께 지웠다 — 남은 절 a01·a07·a13·ds*(장면 대응표 docs/review/DS8_SCREEN_SECTIONS.md).
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { COMPLEX_SAMPLE_ROUTES, FULL_REVIEW_TAG_PREFIX, parseQuickArgs, pickLatestReviewTag, routesForChanged } from './quickRoutes';
import { cartItemsFor, intakePersistedJson, parseCartArg, parsePresetArg } from './intakePreset';
import { DS3_SECTIONS, DS3_WIDTHS, fakeFacts, type Ds3Mode, type Ds3Scene } from './ds3Scenes';
import type { CheckCartItem } from '../../src/domain/checkCart';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { ANALYSIS_STORAGE_KEY, ANALYSIS_STORE_VERSION } from '../../src/store/analysis';
import { UI_PREFS_KEY } from '../../src/store/uiPrefs';
import {
  CDP_TIMEOUT_MS, CHROME_PROFILE_PREFIX, SCREEN_TIMEOUT_MS, StepTimeout, cleanupLeftovers, cleanupTempProfiles, failuresMarkdown, killTree,
  reviewMode, withTimeout, writeReport, type StepFailure, captureTargetOf, setReportsOff, shotPathFor, PROD_SHOT_DIR,
  TIMING_FILE, p28Breakdown, timingGroup, timingSummary, type StepTiming, PREVIEW_PORTS,
} from './runner';
import { CONNECT_DEV_ENV } from '../mcp/devServer';
import { CheckTally, failureLines, finalSummary, reconcileFiles, writtenReports } from './failMarkers';
import { countBrowserRequest, formatVworldTotals, newVworldCounter, snapshotVworld, vworldStepRow, vworldTotals, type VworldStepRow } from './vworldCount';
import { WMS_PROBE_BBOX } from '../../src/features/map/map/wmsLayers';

/** P35 B-2 화면 검사용 빌드 폴더(npm run build:review) */
export const REVIEW_DIST = 'dist-review';

const LIST_READY = '[data-testid="list-v2"], [data-testid="list-v2-empty"]';
const PAGE_READY = '[data-testid="page-title"]';
/** DS8(D513) A01 절이 여는 지운 주소와 넘어갈 주소(표 src/app/routes/legacyRedirects.ts — tests/pivot/app-routes가 같은 표를 본다) */
export const LEGACY_REDIRECT_SCENES: readonly { name: string; from: string; expect: string; ready: string }[] = [
  { name: 'pro', from: '/pro', expect: '/list', ready: LIST_READY },
  { name: 'pro-sel', from: `/pro?sel=${encodeURIComponent('cx:kapt:A13583507')}&z=16`, expect: '/list?c=kapt-A13583507', ready: LIST_READY },
  { name: 'pro-link', from: '/pro#c=2.e30', expect: '/import#c=2.e30', ready: PAGE_READY },
  { name: 'pro-settings', from: '/pro/settings/funding', expect: '/list', ready: LIST_READY },
  { name: 'pro-favorites', from: '/pro/analyze/favorites', expect: '/list', ready: LIST_READY },
  { name: 'analyze-favorites', from: '/analyze/favorites', expect: '/watch', ready: '[data-testid="watch-v2"]' },
  { name: 'analyze-call-log', from: '/analyze/call-log', expect: '/me', ready: '[data-testid="v2m-page"]' },
  { name: 'analyze-map', from: '/analyze/map?bjd=1168010600', expect: '/list', ready: LIST_READY },
  { name: 'analyze-funding', from: '/analyze/funding/result', expect: '/profile', ready: PAGE_READY },
  { name: 'settings', from: '/settings', expect: '/profile', ready: PAGE_READY },
  // 용어 사전 → 홈. 조건이 있는 재방문이라 홈이 다시 `/list`로 보낸다(D389)
  { name: 'glossary', from: '/glossary', expect: '/list', ready: LIST_READY },
  { name: 'root-map', from: '/?bjd=1168010600&layers=schools', expect: '/list', ready: LIST_READY },
  { name: 'root-link', from: '/#c=2.e30', expect: '/import#c=2.e30', ready: PAGE_READY },
];

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'screens', 'review');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function freePort(from: number = PREVIEW_PORTS[0], to: number = PREVIEW_PORTS[1]): Promise<number> {
  for (let p = from; p <= to; p++) {
    const ok = await new Promise<boolean>((res) => {
      const s = net.createServer().once('error', () => res(false)).once('listening', () => s.close(() => res(true)));
      s.listen(p, '127.0.0.1');
    });
    if (ok) return p;
  }
  throw new Error(`빈 포트가 없어요(${from}~${to})`);
}

async function waitHttp(url: string, ms = 30_000): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      /* 아직 안 뜸 */
    }
    await sleep(300);
  }
  throw new Error(`서버가 뜨지 않았어요: ${url}`);
}

function chromePath(): string {
  const cands = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter((x): x is string => !!x);
  const f = cands.find((c) => fs.existsSync(c));
  if (!f) throw new Error('Chrome을 찾지 못했어요(CHROME_PATH로 지정)');
  return f;
}

/** 아주 작은 CDP 클라이언트(세션 하나) */
/**
 * P51 화면 검사용 가짜 WMS 그림(256×256 RGBA PNG, 브이월드 그림이 아님 — 보고서에 그렇게 적는다).
 * 용도지역 = 옅은 노랑 면 + 굵은 경계, 지구단위계획구역 = 보라 테두리 격자, 지적도 = 가는 검은 격자. 레이어마다 한 번 만들어 둔다.
 */
const reviewTileCache = new Map<string, Buffer>();
function reviewWmsTile(layer: string): Buffer {
  const hit = reviewTileCache.get(layer);
  if (hit) return hit;
  const n = 256;
  const raw = Buffer.alloc((n * 4 + 1) * n);
  for (let y = 0; y < n; y++) {
    raw[y * (n * 4 + 1)] = 0;
    for (let x = 0; x < n; x++) {
      const c: [number, number, number, number] =
        layer === 'lt_c_uq111'
          ? x % 128 < 3 || y % 128 < 3
            ? [200, 150, 30, 220]
            : [255, 230, 120, 140]
          : layer === 'lt_c_upisuq161'
            ? x % 64 < 3 || y % 64 < 3
              ? [98, 80, 214, 230]
              : [0, 0, 0, 0]
            : x % 32 === 0 || y % 32 === 0
              ? [40, 40, 40, 220]
              : [0, 0, 0, 0];
      raw.set(c, y * (n * 4 + 1) + 1 + x * 4);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, k) => {
    let c = k;
    for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Buffer) => {
    let c = 0xffffffff;
    for (const v of b) c = crcTable[(c ^ v) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0);
  ihdr.writeUInt32BE(n, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  reviewTileCache.set(layer, png);
  return png;
}

class Cdp {
  private id = 0;
  private pending = new Map<number, { res: (v: unknown) => void; rej: (e: Error) => void }>();
  /** P51 이벤트 받기(Fetch.requestPaused 등) */
  onEvent: ((method: string, params: Record<string, unknown>, sessionId?: string) => void) | null = null;
  constructor(private ws: WebSocket) {
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; result?: unknown; error?: { message: string }; method?: string; params?: Record<string, unknown>; sessionId?: string };
      if (msg.id === undefined) {
        if (msg.method) this.onEvent?.(msg.method, msg.params ?? {}, msg.sessionId);
        return;
      }
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (msg.error) p.rej(new Error(msg.error.message));
      else p.res(msg.result);
    });
  }
  static async connect(url: string): Promise<Cdp> {
    const ws = new WebSocket(url);
    await new Promise<void>((res, rej) => {
      ws.addEventListener('open', () => res());
      ws.addEventListener('error', () => rej(new Error('DevTools 연결 실패')));
    });
    return new Cdp(ws);
  }
  send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<T> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    const p = new Promise<T>((res, rej) => this.pending.set(id, { res: res as (v: unknown) => void, rej }));
    // P33 A-2: 응답이 오지 않는 명령(렌더러 멈춤 등)이 실행 전체를 붙잡지 않게
    return withTimeout(p, CDP_TIMEOUT_MS, `DevTools ${method}`).catch((e: unknown) => {
      this.pending.delete(id);
      throw e;
    });
  }
  close() {
    this.ws.close();
  }
}

async function main(): Promise<void> {
  // P56 1-5 `--base-url <주소>`(운영 캡처, capture:prod) — 그 서버를 찍고 docs/screens/prod/에 저장, 보고서는 쓰지 않음
  const capture = captureTargetOf(process.argv, process.env);
  if (capture.baseUrl) {
    setReportsOff(true);
    fs.mkdirSync(path.join(ROOT, ...PROD_SHOT_DIR), { recursive: true });
  } else if (!fs.existsSync(path.join(ROOT, REVIEW_DIST, 'index.html'))) throw new Error(`${REVIEW_DIST}가 없어요. 먼저 npm run build:review`);
  fs.mkdirSync(OUT, { recursive: true });
  // A02 0-6 빠른 모드(--routes·--widths·--changed)면 'quick' 절만
  const quick = parseQuickArgs(process.argv);
  // A05-0 B `--preset N1c,N3c`: 새 흐름 프리셋 프로필(모든 칸 확인됨 판 등)을 앱 저장 형식으로 넣고 연다(빠른 모드). 모르는 이름은 여기서 오류
  const quickPresets = parsePresetArg(process.argv);
  if (quickPresets) quick.active = true;
  const quickCarts = parseCartArg(process.argv);
  if (quickCarts && !quickPresets) throw new Error('--cart는 --preset과 함께 써요(확인된 조건이 있어야 확인 요청 화면이 열려요)');
  const mode = quick.active ? 'quick' : reviewMode(process.env.REVIEW_ONLY);
  // P33 A-2: 이전 실행이 남긴 미리보기 서버·Chrome·임시 프로필을 먼저 정리한다
  const left = cleanupLeftovers(ROOT);
  const tmpGone = cleanupTempProfiles(os.tmpdir());
  if (left.length || tmpGone) console.log(`이전 실행이 남긴 것 정리: 프로세스 ${left.length}개${left.length ? `(${left.map((x) => x.pid).join(', ')})` : ''}, 임시 프로필 ${tmpGone}개`);
  const failures: StepFailure[] = [];
  const timings: StepTiming[] = [];
  // P63-2c §4 브이월드 요청 수: 브라우저 네트워크 이벤트에서 api.vworld.kr만(종류별) + 바꿔 끼운 응답 수 + 서버 함수(/api/wms·/api/parcel-at) 요청 수.
  //     단계(장면)마다 늘어난 수를 남겨 실제로 불렀는지·바꿔 끼웠는지 표시한다(scripts/review/vworldCount.ts).
  const vw = newVworldCounter();
  const vwSteps: VworldStepRow[] = [];
  // P45 A(D105): 보고서 안 검사 실패도 실패로 센다(절마다 통과·실패 수 + 끝에 보고서 글 검사로 맞춰 봄)
  const tally = new CheckTally();
  // P63-1 결정 J: CSP(보고만) 위반 줄(실행 전체에서 모음)
  const cspViolations: string[] = [];
  const consoleErrors: string[] = [];
  const runStart = Date.now();
  // P42 p42map: 배경 지도 키가 있는 서버(내가 띄운 npm run dev — 개발 전용 /api/map-config, 빌드·키 관리는 그대로)를 REVIEW_ORIGIN으로 받는다
  // A11a-2 `--dev-url <주소>`: 내가 띄운 개발 서버(npm run dev — /dev/* 화면은 개발 빌드에만 있음)를 찍는다. 보고서·캡처 위치는 보통 실행과 같다
  const devUrlAt = process.argv.indexOf('--dev-url');
  const devUrl = devUrlAt >= 0 ? (process.argv[devUrlAt + 1] ?? '').replace(/\/+$/, '') : '';
  if (devUrlAt >= 0 && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(devUrl)) throw new Error(`--dev-url은 로컬 개발 서버 주소여야 해요(예: http://localhost:5183): ${devUrl}`);
  const external = capture.baseUrl ?? (devUrl || null);
  // DS1 ds1-ui: /dev/ui는 개발 서버에만 있다
  if (mode === 'ds1-ui' && !devUrl) throw new Error('REVIEW_ONLY=ds1-ui는 --dev-url http://localhost:5183(npm run dev)이 필요해요');
  const port = external ? 0 : await freePort();
  const origin = external ?? `http://localhost:${port}`;
  const procs: ChildProcess[] = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), CHROME_PROFILE_PREFIX));
  let cdp: Cdp | null = null;
  try {
    if (!external) {
      // P42: 미리보기에 연결 코드 메모리 저장소(/api/mcp·/api/connect*, scripts/mcp/devServer.ts)를 붙여 연결 코드 탭을 찍는다
      const server = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--outDir', REVIEW_DIST, '--port', String(port), '--strictPort'], {
        cwd: ROOT,
        stdio: 'ignore',
        env: { ...process.env, [CONNECT_DEV_ENV]: 'memory' },
      });
      procs.push(server);
    }
    await waitHttp(`${origin}/`);
    console.log(`${external ? '받은 서버' : '미리보기 서버'} ${origin}`);

    const chrome = spawn(
      chromePath(),
      ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${tmp}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank'],
      { stdio: 'ignore' },
    );
    procs.push(chrome);
    const portFile = path.join(tmp, 'DevToolsActivePort');
    const t0 = Date.now();
    while (!fs.existsSync(portFile) && Date.now() - t0 < 20_000) await sleep(200);
    const [dport, dpath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
    cdp = await Cdp.connect(`ws://127.0.0.1:${dport}${dpath}`);
    // P33 A-2: 화면(단계)마다 세대 번호. 시간 제한을 넘긴 단계의 남은 명령은 새 탭에 닿지 않게 거절한다
    const als = new AsyncLocalStorage<{ gen: number }>();
    let liveGen = 0;
    let targetId = '';
    let sessionId = '';
    const s = (m: string, p: Record<string, unknown> = {}) => {
      const g = als.getStore()?.gen;
      if (g !== undefined && g !== liveGen) return Promise.reject(new Error('시간 제한으로 그만둔 화면이에요'));
      return cdp!.send<Record<string, unknown>>(m, p, sessionId);
    };
    // P51R 화면 검사 빌드(미리보기)에는 그림 전달 함수 /api/wms가 없다(Vercel 함수·개발 미들웨어만) → 실행기가 /api/wms 요청을 가로채 가짜 그림으로 답한다.
    //     실제 브이월드에는 요청하지 않는다(키도 밖으로 안 나감). wmsFailLayers에 든 레이어 그림은 502 {reason}(D158)으로 답해 실패 줄(D153)을 검사하고,
    //     시험 그림(D157, bbox = WMS_PROBE_BBOX)은 wmsProbeMode 'fail'이면 502 domain_not_registered, wmsProbeDelayMs만큼 늦게 답할 수 있다.
    const wmsFailLayers = new Set<string>();
    const wmsCalls: string[] = [];
    const wmsProbe = { mode: 'ok' as 'ok' | 'fail', delayMs: 0, calls: 0 };
    // P57 8장 평면도 버튼 캡처: 이 값이 있으면 평면도 결과 JSON(complex-floorplans.json) 응답만 "검사용 가짜 기록"으로 바꾼다(없으면 그대로 통과)
    const floorplanFixture: { body: string | null } = { body: null };
    // DS5-3 장면 옵션 facts 'life-partial'(아래 단지 사실 파일 가로채기)
    const factsFake: { mode: Ds3Scene['facts'] | undefined } = { mode: undefined };
    // P58 공시지가 캡처: fail이 true면 결과 JSON(complex-land-price.json) 요청만 503으로 답하고("자료를 불러오지 못했어요"),
    //     dropParcel이 있으면 실제 파일에서 그 필지 값만 뺀 **검사용** 응답을 준다("자료 없음" — 자료가 없는 실제 두 단지는 지도 위치가 없어 카드를 열 수 없음). 없으면 그대로 통과
    const landPriceFixture: { fail: boolean; dropParcel: string | null } = { fail: false, dropParcel: null };
    // P59F D224 배경 타일 실패 캡처: on이면 /api/map-config에 **검사용 자리표 키**를 주고(미리보기 서버에는 이 함수가 없음 — 원래는 키 없음),
    //     브이월드 배경 타일은 실제로 보내지 않고 200 text/html(브이월드 점검 때 받은 것과 같은 모양)로 답한다. off면 둘 다 그대로 통과.
    const basemapFake = { on: false, tiles: 0 };
    // P63-1 결정 C 필지 실시간 조회 캡처: 미리보기 서버에는 /api/parcel-at이 없다 → 'ok'면 실시간 성공 모양(검사용 최소 값),
    //     'fail'이면 브이월드 실패 모양({status:'unavailable'}). 'off'면 그대로 통과(미리보기에서는 함수가 없어 실패로 보임)
    const parcelFake = { mode: 'off' as 'off' | 'ok' | 'fail', calls: 0 };
    // P63-1 결정 J: 운영과 같은 CSP(보고만) — 루트 vercel.json 값을 그대로 읽는다
    const CSP_REPORT_ONLY =
      (JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] }).headers
        .flatMap((h) => h.headers)
        .find((x) => x.key === 'Content-Security-Policy-Report-Only')?.value ?? "default-src 'self'";
    cdp!.onEvent = (method, params, sid) => {
      if (method === 'Network.requestWillBeSent') {
        countBrowserRequest(vw, String((params.request as { url?: string } | undefined)?.url ?? ''), origin);
        return;
      }
      // P63-1 결정 J: CSP(보고만) 위반 줄 모으기 — 브라우저가 Log 도메인으로 "Content Security Policy" 글을 낸다
      if (method === 'Log.entryAdded') {
        const t = String((params.entry as { text?: string } | undefined)?.text ?? '');
        if (/Content Security Policy/i.test(t)) cspViolations.push(t.slice(0, 300));
        return;
      }
      // DS6: 페이지 콘솔 오류(console.error·잡히지 않은 예외) — 장면별 늘어난 수를 DS 절이 본다
      if (method === 'Runtime.exceptionThrown') {
        consoleErrors.push(String((params.exceptionDetails as { text?: string } | undefined)?.text ?? 'exception').slice(0, 200));
        return;
      }
      if (method === 'Runtime.consoleAPICalled') {
        if (params.type === 'error') consoleErrors.push(String(((params.args as { value?: unknown; description?: string }[] | undefined) ?? [])[0]?.value ?? 'console.error').slice(0, 200));
        return;
      }
      if (method !== 'Fetch.requestPaused') return;
      const url = String((params.request as { url?: string } | undefined)?.url ?? '');
      // P63-1 결정 J: 미리보기 서버는 vercel.json 헤더를 보내지 않는다 → 문서 응답에 같은 Content-Security-Policy-Report-Only를 붙인다
      // P63-2: 앱 주소의 문서에만(겹쳐 보기 HTML 같은 file:// 로컬 확인 도구는 배포되지 않아 앱 CSP를 붙이지 않는다 — 그 인라인 스크립트가 위반 2건이었다)
      if (params.responseStatusCode !== undefined && params.resourceType === 'Document' && url.startsWith('http')) {
        void (async () => {
          try {
            const b = await cdp!.send<{ body: string; base64Encoded: boolean }>('Fetch.getResponseBody', { requestId: params.requestId }, sid);
            const headers = ((params.responseHeaders as { name: string; value: string }[] | undefined) ?? []).filter((h) => !/^content-security-policy/i.test(h.name));
            await cdp!.send(
              'Fetch.fulfillRequest',
              {
                requestId: params.requestId,
                responseCode: Number(params.responseStatusCode),
                // P63-2c §2-2 보충: REVIEW_CSP_ENFORCE=1이면 같은 값을 **막는** 헤더로 붙여 로컬에서 막는 CSP를 시험한다(운영·미리보기 시험을 대신하지 않음)
                responseHeaders: [...headers, { name: process.env.REVIEW_CSP_ENFORCE === '1' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only', value: CSP_REPORT_ONLY }],
                body: b.base64Encoded ? b.body : Buffer.from(b.body).toString('base64'),
              },
              sid,
            );
          } catch {
            await cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid).catch(() => undefined);
          }
        })();
        return;
      }
      // P63-2b 자동 진행 중 수정: http가 아닌 문서 응답(file:// 겹쳐 보기 HTML)도 붙잡혀 있으니 그대로 풀어 준다 — 안 풀면 페이지가 열리지 않는다(P63-2 뒤 겹쳐 보기 4건 실패의 원인)
      if (params.responseStatusCode !== undefined && params.resourceType === 'Document') {
        void cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid).catch(() => undefined);
        return;
      }
      // P63-1 §7: 운영 캡처(--base-url)에서는 WMS·필지 조회를 바꿔 끼우지 않는다(실제 상태를 본다)
      if (capture.baseUrl && (url.includes('/api/parcel-at') || url.includes('/api/wms'))) {
        void cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid).catch(() => undefined);
        return;
      }
      if (url.includes('/api/parcel-at')) {
        parcelFake.calls++;
        if (parcelFake.mode !== 'off') vw.faked.parcel++;
        let q: URLSearchParams;
        try {
          q = new URL(url).searchParams;
        } catch {
          q = new URLSearchParams();
        }
        const pnu = q.get('pnu') ?? '1168010600103160000';
        const lon = Number(q.get('lon') ?? 127.06579);
        const lat = Number(q.get('lat') ?? 37.49802);
        const live = {
          status: 'ok', message: null, pnu, jibun_address: '서울특별시 강남구 대치동 316(검사용 실시간 응답)',
          boundary: { type: 'Polygon', coordinates: [[[lon - 0.0005, lat - 0.0004], [lon + 0.0005, lat - 0.0004], [lon + 0.0005, lat + 0.0004], [lon - 0.0005, lat + 0.0004], [lon - 0.0005, lat - 0.0004]]] },
          centroid: { lat, lon, source: 'review' },
          land: { status: 'ok', jimok: '대', area_m2: 1234, land_use_zone: '제3종일반주거지역', land_use_zone2: null,
            // DS5-1 F-3: 영현 님 예시 원자료 13개(검사용) — 새 상세 "이 땅에 걸린 구역"이 허용 목록으로 5개만 보이는지 캡처
            zones: [
              ['대공방어협조구역', '포함'], ['상대보호구역', '저촉'], ['도시지역', '포함'], ['일반상업지역', '접함'], ['과밀억제권역', '포함'], ['토지거래계약에관한허가구역', '포함'], ['건축선', '저촉'],
              ['제2종일반주거지역', '접함'], ['정비구역', '포함'], ['공원', '접함'], ['가로구역별 최고높이 제한지역', '접함'], ['광로3류', '접함'], ['제3종일반주거지역', '포함'],
            ].map(([name, relation]) => ({ name, relation, registered_on: null })),
            official_price: null, source: '브이월드(검사용)', fetched_at: '2026-11-28', note: null, location: { lat, lon, source: 'review' } },
          as_of: '2026-11-28', source: '브이월드(검사용)',
        };
        void (
          parcelFake.mode === 'off'
            ? cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid)
            : cdp!.send(
                'Fetch.fulfillRequest',
                {
                  requestId: params.requestId,
                  responseCode: 200,
                  responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }],
                  body: Buffer.from(JSON.stringify(parcelFake.mode === 'ok' ? live : { status: 'unavailable', message: '필지 정보를 지금 불러오지 못했습니다' })).toString('base64'),
                },
                sid,
              )
        ).catch(() => undefined);
        return;
      }
      if (url.includes('/api/map-config') || url.includes('api.vworld.kr/req/wmts')) {
        const tile = url.includes('api.vworld.kr');
        if (tile) basemapFake.tiles++;
        if (tile && basemapFake.on) vw.faked.tile++;
        void (
          basemapFake.on
            ? cdp!.send(
                'Fetch.fulfillRequest',
                {
                  requestId: params.requestId,
                  responseCode: 200,
                  responseHeaders: [{ name: 'Content-Type', value: tile ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }],
                  body: Buffer.from(tile ? '<html><body>service notice (review)</body></html>' : JSON.stringify({ basemap: { key: 'REVIEW-PLACEHOLDER-KEY', configured: true } })).toString('base64'),
                },
                sid,
              )
            : cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid)
        ).catch(() => undefined);
        return;
      }
      if (url.includes('/data/gangnam/complex-land-price.json')) {
        const drop = landPriceFixture.dropParcel;
        const dropped = () => {
          const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-land-price.json'), 'utf8')) as { parcels: Record<string, unknown> };
          delete f.parcels[drop!];
          return Buffer.from(JSON.stringify(f)).toString('base64');
        };
        void (
          landPriceFixture.fail
            ? cdp!.send('Fetch.fulfillRequest', { requestId: params.requestId, responseCode: 503, responseHeaders: [{ name: 'Content-Type', value: 'text/plain' }], body: Buffer.from('unavailable').toString('base64') }, sid)
            : drop
              ? cdp!.send('Fetch.fulfillRequest', { requestId: params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }], body: dropped() }, sid)
              : cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid)
        ).catch(() => undefined);
        return;
      }
      // DS5-3 생활 박스 "일부만 있음" 장면: 실제 자료에는 그런 단지가 없어 단지 사실 파일에서 생활 줄 세 개만 값 없음으로 바꾼 **검사용** 응답(그 밖은 그대로 통과)
      if (url.includes('/data/gangnam/complex-facts/')) {
        const file = (() => {
          try {
            return path.join(ROOT, REVIEW_DIST, decodeURIComponent(new URL(url).pathname).replace(/^\//, ''));
          } catch {
            return '';
          }
        })();
        void (
          factsFake.mode && file && fs.existsSync(file)
            ? cdp!.send(
                'Fetch.fulfillRequest',
                { requestId: params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }], body: Buffer.from(fakeFacts(factsFake.mode, fs.readFileSync(file, 'utf8'))).toString('base64') },
                sid,
              )
            : cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid)
        ).catch(() => undefined);
        return;
      }
      if (url.includes('/data/gangnam/complex-floorplans.json')) {
        const b = floorplanFixture.body;
        void (
          b === null
            ? cdp!.send('Fetch.continueRequest', { requestId: params.requestId }, sid)
            : cdp!.send(
                'Fetch.fulfillRequest',
                { requestId: params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }], body: Buffer.from(b).toString('base64') },
                sid,
              )
        ).catch(() => undefined);
        return;
      }
      let q: URLSearchParams;
      try {
        q = new URL(url).searchParams;
      } catch {
        q = new URLSearchParams();
      }
      const layer = q.get('layer') ?? '';
      const isProbe = q.get('bbox') === WMS_PROBE_BBOX;
      if (isProbe) wmsProbe.calls++;
      else wmsCalls.push(layer);
      vw.faked.wms++;
      const fail = isProbe ? wmsProbe.mode === 'fail' : wmsFailLayers.has(layer);
      const body = fail ? Buffer.from(JSON.stringify({ reason: isProbe ? 'domain_not_registered' : 'upstream_error' })) : reviewWmsTile(layer);
      const answer = () =>
        void cdp!
          .send(
            'Fetch.fulfillRequest',
            {
              requestId: params.requestId,
              responseCode: fail ? 502 : 200,
              responseHeaders: [
                { name: 'Content-Type', value: fail ? 'application/json; charset=utf-8' : 'image/png' },
                { name: 'Cache-Control', value: fail ? 'no-store' : 'public, s-maxage=86400, stale-while-revalidate=604800' },
              ],
              body: body.toString('base64'),
            },
            sid,
          )
          .catch(() => undefined);
      if (isProbe && wmsProbe.delayMs > 0) setTimeout(answer, wmsProbe.delayMs);
      else answer();
    };
    const openTarget = async () => {
      ({ targetId } = await cdp!.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' }));
      ({ sessionId } = await cdp!.send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true }));
      await cdp!.send('Page.enable', {}, sessionId);
      await cdp!.send('Runtime.enable', {}, sessionId);
      await cdp!.send('Log.enable', {}, sessionId);
      // P63-2c §4 브이월드 요청 수(requestWillBeSent)
      await cdp!.send('Network.enable', {}, sessionId);
      await cdp!.send(
        'Fetch.enable',
        {
          patterns: [
            { urlPattern: '*/api/wms?*', requestStage: 'Request' },
            { urlPattern: '*/data/gangnam/complex-floorplans.json*', requestStage: 'Request' },
            { urlPattern: '*/data/gangnam/complex-facts/*', requestStage: 'Request' },
            { urlPattern: '*/data/gangnam/complex-land-price.json*', requestStage: 'Request' },
            { urlPattern: '*/api/map-config*', requestStage: 'Request' },
            { urlPattern: '*/api/parcel-at?*', requestStage: 'Request' },
            { urlPattern: '*', resourceType: 'Document', requestStage: 'Response' },
            { urlPattern: '*api.vworld.kr/req/wmts*', requestStage: 'Request' },
          ],
        },
        sessionId,
      );
    };
    await openTarget();
    /** 화면 하나: SCREEN_TIMEOUT_MS 안에 끝나지 않거나 오류면 실패로 적고 탭을 새로 열어 다음으로. 성공하면 true */
    const step = async (label: string, fn: () => Promise<void>): Promise<boolean> => {
      const gen = ++liveGen;
      // P37 A-2 화면별 시간(성공·실패 모두 기록)
      const t0 = Date.now();
      const vw0 = snapshotVworld(vw);
      const rec = (ok: boolean) => {
        vwSteps.push(vworldStepRow(label, vw0, snapshotVworld(vw)));
        const phases = phaseByLabel.get(label);
        timings.push({ label, group: timingGroup(label), start: new Date(t0).toISOString(), ms: Date.now() - t0, ok, ...(phases ? { phases } : {}) });
      };
      try {
        await withTimeout(als.run({ gen }, fn), SCREEN_TIMEOUT_MS, label);
        rec(true);
        return true;
      } catch (e) {
        rec(false);
        liveGen++;
        const reason = e instanceof StepTimeout ? e.message : e instanceof Error ? e.message : String(e);
        failures.push({ label, reason });
        process.exitCode = 1;
        console.error(`[실패] ${label}: ${reason} — 다음 화면으로 가요`);
        try {
          await cdp!.send('Target.closeTarget', { targetId }).catch(() => undefined);
          await openTarget();
        } catch (e2) {
          console.error(`탭을 새로 열지 못했어요: ${e2 instanceof Error ? e2.message : String(e2)}`);
        }
        return false;
      }
    };
    const evalJs = async <T>(expr: string): Promise<T> =>
      ((await s('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })) as { result: { value: T } }).result.value;
    /**
     * P35 A-2(원인): 창 크기를 바꾸면 이전 화면(지도)이 패널 너비를 다시 맞추며 화면 설정(propedia-ui)을 통째로 다시 저장한다 —
     * 그 저장이 우리가 막 넣은 저장값(색 기준 등)을 덮어 다음 화면이 옛 색 기준으로 열렸다(P34 캡처 1장이 색 기준 없이 찍힌 까닭).
     * 크기를 바꾼 뒤에는 패널이 없는 /sources로 옮겨 이전 화면을 닫고 나서 저장값을 넣는다.
     */
    const settleTab = async (): Promise<void> => {
      await s('Page.navigate', { url: `${origin}/sources` });
      await sleep(600);
    };
    // DS8(D511): `/pro`·옛 화면 절(P20~P63·A05·옛 A07)은 화면 코드와 함께 지웠다(장면 대응표 docs/review/DS8_SCREEN_SECTIONS.md).
    // REVIEW_ONLY=<절>이면 그 절만, 없으면 전체(a01·a07·a13·ds 절)
    const runs = (...ms: string[]) => mode === 'all' || ms.includes(mode);
    // A02 0-6 빠른 모드: 고른 주소(또는 마지막 전체 검사 뒤 바뀐 파일의 주소) × 고른 폭 — 준비 표시·가로 넘침(900 미만은 모바일 흉내)·캡처. → docs/review/QUICK_SCREENS.md · docs/screens/quick/
    if (mode === 'quick') {
      let routes = quick.routes ?? [];
      const notes: string[] = [];
      if (quick.changed) {
        // A06-0 A-5 기준 = 가장 최근 review-full-* 로컬 태그
        const tagOut = spawnSync('git', ['tag', '--list', `${FULL_REVIEW_TAG_PREFIX}*`, '--sort=-creatordate', '--format=%(refname:short) %(objectname:short)'], { cwd: ROOT, encoding: 'utf8' });
        const last = pickLatestReviewTag(tagOut.stdout ?? '');
        if (!last) throw new Error(`--changed: 이름이 ${FULL_REVIEW_TAG_PREFIX}로 시작하는 태그가 없어요(전체 검사 뒤 git tag ${FULL_REVIEW_TAG_PREFIX}<단계> <커밋>)`);
        const LAST_FULL_REVIEW_COMMIT = `${last.tag}(${last.commit})`;
        const diff = spawnSync('git', ['diff', '--name-only', last.tag], { cwd: ROOT, encoding: 'utf8' });
        const untracked = spawnSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' });
        const files = `${diff.stdout ?? ''}\n${untracked.stdout ?? ''}`.split(/\r?\n/).filter(Boolean);
        const c = routesForChanged(files);
        // --routes를 주면 그 주소만 연다(바뀐 파일 표는 참고 줄로만)
        if (!quick.routes) for (const r of c.routes) if (!routes.includes(r)) routes.push(r);
        notes.push(`바뀐 파일(${LAST_FULL_REVIEW_COMMIT} 이후) ${files.length}개 중 화면과 관련된 것 ${Object.keys(c.matched).length}개 → 주소 ${c.routes.length}개${quick.routes ? '(--routes를 줘서 그 주소만 엶)' : ''}`);
        if (c.full.length) notes.push(`**전체 검사 권장**: ${c.full.slice(0, 8).join(', ')}${c.full.length > 8 ? ` 외 ${c.full.length - 8}개` : ''}`);
      }
      if (!routes.length) routes = ['/'];
      type Row = { path: string; width: number; preset: string | null; problems: string[]; info: string };
      const rows: Row[] = [];
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      // DS8: 조건이 있는 `/`·지운 `/pro`는 `/list`로 넘어가므로 새 리스트 준비 표시(지도 준비·지도 없음·실패)도 받는다
      const READY_ANY = '[data-testid="home-v2"], [data-testid="page-title"], [data-testid="list-map"][data-map-ready="1"], [data-testid="list-map-none"], [data-testid="list-map-failed"], main h1';
      // 리스트는 카드나 빈 상태가 그려질 때까지(마스터를 받는 동안의 뼈대는 준비 아님)
      const READY_LIST = '[data-testid="list-ready"]';
      // A09a-2 확인 요청: 단계 내용(사무소 선정까지 끝남) 또는 빈 상태 두 가지
      // DS7: 새 요청 화면(v2r-page — 단계 준비 data-ready="req-n" 또는 빈·조건 없음)
      const READY_CHECK = '[data-testid="check-ready"], [data-testid="check-empty-cart"], [data-testid="check-empty-profile"], [data-testid="v2r-page"][data-ready], [data-testid="v2r-page"][data-state="empty"], [data-testid="v2r-page"][data-state="no_cond"]';
      const presetList: (string | null)[] = quickPresets ?? [null];
      // A09a-2 `--cart a;b,c,…`: 담은 단지 묶음마다(프리셋이 있을 때만 넣음 — 저장 글을 앱 함수로 만든다)
      const cartSets: (CheckCartItem[] | null)[] = quickCarts
        ? quickCarts.map((s) => cartItemsFor(s, JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8'))))
        : [null];
      for (const preset of presetList)
      for (const cartSet of cartSets)
      for (const w of quick.widths)
        for (const r of routes)
          await step(`QUICK ${r} ${w}${preset ? ` ${preset}` : ''}${cartSet ? ` 담음${cartSet.length}` : ''}`, async () => {
            const mobile = w < 900;
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: mobile ? 844 : 900, deviceScaleFactor: 1, mobile });
            await settleTab();
            // DS8: 프리셋이 없으면 저장값 없음(처음 방문) — 옛 `/pro` 시나리오 1 저장값은 지웠다
            const stored = preset ? intakePersistedJson(preset, cartSet ? { checkCart: cartSet } : {}) : JSON.stringify({ state: {}, version: ANALYSIS_STORE_VERSION });
            await evalJs(
              `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1');` +
                ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(stored)});` +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, firstVisitDismissed: true, fitLegendCollapsed: true }))}); return true; })()`,
            );
            await s('Page.navigate', { url: `${origin}${r}` });
            const readySel = r.startsWith('/list') ? READY_LIST : r.startsWith('/check/new') ? READY_CHECK : READY_ANY;
            const t1 = Date.now();
            while (!(await has(readySel)) && Date.now() - t1 < 30_000) await sleep(250);
            const ready = await has(readySel);
            // A05-1 G 성능(기록만): 주소를 연 뒤 첫 카드가 보이기까지(마스터 받기 + 계산 + 그리기)
            const firstCardMs = r.startsWith('/list') && (await has('[data-testid="complex-card"]')) ? Date.now() - t1 : null;
            await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
            await sleep(500);
            const m = await evalJs<{ iw: number; sw: number }>(`({ iw: ${mobile ? 'screen.width' : 'innerWidth'}, sw: Math.max(document.documentElement.scrollWidth, innerWidth) })`);
            const problems: string[] = [];
            if (!ready) problems.push(`준비 표시 없음(${readySel})`);
            if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px`);
            const shot = shotPathFor(ROOT, `quick/${r.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'root'}${preset ? `-${preset}` : ''}${cartSet ? `-cart${cartSet.length}` : ''}-${w}.png`, capture);
            if (shot) {
              const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
              fs.mkdirSync(path.dirname(shot), { recursive: true });
              fs.writeFileSync(shot, Buffer.from(data, 'base64'));
            }
            rows.push({ path: r, width: w, preset, problems, info: `${cartSet ? `담은 단지 ${cartSet.length}곳 · ` : ''}문서 폭 ${m.sw}/${m.iw}px${firstCardMs !== null ? ` · 첫 카드 ${firstCardMs}ms(250ms 간격으로 잼)` : ''}` });
          });
      const bad = rows.filter((x) => x.problems.length);
      const md = [
        '# 화면 검사 빠른 모드',
        '',
        `\`npm run review:screens:quick\` 또는 \`npm run review:screens -- --routes … --widths …\`. 폭 ${quick.widths.join('·')}, 주소 ${routes.length}개. 캡처 docs/screens/quick/(git 제외).`,
        ...notes.map((n) => `- ${n}`),
        '',
        '| 주소 | 프리셋 | 폭 | 결과 | 잰 값 |',
        '|---|---|---|---|---|',
        ...rows.map((x) => `| ${x.path} | ${x.preset ?? '기준(빈 프로필)'} | ${x.width} | ${x.problems.length ? `실패: ${x.problems.join(', ')}` : '통과'} | ${x.info} |`),
        '',
        `장면 ${rows.length}개 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'QUICK_SCREENS.md'), md, mode);
      tally.add('QUICK_SCREENS.md', rows.length, bad.length);
      for (const x of rows) console.log(`[QUICK] ${x.path}${x.preset ? ` ${x.preset}` : ''} ${x.width} —${x.problems.length ? `문제 ${x.problems.join(', ')}` : '문제 없음'} · ${x.info}`);
      for (const n of notes) console.log(`[QUICK] ${n}`);
    }

    // A01 F-2 새 모바일 셸(AI 집찾기 비서): `/` + 빈 화면 8개(+ 확인 결과 목록 자리) + `/pro`를 360·390·1280에서 연다.
    // 가로 넘침 = 문서 폭 > 기기 폭(360·390은 mobile: true 흉내, 기준 screen.width — P63-2b와 같음). 캡처는 `/`·`/start`·`/list`·`/pro` → docs/screens/a01/
    if (runs('a01')) {
      type Row = { path: string; width: number; problems: string[]; info: string; shot: string | null };
      const rows: Row[] = [];
      const ROUTES: { path: string; name: string; shot: boolean; ready: string; expect?: string }[] = [
        // 새 홈은 조건이 있는 재방문이면 `/list`로 보내므로(D389) 로고 주소 `/?home=1`로 연다
        { path: '/?home=1', name: 'start-choice', shot: true, ready: '[data-testid="home-v2"]' },
        { path: '/start', name: 'start', shot: true, ready: '[data-testid="page-title"]' },
        { path: '/import', name: 'import', shot: false, ready: '[data-testid="page-title"]' },
        { path: '/profile', name: 'profile', shot: false, ready: '[data-testid="page-title"]' },
        { path: '/list', name: 'list', shot: true, ready: '[data-testid="page-title"], [data-testid="list-v2"], [data-testid="list-v2-empty"]' },
        // DS7: `/complex/:id`는 새 상세(`/list?c=&d=1`)로 넘어감 · 요청·보고서는 새 디자인 준비 표시로(데모 id는 남의 요청처럼 "볼 수 없는 요청" 또는 로그인 안내)
        { path: `/complex/${encodeURIComponent('kapt:A13583507')}`, name: 'complex', shot: false, ready: '[data-testid="complex-page"], [data-testid="v2-detail"], [data-testid="v2-detail-missing"]' },
        { path: '/check/new', name: 'check-new', shot: false, ready: '[data-testid="page-title"], [data-testid="v2r-page"]' },
        { path: '/report', name: 'report-list', shot: false, ready: '[data-testid="page-title"]' },
        { path: '/report/demo', name: 'report', shot: false, ready: '[data-testid="page-title"], [data-testid="v2rep-page"]' },
        // DS6: `/watch`도 새 디자인(찜)이 켜지면 새 화면 준비 표시로
        { path: '/watch', name: 'watch', shot: false, ready: '[data-testid="page-title"], [data-testid="watch-v2"]' },
        // DS8(D513) 지운 주소 넘기기 — 넘어간 주소(expect)와 그 화면 준비 표시를 본다(표 src/app/routes/legacyRedirects.ts)
        ...LEGACY_REDIRECT_SCENES.map((x) => ({ path: x.from, name: `redirect-${x.name}`, shot: false, ready: x.ready, expect: x.expect })),
      ];
      const WIDTHS: [number, number, boolean][] = [
        [360, 780, true],
        [390, 844, true],
        [1280, 900, false],
      ];
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      // 기준 폭: mobile 흉내면 기기 폭(screen.width — 내용이 넓으면 창이 넓어지므로), 데스크톱 흉내면 창 폭(screen은 실제 화면 크기라 쓰지 않음)
      const MEASURE = (mobile: boolean) => `(() => {
        const iw = ${mobile ? 'screen.width' : 'innerWidth'}, sw = Math.max(document.documentElement.scrollWidth, innerWidth);
        const out = [];
        for (const e of document.querySelectorAll('body *')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > iw + 1 || r.left < -1) out.push((e.getAttribute('data-testid') || e.tagName.toLowerCase()) + ' ' + Math.round(Math.max(r.right - iw, -r.left)) + 'px');
        }
        const tabs = [...document.querySelectorAll('[data-testid="home-tabs"] a')].map((a) => Math.round(a.getBoundingClientRect().height));
        return { iw, sw, out: out.slice(0, 3), tabs, current: document.querySelector('[data-testid="home-tabs"] [aria-current="page"]')?.textContent ?? '' };
      })()`;
      for (const [w, h, mobile] of WIDTHS)
        for (const r of ROUTES)
          await step(`A01 ${r.path} ${w}`, async () => {
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
            await settleTab();
            await evalJs(
              `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1');` +
                ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(intakePersistedJson('N2c'))});` +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, firstVisitDismissed: true }))}); return true; })()`,
            );
            await s('Page.navigate', { url: `${origin}${r.path}` });
            const t1 = Date.now();
            while (!(await has(r.ready)) && Date.now() - t1 < 30_000) await sleep(250);
            const ready = await has(r.ready);
            await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
            await sleep(400);
            const m = await evalJs<{ iw: number; sw: number; out: string[]; tabs: number[]; current: string }>(MEASURE(mobile));
            const at = await evalJs<string>('location.pathname + location.search + location.hash');
            const problems: string[] = [];
            if (!ready) problems.push(`준비 표시 없음(${r.ready})`);
            if (r.expect !== undefined && at !== r.expect) problems.push(`넘어간 주소 ${at}(기대 ${r.expect})`);
            if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px(${m.out.join(', ') || '요소 못 찾음'})`);
            if (m.tabs.some((t) => t < 44)) problems.push(`하단 탭 높이 44px 미만(${m.tabs.join('·')})`);
            let shot: string | null = null;
            if (r.shot) {
              shot = shotPathFor(ROOT, `a01/${r.name}-${w}.png`, capture);
              if (shot) {
                const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
                fs.mkdirSync(path.dirname(shot), { recursive: true });
                fs.writeFileSync(shot, Buffer.from(data, 'base64'));
              }
            }
            rows.push({ path: r.path, width: w, problems, info: `문서 폭 ${m.sw}/${m.iw}px${r.expect !== undefined ? ` · 넘어간 주소 ${at}` : ''}`, shot: shot ? path.relative(ROOT, shot).split(path.sep).join('/') : null });
          });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# A01 셸·화면 주소·지운 주소 넘기기 — 가로 넘침',
        '',
        '`npm run build:review && REVIEW_ONLY=a01 npm run review:screens`. 새 흐름 프리셋 N2c 저장값, 360·390은 `mobile: true` 흉내(기준 기기 폭), 1280은 데스크톱.',
        '가로 넘침 = 문서 폭(`scrollWidth`·`innerWidth` 중 큰 값) > 기기 폭. DS8(D513): 지운 주소(`/pro`·`/pro/*`·`/analyze/…`·`/settings`·`/glossary`·옛 조건 링크·옛 지도 쿼리)는 넘어간 주소까지 본다. 캡처는 `/`·`/start`·`/list`만(docs/screens/a01/).',
        '',
        '| 주소 | 폭 | 결과 | 잰 값 | 캡처 |',
        '|---|---|---|---|---|',
        ...rows.map((r) => `| ${r.path} | ${r.width} | ${r.problems.length ? `실패: ${r.problems.join(', ').replaceAll('|', '/')}` : '통과'} | ${r.info.replaceAll('|', '/')} | ${r.shot ?? '-'} |`),
        '',
        `장면 ${rows.length}개 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'SHELL_A01.md'), md, mode);
      tally.add('SHELL_A01.md', rows.length, bad.length);
      for (const r of rows) console.log(`[A01] ${r.path} ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }

    // A07 옛 상세 주소(표본 4곳) → 새 상세 넘기기. DS8(D511): 옛 리스트(A05)·옛 상세 장면은 화면 코드와 함께 지웠다(새 화면은 ds4-list·ds6-detail·ds5-* 절)
    if (runs('a07')) {
      type Row = { scene: string; width: number; problems: string[]; info: string };
      const rows: Row[] = [];
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      for (const [w, h, mobile] of [
        [360, 780, true],
        [390, 844, true],
        [1280, 900, false],
      ] as [number, number, boolean][])
        for (const r of COMPLEX_SAMPLE_ROUTES)
          await step(`A07 넘김 ${r} ${w}`, async () => {
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
            await settleTab();
            await evalJs(
              `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(intakePersistedJson('N2c'))});` +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, firstVisitDismissed: true }))}); return true; })()`,
            );
            await s('Page.navigate', { url: `${origin}${r}` });
            const ready = '[data-testid="v2-detail"], [data-testid="v2-detail-missing"]';
            const t0 = Date.now();
            while (!(await has(ready)) && Date.now() - t0 < 30_000) await sleep(250);
            const loc = await evalJs<{ p: string; q: string; iw: number; sw: number }>(
              `(() => ({ p: location.pathname, q: location.search, iw: ${mobile ? 'screen.width' : 'innerWidth'}, sw: Math.max(document.documentElement.scrollWidth, innerWidth) }))()`,
            );
            const problems: string[] = [];
            const urlId = r.replace('/complex/', '');
            if (!(await has(ready))) problems.push(`새 상세 준비 표시 없음(${ready})`);
            if (loc.p !== '/list' || !loc.q.includes(`c=${encodeURIComponent(urlId)}`) || !loc.q.includes('d=1')) problems.push(`주소 ${loc.p}${loc.q}(기대 /list?c=${urlId}&d=1)`);
            if (loc.sw > loc.iw + 1) problems.push(`가로 넘침 ${loc.sw - loc.iw}px`);
            rows.push({ scene: urlId, width: w, problems, info: `주소 ${loc.p}${loc.q}` });
          });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# A07 `/complex` 단지 상세 — DS7부터 새 상세로 넘김',
        '',
        '`npm run build:review && REVIEW_ONLY=a07 npm run review:screens`. 옛 상세 주소(표본 4곳)를 열면 새 상세 `/list?c=<url_id>&d=1`로 넘어가는지(replace — D435), 새 상세 준비 표시·가로 넘침.',
        '옛 상세 화면 장면(프리셋 × 섹션)은 DS8(D511)에서 옛 상세 코드와 함께 지웠다.',
        '',
        '| 단지 | 폭 | 결과 | 잰 값 |',
        '|---|---|---|---|',
        ...rows.map((r) => `| ${r.scene} | ${r.width} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} | ${r.info} |`),
        '',
        `장면 ${rows.length}개 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'COMPLEX_A07.md'), md, mode);
      tally.add('COMPLEX_A07.md', rows.length, bad.length);
      for (const r of rows) console.log(`[A07] 넘김 ${r.scene} ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }
    if (runs('a13')) {
      type Row = { scene: string; width: number; problems: string[]; info: string; shot: string | null };
      const rows: Row[] = [];
      const WIDTHS: [number, number, boolean][] = [
        [390, 844, true],
        [1280, 900, false],
      ];
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      const RID = { submitted: 'rv-req-submitted', paid: 'rv-req-paid', done: 'rv-req-done', refund: 'rv-req-refund' };
      type Scene = { name: string; role: 'tester' | 'operator' | null; route: string; ready: string; act?: 'form' | 'refund' | 'feedback' | 'opsFeedback'; print?: boolean; payText?: boolean; provider?: 'toss' };
      const scenes: Scene[] = [
        { name: 'login', role: null, route: '/login', ready: '[data-ready="login"]' },
        { name: 'me', role: 'tester', route: '/me', ready: '[data-ready="me"]' },
        // DS7: 요청 상세·보고서·결제는 새 디자인(결제 버튼은 요청 상세 "결제하기" → 결제 화면, "테스트 결제" 배지는 결제 화면)
        { name: 'request-submitted', role: 'tester', route: `/me/requests/${RID.submitted}`, ready: '[data-ready="me-request-submitted"] [data-testid="v2q-pay"]' },
        { name: 'request-paid', role: 'tester', route: `/me/requests/${RID.paid}`, ready: '[data-ready="me-request-in_progress"] [data-testid="v2q-steps"]' },
        { name: 'pay-fake', role: 'tester', route: `/pay/${RID.submitted}`, ready: '[data-ready="pay-ready"] [data-testid="v2p-amount"]', payText: true },
        { name: 'report-done', role: 'tester', route: `/me/requests/${RID.done}/report`, ready: '[data-ready="report"]' },
        { name: 'report-done-print', role: 'tester', route: `/me/requests/${RID.done}/report`, ready: '[data-ready="report"]', print: true },
        { name: 'ops-queue', role: 'operator', route: '/ops', ready: '[data-ready="ops"] [data-testid="ops-queue"]' },
        { name: 'ops-form', role: 'operator', route: '/ops', ready: '[data-ready="ops"] [data-testid="ops-queue"]', act: 'form' },
        { name: 'ops-refund', role: 'operator', route: '/ops', ready: '[data-ready="ops"] [data-testid="ops-queue"]', act: 'refund' },
        // A13-2a 의견 보내기(테스터에게만) · 운영 콘솔 의견 탭
        { name: 'feedback-dialog', role: 'tester', route: '/list', ready: '[data-testid="feedback-open"]', act: 'feedback' },
        { name: 'ops-feedback', role: 'operator', route: '/ops', ready: '[data-ready="ops"] [data-testid="ops-queue"]', act: 'opsFeedback' },
        // A13-3 공급자 toss인데 테스트 클라이언트 키가 없음 → 위젯 없이 "결제 준비 중"(SDK를 받지 않음)
        { name: 'pay-not-ready', role: 'tester', route: '/pay/rv-req-submitted', ready: '[data-ready="pay-not_ready"]', provider: 'toss' },
      ];
      const MEASURE = (mobile: boolean) => `(() => {
        const iw = ${mobile ? 'screen.width' : 'innerWidth'}, sw = Math.max(document.documentElement.scrollWidth, innerWidth);
        const out = [];
        for (const e of document.querySelectorAll('body *')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > iw + 1 || r.left < -1) out.push((e.getAttribute('data-testid') || e.tagName.toLowerCase()) + ' ' + Math.round(Math.max(r.right - iw, -r.left)) + 'px');
        }
        const c = document.querySelector('main') ?? document.body;
        const copy = c.cloneNode(true);
        for (const n of copy.querySelectorAll('[data-role="name"]')) n.remove();
        const parts = []; const tw = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT); while (tw.nextNode()) parts.push(tw.currentNode.nodeValue);
        const text = parts.join(' ');
        return { iw, sw, out: out.slice(0, 3), bad: (text.match(/점수|순위|\\d+위|추천|대표자|NaN|undefined/g) ?? []).slice(0, 3), tel: document.querySelectorAll('a[href^="tel:"]').length, pay: /테스트 결제/.test(text) };
      })()`;
      for (const [w, h, mobile] of WIDTHS)
        for (const sc of scenes)
          await step(`A13 ${sc.name} ${w}`, async () => {
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
            await settleTab();
            await evalJs(
              `(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1 }))});` +
                (sc.role ? ` localStorage.setItem('propedia-review-session', ${JSON.stringify(sc.role)});` : '') +
                (sc.provider ? ` localStorage.setItem('propedia-review-provider', ${JSON.stringify(sc.provider)});` : '') +
                ' return true; })()',
            );
            await s('Page.navigate', { url: `${origin}${sc.route}` });
            const t0 = Date.now();
            while (!(await has(sc.ready)) && Date.now() - t0 < 30_000) await sleep(150);
            const ready = await has(sc.ready);
            const problems: string[] = [];
            if (!ready) problems.push(`준비 표시 없음(${sc.ready})`);
            if (sc.act === 'form') {
              await evalJs(`document.querySelector('[data-testid="ops-item"]')?.click(); true`);
              const t1 = Date.now();
              while (!(await has('[data-testid="ops-brokers"] input[type="radio"]')) && Date.now() - t1 < 10_000) await sleep(100);
              await evalJs(`document.querySelector('[data-testid="ops-brokers"] input[type="radio"]')?.click(); true`);
              const t2 = Date.now();
              while (!(await has('[data-testid="call-result-form"]')) && Date.now() - t2 < 10_000) await sleep(100);
              if (!(await has('[data-testid="call-result-form"]'))) problems.push('결과 입력이 열리지 않음');
              else await evalJs(`document.querySelector('[data-testid="call-result-form"]').scrollIntoView({ block: 'start' }); true`);
            }
            if (sc.act === 'refund') {
              await evalJs(`document.querySelector('[data-testid="ops-refund"]')?.click(); true`);
              const t1 = Date.now();
              while (!(await has('[data-testid="ops-refund-confirm"]')) && Date.now() - t1 < 10_000) await sleep(100);
              if (!(await has('[data-testid="ops-refund-confirm"]'))) problems.push('환불 확인 창이 열리지 않음');
              else await evalJs(`document.querySelector('[data-testid="ops-refund-confirm"]').scrollIntoView({ block: 'center' }); true`);
            }
            if (sc.act === 'feedback') {
              await evalJs(`document.querySelector('[data-testid="feedback-open"]')?.click(); true`);
              const t1 = Date.now();
              while (!(await has('[data-testid="feedback-dialog"]')) && Date.now() - t1 < 10_000) await sleep(100);
              if (!(await has('[data-testid="feedback-dialog"] [data-testid="feedback-privacy"]'))) problems.push('의견 창(개인 정보 안내 포함)이 열리지 않음');
            }
            if (sc.act === 'opsFeedback') {
              await evalJs(`document.querySelector('[data-testid="ops-tab-feedback"]')?.click(); true`);
              const t1 = Date.now();
              while (!(await has('[data-testid="ops-feedback"]')) && Date.now() - t1 < 10_000) await sleep(100);
              if (!(await has('[data-testid="ops-feedback"]'))) problems.push('의견 탭 목록이 안 보임');
            }
            if (sc.print) await s('Emulation.setEmulatedMedia', { media: 'print' });
            await sleep(400);
            const m = await evalJs<{ iw: number; sw: number; out: string[]; bad: string[]; tel: number; pay: boolean }>(MEASURE(mobile));
            if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px(${m.out.join(', ') || '요소 못 찾음'})`);
            if (m.bad.length) problems.push(`쓰면 안 되는 말(${m.bad.join(', ')})`);
            if (m.tel) problems.push(`tel: 링크 ${m.tel}개`);
            if (sc.payText && !m.pay) problems.push('결제 영역에 "테스트 결제"가 안 보임');
            const shot = shotPathFor(ROOT, `a13/${sc.name}-${w}.png`, capture);
            if (shot) {
              const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
              fs.mkdirSync(path.dirname(shot), { recursive: true });
              fs.writeFileSync(shot, Buffer.from(data, 'base64'));
            }
            if (sc.print) await s('Emulation.setEmulatedMedia', { media: '' });
            rows.push({ scene: sc.name, width: w, problems, info: `문서 폭 ${m.sw}/${m.iw}px`, shot: shot ? path.relative(ROOT, shot).split(path.sep).join('/') : null });
          });
      await evalJs(`(() => { localStorage.removeItem('propedia-review-session'); return true; })()`).catch(() => {});
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# A13 로그인이 필요한 화면 — 검사 전용 가짜 세션(a13-auth)',
        '',
        '`npm run build:review && REVIEW_ONLY=a13 npm run review:screens`(전체 검사에 포함). 가짜 세션·자료 = src/features/auth/devSession.ts · src/features/review/fixtures(운영 빌드에 없음 — check:dist).',
        '검사: 화면마다 고유한 data-ready 준비 표시 · 가로 넘침 · 점수·순위·추천·대표자 없음 · tel: 링크 없음 · 결제 영역 "테스트 결제".',
        '',
        '| 장면 | 폭 | 결과 | 잰 값 | 캡처 |',
        '|---|---|---|---|---|',
        ...rows.map((r) => `| ${r.scene} | ${r.width} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} | ${r.info} | ${r.shot ?? ''} |`),
        '',
        `장면 ${rows.length}개 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'AUTH_A13.md'), md, mode);
      tally.add('AUTH_A13.md', rows.length, bad.length);
      for (const r of rows) console.log(`[A13] ${r.scene} ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }

    // DS1-2 ds1-ui: 개발 서버(--dev-url)의 /dev/ui 부품 전시를 1440·402로 — 준비 표시·가로 넘침·전시 상자 12종·로고 그림 → docs/review/UI_DS1.md · docs/screens/ds1/
    // 전체 실행('all')에는 들어가지 않는다(/dev 화면은 화면 검사 빌드에 없음)
    if (mode === 'ds1-ui') {
      type Row = { width: number; problems: string[]; info: string };
      const rows: Row[] = [];
      const BOXES = ['Logo', 'Button', 'GlassCard', 'Chip', 'StatusBadge', 'MoreRow', 'Segmented', 'ComplexCard', 'PricePin', 'BottomSheet', 'TopNav', 'MobileTabBar'];
      for (const [w, h, mobile] of [
        [1440, 900, false],
        [402, 874, true],
      ] as const)
        await step(`DS1 /dev/ui ${w}`, async () => {
          await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
          await settleTab();
          await s('Page.navigate', { url: `${origin}/dev/ui` });
          const t0 = Date.now();
          while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="ui-gallery"]')`)) && Date.now() - t0 < 30_000) await sleep(200);
          await sleep(800);
          const m = await evalJs<{ ready: boolean; iw: number; sw: number; boxes: string[]; imgs: number; broken: number; nav: boolean; tab: boolean; out: string[] }>(`(() => {
            const iw = ${mobile ? 'screen.width' : 'innerWidth'}, sw = Math.max(document.documentElement.scrollWidth, innerWidth);
            const boxes = [...document.querySelectorAll('[data-testid^="ui-box-"]')].map((e) => e.getAttribute('data-testid').slice(7));
            const imgs = [...document.querySelectorAll('[data-ui="v2"] img')];
            const vis = (sel) => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none'; };
            const out = [];
            for (const e of document.querySelectorAll('[data-ui="v2"] *')) { const r = e.getBoundingClientRect(); if (r.width && r.right > iw + 1) out.push((e.className || e.tagName) + ' ' + Math.round(r.right - iw) + 'px'); }
            return { ready: !!document.querySelector('[data-testid="ui-gallery"]'), iw, sw, boxes, imgs: imgs.length, broken: imgs.filter((i) => !i.complete || i.naturalWidth === 0).length, nav: vis('.pb-topnav'), tab: vis('.pb-tabbar'), out: out.slice(0, 3) };
          })()`);
          const problems: string[] = [];
          let copyScreens: number;
          if (!m.ready) problems.push('준비 표시 없음([data-testid="ui-gallery"])');
          if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px`);
          if (m.out.length) problems.push(`화면 밖 요소 ${m.out.join(', ')}`);
          for (const b of BOXES) if (!m.boxes.some((x) => x === b || x.startsWith(`${b} `))) problems.push(`전시 상자 없음: ${b}`);
          if (m.broken) problems.push(`로고 그림 못 불러옴 ${m.broken}/${m.imgs}`);
          if (m.nav !== !mobile) problems.push(`TopNav ${m.nav ? '보임' : '숨김'}(${mobile ? '모바일은 숨김' : '데스크톱은 보임'}이어야)`);
          // DS2-2 같은 검사를 실제 브라우저 렌더로: 안 보이는 요소·제목 줄 수를 붙인 HTML을 jsdom으로 받아 copy:plain·copy:budget 함수로 본다
          {
            const { BROWSER_ANNOTATE_JS, checkCopy } = await import('../../src/copy/check');
            const { JSDOM } = await import('jsdom');
            await evalJs(BROWSER_ANNOTATE_JS);
            const html = await evalJs<string>('document.documentElement.outerHTML');
            const res = checkCopy(new JSDOM(html).window.document, mobile ? 'mobile' : 'desktop');
            copyScreens = res.length;
            if (res.length !== 1) problems.push(`글 검사 화면 ${res.length}개(예시 1개여야 — 위반 예시는 제외)`);
            for (const r of res) for (const p of [...r.plain, ...r.budget]) problems.push(`글 검사 ${p.rule}: ${p.detail}`);
          }
          if (m.tab !== mobile) problems.push(`MobileTabBar ${m.tab ? '보임' : '숨김'}(${mobile ? '모바일은 보임' : '데스크톱은 숨김'}이어야)`);
          const shot = shotPathFor(ROOT, `ds1/ui-gallery-${w}.png`, capture);
          if (shot) {
            const lm = (await s('Page.getLayoutMetrics', {})) as { cssContentSize?: { height: number }; contentSize: { height: number } };
            const full = Math.min(12_000, Math.ceil((lm.cssContentSize ?? lm.contentSize).height));
            const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: full, scale: 1 } })) as { data: string };
            fs.mkdirSync(path.dirname(shot), { recursive: true });
            fs.writeFileSync(shot, Buffer.from(data, 'base64'));
          }
          rows.push({ width: w, problems, info: `문서 폭 ${m.sw}/${m.iw}px · 전시 상자 ${m.boxes.length}개 · 로고 그림 ${m.imgs - m.broken}/${m.imgs} · 글 검사(copy:plain·copy:budget, 브라우저 렌더) 화면 ${copyScreens}개` });
        });
      const dsBad = rows.filter((x) => x.problems.length);
      tally.add('UI_DS1.md', rows.length, dsBad.length, dsBad.map((x) => `${x.width} ${x.problems.join(', ')}`));
      const md = [
        '# 새 디자인 부품 전시(DS1)',
        '',
        '`npm run dev` 뒤 `REVIEW_ONLY=ds1-ui npm run review:screens -- --dev-url http://localhost:5183`. 캡처 docs/screens/ds1/(전체 높이).',
        '',
        '| 폭 | 결과 | 잰 값 |',
        '|---|---|---|',
        ...rows.map((x) => `| ${x.width} | ${x.problems.length ? `실패: ${x.problems.join(', ')}` : '통과'} | ${x.info} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'UI_DS1.md'), md, mode);
      for (const r of rows) console.log(`[DS1] /dev/ui ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }

    // DS3 새 디자인 화면(ds3-home·ds3-login·ds3-start·ds3-import·ds3-profile): 장면 표 scripts/review/ds3Scenes.ts × 402·1440
    // 준비 표시·기대 주소·가로 넘침·기대 요소·글 검사(브라우저 렌더 HTML → copy:plain·copy:budget 함수) → docs/review/DS3_*.md · docs/screens/ds3/(전체 높이)
    for (const [dsMode, sec] of Object.entries(DS3_SECTIONS) as [Ds3Mode, (typeof DS3_SECTIONS)[Ds3Mode]][]) {
      if (!runs(dsMode)) continue;
      type Row = { scene: string; width: number; problems: string[]; info: string };
      const rows: Row[] = [];
      const { BROWSER_ANNOTATE_JS, checkCopy } = await import('../../src/copy/check');
      const { JSDOM } = await import('jsdom');
      const secWidths: readonly number[] = 'widths' in sec && sec.widths ? sec.widths : DS3_WIDTHS;
      const secTouch = 'touch' in sec ? sec.touch : undefined;
      const masterForScenes = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as Parameters<typeof cartItemsFor>[1];
      for (const sc of sec.scenes)
        for (const w of secWidths)
          await step(`DS3 ${sc.name} ${w}`, async () => {
            const mobile = w < 900;
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: mobile ? 874 : 900, deviceScaleFactor: 1, mobile });
            await settleTab();
            // DS6: 담은 단지·찜(단지 마스터에서 이름·평형) — 앱 저장 함수로 같은 저장 글에
            const extra: Parameters<typeof intakePersistedJson>[1] = sc.dropFields ? { dropFields: sc.dropFields } : {};
            if (sc.cart || sc.favorites) {
              const m = masterForScenes();
              if (sc.cart) extra.checkCart = cartItemsFor(sc.cart, m);
              if (sc.favorites)
                extra.favorites = sc.favorites.map((u, i) => {
                  const r = (m.complexes as unknown as { cx_id: string; url_id: string; bjd_code: string }[]).find((x) => x.url_id === u)!;
                  const kind = r.cx_id.startsWith('OF-') ? ('officetel' as const) : ('complex' as const);
                  return { key: `${kind}:${r.cx_id}`, kind, id: r.cx_id, bjd_code: r.bjd_code, added_at: '2026-12-01T00:00:00.000Z', order: i };
                });
            }
            const errsBefore = consoleErrors.length;
            // DS5-1: 구역 장면만 /api/parcel-at 검사용 성공 응답(그 밖은 그대로 — 미리보기 서버엔 함수가 없음)
            parcelFake.mode = 'parcel' in sc && sc.parcel === 'ok' ? 'ok' : 'off';
            factsFake.mode = sc.facts;
            const stored = sc.preset ? intakePersistedJson(sc.preset, extra) : null;
            await evalJs(
              `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1');` +
                (stored ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(stored)});` : '') +
                // DS7: 검사 전용 가짜 로그인(테스터) · 요청 0건/2건 · 결제 확인 답 늦추기(src/features/auth/devSession — 화면 검사 빌드만)
                (sc.review
                  ? ` localStorage.setItem('propedia-review-session', 'tester');` +
                    (sc.review.fixture ? ` localStorage.setItem('propedia-review-fixture', ${JSON.stringify(sc.review.fixture)});` : '') +
                    (sc.review.slowPay ? ` localStorage.setItem('propedia-review-pay-slow', '1');` : '')
                  : '') +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, firstVisitDismissed: true }))}); return true; })()`,
            );
            await s('Page.navigate', { url: `${origin}${sc.path}` });
            const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
            const t1 = Date.now();
            while (!(await has(sc.ready)) && Date.now() - t1 < 30_000) await sleep(250);
            const problems: string[] = [];
            if (!(await has(sc.ready))) problems.push(`준비 표시 없음(${sc.ready})`);
            if (sc.actions) {
              for (const a of sc.actions.split('\n;;\n')) {
                await evalJs(a);
                await sleep(400);
              }
            }
            await sleep(700);
            if (sc.expect && !(await has(sc.expect))) problems.push(`기대 요소 없음(${sc.expect})`);
            const pathNow = await evalJs<string>('location.pathname');
            if (sc.expectPath && pathNow !== sc.expectPath) problems.push(`주소 ${pathNow}(기대 ${sc.expectPath})`);
            const m = await evalJs<{ iw: number; sw: number; imgs: number; broken: number }>(`(() => {
              const imgs = [...document.querySelectorAll('[data-ui="v2"] img')];
              return { iw: ${mobile ? 'screen.width' : 'innerWidth'}, sw: Math.max(document.documentElement.scrollWidth, innerWidth), imgs: imgs.length, broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length };
            })()`);
            if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px`);
            if (m.broken) problems.push(`그림 못 불러옴 ${m.broken}/${m.imgs}`);
            // DS6: 누름 칸 44px(보이는 것만) · 이 장면 콘솔 오류
            if (secTouch) {
              const small = await evalJs<string[]>(`(() => [...document.querySelectorAll(${JSON.stringify(secTouch)})].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && (r.width < 43.5 || r.height < 43.5); }).map((e) => (e.getAttribute('data-testid') || e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 6))()`);
              if (small.length) problems.push(`누름 칸 44px 미만: ${small.join(' · ')}`);
            }
            const newErrs = consoleErrors.slice(errsBefore);
            if (secTouch && newErrs.length) problems.push(`콘솔 오류 ${newErrs.length}건(${newErrs[0]})`);
            let copyInfo = '글 검사 안 함';
            if (!sc.noCopy) {
              await evalJs(BROWSER_ANNOTATE_JS);
              const html = await evalJs<string>('document.documentElement.outerHTML');
              const res = checkCopy(new JSDOM(html).window.document, mobile ? 'mobile' : 'desktop');
              if (res.length < 1) problems.push('글 검사 화면 없음([data-ui="v2"])');
              // DS5-1 D462 문장 끝(copy:sentence)도 브라우저가 그린 화면으로
              const { checkSentences } = await import('../../src/copy/sentence');
              for (const r of res) for (const p of [...r.plain, ...r.budget, ...checkSentences(r.screen)]) problems.push(`글 검사 ${p.rule}: ${p.detail}`);
              copyInfo = `글 검사 화면 ${res.length}개`;
            }
            // 갈림만 보는 장면(noCopy — 예: 재방문 → /list)은 캡처하지 않는다(다른 화면이라 저장소만 커짐)
            const shot = sc.noCopy || sc.noShot ? null : shotPathFor(ROOT, `${sec.dir ?? 'ds3'}/${sc.name}-${w}.png`, capture);
            if (shot) {
              const lm = (await s('Page.getLayoutMetrics', {})) as { cssContentSize?: { height: number }; contentSize: { height: number } };
              const full = Math.min(12_000, Math.ceil((lm.cssContentSize ?? lm.contentSize).height));
              const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: full, scale: 1 } })) as { data: string };
              fs.mkdirSync(path.dirname(shot), { recursive: true });
              fs.writeFileSync(shot, Buffer.from(data, 'base64'));
            }
            rows.push({ scene: sc.name, width: w, problems, info: `주소 ${pathNow} · 문서 폭 ${m.sw}/${m.iw}px · 그림 ${m.imgs - m.broken}/${m.imgs} · ${copyInfo}` });
          });
      parcelFake.mode = 'off';
      factsFake.mode = undefined;
      const dsBad = rows.filter((x) => x.problems.length);
      tally.add(sec.report, rows.length, dsBad.length, dsBad.map((x) => `${x.scene} ${x.width} ${x.problems.join(', ')}`));
      const md = [
        `# ${sec.title}`,
        '',
        `\`npm run build:review\` 뒤 \`REVIEW_ONLY=${dsMode} npm run review:screens\`. 장면 표 scripts/review/ds3Scenes.ts, 폭 ${secWidths.join('·')}(900 미만은 모바일 흉내). 캡처 docs/screens/${sec.dir ?? 'ds3'}/(전체 높이).` +
          (secTouch ? ' 누름 칸 44px · 콘솔 오류 0도 본다.' : ''),
        '',
        '| 장면 | 폭 | 결과 | 잰 값 |',
        '|---|---|---|---|',
        ...rows.map((x) => `| ${x.scene} | ${x.width} | ${x.problems.length ? `실패: ${x.problems.join(', ')}` : '통과'} | ${x.info} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', sec.report), md, mode);
      for (const r of rows) console.log(`[DS3] ${r.scene} ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }

    // P42 p42map: 배경 지도가 있는 서버(REVIEW_ORIGIN)에서 은마 구역 점선을 배경 지도 위에 한 장(D71 확인용, 영현님이 보는 그림)
  } finally {
    try {
      cdp?.close();
    } catch {
      /* 이미 닫힘 */
    }
    // P33 A-2: 프로세스 트리째 끈다(Windows는 vite·Chrome 자식이 남지 않게 taskkill /T /F)
    for (const p of procs.reverse()) {
      killTree(p.pid);
      try {
        p.kill();
      } catch {
        /* 이미 꺼짐 */
      }
    }
    await sleep(500);
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch {
      /* 브라우저가 늦게 닫혀도 무시 */
    }
    console.log('미리보기 서버와 브라우저를 껐어요');
    // P37 A-2: 화면별 시간(git 제외 파일) + 오래 걸린 10개·묶음별 합계·P28 내역
    try {
      fs.mkdirSync(path.dirname(path.join(ROOT, TIMING_FILE)), { recursive: true });
      fs.writeFileSync(path.join(ROOT, TIMING_FILE), `${JSON.stringify({ mode, steps: timings, p28: p28Breakdown(timings) }, null, 1)}\n`, 'utf8');
      console.log(`\n화면별 시간 → ${TIMING_FILE}\n${timingSummary(timings)}`);
      const b = p28Breakdown(timings);
      if (b.screen.length) {
        const line = (xs: { key: string; count: number; ms: number }[]) => xs.map((x) => `${x.key} ${(x.ms / 1000).toFixed(1)}초(${x.count})`).join(' · ');
        console.log(`\nP28 내역\n화면: ${line(b.screen)}\n폭: ${line(b.width)}\n패널: ${line(b.panel)}`);
      }
    } catch (e) {
      console.error(`화면별 시간을 쓰지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (failures.length) console.error(`시간 제한·오류로 실패한 화면 ${failures.length}개:\n${failuresMarkdown(failures)}`);
    else console.log('시간 제한·오류로 실패한 화면 없음');
    // P45 A(D105): 이번 실행이 쓴 보고서를 다시 읽어 맞춰 보고(글 검사 안전망), 단계 예외 + 검사 실패를 한 줄로
    // P63-1 결정 J: CSP(보고만) 위반 — 같은 글은 한 번만 적는다(docs/review/CSP_P63_1.md)
    {
      const uniq = [...new Set(cspViolations)];
      console.log(`CSP 위반(${process.env.REVIEW_CSP_ENFORCE === '1' ? '막는 헤더 — REVIEW_CSP_ENFORCE=1' : '보고만'}) ${cspViolations.length}건 · 서로 다른 글 ${uniq.length}개`);
      writeReport(
        path.join(ROOT, 'docs', 'review', 'CSP_P63_1.md'),
        [
          '# P63-1 CSP(보고만) 위반',
          '',
          '`review:screens`가 문서 응답에 루트 vercel.json의 `Content-Security-Policy-Report-Only`를 붙여(미리보기 서버는 vercel.json 헤더를 보내지 않음) 브라우저가 낸 위반 줄을 모은다.',
          '',
          `모드 ${mode} · 위반 ${cspViolations.length}건 · 서로 다른 글 ${uniq.length}개.`,
          '',
          ...(uniq.length ? ['| 위반 글(앞 300자) |', '|---|', ...uniq.map((u) => `| ${u.replaceAll('|', '/')} |`)] : ['위반 없음.']),
          '',
        ].join('\n'),
        mode,
      );
    }
    // P63-2c §4 브이월드 요청 수(실행 끝 한 줄 + 장면별 표 docs/review/vworld-requests.json — git 제외, screens-timing.json처럼 실행마다 바뀜)
    {
      const sumVw = vworldTotals(vwSteps);
      console.log(formatVworldTotals(sumVw, capture.baseUrl ? 'remote' : 'local'));
      try {
        fs.writeFileSync(
          path.join(ROOT, 'docs', 'review', 'vworld-requests.json'),
          `${JSON.stringify({ mode, target: capture.baseUrl ? 'remote' : 'local', totals: sumVw, steps: vwSteps }, null, 2)}\n`,
        );
      } catch (e) {
        console.error(`브이월드 요청 표를 쓰지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    reconcileFiles(tally, writtenReports(path.join(ROOT, 'docs', 'review'), mode, runStart));
    const sum = finalSummary(timings.length, failures.length, tally.failed, Date.now() - runStart);
    if (tally.failed) console.error(`보고서 안 검사 실패:\n${failureLines(tally).join('\n')}`);
    console.log(`\n${sum.line}`);
    if (sum.exitCode) process.exitCode = 1;
  }
}


/** P38 A-1 단계별 시간(라벨 → 페이지 열기·준비 기다림·검사 ms) */
const phaseByLabel = new Map<string, Record<string, number>>();

if (process.argv[1] && /screens\.ts$/.test(process.argv[1])) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
