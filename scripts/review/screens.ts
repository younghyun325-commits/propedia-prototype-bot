/**
 * P19 D `npm run review:screens` — 검토용 스크린샷 전체 세트(docs/screens/review/).
 * - 미리보기 서버(`vite preview`, dist)를 4180~4189 중 빈 포트로 띄우고, 헤드리스 Chrome을 DevTools 프로토콜(WebSocket)로 움직인다.
 *   끝나면(실패해도) 서버와 브라우저를 끈다. 새 패키지를 쓰지 않는다(Node 내장 WebSocket).
 * - 시나리오(src/dev/presets.ts)는 localStorage(propedia-analysis-v1, persist 형식)로 넣는다. dist에는 프리셋이 없으므로 이 스크립트가 직접 만든다.
 * - 먼저 `npm run build`가 끝나 있어야 한다(dist). 네트워크는 localhost만(S13 배경 타일 키는 미리보기에 없어 배경 없이 찍힌다).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { PRESETS, presetById, type PresetId } from '../../src/dev/presets';
import { ANALYSIS_STORAGE_KEY, ANALYSIS_STORE_VERSION } from '../../src/store/analysis';
import { SCREENS, type ScreenId } from '../../src/screens';
import { PANEL_KEYS, PANEL_LIMITS, UI_PREFS_KEY, type PanelKey } from '../../src/store/uiPrefs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'screens', 'review');
const WIDTHS = [1440, 1280, 900] as const;
const MAX_HEIGHT = 7000;
const READY: Partial<Record<ScreenId, string>> = { S13: '[data-testid="dong-summary-panel"]' };

export interface Shot {
  file: string;
  preset: PresetId;
  screen: ScreenId;
  width: number;
}

/** 찍을 목록(파일 이름에 폭을 넣는다. S13 지도는 1440만) */
export function shotList(): Shot[] {
  const out: Shot[] = [];
  const widthsFor = (id: ScreenId) => (id === 'S13' ? [1440] : [...WIDTHS]);
  const add = (preset: PresetId, prefix: (id: ScreenId, i: number) => string, ids: readonly ScreenId[]) => {
    ids.forEach((id) => {
      const i = SCREENS.findIndex((s) => s.id === id);
      for (const w of widthsFor(id)) out.push({ file: `${prefix(id, i)}-${w}.png`, preset, screen: id, width: w });
    });
  };
  add('baseline', (id, i) => `${String(i + 1).padStart(2, '0')}-${id}`, SCREENS.map((s) => s.id));
  add('hanyang7_jeonse', (id) => `alt-hanyang7-${id}`, ['S09', 'S10', 'S12', 'S13', 'S16']);
  add('officetel_wolse', (id) => `alt-officetel-${id}`, ['S09', 'S11', 'S12']);
  add('boundary', (id) => `alt-boundary-${id}`, ['S01', 'S02', 'S03', 'S06']);
  return out;
}

/** persist에 넣을 JSON(store partialize와 같은 모양) */
function persistedJson(preset: PresetId): string {
  const p = presetById(preset).build();
  return JSON.stringify({
    state: {
      ...p.sections,
      analysisId: `review-${preset}`,
      updatedAt: Date.parse('2026-11-16T09:00:00.000Z'),
      recent: [],
      nav: {},
      favorites: p.favorites,
      contactPlan: p.contactPlan,
      callPrep: p.callPrep,
      callLogs: p.callLogs,
    },
    version: ANALYSIS_STORE_VERSION,
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function freePort(from = 4180, to = 4189): Promise<number> {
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
class Cdp {
  private id = 0;
  private pending = new Map<number, { res: (v: unknown) => void; rej: (e: Error) => void }>();
  constructor(private ws: WebSocket) {
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; result?: unknown; error?: { message: string } };
      if (msg.id === undefined) return;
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
    return new Promise<T>((res, rej) => this.pending.set(id, { res: res as (v: unknown) => void, rej }));
  }
  close() {
    this.ws.close();
  }
}

async function main(): Promise<void> {
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) throw new Error('dist가 없어요. 먼저 npm run build');
  fs.mkdirSync(OUT, { recursive: true });
  const port = await freePort();
  const origin = `http://localhost:${port}`;
  const procs: ChildProcess[] = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'propedia-review-chrome-'));
  let cdp: Cdp | null = null;
  try {
    const server = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(port), '--strictPort'], {
      cwd: ROOT,
      stdio: 'ignore',
    });
    procs.push(server);
    await waitHttp(`${origin}/`);
    console.log(`미리보기 서버 ${origin}`);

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
    const { targetId } = await cdp.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true });
    const s = (m: string, p: Record<string, unknown> = {}) => cdp!.send<Record<string, unknown>>(m, p, sessionId);
    await s('Page.enable');
    await s('Runtime.enable');
    const evalJs = async <T>(expr: string): Promise<T> =>
      ((await s('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })) as { result: { value: T } }).result.value;

    // P28: REVIEW_ONLY=p28이면 기존 83장은 건너뛰고 글자 배율·패널 검사만
    const onlyP28 = process.env.REVIEW_ONLY === 'p28';
    const shots = onlyP28 ? [] : shotList();
    const layout: (Shot & LayoutCheck)[] = [];
    let lastPreset: PresetId | null = null;
    for (const [n, shot] of shots.entries()) {
      const screen = SCREENS.find((x) => x.id === shot.screen)!;
      await s('Emulation.setDeviceMetricsOverride', { width: shot.width, height: 900, deviceScaleFactor: 1, mobile: false });
      if (lastPreset !== shot.preset) {
        await s('Page.navigate', { url: `${origin}/sources` });
        await sleep(600);
        await evalJs(`localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(shot.preset))}); true`);
        lastPreset = shot.preset;
      } else {
        // 화면을 오가며 바뀐 값(자동 저장 등)을 지우고 시나리오 값으로 되돌린다
        await evalJs(`localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(shot.preset))}); true`);
      }
      await s('Page.navigate', { url: `${origin}${screen.path}` });
      const sel = READY[shot.screen];
      const ready = `document.readyState === 'complete' && document.body.innerText.length > 80 && !/불러오는 중|화면을 불러오는 중이에요/.test(document.body.innerText)${sel ? ` && !!document.querySelector('${sel}')` : ''}`;
      const t1 = Date.now();
      while (!(await evalJs<boolean>(ready)) && Date.now() - t1 < 25_000) await sleep(250);
      await sleep(shot.screen === 'S13' ? 2500 : 700);
      // P20 C-4 가로 넘침(900·1280): 문서 전체가 창보다 넓으면 넘침, 창 오른쪽을 넘는 요소 상위 3개(폭 큰 순)
      if (LAYOUT_WIDTHS.includes(shot.width)) {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        layout.push({ ...shot, ...r });
      }
      // 안쪽 스크롤 영역(본문·요약 패널)까지 보이게 높이를 늘린다
      const h = await evalJs<number>(
        `Math.min(${MAX_HEIGHT}, Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('main, aside, [class*="overflow-y-auto"]')].map((e) => e.scrollHeight + e.getBoundingClientRect().top)))`,
      );
      const height = shot.screen === 'S13' ? 900 : Math.max(900, Math.ceil(h));
      await s('Emulation.setDeviceMetricsOverride', { width: shot.width, height, deviceScaleFactor: 1, mobile: false });
      await sleep(400);
      const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
      fs.writeFileSync(path.join(OUT, shot.file), Buffer.from(data, 'base64'));
      console.log(`[${n + 1}/${shots.length}] ${shot.file} (${shot.width}×${height})`);
    }
    if (!onlyP28) {
      writeIndex(shots);
      writeLayout(layout);
    }

    // P28: 시나리오 1, 화면마다 폭 × 패널 상태로 들어가 글자 배율 3단계를 --font-scale로 바꿔 가며 검사
    const p28: P28Row[] = [];
    const base = presetById('baseline').build();
    const fav = base.favorites.find((x) => x.kind === 'complex');
    const s13Query = fav ? `?bjd=${fav.bjd_code}&sel=${encodeURIComponent(`cx:${fav.id}`)}` : '';
    await s('Page.navigate', { url: `${origin}/sources` });
    await sleep(600);
    let k = 0;
    const total = SCREENS.length * P28_WIDTHS.length * 3 + P28_WIDTHS.length;
    for (const screen of SCREENS) {
      const panels: P28Panel[] = screen.id === 'S13' ? ['default', 'narrow', 'wide', 'inspector_collapsed'] : ['default', 'narrow', 'wide'];
      for (const width of P28_WIDTHS) {
        for (const panel of panels) {
          k++;
          await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
          await evalJs(
            `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(p28Prefs(panel)))}); true`,
          );
          await s('Page.navigate', { url: `${origin}${screen.path}${screen.id === 'S13' ? s13Query : ''}` });
          const sel = READY[screen.id];
          const ready = `document.readyState === 'complete' && document.body.innerText.length > 80 && !/불러오는 중|화면을 불러오는 중이에요/.test(document.body.innerText)${sel ? ` && !!document.querySelector('${sel}')` : ''}`;
          const t1 = Date.now();
          while (!(await evalJs<boolean>(ready)) && Date.now() - t1 < 25_000) await sleep(250);
          await sleep(screen.id === 'S13' ? 2000 : 400);
          for (const scale of P28_SCALES) {
            await evalJs(`document.documentElement.style.setProperty('--font-scale', '${scale}'); true`);
            await sleep(screen.id === 'S13' ? 500 : 250);
            const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
            const t = screen.id === 'S13' ? await evalJs<{ wrapped: string[]; count: number; scroll: boolean; legacyWrapped: string[] }>(TAB_PROBE) : { wrapped: [], count: 0, scroll: false, legacyWrapped: [] };
            p28.push({ screen: screen.id, width, scale, panel, overflow: r.overflow, offenders: r.offenders, wrappedTabs: t.wrapped, tabCount: t.count, tabScroll: t.scroll, legacyWrapped: t.legacyWrapped });
            const shot = screen.id === 'S13' ? P28_SHOTS.find((x) => x.width === width && x.scale === scale && x.panel === panel) : undefined;
            if (shot) {
              const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
              fs.writeFileSync(path.join(OUT, p28ShotFile(shot)), Buffer.from(data, 'base64'));
            }
          }
          const last = p28.slice(-3);
          const bad = last.filter((x) => x.overflow || x.offenders.length || x.wrappedTabs.length).length;
          console.log(`[P28 ${k}/${total}] ${screen.id} ${width} ${panel}${bad ? ` — 문제 ${bad}건` : ''}`);
        }
      }
    }
    fs.mkdirSync(path.join(ROOT, 'docs', 'review'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'docs', 'review', 'LAYOUT_P28.md'), p28Markdown(p28), 'utf8');
    const p28Bad = p28.filter((r) => r.overflow || r.offenders.length || r.wrappedTabs.length);
    if (p28Bad.length) {
      process.exitCode = 1;
      console.error(`P28 검사 실패 ${p28Bad.length}건(docs/review/LAYOUT_P28.md)`);
    } else console.log(`P28 검사 ${p28.length}건 통과(가로 넘침 0, 지도 탭 한 줄)`);
  } finally {
    try {
      cdp?.close();
    } catch {
      /* 이미 닫힘 */
    }
    for (const p of procs.reverse()) p.kill();
    await sleep(500);
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch {
      /* 브라우저가 늦게 닫혀도 무시 */
    }
    console.log('미리보기 서버와 브라우저를 껐어요');
  }
}


// ── P28 글자 배율 × 폭 × 패널 너비: 가로 넘침·탭 한 줄 ─────────────────
export const P28_WIDTHS = [900, 1280, 1440] as const;
export const P28_SCALES = [1, 1.125, 1.25] as const;
export type P28Panel = 'default' | 'narrow' | 'wide' | 'inspector_collapsed';
/** 패널 상태별 uiPrefs(localStorage propedia-ui). narrow = 모두 최솟값, wide = 모두 최댓값 */
export function p28Prefs(panel: P28Panel): Record<string, unknown> {
  const all = (v: Record<PanelKey, number>) => ({ widths: v });
  const lim = (pick: 'min' | 'max') =>
    Object.fromEntries(PANEL_KEYS.map((k) => [k, PANEL_LIMITS[k][pick]])) as Record<PanelKey, number>;
  if (panel === 'narrow') return all(lim('min'));
  if (panel === 'wide') return all(lim('max'));
  if (panel === 'inspector_collapsed') return { collapsed: { mapRight: true } };
  return {};
}
export interface P28Row {
  screen: ScreenId;
  width: number;
  scale: number;
  panel: P28Panel;
  overflow: boolean;
  offenders: LayoutCheck['offenders'];
  /** 지도 탭 라벨 중 두 줄 이상인 것 */
  wrappedTabs: string[];
  tabCount: number;
  /** P27 탭 모양(nowrap 없음)이었으면 두 줄이 되는 좌측 패널 탭(원인 확인) */
  legacyWrapped: string[];
  /** 탭 줄이 가로로 넘쳐 스크롤(흐린 가장자리)되는지 */
  tabScroll: boolean;
}
/** 지도 화면 탭 라벨(좌측 패널·하단 시트·인스펙터)이 한 줄인지: 글자 줄 수(Range 사각형의 서로 다른 줄)와 높이 > 한 줄 높이 × 1.5.
 *  원인 확인용으로 P27 탭 모양(nowrap·shrink-0·가로 스크롤 없음)으로 잠깐 되돌려 같은 검사를 한 번 더 하고 원래대로 둔다(legacyWrapped). */
export const TAB_PROBE = `(() => {
  const wrappedOf = (tabs) => {
    const out = [];
    for (const t of tabs) {
      const r = document.createRange(); r.selectNodeContents(t);
      const rects = [...r.getClientRects()].filter((x) => x.width > 0);
      const tops = new Set(rects.map((x) => Math.round(x.top)));
      const cs = getComputedStyle(t);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
      const textH = rects.length ? Math.max(...rects.map((x) => x.bottom)) - Math.min(...rects.map((x) => x.top)) : 0;
      if (tops.size > 1 || textH > lh * 1.5) out.push((t.textContent || '').trim());
    }
    return out;
  };
  const tabs = [...document.querySelectorAll('[data-testid="map-screen"] [role="tab"]')];
  const lists = [...document.querySelectorAll('[data-testid="map-screen"] [role="tablist"]')];
  const wrapped = wrappedOf(tabs);
  const scroll = lists.some((l) => l.scrollWidth > l.clientWidth + 1);
  const left = [...document.querySelectorAll('[data-testid="left-panel"] [role="tab"]')];
  const leftList = document.querySelector('[data-testid="left-tablist"]');
  const TAB_CLS = ['whitespace-nowrap', 'shrink-0'];
  const LIST_CLS = ['overflow-x-auto', 'min-w-0', 'flex-1'];
  left.forEach((t) => TAB_CLS.forEach((c) => t.classList.remove(c)));
  if (leftList) LIST_CLS.forEach((c) => leftList.classList.remove(c));
  const legacyWrapped = wrappedOf(left);
  left.forEach((t) => TAB_CLS.forEach((c) => t.classList.add(c)));
  if (leftList) LIST_CLS.forEach((c) => leftList.classList.add(c));
  return { wrapped, count: tabs.length, scroll, legacyWrapped };
})()`;

export function p28Markdown(rows: readonly P28Row[]): string {
  const bad = rows.filter((r) => r.overflow || r.offenders.length || r.wrappedTabs.length);
  const s13 = rows.filter((r) => r.screen === 'S13');
  return [
    '# P28 글자 배율·패널 너비 검사',
    '',
    '`npm run review:screens`가 시나리오 1로 화면마다 폭 900·1280·1440 × 글자 배율 1·1.125·1.25 × 패널(기본·좁게·넓게, 지도는 인스펙터 접힘도)에서',
    '문서 가로 넘침·창 밖으로 나간 요소(가로 스크롤 상자 안 제외)를, 지도(S13)에서는 탭 라벨이 한 줄인지(Range 줄 수·높이)를 본다. 지도는 단지를 하나 고른 상태(`?sel=cx:…`).',
    '',
    `검사 ${rows.length}건 · 넘침 또는 넘는 요소 ${rows.filter((r) => r.overflow || r.offenders.length).length}건 · 두 줄 탭 ${rows.filter((r) => r.wrappedTabs.length).length}건 · 지도 탭 줄이 가로로 넘침(흐린 가장자리) ${s13.filter((r) => r.tabScroll).length}/${s13.length}건`,
    '',
    '## 문제 있는 조합',
    '',
    bad.length ? '| 화면 | 폭 | 배율 | 패널 | 넘침 | 넘는 요소 | 두 줄 탭 |\n| --- | ---: | ---: | --- | --- | --- | --- |' : '없음',
    ...bad.map(
      (r) =>
        `| ${r.screen} | ${r.width} | ${r.scale} | ${r.panel} | ${r.overflow ? '예' : '아니오'} | ${r.offenders.map((o) => `${o.tag} · ${o.cls.replace(/\|/g, '/') || '-'} · ${o.width}/${o.right}`).join('<br>') || '-'} | ${r.wrappedTabs.join(', ') || '-'} |`,
    ),
    '',
    '## 지도(S13) 탭',
    '',
    '"P27 모양이면 두 줄" = 같은 화면에서 좌측 패널 탭을 P27 모양(nowrap·shrink-0·가로 스크롤 없음)으로 잠깐 되돌려 잰 결과(원인 확인용).',
    '',
    '| 폭 | 배율 | 패널 | 탭 수 | 두 줄 탭 | 탭 줄 가로 넘침 | P27 모양이면 두 줄 |',
    '| ---: | ---: | --- | ---: | --- | --- | --- |',
    ...s13.map((r) => `| ${r.width} | ${r.scale} | ${r.panel} | ${r.tabCount} | ${r.wrappedTabs.join(', ') || '-'} | ${r.tabScroll ? '예' : '아니오'} | ${r.legacyWrapped.join(', ') || '-'} |`),
    '',
  ].join('\n');
}

/** 검토용 캡처(지도 1280 보통·아주 크게, 패널 좁게·넓게·인스펙터 접힘) */
const P28_SHOTS: { width: number; scale: number; panel: P28Panel }[] = [
  { width: 1280, scale: 1, panel: 'default' },
  { width: 1280, scale: 1.25, panel: 'default' },
  { width: 1280, scale: 1, panel: 'narrow' },
  { width: 1280, scale: 1, panel: 'wide' },
  { width: 1280, scale: 1, panel: 'inspector_collapsed' },
  { width: 1440, scale: 1.25, panel: 'default' },
];
export const p28ShotFile = (x: { width: number; scale: number; panel: P28Panel }) => `p28-S13-${x.width}-x${x.scale}-${x.panel}.png`;
// ── P20 C-4 가로 넘침 ─────────────────────────────────────────
export const LAYOUT_WIDTHS: readonly number[] = [900, 1280];
export interface LayoutCheck {
  scrollWidth: number;
  innerWidth: number;
  overflow: boolean;
  offenders: { tag: string; cls: string; width: number; right: number }[];
}
/** 브라우저에서 돌리는 검사(문자열). 가로 스크롤 상자(overflow-x auto·scroll) 안의 요소는 상자가 넘침을 받아 주므로 빼고 센다.
 *  P28: 지도(.maplibregl-map, overflow hidden) 안의 마커·라벨은 지도 밖으로 나가도 잘려 보이지 않으므로 뺀다 */
export const LAYOUT_PROBE = `(() => {
  const iw = window.innerWidth;
  const sw = document.documentElement.scrollWidth;
  const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const c = String(p.className && p.className.baseVal !== undefined ? p.className.baseVal : p.className); if (/(^|\\s)(overflow-x-auto|overflow-auto|overflow-x-scroll|maplibregl-map)(\\s|$)/.test(c) || p.tagName === 'svg') return true; } return false; };
  const offs = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.right <= iw + 1 || inScroller(el)) continue;
    offs.push({ tag: el.tagName.toLowerCase(), cls: String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0, 80), width: Math.round(r.width), right: Math.round(r.right) });
  }
  offs.sort((a, b) => b.width - a.width);
  return { scrollWidth: sw, innerWidth: iw, overflow: sw > iw, offenders: offs.slice(0, 3) };
})()`;

export function layoutMarkdown(rows: readonly (Shot & LayoutCheck)[]): string {
  const bad = rows.filter((r) => r.overflow || r.offenders.length);
  const L = [
    '# 가로 넘침 검사 (LAYOUT)',
    '',
    '`npm run review:screens`가 폭 900·1280에서 화면마다 `document.documentElement.scrollWidth > window.innerWidth`(문서 가로 넘침)와',
    '창 오른쪽을 넘는 요소(일부러 가로 스크롤을 둔 상자 overflow-x-auto·overflow-auto 안은 제외) 상위 3개를 적는다. 지도(S13)는 1440만 찍어 이 표에 없다.',
    '',
    `검사 ${rows.length}건 · 넘침 또는 넘는 요소가 있는 화면 ${bad.length}건.`,
    '',
    '| 파일 | 폭 | 문서 폭 | 넘침 | 넘는 요소(태그 · 클래스 · 폭/오른쪽 끝) |',
    '| --- | ---: | ---: | --- | --- |',
    ...rows.map(
      (r) =>
        `| ${r.file} | ${r.innerWidth} | ${r.scrollWidth} | ${r.overflow ? '예' : '아니오'} | ${r.offenders.map((o) => `${o.tag} · ${o.cls.replace(/\|/g, '/') || '-'} · ${o.width}/${o.right}`).join('<br>') || '-'} |`,
    ),
    '',
  ];
  return L.join('\n');
}
function writeLayout(rows: readonly (Shot & LayoutCheck)[]): void {
  fs.mkdirSync(path.join(ROOT, 'docs', 'review'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'docs', 'review', 'LAYOUT.md'), layoutMarkdown(rows), 'utf8');
}

/** docs/screens/review/INDEX.md */
export function writeIndex(shots: Shot[]): void {
  const name = (id: PresetId) => PRESETS.find((p) => p.id === id)!.name;
  const L: string[] = [
    '# 검토용 스크린샷 (P19)',
    '',
    '> P20부터 이 폴더의 PNG는 git에 넣지 않는다(.gitignore, 이 INDEX.md만 추적). 언제든 `npm run build && npm run review:screens`로 다시 만든다.',
    '',
    '`npm run review:screens`가 만든다(미리보기 서버 + 헤드리스 Chrome, 시나리오는 src/dev/presets.ts). 폭 1440·1280·900, S13 동네 지도는 1440만.',
    '높이는 화면 안쪽 스크롤 영역까지 펼쳐 찍었다(최대 7,000px). 미리보기에는 배경 지도 키가 없어 S13 배경 타일은 비어 있다.',
    '',
    '| 파일 | 시나리오 | 화면 | 폭 |',
    '| --- | --- | --- | ---: |',
    ...shots.map((s) => `| ${s.file} | ${name(s.preset)} | ${s.screen} ${SCREENS.find((x) => x.id === s.screen)!.navLabel} | ${s.width} |`),
    '',
    '## 과거 작업 기록용 스크린샷',
    '',
    '`docs/screens/p13`·`p16`·`p17`·`p18`은 그 단위를 만들 때 찍은 것으로 **과거 작업 기록용**이다(지우지 않음). 위 세트와 같은 화면을 보여 주는 것:',
    '',
    '| 과거 파일 | 같은 화면(이 세트) |',
    '| --- | --- |',
    '| p13/main-*.png, p13/preview-*.png, p13/blur-yeoksam-1440.png | 13-S13-1440.png, alt-hanyang7-S13-1440.png |',
    '| p16/s09-*.png | 09-S09-*.png |',
    '| p16/s10-*.png | 10-S10-*.png, alt-hanyang7-S10-*.png |',
    '| p16/s11-*.png, p17/s11-*.png | 11-S11-*.png, alt-officetel-S11-*.png |',
    '| p17/s01-education.png | 01-S01-*.png |',
    '| p17/s12-*.png | 12-S12-*.png, alt-hanyang7-S12-*.png |',
    '| p17/s13-*.png | 13-S13-1440.png |',
    '| p17/s14-card-education.png | 14-S14-*.png |',
    '| p18/s15-*.png | 15-S15-*.png |',
    '| p18/s16-call-prep.png | 16-S16-*.png, alt-hanyang7-S16-*.png |',
    '| p18/s17-call-log.png | 17-S17-*.png |',
    '| p18/first-screen-skeleton.png | (없음 — 받는 동안 표시는 이 세트에 없음) |',
    '',
  ];
  fs.writeFileSync(path.join(OUT, 'INDEX.md'), L.join('\n'), 'utf8');
}

if (process.argv[1] && /screens\.ts$/.test(process.argv[1])) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
