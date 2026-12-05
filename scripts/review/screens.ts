/**
 * P19 D `npm run review:screens` — 검토용 스크린샷 전체 세트(docs/screens/review/).
 * - 미리보기 서버(`vite preview`, dist)를 4180~4189 중 빈 포트로 띄우고, 헤드리스 Chrome을 DevTools 프로토콜(WebSocket)로 움직인다.
 *   끝나면(실패해도) 서버와 브라우저를 끈다. 새 패키지를 쓰지 않는다(Node 내장 WebSocket).
 * - 시나리오(src/dev/presets.ts)는 localStorage(propedia-analysis-v1, persist 형식)로 넣는다. dist에는 프리셋이 없으므로 이 스크립트가 직접 만든다.
 * - 먼저 `npm run build:review`가 끝나 있어야 한다(P35 B-2: dist-review — 동별 건물 파일을 남긴 화면 검사용 빌드, git·배포 제외).
 *   네트워크는 localhost만(S13 배경 타일 키는 미리보기에 없어 배경 없이 찍힌다).
 * - P35 A-2: 지도 캡처는 지도 준비 표시(data-map-ready·data-color-mode·data-view·data-buildings-loaded)가 기대값과 같을 때까지
 *   기다린다(최대 30초, waitMapReady). 다르면 그 화면을 실패로 적는다(버튼을 직접 눌러 덮지 않음).
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { COMPLEX_SAMPLE_ROUTES, FULL_REVIEW_TAG_PREFIX, parseQuickArgs, pickLatestReviewTag, routesForChanged } from './quickRoutes';
import { cartItemsFor, intakePersistedJson, parseCartArg, parsePresetArg } from './intakePreset';
import { DS3_SECTIONS, DS3_WIDTHS, FIRST_TEXT_JS, fakeFacts, type Ds3Mode, type Ds3Scene } from './ds3Scenes';
import { firstTextTable } from './firstText';
import { UI_V2_FLAGS } from '../../src/config/uiV2Flags';
import type { CheckCartItem } from '../../src/domain/checkCart';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { PRESETS, presetById, type PresetId } from '../../src/dev/presets';
import { ANALYSIS_STORAGE_KEY, ANALYSIS_STORE_VERSION } from '../../src/store/analysis';
import { SCREENS, type ScreenId } from '../../src/screens';
import { PANEL_KEYS, PANEL_LIMITS, UI_PREFS_KEY, type PanelKey } from '../../src/store/uiPrefs';
import { classifyAll, type FitStatus } from '../../src/engine/fit';
import { profileFromSections } from '../../src/engine/conditions/profile';
import { countDataOf } from '../../tests/helpers/p31Data';
import {
  CDP_TIMEOUT_MS, CHROME_PROFILE_PREFIX, SCREEN_TIMEOUT_MS, StepTimeout, cleanupLeftovers, cleanupTempProfiles, failuresMarkdown, killTree,
  reviewMode, withTimeout, writeReport, type StepFailure, captureTargetOf, setReportsOff, shotPathFor, PROD_SHOT_DIR,
  TIMING_FILE, p28Breakdown, timingGroup, timingSummary, type StepTiming, PREVIEW_PORTS,
} from './runner';
import { READY_ATTR } from '../../src/features/map/three/ready';
import { DASHBOARD_PATH, SCREEN_HANDLING, SETTINGS_MENUS, settingsPath } from '../../src/config/home';

/** A01 D268: 기존 지도 대시보드 주소(`/pro`). `/`는 새 집찾기 시작 화면이다(쿼리·해시가 붙은 `/?…`·`/#c=…`는 앱이 `/pro`로 보낸다) */
const PRO_HOME = DASHBOARD_PATH;
/** A01 D-4 `/pro` 위 띠(ProBanner, 데스크톱 한 줄) 높이 — 지도 영역 크기에 기대는 절(P35 건물 누르기)이 창 높이에 더해 A01 전 지도 크기로 연다 */
const PRO_BANNER_EXTRA_PX = 29;
import { budgetProblems, MEASURE_SOURCE, netChars, type AreaMeasure } from './text-budget';
import { INTEREST_TAB_EMPTY_MAX, TEXT_BUDGET_AREA_MAX } from '../../src/config/textBudget';
import { forbiddenIn } from '../../src/lib/wording';
import { conditionLinkUrl, encodeLink } from '../../src/domain/conditionLink';
import { BUDGET_QUESTION } from '../../src/domain/conditionForm';
import { PURPOSE_BLUE_NOTE } from '../../src/lib/purposeCopy';

/**
 * P53 첫 방문 자동 팝업은 맨 앞에 목적 단계가 있다. 예산 문항을 보는 예전 단계(P38·P40·P41·P46)는 '아직 안 정함'으로 지나간다
 * (활용 방식을 바꾸지 않아 옛 문항·번호 그대로). 목적 단계가 없으면 아무것도 하지 않는다.
 */
const PASS_PURPOSE_JS = `new Promise((res) => { const c = document.querySelector('[data-testid="purpose-card-unset"]'); if (!c) return res(false);
  c.click(); setTimeout(() => { document.querySelector('[data-testid="purpose-next"]')?.click(); setTimeout(() => res(true), 400); }, 100); })`;
import { CONNECT_DEV_ENV, REVIEW_CONNECT_OFF_COOKIE } from '../mcp/devServer';
import { CheckTally, failureLines, finalSummary, reconcileFiles, writtenReports } from './failMarkers';
import { countBrowserRequest, formatVworldTotals, newVworldCounter, snapshotVworld, vworldStepRow, vworldTotals, type VworldStepRow } from './vworldCount';
import { WMS_PROBE_BBOX } from '../../src/features/map/map/wmsLayers';
/** P63-2d src/features/map/api/map.ts REF_LAYERS_OFF_SHORT와 같은 글(그 파일은 브라우저 코드라 실행기가 가져오지 않음 — tests/p63-2d-h06이 같음을 확인) */
export const REVIEW_REF_LAYERS_OFF_SHORT = '이용 조건 때문에 보여 드리지 않아요';
const REF_LAYERS_OFF_SHORT = REVIEW_REF_LAYERS_OFF_SHORT;
import { DONG_FOLLOW } from '../../src/features/map/state/dongFollow';
import { pickAreaSources } from '../../src/lib/areaSource';
import { FIT_PATTERNS } from '../../src/config/fitPatterns';
import { dongNameOf } from '../../src/domain/dongNames';

/** P35 B-2 화면 검사용 빌드 폴더(npm run build:review) */
export const REVIEW_DIST = 'dist-review';
/** P35 A-2 지도 준비 표시를 기다리는 최대 시간 */
export const MAP_READY_TIMEOUT_MS = 30_000;
export interface MapReadyWant {
  colorMode?: 'fit' | 'age';
  view?: '2d' | '3d';
  /** data-buildings-loaded에 이 동 코드가 들어 있어야 함 */
  building?: string;
  /** P37 C-4 보기 시점 */
  futureView?: 'now' | 'plan';
  /** P37 C-4 그려진 미래 사업 수 */
  futureCount?: number;
  /** P39 F-3 지도 범위('gu' | 'dong:<코드>') */
  scope?: string;
  /** P39 F-3 그려진 동 배지 수 */
  dongBadges?: number;
}
/** 준비 표시가 기대값과 같은지 보는 식(페이지 안에서 평가) */
export function mapReadyExpr(want: MapReadyWant): string {
  const conds = [`m.getAttribute('${READY_ATTR.ready}') === '1'`];
  if (want.colorMode) conds.push(`m.getAttribute('${READY_ATTR.colorMode}') === '${want.colorMode}'`);
  if (want.view) conds.push(`m.getAttribute('${READY_ATTR.view}') === '${want.view}'`);
  if (want.building) conds.push(`(m.getAttribute('${READY_ATTR.buildings}') || '').split(',').includes('${want.building}')`);
  if (want.futureView) conds.push(`m.getAttribute('${READY_ATTR.futureView}') === '${want.futureView}'`);
  if (want.futureCount !== undefined) conds.push(`m.getAttribute('${READY_ATTR.futureCount}') === '${want.futureCount}'`);
  if (want.scope) conds.push(`m.getAttribute('data-scope') === '${want.scope}'`);
  if (want.dongBadges !== undefined) conds.push(`m.getAttribute('data-dong-badges') === '${want.dongBadges}'`);
  return `(() => { const m = document.querySelector('[data-testid="map"]'); return !!m && ${conds.join(' && ')}; })()`;
}

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'screens', 'review');
/** P61-2: 실제 자료에서 그리는 미래 사업 수(P41-B 2곳 → P61-2 도곡개포한신까지 3곳) — 준비 표시 기대값을 숫자로 박지 않고 결과 파일에서 읽는다 */
const REAL_FUTURE_COUNT = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: unknown[] }).projects.length;
const WIDTHS = [1440, 1280, 900] as const;
const MAX_HEIGHT = 7000;
/**
 * P38 A-1: 지도 화면 준비 = 지도 준비 표시(data-map-ready="1"). 옛 기준('이 동' 패널)은 지도 영역이 좁은(narrow, 900px 창) 하단 시트 배치에서
 * 그려지지 않아 900px S13 조합마다 25초 시간 제한까지 기다렸다(P37 화면별 시간: 900 S13 네 패널 각 28.7초). 대시보드에는 '이 동' 탭도 없다.
 */
const MAP_READY_SEL = `[data-testid="map"][${READY_ATTR.ready}="1"]`;
const READY: Partial<Record<ScreenId, string>> = { S13: MAP_READY_SEL };
/** P38 화면 검사 빌드가 대시보드 모드인지(기본). VITE_LEGACY_HOME=1로 만든 dist-review면 P37 구조 */
const DASHBOARD = process.env.VITE_LEGACY_HOME !== '1';

/** P38 A-4 가상 예시 사업 전체 범위(가상 결과 파일의 구역 도형에서) — 3D 계획 캡처 구도 */
function fixtureBounds(): [[number, number], [number, number]] {
  const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'out', 'future-projects.fixture.json'), 'utf8')) as {
    projects: { zone: number[][][][] | null }[];
  };
  return boundsOfZones(f.projects.map((p) => p.zone));
}

/** 구역 도형(Polygon·MultiPolygon 좌표, 깊이와 상관없이) → [[서, 남], [동, 북]] */
export function boundsOfZones(zones: readonly unknown[]): [[number, number], [number, number]] {
  const nums = (zones.filter(Boolean) as unknown[]).flat(Infinity as 1) as unknown as number[];
  const xs = nums.filter((_, i) => i % 2 === 0);
  const ys = nums.filter((_, i) => i % 2 === 1);
  if (!xs.length) throw new Error('구역 도형 좌표가 없어요');
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ];
}

/** P38 실제 자료(public/data/gangnam/future-projects.json) 그릴 사업 전체 범위 — 한양7차 캡처 구도 */
function realFutureBounds(): [[number, number], [number, number]] {
  const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { zone: unknown }[] };
  return boundsOfZones(f.projects.map((p) => p.zone));
}

export interface P38Overlap {
  /** 늘 떠 있는 요소끼리 겹친 쌍(실패) */
  overlaps: string[];
  /** 잠시 열린 팝오버가 지도 위 요소를 덮은 쌍(정보 — 닫으면 사라짐) */
  covers: string[];
}
export interface P38ShotRow {
  file: string;
  note: string;
  overflow: boolean;
  overlaps: string[];
  covers: string[];
}

/** P38 F-3 겹침 검사(브라우저 식): 지도 버튼 묶음·첫 방문 카드·계획 보기 고지·좌측 패널·인스펙터·접기 버튼·팝오버 두 개 */
export const P38_OVERLAP_PROBE = `(() => {
  const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const o = e.getBoundingClientRect(); return o.width && o.height ? o : null; };
  const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const fixed = {
    '지도 버튼 묶음': r('[data-testid="map-controls-panel"]'),
    '첫 방문 카드': r('[data-testid="first-visit-card"]'),
    '계획 보기 고지': r('[data-testid="future-notice"]'),
    '좌측 패널': r('[data-testid="left-panel"]'),
    '인스펙터': r('[data-testid="right-panel"]'),
    '인스펙터 접기 버튼': r('[data-testid="inspector-collapse"]'),
    '접힌 인스펙터': r('[data-testid="inspector-collapsed"]'),
    '신호등 범례': r('[data-testid="fit-legend"]'),
  };
  const pops = { '규제 팝오버': r('[data-testid="regulation-popover"]'), '내 조건 팝오버': r('[data-testid="my-conditions-popover"]') };
  const watch = ['지도 버튼 묶음', '첫 방문 카드', '계획 보기 고지'];
  // 계획 보기 고지는 P37부터 범례 위(z-20, 누르는 요소 없음)에 일부러 겹쳐 둔다 — 그 한 쌍만 뺀다
  const allowed = (a, b) => (a === '계획 보기 고지' && b === '신호등 범례');
  const overlaps = [], covers = [];
  const names = Object.keys(fixed);
  for (const a of watch) for (const b of names) if (a !== b && !allowed(a, b) && (watch.indexOf(b) < 0 || watch.indexOf(b) > watch.indexOf(a)) && hit(fixed[a], fixed[b])) overlaps.push(a + ' ↔ ' + b);
  if (hit(pops['규제 팝오버'], pops['내 조건 팝오버'])) overlaps.push('규제 팝오버 ↔ 내 조건 팝오버');
  for (const p of Object.keys(pops)) for (const a of watch) if (hit(pops[p], fixed[a])) covers.push(p + ' 아래 ' + a);
  return { overlaps, covers };
})()`;

/** P38 글자 예산 보고서(영역별 전 → 후) */
export function textBudgetMarkdown(rows: readonly (AreaMeasure & { state: string })[], before: readonly (AreaMeasure & { state: string })[]): string {
  const probs = budgetProblems(rows);
  const beforeOf = (area: string) => {
    const b = before.filter((x) => x.area === area);
    return b.length ? Math.max(...b.map((x) => netChars(x))) : null;
  };
  return [
    '# P38 글자 예산(기본 상태)',
    '',
    '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p38`)가 대시보드 1280px·설정 4화면에서 기본 상태(펼치지 않음)로 잰다.',
    '글자 수 = 공백 제외, 데이터 이름(단지·사업·동) 뺀 값. 예산은 src/config/textBudget.ts(DECISIONS D49). "전"은 P37 구조 빌드(VITE_LEGACY_HOME=1)에서 같은 도구로 잰 값(같은 영역의 가장 큰 값).',
    '',
    '| 상태 | 영역 | 전 | 후 | 이름 글자 | 항목 수 | 제목 최대 | 요약 최대 |',
    '|---|---|---:|---:|---:|---:|---:|---:|',
    ...rows.map((r) => {
      const b = beforeOf(r.area);
      return `| ${r.state} | ${r.area} | ${b ?? '—'} | ${netChars(r)} | ${r.nameChars} | ${r.items} | ${Math.max(0, ...r.titles.map((t) => t.chars))} | ${Math.max(0, ...r.summaries.map((t) => t.chars))} |`;
    }),
    '',
    probs.length ? `## 넘은 곳 ${probs.length}건\n\n${probs.map((p) => `- ${p.area} ${p.kind}: ${p.detail}`).join('\n')}` : '넘은 곳 없음.',
    '',
  ].join('\n');
}

/** P38 캡처·겹침 보고서 */
export function dashMarkdown(rows: readonly P38ShotRow[]): string {
  return [
    '# P38 지도 대시보드·설정 캡처',
    '',
    '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p38`)가 찍는다. 캡처는 docs/screens/review/p38-*.png(git에 넣지 않음).',
    '겹침: 늘 떠 있는 요소(지도 버튼 묶음·첫 방문 카드·계획 보기 고지 ↔ 패널·인스펙터·서로)가 겹치면 실패. 팝오버가 잠시 덮는 것은 정보로만 적는다(닫으면 사라짐).',
    '',
    '| 캡처 | 내용 | 가로 넘침 | 겹침 | 팝오버가 덮음 |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} | ${r.overlaps.join('; ') || '없음'} | ${r.covers.join('; ') || '—'} |`),
    '',
  ].join('\n');
}

/**
 * P38 A-4 브라우저 식: 가상 사업 전체 범위를 보이는 지도(좌측 패널·범례 오른쪽, 인스펙터 왼쪽) 안에 여백을 두고 맞춘 뒤 지금 기울기·방위를 그대로 적용.
 * cameraForBounds가 기울기·방위를 넣어 줌·중심을 정한다(fitBounds는 기울기를 0으로 되돌림). 3D는 건물 최소 줌 14.5 아래로 내려가지 않게.
 */
export function fitFixtureExpr(b: [[number, number], [number, number]]): string {
  return `(() => {
    const m = window.__propediaMap; if (!m) return false;
    const mp = m.getCanvas().getBoundingClientRect();
    const lp = document.querySelector('[data-testid="left-panel"]')?.getBoundingClientRect();
    const lg = document.querySelector('[data-testid="fit-legend"]')?.getBoundingClientRect();
    const rp = document.querySelector('[data-testid="right-panel"]')?.getBoundingClientRect();
    const left = Math.max(40, Math.max(lp ? lp.right : 0, lg ? lg.right : 0) - mp.left + 24);
    const right = Math.max(40, rp ? mp.right - rp.left + 24 : 40);
    const padding = { left, right, top: 140, bottom: 110 };
    const pitch = m.getPitch(), bearing = m.getBearing();
    const cam = m.cameraForBounds(${JSON.stringify(b)}, { padding, bearing, pitch });
    if (!cam) return false;
    const zoom = pitch > 1 ? Math.max(14.5, cam.zoom) : cam.zoom;
    m.jumpTo({ center: cam.center, zoom, pitch, bearing });
    return true;
  })()`;
}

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
  const external = capture.baseUrl ?? (devUrl || null) ?? (mode === 'p42map' ? (process.env.REVIEW_ORIGIN ?? '').replace(/\/+$/, '') || null : null);
  if (mode === 'p42map' && !external) throw new Error('REVIEW_ONLY=p42map은 REVIEW_ORIGIN(배경 지도가 있는 서버 주소)이 필요해요');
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
    /** P35 A-2 지도 준비 표시가 기대값과 같을 때까지(최대 30초). 아니면 오류 → 그 화면은 실패로 적힌다 */
    const waitMapReady = async (want: MapReadyWant): Promise<void> => {
      const expr = mapReadyExpr(want);
      const t0 = Date.now();
      while (Date.now() - t0 < MAP_READY_TIMEOUT_MS) {
        if (await evalJs<boolean>(expr)) return;
        await sleep(250);
      }
      const now = await evalJs<Record<string, string | number | boolean | null>>(
        `(() => { const m = document.querySelector('[data-testid="map"]'); const g = window.__propediaMap;
          const cam = g ? { pitch: Math.round(g.getPitch()), zoom: Math.round(g.getZoom() * 100) / 100, bld: !!g.getSource('bld'), toggle: document.querySelector('[data-testid="view-3d"]')?.getAttribute('aria-pressed') ?? null } : {};
          return m ? { ...Object.fromEntries(${JSON.stringify(Object.values(READY_ATTR))}.map((k) => [k, m.getAttribute(k)])), ...cam } : {}; })()`,
      );
      throw new Error(`지도 준비 표시가 기대값과 달라요(기대 ${JSON.stringify(want)}, 지금 ${JSON.stringify(now)})`);
    };

    // P28: REVIEW_ONLY=p28이면 기존 83장은 건너뛰고 글자 배율·패널 검사만
    // P28.2: REVIEW_ONLY=tabs이면 지도 좌측 탭 줄 검사만
    // P29: REVIEW_ONLY=p29이면 쉬운 설명 창 캡처·위치 검사만
    // P30: REVIEW_ONLY=p30이면 지도 규제 칩 줄·인스펙터 규제 화면 캡처·검사만
    // P31: REVIEW_ONLY=p31이면 지도 위 줄 높이·배경 지도 버튼 겹침·칩 바 캡처만
    // P32: REVIEW_ONLY=p32이면 신호등 핀·묶음·범례·판정 기준 창·인스펙터·S12·S14 캡처만
    // P33: REVIEW_ONLY=p33이면 지도 표시 범례·구역·용도지역·생활 인프라·버스 노선 캡처만
    // P34: REVIEW_ONLY=p34이면 색 기준 '건물 나이' 지도·줌 16 나이 배지·인스펙터 건물 나이·900 범례 캡처만
    const onlyP28 = mode !== 'all';
    const runs = (...ms: string[]) => mode === 'all' || ms.includes(mode);
    const shots = onlyP28 ? [] : shotList();
    const layout: (Shot & LayoutCheck)[] = [];
    let lastPreset: PresetId | null = null;
    for (const [n, shot] of shots.entries()) {
      if (!(await step(shot.file, async () => {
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
      }))) lastPreset = null;
    }
    if (!onlyP28) {
      writeIndex(shots);
      writeLayout(layout);
      tally.add('LAYOUT.md', layout.length, layout.filter((r) => r.overflow || r.offenders.length).length);
    }

    // P28: 시나리오 1, 화면마다 폭 × 패널 상태로 들어가 글자 배율 3단계를 --font-scale로 바꿔 가며 검사
    const p28: P28Row[] = [];
    const base = presetById('baseline').build();
    const fav = base.favorites.find((x) => x.kind === 'complex');
    const s13Query = fav ? `?bjd=${fav.bjd_code}&sel=${encodeURIComponent(`cx:${fav.id}`)}` : '';
    await s('Page.navigate', { url: `${origin}/sources` });
    await sleep(600);
    let k = 0;
    // P38 J-2: 대시보드 모드는 지도 대시보드(`/`) + 설정 4화면 + 그대로 둔 S14~S17. P37 구조(VITE_LEGACY_HOME=1)는 S01~S17
    const targets = p28Targets(DASHBOARD, s13Query);
    const total = targets.reduce((n, t) => n + (t.map ? 4 : 3), 0) * P28_WIDTHS.length;
    for (const screen of runs('p28') ? targets : []) {
      const panels: P28Panel[] = screen.map ? ['default', 'narrow', 'wide', 'inspector_collapsed'] : ['default', 'narrow', 'wide'];
      for (const width of P28_WIDTHS) {
        for (const panel of panels) {
          await step(`P28 ${screen.id} ${width} ${panel}`, async () => {
            k++;
            const tA = Date.now();
            await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
            await evalJs(
              `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(p28Prefs(panel)))}); true`,
            );
            await s('Page.navigate', { url: `${origin}${screen.path}` });
            const tB = Date.now();
            const sel = screen.map ? MAP_READY_SEL : undefined;
            const ready = `document.readyState === 'complete' && document.body.innerText.length > 80 && !/불러오는 중|화면을 불러오는 중이에요/.test(document.body.innerText)${sel ? ` && !!document.querySelector('${sel}')` : ''}`;
            const t1 = Date.now();
            while (!(await evalJs<boolean>(ready)) && Date.now() - t1 < 25_000) await sleep(250);
            const tC = Date.now();
            await sleep(screen.map ? 1200 : 400);
            for (const scale of P28_SCALES) {
              await evalJs(`document.documentElement.style.setProperty('--font-scale', '${scale}'); true`);
              await sleep(screen.map ? 500 : 250);
              const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
              const t = screen.map ? await evalJs<{ wrapped: string[]; count: number; scroll: boolean; legacyWrapped: string[] }>(TAB_PROBE) : { wrapped: [], count: 0, scroll: false, legacyWrapped: [] };
              p28.push({ screen: screen.id, width, scale, panel, overflow: r.overflow, offenders: r.offenders, wrappedTabs: t.wrapped, tabCount: t.count, tabScroll: t.scroll, legacyWrapped: t.legacyWrapped });
              const shot = screen.map ? P28_SHOTS.find((x) => x.width === width && x.scale === scale && x.panel === panel) : undefined;
              if (shot) {
                const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
                fs.writeFileSync(path.join(OUT, p28ShotFile(shot)), Buffer.from(data, 'base64'));
              }
            }
            const last = p28.slice(-3);
            const bad = last.filter((x) => x.overflow || x.offenders.length || x.wrappedTabs.length).length;
            // P38 A-1 한 조합 안 단계별 시간(페이지 열기 / 준비 기다림 / 검사·캡처) → screens-timing.json phases
            phaseByLabel.set(`P28 ${screen.id} ${width} ${panel}`, { open: tB - tA, wait: tC - tB, check: Date.now() - tC });
            console.log(`[P28 ${k}/${total}] ${screen.id} ${width} ${panel}${bad ? ` — 문제 ${bad}건` : ''}`);
          });
        }
      }
    }
    fs.mkdirSync(path.join(ROOT, 'docs', 'review'), { recursive: true });
    if (runs('p28')) {
      writeReport(path.join(ROOT, 'docs', 'review', 'LAYOUT_P28.md'), p28Markdown(p28), mode);
      const p28Bad = p28.filter((r) => r.overflow || r.offenders.length || r.wrappedTabs.length);
      tally.add('LAYOUT_P28.md', p28.length, p28Bad.length);
      if (p28Bad.length) {
        process.exitCode = 1;
        console.error(`P28 검사 실패 ${p28Bad.length}건(docs/review/LAYOUT_P28.md)`);
      } else console.log(`P28 검사 ${p28.length}건 통과(가로 넘침 0, 지도 탭 한 줄)`);
    }

    // P28.2: 지도 좌측 패널 탭 줄(창 1440, 패널 폭 × 글자 배율)
    const tabRows: TabFitRow[] = [];
    const s13 = SCREENS.find((x) => x.id === 'S13')!;
    for (const panel of runs('p28', 'tabs') ? TAB_PANEL_WIDTHS : []) {
      for (const scale of P28_SCALES) {
        await step(`탭 ${panel}×${scale}`, async () => {
          await s('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
          await evalJs(
            `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, widths: { mapLeft: panel } }))}); true`,
          );
          await s('Page.navigate', { url: `${origin}${s13.path}${s13Query}` });
          // P38: 대시보드에는 '이 동' 패널이 없어 지도 준비 표시로 기다린다(옛 기준은 25초 시간 제한까지 기다렸다)
          const ready = `document.readyState === 'complete' && !!document.querySelector('${DASHBOARD ? MAP_READY_SEL : '[data-testid="dong-summary-panel"]'}') && !!document.querySelector('[data-testid="left-tablist"]')`;
          const t1 = Date.now();
          while (!(await evalJs<boolean>(ready)) && Date.now() - t1 < 25_000) await sleep(250);
          await sleep(2000);
          const f = await evalJs<TabFit | null>(TAB_FIT_PROBE);
          if (!f) throw new Error(`탭 줄을 찾지 못했어요(패널 ${panel}, 배율 ${scale})`);
          const t = await evalJs<{ wrapped: string[] }>(TAB_PROBE);
          const row: TabFitRow = { ...f, width: 1440, scale, panel, problems: tabFitProblems(panel, scale, f, t.wrapped) };
          tabRows.push(row);
          for (const shot of TAB_SHOTS.filter((x) => x.panel === panel && x.scale === scale)) {
            await evalJs(`(() => { const l = document.querySelector('[data-testid="left-tablist"]'); l.scrollLeft = ${shot.end ? 'l.scrollWidth' : '0'}; return true; })()`);
            await sleep(300);
            const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
            fs.writeFileSync(path.join(OUT, tabShotFile(panel, scale, shot.end)), Buffer.from(data, 'base64'));
          }
          console.log(`[탭 ${tabRows.length}/9] 패널 ${panel} × ${scale}: 내용 ${f.content}/${f.clientWidth}${row.problems.length ? ` — ${row.problems.join('; ')}` : ''}`);
        });
      }
    }
    if (runs('p28', 'tabs')) {
      // TABS_OUT(다른 이름으로 남기기)는 같은 주인(TABS_P28_2.md)의 권한을 따른다
      if (writeReport(path.join(ROOT, 'docs', 'review', 'TABS_P28_2.md'), '', mode, () => undefined))
        fs.writeFileSync(path.join(ROOT, 'docs', 'review', process.env.TABS_OUT || 'TABS_P28_2.md'), tabFitMarkdown(tabRows), 'utf8');
      const tabBad = tabRows.filter((r) => r.problems.length);
      tally.add('TABS_P28_2.md', tabRows.length, tabBad.length);
      if (tabBad.length) {
        process.exitCode = 1;
        console.error(`P28.2 탭 검사 실패 ${tabBad.length}건(docs/review/TABS_P28_2.md)`);
      } else console.log(`P28.2 탭 검사 ${tabRows.length}건 통과`);
    }

    // P29: 쉬운 설명 창을 연 상태(지도·S01·S06, 아주 크게·좁은 패널 포함) — 창이 화면 안에 다 들어오는지 + 캡처, 용어 사전 화면 캡처
    if (runs('p29')) {
      const termRows: TermShotRow[] = [];
      for (const shot of P29_TERM_SHOTS) {
        await step(`P29 ${termShotFile(shot)}`, async () => {
          const screen = SCREENS.find((x) => x.id === shot.screen)!;
          await s('Emulation.setDeviceMetricsOverride', { width: shot.width, height: 900, deviceScaleFactor: 1, mobile: false });
          await evalJs(
            `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ ...p28Prefs(shot.panel), fontScale: shot.scale }))}); true`,
          );
          // P38 대시보드: S01은 지도로 보내지므로 같은 입력 화면 묶음인 설정 > 조달(S02)에서, S13은 접힌 섹션을 하나 펼친 뒤 연다(용어는 펼쳐야 보임)
          const url = DASHBOARD && screen.id === 'S01' ? '/settings/funding?step=S02' : `${screen.path}${screen.id === 'S13' ? s13Query : ''}`;
          await s('Page.navigate', { url: `${origin}${url}` });
          const sel = screen.id === 'S13' ? '[data-testid="app-card-body"]' : 'main [data-term]';
          const ready = `document.readyState === 'complete' && !/불러오는 중|화면을 불러오는 중이에요/.test(document.body.innerText) && !!document.querySelector('${sel}')`;
          const t1 = Date.now();
          while (!(await evalJs<boolean>(ready)) && Date.now() - t1 < 25_000) await sleep(250);
          await sleep(screen.id === 'S13' ? 2000 : 600);
          if (DASHBOARD && screen.id === 'S13') {
            // P44R: 시나리오 1의 선택 단지는 관심 단지라 P43부터 흐름 카드 ①이고, '추정 시세'는 접힌 "더 보기"(flow-more) 안에 있다.
            // 예전에는 dash-sec-price-head만 눌러 아무것도 펼치지 못해 ? 버튼이 0개였다(TERM_P29 S13 "열지 못함"). 열린 것은 다시 누르지 않는다.
            await evalJs(TERM_S13_EXPAND);
            await sleep(500);
          }
          const r = await evalJs<TermShotRow['probe']>(TERM_DIALOG_PROBE);
          await sleep(800);
          const m = await evalJs<TermShotRow['probe']>(TERM_DIALOG_MEASURE);
          const row: TermShotRow = { ...shot, probe: m ?? (r ? { ...r, id: null } : null) };
          termRows.push(row);
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          fs.writeFileSync(path.join(OUT, termShotFile(shot)), Buffer.from(data, 'base64'));
          console.log(`[쉬운 설명 ${termRows.length}/${P29_TERM_SHOTS.length}] ${termShotFile(shot)} — ${termRowProblem(row) ?? '화면 안'}`);
        });
      }
      for (const g of P29_GLOSSARY_SHOTS) {
        await step(`용어 사전 ${g.file}`, async () => {
          await s('Emulation.setDeviceMetricsOverride', { width: g.width, height: 900, deviceScaleFactor: 1, mobile: false });
          await evalJs(`localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: g.scale }))}); true`);
          await s('Page.navigate', { url: `${origin}/glossary${g.hash}` });
          const t1 = Date.now();
          while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="glossary-entry"]')`)) && Date.now() - t1 < 25_000) await sleep(250);
          await sleep(600);
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          fs.writeFileSync(path.join(OUT, g.file), Buffer.from(data, 'base64'));
          console.log(`[용어 사전] ${g.file}`);
        });
      }
      writeReport(path.join(ROOT, 'docs', 'review', 'TERM_P29.md'), termMarkdown(termRows), mode);
      const termBad = termRows.filter((x) => termRowProblem(x));
      // 열지 못한 단계(step 예외)는 행이 없으니 계획한 수와 비교해 빠진 행도 실패로 센다
      tally.add('TERM_P29.md', P29_TERM_SHOTS.length, termBad.length + Math.max(0, P29_TERM_SHOTS.length - termRows.length), termBad.map((x) => `${x.screen} ${x.width} ${termRowProblem(x)}`));
      if (termBad.length) {
        process.exitCode = 1;
        console.error(`P29 쉬운 설명 창 검사 실패 ${termBad.length}건(docs/review/TERM_P29.md)`);
      } else console.log(`P29 쉬운 설명 창 ${termRows.length}건 통과(창이 화면 안)`);
    }

    // P30: 지도 위 규제 칩 줄(1280 보통·900 아주 크게) — 한 줄·패널과 겹치지 않음·가로 넘침 없음 + 칩을 눌러 인스펙터 규제 화면 3장
    // P38: 대시보드에서는 규제 칩이 상단 바 짧은 칩으로 옮겨 지도 위 줄이 없다 — P38 절(상단 칩·팝오버·인스펙터 규제 화면)이 대신 본다
    if (runs('p30') && DASHBOARD) console.log('P30 지도 위 규제 칩 줄: 대시보드에는 없음(상단 바로 옮김) — P38 절에서 검사');
    if (runs('p30') && !DASHBOARD) {
      const regRows: RegShotRow[] = [];
      for (const shot of P30_REG_SHOTS) {
        await step(`P30 ${regShotFile(shot)}`, async () => {
          await s('Emulation.setDeviceMetricsOverride', { width: shot.width, height: 900, deviceScaleFactor: 1, mobile: false });
          await evalJs(
            `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: shot.scale }))}); true`,
          );
          await s('Page.navigate', { url: `${origin}/analyze/map${s13Query}` });
          const t1 = Date.now();
          while (
            !(await evalJs<boolean>(`document.querySelectorAll('[data-testid="regulation-chip"]').length === 3 && !!document.querySelector('[data-testid="app-card-body"]')`)) &&
            Date.now() - t1 < 25_000
          )
            await sleep(250);
          await sleep(2000);
          if (shot.open) {
            await evalJs(`document.querySelector('[data-testid="regulation-chip"][data-regulation="${shot.open}"]').click(); true`);
            const t2 = Date.now();
            while (!(await evalJs<boolean>(`document.querySelector('[data-testid="regulation-info"]')?.getAttribute('data-regulation') === '${shot.open}'`)) && Date.now() - t2 < 10_000)
              await sleep(200);
            await sleep(800);
          }
          const probe = await evalJs<RegShotRow['probe']>(REG_CHIPS_PROBE);
          const row: RegShotRow = { ...shot, probe };
          regRows.push(row);
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          fs.writeFileSync(path.join(OUT, regShotFile(shot)), Buffer.from(data, 'base64'));
          console.log(`[규제 ${regRows.length}/${P30_REG_SHOTS.length}] ${regShotFile(shot)} — ${regRowProblems(row).join('; ') || '문제 없음'}`);
        });
      }
      writeReport(path.join(ROOT, 'docs', 'review', 'REG_P30.md'), regMarkdown(regRows), mode);
      const regBad = regRows.filter((x) => regRowProblems(x).length);
      tally.add('REG_P30.md', regRows.length, regBad.length);
      if (regBad.length) {
        process.exitCode = 1;
        console.error(`P30 규제 칩·인스펙터 검사 실패 ${regBad.length}건(docs/review/REG_P30.md)`);
      } else console.log(`P30 규제 칩·인스펙터 ${regRows.length}건 통과`);
    }

    // P32: 신호등 캡처(핀·범례·묶음·필터·판정 기준 창·인스펙터 색마다·S12·S14·900×1.25)
    if (runs('p32')) {
      const shot = async (file: string) => {
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        console.log(`[P32] ${file}`);
      };
      const open = async (preset: PresetId, url: string, width: number, scale: number, want: string, extraWait = 2200) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(preset))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale }))}); true`,
        );
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${want}')`)) && Date.now() - t1 < 30_000) await sleep(250);
        await sleep(extraWait);
      };
      const ex = p32Examples();
      const legend = '[data-testid="fit-legend"]';
      await step('P32 범례·필터·판정 기준', async () => {
        await open('baseline', `/analyze/map${s13Query}`, 1280, 1, legend);
        await shot('p32-map-legend-1280-x1.png');
        await evalJs(`document.querySelector('[data-testid="fit-legend-red"]')?.click(); true`);
        await sleep(1200);
        await shot('p32-legend-filter-red-1280.png');
        await evalJs(`document.querySelector('[data-testid="fit-legend-red"]')?.click(); document.querySelector('[data-testid="fit-criteria-open"]')?.click(); true`);
        await sleep(600);
        await shot('p32-criteria-dialog-1280.png');
      });
      await step('P32 묶음', async () => {
        await open('baseline', `/analyze/map?bjd=${ex.clusterBjd}&z=13`, 1280, 1, legend, 3000);
        await shot('p32-map-cluster-1280.png');
      });
      for (const st of ['green', 'blue', 'yellow', 'red', 'gray'] as const) {
        const e = ex.byStatus[st];
        if (!e) {
          console.log(`[P32] ${st} 예시 단지 없음(캡처 건너뜀)`);
          continue;
        }
        await step(`P32 인스펙터 ${st}`, async () => {
          // P38 대시보드: "왜 이 색이에요?"는 접힌 섹션 — 머리를 기다렸다가 펼친다
          await open(e.preset, `/analyze/map?bjd=${e.bjd}&sel=${encodeURIComponent(`cx:${e.id}`)}`, 1440, 1, DASHBOARD ? '[data-testid="dash-sec-fit-head"]' : '[data-testid="fit-why"]');
          if (DASHBOARD) {
            await evalJs(`document.querySelector('[data-testid="dash-sec-fit-head"]')?.click(); true`);
            await sleep(500);
          }
          await shot(`p32-inspector-${st}-1440.png`);
        });
      }
      // P38: 대시보드 모드에서는 S12(지역 목록)를 숨겨 대시보드로 보낸다(동별 집계는 P39) — S12 캡처는 P37 구조 빌드에서만
      if (!DASHBOARD) await step('P32 S12', async () => {
        await open('baseline', '/analyze/regions', 1280, 1, '[data-testid="dong-fit-counts"]', 900);
        await evalJs(`document.querySelector('[data-testid="region-row"] td[data-col="dong"] button')?.click(); true`);
        await sleep(900);
        await evalJs(`document.querySelector('[data-testid="s12-fit-basis"]')?.scrollIntoView({ block: 'start' }); true`);
        await sleep(400);
        await shot('p32-s12-1280.png');
      });
      await step('P32 S14', async () => {
        await open('baseline', '/analyze/favorites', 1280, 1, '[data-testid="fav-fit"]', 900);
        await evalJs(`document.querySelector('[data-testid="fav-fit-why-fold"]')?.setAttribute('open', ''); true`);
        await sleep(400);
        await shot('p32-s14-1280.png');
      });
      await step('P32 900×1.25', async () => {
        await open('baseline', `/analyze/map${s13Query}`, 900, 1.25, legend);
        await shot('p32-map-900-x1.25.png');
      });
    }

    // P33: 지도 위 표시 범례·세 구역 그림·용도지역 색인·생활 인프라 무지개·버스 노선 선(1280 보통 + 900 아주 크게) — 가로 넘침 검사 + 캡처
    if (runs('p33')) {
      const rows: P33ShotRow[] = [];
      const go = async (url: string, width: number, scale: number, want: string, wait = 2200) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale }))}); true`,
        );
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${want}')`)) && Date.now() - t1 < 30_000) await sleep(250);
        await sleep(wait);
      };
      const click = async (sel: string, wait = 700) => {
        await evalJs(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        await sleep(wait);
        // P38 대시보드: 레이어 그룹이 접힌 채 시작하므로 레이어 탭을 열면 그룹을 모두 펼친 뒤 찍는다
        if (DASHBOARD && sel === '[data-testid="left-tab-layers"]') {
          await evalJs(`document.querySelectorAll('[data-testid^="layer-group-"][aria-expanded="false"] > div > button').forEach((b) => b.click()); true`);
          await sleep(500);
        }
      };
      const snap = async (file: string, note: string, want: string[]) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const found = await evalJs<boolean[]>(`[${want.map((w) => `!!document.querySelector('${w}')`).join(',')}]`);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        const row: P33ShotRow = { file, note, overflow: r.overflow, offenders: r.offenders.map((o) => JSON.stringify(o)), missing: want.filter((_, i) => !found[i]) };
        rows.push(row);
        console.log(`[P33] ${file} — ${p33RowProblems(row).join('; ') || '문제 없음'}`);
      };
      const mapUrl = `/analyze/map${s13Query}`;
      // 단지를 고르지 않은 지도(인스펙터 닫힘 — 지도·하단 시트의 탭이 보이게)
      const dongUrl = `/analyze/map${fav ? `?bjd=${fav.bjd_code}` : ''}`;
      await step('P33 세 구역 그림(레이어 패널)', async () => {
        await go(mapUrl, 1280, 1, '[data-testid="left-tab-layers"]');
        await click('[data-testid="left-tab-layers"]');
        await evalJs(`document.querySelector('[data-testid="layer-row-ref-seoulplan"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(500);
        await snap('p33-overlap-zones-1280.png', '참고 레이어(H-06 꺼짐)·지구단위(WMS 준비 중)라 지도에 겹친 곳을 그릴 수 없어 레이어 패널의 세 구역 그림(지도와 같은 상수)을 찍음', [
          '[data-swatch="zone-urbanProject"]',
          '[data-swatch="zone-deemedZone"]',
          '[data-swatch="zone-districtUnit"]',
        ]);
      });
      await step('P33 지도 위 표시 범례 펼침', async () => {
        await go(mapUrl, 1280, 1, '[data-testid="map-marks-toggle"]');
        await click('[data-testid="map-marks-toggle"]');
        await snap('p33-legend-open-1280.png', '신호등 범례 아래 지도 위 표시(고시 연결 선 3종 + 설명)', ['[data-testid="map-marks-links"]', '[data-testid="fit-legend-scope"]']);
      });
      await step('P33 용도지역 색인', async () => {
        await go(mapUrl, 1280, 1, '[data-testid="left-tab-layers"]');
        await click('[data-testid="left-tab-layers"]');
        await click('[data-testid="zoning-legend-toggle"]');
        await evalJs(`document.querySelector('[data-testid="zoning-legend"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(500);
        await snap('p33-zoning-legend-1280.png', '용도지역 행 아래 색인(지도 그림은 준비 중이라 "색인 보기"로 엶)', ['[data-testid="zoning-legend"]']);
      });
      await step('P33 생활 인프라 무지개', async () => {
        await go(`${dongUrl}${fav ? '&' : '?'}z=16`, 1280, 1, '[data-testid="left-tab-layers"]');
        await click('[data-testid="fit-legend-toggle"]');
        await click('[data-testid="left-tab-layers"]');
        await click('[data-testid="layer-toggle-pois"]', 1500);
        await evalJs(`document.querySelector('[data-testid="school-level-rows"]')?.scrollIntoView({ block: 'start' }); true`);
        await sleep(800);
        await snap('p33-infra-1280.png', '목록(초·중·고 세 줄 + 무지개 칩) + 지도 아이콘(둥근 사각)', ['[data-testid="school-level-rows"]', '[data-chip="cafe"]']);
      });
      await step('P33 버스 노선 1개', async () => {
        await go('/analyze/map?bjd=1168010100&sel=bus:22167&z=14', 1280, 1, '[data-testid="route-chip-button"]', 1500);
        await click('[data-testid="route-chip-button"][data-route="100100025"]', 1500);
        await click('[data-testid="left-collapse"]');
        await click('[data-testid="map-marks-toggle"]');
        await snap('p33-bus-route-1280.png', '146번(강남역9번출구 정류장에서 고름): 정류장 순서대로 직선 + 화살표 + 회차, 범례 "실제 도로와 다를 수 있어요"', [
          '[data-testid="route-chip"]',
          '[data-testid="map-marks-bus-straight"]',
        ]);
      });
      await step('P33 900×1.25 범례·색인', async () => {
        await go(mapUrl, 900, 1.25, '[data-testid="map-marks-toggle"]');
        await click('[data-testid="map-marks-toggle"]');
        await snap('p33-legend-900-x1.25.png', '900px·아주 크게: 지도 위 표시 범례 펼침(보이는 지도 높이 안에서 스크롤)', ['[data-testid="map-marks-list"]']);
        // 900px는 하단 시트: 시트 '레이어' 탭 → 절반 높이로 펼침
        // P38 대시보드: 900px 창이면 지도 영역이 900px(mid)라 하단 시트 대신 좌측 패널 '레이어' 탭
        if (DASHBOARD) {
          await go(dongUrl, 900, 1.25, '[data-testid="left-tab-layers"]');
          await click('[data-testid="left-tab-layers"]');
        } else {
          await go(dongUrl, 900, 1.25, '[data-testid="sheet-tab-layers"]');
          await click('[data-testid="sheet-tab-layers"]');
          await click('[data-testid="sheet-snap-full"]');
        }
        await click('[data-testid="zoning-legend-toggle"]');
        await evalJs(`document.querySelector('[data-testid="zoning-legend"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(500);
        await snap('p33-zoning-legend-900-x1.25.png', '900px·아주 크게: 용도지역 색인', ['[data-testid="zoning-legend"]']);
      });
      writeReport(path.join(ROOT, 'docs', 'review', 'MAP_P33.md'), p33Markdown(rows), mode);
      const bad = rows.filter((r) => p33RowProblems(r).length);
      tally.add('MAP_P33.md', rows.length, bad.length);
      if (bad.length) {
        process.exitCode = 1;
        console.error(`P33 지도 표시 캡처 검사 실패 ${bad.length}건(docs/review/MAP_P33.md)`);
      } else console.log(`P33 지도 표시 캡처 ${rows.length}건 통과(가로 넘침 0)`);
    }

    // P34: 색 기준 '건물 나이'(핀·묶음·범례), 줌 16 나이 배지, 인스펙터 건물 나이(동마다 날짜가 다른 단지), 900×1.25 범례 — 가로 넘침 검사 + 캡처
    if (runs('p34')) {
      const rows: P33ShotRow[] = [];
      const go = async (url: string, width: number, scale: number, want: string, colorMode: 'fit' | 'age', wait = 2500) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: colorMode }))}); true`,
        );
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${want}')`)) && Date.now() - t1 < 30_000) await sleep(250);
        await sleep(wait);
      };
      const click = async (sel: string, wait = 700) => {
        await evalJs(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        await sleep(wait);
        // P38 대시보드: 레이어 그룹이 접힌 채 시작하므로 레이어 탭을 열면 그룹을 모두 펼친 뒤 찍는다
        if (DASHBOARD && sel === '[data-testid="left-tab-layers"]') {
          await evalJs(`document.querySelectorAll('[data-testid^="layer-group-"][aria-expanded="false"] > div > button').forEach((b) => b.click()); true`);
          await sleep(500);
        }
      };
      const snap = async (file: string, note: string, want: string[]) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const found = await evalJs<boolean[]>(`[${want.map((w) => `!!document.querySelector('${w}')`).join(',')}]`);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        const row: P33ShotRow = { file, note, overflow: r.overflow, offenders: r.offenders.map((o) => JSON.stringify(o)), missing: want.filter((_, i) => !found[i]) };
        rows.push(row);
        console.log(`[P34] ${file} — ${p33RowProblems(row).join('; ') || '문제 없음'}`);
      };
      // 대치동(은마 근처): 오래된 단지가 많아 나이 색·배지가 고루 보인다
      const daechi = '/analyze/map?bjd=1168010600&c=127.06500,37.49800';
      await step('P34 색 기준 건물 나이 1280', async () => {
        await go(`${daechi}&z=14.5`, 1280, 1, '[data-testid="fit-legend"]', 'age');
        // P35 A-2: 색 기준이 지도에 실제로 들어갈 때까지 기다린다(직접 누르지 않음). 범례가 접혀 있으면 펼친다
        await waitMapReady({ colorMode: 'age' });
        if (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="age-legend-rebuild"]')`))) await click('[data-testid="fit-legend-toggle"]', 1000);
        await snap('p34-age-mode-1280.png', "색 기준 '건물 나이': 핀 색·아이콘(1·2·3·?)·범례 줄·개수, 연한 '확인 전' 배지", [
          '[data-testid="color-mode-age"][aria-pressed="true"]',
          '[data-testid="age-legend-rules"]',
          '[data-testid="fit-pin-icon"][data-mode="age"]',
        ]);
      });
      await step('P34 줌 16 나이 배지 1280', async () => {
        await go(`${daechi}&z=16`, 1280, 1, '[data-testid="fit-pin-icon"]', 'fit', 3500);
        await waitMapReady({ colorMode: 'fit' });
        // 핀이 패널 뒤에 가리지 않게 좌측 패널·범례를 접는다
        await click('[data-testid="left-collapse"]');
        // P63-1 결정 G: 배지는 기본 숨김 — 범례 "준공 연차 모두 보기"를 켜고 본다(P34 모양)
        await click('[data-testid="age-badge-switch"]', 800);
        await click('[data-testid="fit-legend-toggle"]', 1500);
        await snap('p34-age-badges-z16-1280.png', "\"준공 연차 모두 보기\"를 켜면 줌 16 이상 핀 옆 '30년+'·'15년+' 배지(겹치면 숨김)", ['[data-testid="age-badge"]']);
      });
      await step('P34 인스펙터 건물 나이 1440', async () => {
        await go('/analyze/map?bjd=1168011000&sel=cx:kapt:A13511201', 1440, 1, DASHBOARD ? '[data-testid="dash-sec-building-head"]' : '[data-testid="age-card"]', 'age', 3000);
        // P38 대시보드: 건물 나이 카드는 '건물·높이' 접힌 섹션 안
        if (DASHBOARD) await click('[data-testid="dash-sec-building-head"]', 600);
        await click('[data-testid="age-card-dongs"] summary', 500);
        await evalJs(`document.querySelector('[data-testid="age-card"]')?.scrollIntoView({ block: 'start' }); true`);
        await sleep(500);
        await snap('p34-inspector-age-range-1440.png', '압구정현대8차: 대표 사용승인일·동마다 다른 날짜 범위·나이 문장(확인 전)·출처·동별 높이·층수(펼침)', [
          '[data-testid="age-card-range"]',
          '[data-testid="age-card-source"]',
          '[data-testid="age-card-dongs"][open]',
        ]);
      });
      await step('P34 900×1.25 범례', async () => {
        await go(`${daechi}&z=14.5`, 900, 1.25, '[data-testid="fit-legend"]', 'age');
        await waitMapReady({ colorMode: 'age' });
        if (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="age-legend-rebuild"]')`))) await click('[data-testid="fit-legend-toggle"]');
        await snap('p34-legend-age-900-x1.25.png', '900px·아주 크게: 색 기준 전환 + 건물 나이 범례(보이는 지도 높이 안에서 스크롤)', ['[data-testid="color-mode"]', '[data-testid="age-legend-rebuild"]']);
      });
      writeReport(path.join(ROOT, 'docs', 'review', 'AGE_P34.md'), p33Markdown(rows).replace('# P33 지도 표시 캡처(범례·구역·용도지역·생활 인프라·버스 노선)', '# P34 건물 나이 캡처(색 기준·배지·인스펙터·범례)').replaceAll('REVIEW_ONLY=p33', 'REVIEW_ONLY=p34').replaceAll('p33-*.png', 'p34-*.png'), mode);
      const bad = rows.filter((r) => p33RowProblems(r).length);
      tally.add('AGE_P34.md', rows.length, bad.length);
      if (bad.length) {
        process.exitCode = 1;
        console.error(`P34 건물 나이 캡처 검사 실패 ${bad.length}건(docs/review/AGE_P34.md)`);
      } else console.log(`P34 건물 나이 캡처 ${rows.length}건 통과(가로 넘침 0)`);
    }

    // P31: S13 지도 위 줄(조건 칩 바·동 칩·규제 칩) 높이 표(3폭 × 글자 3단계) + 배경 지도 버튼과 인스펙터·접기 버튼 겹침(열림·접힘) + 캡처
    // P35: 2D↔3D·3D 건물(조건 비교·건물 나이)·고른 단지·건물 카드(floors·none)·900×1.25 범례·회전+북쪽 버튼·자료 없는 빌드 모양 + 동 3곳 성능
    if (runs('p35')) {
      const rows: P33ShotRow[] = [];
      const perf: P35PerfRow[] = [];
      const go = async (url: string, width: number, scale: number, prefs: Record<string, unknown>, want: MapReadyWant) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900 + PRO_BANNER_EXTRA_PX, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, ...prefs }))}); true`,
        );
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="map"]')`)) && Date.now() - t1 < 30_000) await sleep(250);
        await waitMapReady(want);
        await sleep(600);
      };
      const snap = async (file: string, note: string, want: string[], absent: string[] = []) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const found = await evalJs<boolean[]>(`[${[...want, ...absent].map((w) => `!!document.querySelector('${w}')`).join(',')}]`);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        const row: P33ShotRow = {
          file,
          note,
          overflow: r.overflow,
          offenders: r.offenders.map((o) => JSON.stringify(o)),
          missing: [...want.filter((_, i) => !found[i]), ...absent.filter((_, i) => found[want.length + i]).map((a) => `있으면 안 됨: ${a}`)],
        };
        rows.push(row);
        console.log(`[P35] ${file} — ${p33RowProblems(row).join('; ') || '문제 없음'}`);
      };
      const clickAt = async (x: number, y: number) => {
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'] as const)
          await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
        await sleep(800);
      };
      const DAECHI = '1168010600';
      const eunma = 'kapt:A13583507';
      const base = `/analyze/map?bjd=${DAECHI}&c=127.06509,37.49705&z=16.3&debug=1`;
      await step('P35 2D 1280', async () => {
        await go(base, 1280, 1, { mapView: '2d', mapColorMode: 'fit' }, { colorMode: 'fit', view: '2d' });
        await snap('p35-2d-1280.png', '2D(기본): 오른쪽 위 [2D | 3D] 버튼(2D 눌림)', ['[data-testid="view-2d"][aria-pressed="true"]'], ['[data-testid="legend-3d"]']);
      });
      await step('P35 3D 조건 비교 1280', async () => {
        await go(`${base}&v=3d`, 1280, 1, { mapColorMode: 'fit' }, { colorMode: 'fit', view: '3d', building: DAECHI });
        await snap('p35-3d-fit-1280.png', '3D·조건 비교: 단지 건물 = 신호등 색, 일반 건물 밝은 회색, 옆 동 흐리게, 북쪽 버튼', [
          '[data-testid="view-3d"][aria-pressed="true"]',
          '[data-testid="north-up"]',
        ]);
      });
      await step('P35 3D 건물 나이 1280', async () => {
        await go(`${base}&v=3d`, 1280, 1, { mapColorMode: 'age' }, { colorMode: 'age', view: '3d', building: DAECHI });
        await snap('p35-3d-age-1280.png', '3D·건물 나이: 단지 건물 = 나이 3색 + 회색(핀과 같은 색)', ['[data-testid="view-3d"][aria-pressed="true"]']);
      });
      await step('P35 3D 고른 단지 1280', async () => {
        await go(`${base}&v=3d&sel=${encodeURIComponent(`cx:${eunma}`)}`, 1280, 1, { mapColorMode: 'fit' }, { colorMode: 'fit', view: '3d', building: DAECHI });
        await snap('p35-3d-selected-1280.png', '3D + 은마 선택: 바닥 굵은 테두리(선택 색) + 핀 + 인스펙터', ['[data-testid="right-panel"]', '[data-testid="view-3d"][aria-pressed="true"]']);
      });
      for (const basis of ['floors', 'none'] as const) {
        await step(`P35 건물 카드 ${basis} 1280`, async () => {
          await go(`${base}&v=3d`, 1280, 1, { mapColorMode: 'fit' }, { colorMode: 'fit', view: '3d', building: DAECHI });
          const pt = await evalJs<{ x: number; y: number } | null>(P35_BUILDING_TARGET(basis));
          if (!pt) throw new Error(`눌러 볼 ${basis} 건물을 화면에서 찾지 못했어요`);
          await clickAt(pt.x, pt.y);
          await snap(`p35-popup-${basis}-1280.png`, basis === 'floors' ? '층수로 추정한 높이(층고 규칙 "확인 전" 배지)' : '높이 자료 없음(바닥 면만)', [
            `[data-testid="building-popup"][data-basis="${basis}"]`,
            ...(basis === 'floors' ? ['[data-testid="building-popup"] [data-rule-mark="unverified"]'] : []),
          ]);
        });
      }
      await step('P35 900×1.25 3D 범례', async () => {
        await go(`${base}&v=3d`, 900, 1.25, { mapColorMode: 'fit' }, { colorMode: 'fit', view: '3d', building: DAECHI });
        if (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="legend-3d"]')`))) {
          await evalJs(`document.querySelector('[data-testid="fit-legend-toggle"]')?.click(); true`);
          await sleep(800);
        }
        await evalJs(`document.querySelector('[data-testid="legend-3d"]')?.scrollIntoView({ block: 'end' }); true`);
        await sleep(400);
        await snap('p35-legend-3d-900-x1.25.png', "900px·아주 크게: 범례 '3D 건물' 줄(일반·단지·높이 자료 없음 + 안내)", ['[data-testid="legend-3d"]', '[data-testid="legend-3d-note"]']);
      });
      await step('P35 회전 1440', async () => {
        await go(`${base}&v=3d`, 1440, 1, { mapColorMode: 'fit' }, { colorMode: 'fit', view: '3d', building: DAECHI });
        await evalJs(`window.__propediaMap?.easeTo({ bearing: 55, pitch: 65, duration: 0 }); true`);
        await sleep(300);
        await waitMapReady({ view: '3d', building: DAECHI });
        await snap('p35-rotated-1440.png', '3D 회전(방위 55°·기울기 65°) + "북쪽이 위로" 버튼', ['[data-testid="north-up"]']);
      });
      await step('P35 자료 없는 빌드 모양 1280', async () => {
        await s('Network.enable', {});
        await s('Network.setBlockedURLs', { urls: ['*buildings/manifest.json*'] });
        try {
          await go(base, 1280, 1, { mapView: '3d', mapColorMode: 'fit' }, { view: '2d' });
          await evalJs(`document.querySelector('[data-testid="left-tab-layers"]')?.click(); true`);
          await sleep(800);
          // P42h: 숨기지 않고 비활성 + "입체 건물 자료를 준비 중이에요."(getTilt3dState disabled-no-data)
          // P63-1 결정 F: 자료가 없어도 3D 버튼은 켜짐(건물 없이)
          await snap('p35-no-data-1280.png', '목록 파일 없음(배포 빌드 모양): 3D 버튼은 켜짐 + 레이어 패널 "3D 건물 자료 준비 중"', ['[data-testid="buildings-3d-preparing"]', '[data-testid="view-3d"]:not([aria-disabled])']);
        } finally {
          await s('Network.setBlockedURLs', { urls: [] });
        }
      });
      // F-1 성능: 동 3곳(가장 큰 역삼동, 자곡동, 압구정동) — 2D에서 3D 버튼 클릭 → 첫 idle
      for (const [bjd, name] of [['1168010100', '역삼동'], ['1168011200', '자곡동'], ['1168011000', '압구정동']] as const) {
        await step(`P35 성능 ${name}`, async () => {
          await go(`/analyze/map?bjd=${bjd}`, 1280, 1, { mapView: '2d', mapColorMode: 'fit' }, { view: '2d' });
          const before = await evalJs<number>(`performance.getEntriesByType('resource').filter((e) => e.name.includes('/data/gangnam/buildings/') && e.name.endsWith('.geojson')).length`);
          await evalJs(`document.querySelector('[data-testid="view-3d"]')?.click(); true`);
          const t1 = Date.now();
          let r: P35PerfRow['result'] = null;
          while (Date.now() - t1 < 30_000 && !(r = await evalJs<P35PerfRow['result']>(`window.__propedia3d ?? null`))) await sleep(250);
          if (!r) throw new Error('3D 첫 그림 시간을 받지 못했어요');
          const transfer = await evalJs<number>(
            `Math.round(performance.getEntriesByType('resource').filter((e) => e.name.includes('/data/gangnam/buildings/') && e.name.endsWith('.geojson')).reduce((s, e) => s + (e.encodedBodySize || e.transferSize || 0), 0) / 100) / 10`,
          );
          perf.push({ bjd, name, before2dRequests: before, transferKb: transfer, result: r, slow: await evalJs<string | null>(`document.querySelector('[data-testid="slow-3d"]')?.dataset.kind ?? null`) });
          console.log(`[P35 성능] ${name}: 클릭 → 첫 idle ${r.ms}ms · 동 ${r.dongs.length}곳 · gzip ${r.kb.toFixed(1)}KB · 그린 건물 ${r.drawn}`);
        });
      }
      writeReport(path.join(ROOT, 'docs', 'review', 'VIEW3D_P35.md'), p35Markdown(rows, perf), mode);
      const bad = rows.filter((r) => p33RowProblems(r).length);
      tally.add('VIEW3D_P35.md', rows.length + 3, bad.length + Math.max(0, 3 - perf.length));
      if (bad.length || perf.length < 3) {
        process.exitCode = 1;
        console.error(`P35 3D 캡처 검사 실패 ${bad.length}건, 성능 ${perf.length}/3(docs/review/VIEW3D_P35.md)`);
      } else console.log(`P35 3D 캡처 ${rows.length}건 통과(가로 넘침 0), 성능 3곳`);
    }

    // P37: 미래 건물(가상 예시 모드 — build:review는 VITE_FUTURE_FIXTURE=1): 보기 시점·사업 카드·'미래 모습' 섹션·1km 안·범례·자료 0건 모양·3D 첫 그림(지금/계획)
    if (runs('p37')) {
      const rows: P33ShotRow[] = [];
      const perf: P37PerfRow[] = [];
      let drawn: P37Drawn | null = null;
      const go = async (url: string, width: number, scale: number, want: MapReadyWant, opts: { real?: boolean; prefs?: Record<string, unknown>; ready?: string; legend?: boolean } = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', ...(opts.prefs ?? {}) }))});${opts.real ? ` localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` : ''} true`,
        );
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        const ready = `!!document.querySelector('[data-testid="map"]')${opts.ready ? ` && !!document.querySelector('${opts.ready}')` : ''}`;
        while (!(await evalJs<boolean>(ready)) && Date.now() - t1 < 30_000) await sleep(250);
        await waitMapReady(want);
        // 지도 캡처는 펼친 신호등 범례가 구역을 가리지 않게 접는다(범례 캡처만 펼친 채)
        if (opts.legend !== true) await evalJs(`document.querySelector('[data-testid="fit-legend-toggle"][aria-expanded="true"]')?.click(); true`);
        await sleep(700);
      };
      const snap = async (file: string, note: string, want: string[], absent: string[] = []) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const found = await evalJs<boolean[]>(`[${[...want, ...absent].map((w) => `!!document.querySelector('${w}')`).join(',')}]`);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        const row: P33ShotRow = {
          file,
          note,
          overflow: r.overflow,
          offenders: r.offenders.map((o) => JSON.stringify(o)),
          missing: [...want.filter((_, i) => !found[i]), ...absent.filter((_, i) => found[want.length + i]).map((a) => `있으면 안 됨: ${a}`)],
        };
        rows.push(row);
        console.log(`[P37] ${file} — ${p33RowProblems(row).join('; ') || '문제 없음'}`);
      };
      /** P38 A-4: 가상 사업 전체 범위(가상 결과 파일 구역 도형)를 보이는 지도 안에 여백을 두고 맞춘 뒤 기울기·방위 적용(옛 고정 중심은 A가 오른쪽 위 멀리 보였다) */
      const fitZones = async (want: MapReadyWant) => {
        await evalJs(fitFixtureExpr(fixtureBounds()));
        await sleep(400);
        await waitMapReady(want);
        await sleep(600);
      };
      const clickAll = async (sels: string[]) => {
        for (const sel of sels) await evalJs(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        await sleep(700);
      };
      const Y = '1168010100';
      // 가상 사업 A(북)·B(남)가 좌측 패널 오른쪽 보이는 지도 안에 함께 들어오는 자리
      const base = `/analyze/map?bjd=${Y}&c=127.03350,37.50250&z=15.20&debug=1`;
      await step('P37 3D 지금 1280', async () => {
        await go(`${base}&v=3d`, 1280, 1, { view: '3d', building: Y, futureView: 'now', futureCount: 0 }, { ready: '[data-testid="future-view-toggle"]' });
        await fitZones({ view: '3d', futureView: 'now' });
        await snap('p37-3d-now-1280.png', '3D·지금 보기: [지금 | 계획대로 지어지면] 버튼(지금 눌림), 미래 덩어리·고지 없음', ['[data-testid="future-view-now"][aria-pressed="true"]'], ['[data-testid="future-notice"]', '[data-testid="future-label"]']);
      });
      await step('P37 3D 계획 1280', async () => {
        await go(`${base}&v=3d&fv=plan`, 1280, 1, { view: '3d', building: Y, futureView: 'plan', futureCount: 2 });
        await fitZones({ view: '3d', futureView: 'plan', futureCount: 2 });
        await sleep(800);
        drawn = await evalJs<P37Drawn>(P37_DRAWN_PROBE);
        await snap('p37-3d-plan-1280.png', '3D·계획 보기: 덩어리 A·B, 점선, 라벨 2개, 철거 흐리게, 고지 + "검토 전 자료 포함"', [
          '[data-testid="future-view-plan"][aria-pressed="true"]',
          '[data-testid="future-notice"]',
          '[data-testid="future-review-badge"]',
          '[data-testid="future-label"]',
        ]);
      });
      await step('P37 2D 계획 1280', async () => {
        await go(`${base}&fv=plan`, 1280, 1, { view: '2d', futureView: 'plan', futureCount: 2 });
        await fitZones({ view: '2d', futureView: 'plan', futureCount: 2 });
        const fillHidden = await evalJs<boolean>(`(() => { const m = window.__propediaMap; return !!m && m.getLayer('future-fill') && m.getLayoutProperty('future-fill', 'visibility') === 'none'; })()`);
        await snap('p37-2d-plan-1280.png', `2D·계획 보기: 점선·라벨만(덩어리 숨김 ${fillHidden ? '확인' : '확인 못 함'})`, ['[data-testid="future-label"]', '[data-testid="future-notice"]']);
        if (!fillHidden) rows[rows.length - 1]!.missing.push('2D에서 future-fill 숨김');
      });
      await step('P37 사업 카드 A 1280', async () => {
        await go(`${base}&fv=plan&sel=${encodeURIComponent('future:fixture-view-a')}`, 1280, 1, { futureView: 'plan', futureCount: 2 }, { ready: '[data-testid="future-card"]' });
        await snap('p37-card-A-1280.png', '사업 카드 기본 상태(머리·숫자 3개·접힌 섹션 요약, 가상 예시 띠)', ['[data-testid="future-card"]', '[data-testid="future-fixture-banner"]', '[data-testid="future-acc-gosi-summary"]']);
      });
      await step('P37 사업 카드 B 펼침 1280', async () => {
        await go(`${base}&fv=plan&sel=${encodeURIComponent('future:fixture-view-b')}`, 1280, 1, { futureView: 'plan', futureCount: 2 }, { ready: '[data-testid="future-card"]' });
        await clickAll(['[data-testid="future-acc-stage-head"]', '[data-testid="future-acc-numbers-head"]', '[data-testid="future-acc-gosi-head"]']);
        await snap('p37-card-B-open-1280.png', '사업 카드 B: 단계 줄·숫자 표(동별 층수·규칙 높이 확인 전)·관련 고시 펼침', ['[data-testid="future-stages"]', '[data-testid="future-numbers"]', '[data-testid="future-height-rule-mark"]']);
      });
      await step('P37 지금 사업 카드 + 자료 대기 1280', async () => {
        // P38: 한양7차가 검토 끝(그려짐)이 되어 사업 카드 맨 위가 "자료 준비 중" 줄 대신 '미래 모습' 섹션이다(자료 대기 줄은 tests/p37-merge-card가 모아타운으로 고정)
        await go(`/analyze/map?bjd=1168011000&sel=${encodeURIComponent('project:1')}`, 1280, 1, { futureView: 'now', futureCount: 0 }, { real: true, ready: '[data-testid="future-section-wrap"]' });
        await snap('p37-merge-card-1280.png', "실제 자료: 한양7차 사업 카드 맨 위 '미래 모습' 섹션(같은 곳이라 카드 하나)", ['[data-testid="future-section-wrap"]']);
      });
      await step('P37 단지 1km 안 1280', async () => {
        await go(`${base}&sel=${encodeURIComponent('cx:kapt:A13508001')}`, 1280, 1, { futureView: 'now' }, { ready: DASHBOARD ? '[data-testid="dash-sec-future-head"]' : '[data-testid="future-nearby"]' });
        // P38 대시보드: "1km 안" 줄은 '주변 미래 사업' 접힌 섹션 안
        if (DASHBOARD) await clickAll(['[data-testid="dash-sec-future-head"]']);
        await evalJs(`(() => { const d = document.querySelector('[data-testid="future-nearby-list"]'); if (d) d.open = true; document.querySelector('[data-testid="future-nearby"]')?.scrollIntoView({ block: 'start' }); return true; })()`);
        await sleep(400);
        await snap('p37-nearby-1280.png', '단지 인스펙터 "1km 안의 미래 사업 n곳"(단지 중심에서 구역 경계까지) + 목록', ['[data-testid="future-nearby-item"]']);
      });
      await step('P37 900×1.25 계획 범례', async () => {
        await go(`${base}&fv=plan`, 900, 1.25, { futureView: 'plan', futureCount: 2 }, { legend: true });
        if (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="legend-future"]')`))) {
          await evalJs(`document.querySelector('[data-testid="fit-legend-toggle"]')?.click(); true`);
          await sleep(800);
        }
        await evalJs(`document.querySelector('[data-testid="legend-future"]')?.scrollIntoView({ block: 'end' }); true`);
        await sleep(400);
        await snap('p37-legend-plan-900-x1.25.png', "900px·아주 크게: 범례 '미래(계획)'·'철거 예정' 두 줄 + 층고 확인 전", ['[data-testid="legend-future-plan"]', '[data-testid="legend-future-demolish"]', '[data-testid="legend-future-rule"]']);
      });
      // P38: 실제 자료가 0건 → 1건(한양7차 검토 끝)으로 바뀌어 "0건 모양" 캡처 대신 실제 자료 계획 보기를 본다(0건 모양은 tests/p37-*가 고정). P41-B: 은마가 더해져 2건
      await step('P37 실제 자료 2건 1280', async () => {
        await go(`/analyze/map?bjd=${Y}&fv=plan`, 1280, 1, { futureView: 'plan', futureCount: REAL_FUTURE_COUNT }, { real: true });
        await sleep(1500);
        const geo = await evalJs<number>(`performance.getEntriesByType('resource').filter((e) => e.name.includes('future-buildings')).length`);
        await snap('p37-no-future-1280.png', `실제 자료(그릴 사업 2건 — 한양7차·은마): 보기 시점 버튼 있음, fv=plan이면 계획, 미래 도형 요청 ${geo}건`, ['[data-testid="future-view-toggle"]', '[data-testid="future-notice"]']);
        if (!geo) rows[rows.length - 1]!.missing.push('미래 도형 요청 0건(계획 보기면 1건 이상)');
      });
      // H 3D 첫 그림 시간: 동 3곳 × 지금/계획(가상 예시). 2D에서 3D 버튼 클릭 → 첫 idle(P35 측정과 같음)
      for (const [bjd, name] of [['1168010100', '역삼동'], ['1168011200', '자곡동'], ['1168011000', '압구정동']] as const)
        for (const fv of ['now', 'plan'] as const)
          await step(`P37 성능 ${name} ${fv}`, async () => {
            await go(`/analyze/map?bjd=${bjd}${fv === 'plan' ? '&fv=plan' : ''}`, 1280, 1, { view: '2d', futureView: fv }, { prefs: { mapView: '2d' } });
            const geoBefore = await evalJs<number>(`performance.getEntriesByType('resource').filter((e) => e.name.includes('future-buildings')).length`);
            await evalJs(`document.querySelector('[data-testid="view-3d"]')?.click(); true`);
            const t1 = Date.now();
            let r: { ms: number; dongs: string[] } | null = null;
            while (Date.now() - t1 < 30_000 && !(r = await evalJs<{ ms: number; dongs: string[] } | null>(`window.__propedia3d ?? null`))) await sleep(250);
            if (!r) throw new Error('3D 첫 그림 시간을 받지 못했어요');
            perf.push({ name, view: fv, ms: r.ms, dongs: r.dongs.length, futureGeoBefore3d: geoBefore });
            console.log(`[P37 성능] ${name} ${fv}: 클릭 → 첫 idle ${r.ms}ms · 동 ${r.dongs.length}곳 · 3D 전 미래 도형 요청 ${geoBefore}`);
          });
      writeReport(path.join(ROOT, 'docs', 'review', 'VIEW_P37.md'), p37Markdown(rows, perf, drawn), mode);
      const bad = rows.filter((r) => p33RowProblems(r).length);
      tally.add('VIEW_P37.md', rows.length + 6, bad.length + Math.max(0, 6 - perf.length));
      if (bad.length || perf.length < 6) {
        process.exitCode = 1;
        console.error(`P37 캡처 검사 실패 ${bad.length}건, 성능 ${perf.length}/6(docs/review/VIEW_P37.md)`);
      } else console.log(`P37 미래 건물 캡처 ${rows.length}건 통과, 성능 6건`);
    }

    // P35: 3D 버튼([2D | 3D])이 배경 지도 버튼 위에 생겨 같은 조합을 3D 버튼까지 넣어 다시 잰다(REVIEW_ONLY=p35도 돈다)
    // P37: 보기 시점 버튼([지금 | 계획대로 지어지면], 가상 예시 모드라 늘 보임)까지 넣어 다시 잰다(REVIEW_ONLY=p37도 돈다)
    if (runs('p31', 'p35', 'p37')) {
      const rows: P31StackRow[] = [];
      for (const width of P31_WIDTHS)
        for (const scale of P31_SCALES)
          for (const inspector of ['open', 'collapsed'] as const) {
            await step(`P31 ${width}·${scale}·${inspector}`, async () => {
              await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
              await evalJs(
                `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale }))}); true`,
              );
              await s('Page.navigate', { url: `${origin}/analyze/map${s13Query}` });
              const t1 = Date.now();
              while (
                !(await evalJs<boolean>(
                  DASHBOARD
                    ? // P38 대시보드: 조건 칩 바·규제 칩 줄은 상단 바로 옮겨 지도 위에 없다
                      `!!document.querySelector('${MAP_READY_SEL}') && !!document.querySelector('[data-testid="map-controls"]') && !!document.querySelector('[data-testid="future-view-toggle"]')`
                    : `!!document.querySelector('[data-testid="condition-chip-bar"]') && !!document.querySelector('[data-testid="map-controls"]') && document.querySelectorAll('[data-testid="regulation-chip"]').length === 3 && !!document.querySelector('[data-testid="future-view-toggle"]')`,
                )) &&
                Date.now() - t1 < 25_000
              )
                await sleep(250);
              await sleep(1800);
              if (inspector === 'collapsed') {
                await evalJs(`document.querySelector('[data-testid="inspector-collapse"]')?.click(); true`);
                await sleep(600);
              }
              const probe = await evalJs<P31StackRow['probe']>(P31_STACK_PROBE);
              const row: P31StackRow = { width, scale, inspector, probe };
              rows.push(row);
              const file = p31ShotFile(row);
              if (file) {
                const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
                fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
              }
              console.log(
                `[P31 지도 위 줄 ${rows.length}/${P31_WIDTHS.length * P31_SCALES.length * 2}] ${width}·${scale}·${inspector} — ${p31StackProblems(row).join('; ') || '문제 없음'}`,
              );
            });
          }
      // 칩 편집 창(1280) · 조건 넓혀 보기(0곳, 1280)
      // P38: S12(지역 목록)·S01(질문 3개 화면)은 대시보드 모드에서 숨겼다 — 칩 편집 창·질문은 P38 절(내 조건 팝오버·질문 모달)이 찍는다
      for (const extra of DASHBOARD ? [] : (['popover', 'relax'] as const)) {
        await step(`P31 ${extra}`, async () => {
          await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
          await evalJs(
            `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(extra === 'relax' ? p31ZeroJson() : persistedJson('baseline'))}); true`,
          );
          await s('Page.navigate', { url: `${origin}/analyze/regions` });
          const t1 = Date.now();
          const want = extra === 'relax' ? '[data-testid="relax-panel"]' : '[data-testid="condition-chip-summary"]';
          while (!(await evalJs<boolean>(`!!document.querySelector('${want}')`)) && Date.now() - t1 < 25_000) await sleep(250);
          await sleep(900);
          if (extra === 'relax') await evalJs(`document.querySelector('[data-testid="relax-locked"]')?.setAttribute('open', ''); true`);
          if (extra === 'popover') {
            await evalJs(`document.querySelector('[data-testid="condition-chip-summary"]').click(); true`);
            await sleep(400);
            await evalJs(`document.querySelector('[data-testid="condition-chip-all-dialog"] [data-testid="condition-chip-band"]')?.click(); true`);
            await sleep(600);
          }
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          const file = extra === 'popover' ? 'p31-chip-popover-1280.png' : 'p31-relax-1280.png';
          fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
          console.log(`[P31] ${file}`);
        });
      }
      // 질문 3개(1280·보통): 1·2·3 → 구간을 눌러 확인 화면
      if (!DASHBOARD) await step('P31 질문 3개', async () => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await evalJs(`localStorage.clear(); true`);
        for (const q of ['1', '2', '3', 'confirm'] as const) {
          if (q !== 'confirm') await s('Page.navigate', { url: `${origin}/analyze/conditions?quick=${q}` });
          else await evalJs(`document.querySelector('[data-testid="quick3-range-r3"]')?.click(); true`);
          const t1 = Date.now();
          while (!(await evalJs<boolean>(`document.querySelector('[data-testid="quick3"]')?.getAttribute('data-step') === '${q}'`)) && Date.now() - t1 < 25_000)
            await sleep(250);
          await sleep(q === 'confirm' ? 1800 : 700);
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          const file = `p31-quick3-${q}-1280-x1.png`;
          fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
          console.log(`[P31] ${file}`);
        }
      });
      writeReport(path.join(ROOT, 'docs', 'review', 'STACK_P31.md'), p31Markdown(rows), mode);
      const bad = rows.filter((r) => p31StackProblems(r).length);
      tally.add('STACK_P31.md', rows.length, bad.length);
      if (bad.length) {
        process.exitCode = 1;
        console.error(`P31 지도 위 줄·버튼 겹침 검사 실패 ${bad.length}건(docs/review/STACK_P31.md)`);
      } else console.log(`P31 지도 위 줄·버튼 겹침 ${rows.length}건 통과`);
    }

    // P41-B: 은마 구역 도형(고시 결정도를 따라 그려 316 필지에 맞춤) 위치 확인 — 실제 자료(가상 예시 끔), 대치동.
    //   ① 3D 계획 보기에서 미래 덩어리(future-fill)만 숨기고 바로 위(기울기 0)에서: 지금 건물 위에 계획 점선 ② 사용자가 보는 2D 계획 보기. 캡처만(보고서 없음)
    if (runs('p41b')) {
      const DAECHI = '1168010600';
      const EUNMA_BOUNDS: [[number, number], [number, number]] = [[127.061387, 37.494794], [127.069371, 37.500076]];
      const go = async (url: string, want: MapReadyWant) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit' }))}); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1'); true`,
        );
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="map"]') && !!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await waitMapReady(want);
        await evalJs(`document.querySelector('[data-testid="fit-legend-toggle"][aria-expanded="true"]')?.click(); true`);
        await sleep(700);
      };
      const shot = async (file: string, note: string) => {
        const has = await evalJs<boolean>(`!!window.__propediaMap?.getLayer('future-outline')`);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        console.log(`[P41-B] ${file} — ${note}${has ? '' : ' · 계획 점선 레이어 없음'}`);
        tally.add('P41-B 은마 캡처', 1, has ? 0 : 1, has ? [] : [`${file}: 계획 점선 레이어 없음`]);
        if (!has) process.exitCode = 1;
      };
      // 좌측 패널·인스펙터를 접고(앱이 들어올 때 하는 영역 맞추기가 끝난 뒤) 은마 구역 중심으로 옮긴다 — 앱 움직임이 덮으면 한 번 더
      const CENTER: [number, number] = [(EUNMA_BOUNDS[0][0] + EUNMA_BOUNDS[1][0]) / 2, (EUNMA_BOUNDS[0][1] + EUNMA_BOUNDS[1][1]) / 2];
      const frame = async (hideFill: boolean) => {
        await sleep(1500);
        await evalJs(`document.querySelector('[data-testid="left-collapse"]')?.click(); document.querySelector('[data-testid="inspector-collapse"]')?.click(); true`);
        await sleep(800);
        const jump = `(() => { const m = window.__propediaMap; if (!m) return false;${hideFill ? ` if (m.getLayer('future-fill')) m.setLayoutProperty('future-fill', 'visibility', 'none');` : ''} m.jumpTo({ center: ${JSON.stringify(CENTER)}, zoom: 15.4, pitch: 0, bearing: 0 }); return true; })()`;
        for (let i = 0; i < 2; i++) {
          await evalJs(jump);
          await sleep(2000);
        }
        console.log(`[P41-B] 지도 줌 ${await evalJs<string>(`String(window.__propediaMap?.getZoom()?.toFixed(2))`)} · 기울기 ${await evalJs<string>(`String(window.__propediaMap?.getPitch()?.toFixed(1))`)}`);
      };
      const at = `&c=${CENTER[0].toFixed(5)},${CENTER[1].toFixed(5)}&z=15.40`;
      await step('P41-B 은마 지금 건물 위 계획 점선 1280', async () => {
        await go(`/analyze/map?bjd=${DAECHI}&v=3d&fv=plan${at}&debug=1`, { view: '3d', building: DAECHI, futureView: 'plan', futureCount: REAL_FUTURE_COUNT });
        await frame(true);
        await shot('p41b-eunma-overlay-1280.png', '은마: 지금 건물(3D 레이어, 위에서) 위에 계획 구역 점선, 미래 덩어리는 숨김');
      });
      await step('P41-B 은마 2D 계획 보기 1280', async () => {
        await go(`/analyze/map?bjd=${DAECHI}&fv=plan${at}&debug=1`, { view: '2d', futureView: 'plan', futureCount: REAL_FUTURE_COUNT });
        await frame(false);
        await shot('p41b-eunma-plan-2d-1280.png', '은마: 2D 계획 보기(사용자 화면 그대로, 패널만 접음)');
      });
    }

    // P38: 지도 대시보드·설정 — 캡처, 글자 예산(기본 상태), 겹침(지도 버튼 묶음·첫 방문 카드·팝오버·계획 보기 고지·패널).
    // P37 구조 빌드(VITE_LEGACY_HOME=1)로 돌리면 같은 측정 도구로 '전' 글자 수만 잰다(docs/review/text-budget-before.json).
    if (runs('p38')) {
      const prep = async (width: number, scale: number, preset: PresetId | null, prefs: Record<string, unknown> = {}, real = false) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear();${preset ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(preset))});` : ''} localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', ...prefs }))});${real ? ` localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` : ''} true`,
        );
      };
      const goto = async (url: string, want: string, extra = 900) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${want}') && !/불러오는 중|화면을 불러오는 중이에요/.test(document.body.innerText)`)) && Date.now() - t1 < 30_000) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${want}')`))) throw new Error(`기다린 요소가 없어요: ${want}`);
        await sleep(extra);
      };
      const waitSel = async (sel: string, extra = 600) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < 15_000) await sleep(200);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 700) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      if (!DASHBOARD) {
        // '전' 값: P37 화면 요소에 영역 이름을 붙여 같은 도구로 잰다(왼쪽 패널·인스펙터·지도 위 규제 칩 줄·지도 버튼·조건 칩 바·상단 바)
        const before: (AreaMeasure & { state: string })[] = [];
        const tag = `(() => { const t = (s, n) => document.querySelectorAll(s).forEach((e) => e.setAttribute('data-text-budget', n));
          t('[data-testid="left-panel"]', 'left-panel'); t('[data-testid="inspector-empty"]', 'inspector-empty');
          t('[data-testid="right-panel"][data-selected]:not([data-selected=""])', 'inspector'); t('[data-testid="regulation-chips"]', 'top-regulation');
          t('[data-testid="map-controls"]', 'map-controls'); t('[data-testid="condition-chip-bar"]', 'chip-bar'); t('header', 'top-bar'); return true; })()`;
        for (const [state, url, want] of [
          ['조건 있음·빈 인스펙터', `/analyze/map?bjd=${fav?.bjd_code ?? ''}`, MAP_READY_SEL],
          ['단지 선택', `/analyze/map${s13Query}`, '[data-testid="app-card-body"]'],
        ] as const) {
          await step(`P38 전 ${state}`, async () => {
            await prep(1280, 1, 'baseline');
            await goto(url, want, 2000);
            await evalJs(tag);
            for (const m of await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)) before.push({ state, ...m });
          });
        }
        writeReport(path.join(ROOT, 'docs', 'review', 'text-budget-before.json'), `${JSON.stringify(before, null, 2)}\n`, mode);
        console.log(`P38 '전' 글자 수 ${before.length}개 영역 → docs/review/text-budget-before.json`);
      } else {
        const shotRows: P38ShotRow[] = [];
        const budgets: (AreaMeasure & { state: string })[] = [];
        const measure = async (state: string) => {
          for (const m of await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)) budgets.push({ state, ...m });
        };
        const snap = async (file: string, note: string) => {
          const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
          const ov = await evalJs<P38Overlap>(P38_OVERLAP_PROBE);
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
          shotRows.push({ file, note, overflow: r.overflow, overlaps: ov.overlaps, covers: ov.covers });
          console.log(`[P38] ${file} — ${[r.overflow ? '가로 넘침' : '', ...ov.overlaps].filter(Boolean).join('; ') || '문제 없음'}`);
        };
        const bjdOnly = `/?bjd=${fav?.bjd_code ?? ''}`;
        const dashSel = s13Query ? `/${s13Query}` : '/';
        // P40 D-3(D59): 첫 방문은 첫 방문 카드·질문 3개 모달 대신 빈 칸 팝업이 저절로 열린다(팝업 캡처·글자 예산은 P40 절)
        await step('P38 첫 화면(조건 없음)', async () => {
          await prep(1280, 1, null);
          await goto(PRO_HOME, '[data-testid="question-popup"]', 2000);
          await evalJs(PASS_PURPOSE_JS);
          // 검사 탭이 저장소를 비우는 사이 앞 화면이 남긴 값 때문에 뜨는 복구 안내(실제 첫 방문에는 없음)는 닫고 찍는다
          await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
          await sleep(400);
          await snap('p38-dashboard-first-1280.png', '조건 없음: 빈 칸 팝업이 저절로 열림(P40, 옛 첫 방문 카드 대신)');
          await click('[data-testid="question-later"]');
          await measure('조건 없음·팝업 닫은 뒤');
        });
        await step('P38 조건 있음', async () => {
          await prep(1280, 1, 'baseline');
          await goto(bjdOnly, MAP_READY_SEL, 2000);
          await measure('조건 있음·빈 인스펙터');
          await snap('p38-dashboard-cond-1280.png', '조건 있음: 신호등 핀, 첫 방문 카드 없음');
          await snap('p38-inspector-empty-1280.png', '인스펙터 빈 상태 2줄');
          await click('[data-testid="left-tab-layers"]');
          await measure('레이어 탭');
          await snap('p38-layers-1280.png', '레이어 탭: 그룹만, 모두 접힘, 켜진 수');
          await click('[data-testid="top-regulation-chip"]');
          await snap('p38-regulation-popover-1280.png', '규제 칩 → 팝오버(긴 문구·출처·기준일)');
          await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); true`);
          await sleep(300);
          await click('[data-testid="my-conditions"]', 1500);
          await waitSel('[data-testid="condition-panel"]', 500);
          await snap('p38-mycond-panel-1280.png', "'내 조건 n/m' → 내 조건 패널(P40, 옛 칩 바 팝오버 대신)");
        });
        await step('P38 단지 선택', async () => {
          await prep(1280, 1, 'baseline');
          await goto(dashSel, '[data-testid="app-card-body"]', 2200);
          await measure('단지 선택(접힌 상태)');
          await snap('p38-inspector-complex-1280.png', '단지 카드: 머리 + 숫자 3개 + 접힌 섹션');
          await snap('p38-map-controls-inspector-open-1280.png', '인스펙터 열림: 지도 버튼 묶음은 인스펙터 왼쪽 끝 기준');
          await click('[data-testid="dash-sec-fit-head"]');
          await snap('p38-inspector-complex-open-1280.png', '"왜 이 색이에요?" 펼침');
        });
        for (const m of SETTINGS_MENUS) {
          await step(`P38 설정 ${m.key}`, async () => {
            await prep(1280, 1, 'baseline');
            await goto(settingsPath(m.key), '[data-testid="settings-page"]', m.key === 'display' ? 600 : 2500);
            await measure(`설정 ${m.label}`);
            if (m.key !== 'display') await snap(`p38-settings-${m.key}-1280.png`, `설정 > ${m.label}`);
          });
        }
        await step('P38 900 아주 크게', async () => {
          await prep(900, 1.25, 'baseline');
          await goto(bjdOnly, MAP_READY_SEL, 2000);
          await snap('p38-dashboard-900-x1.25.png', '900px × 글자 아주 크게: 인스펙터 기본 접힘, 가로 넘침 없음');
          await snap('p38-map-controls-900.png', '900px 지도 버튼 묶음');
        });
        await step('P38 3D', async () => {
          await prep(1280, 1, 'baseline');
          await goto(`${dashSel}&v=3d`, MAP_READY_SEL, 600);
          await waitMapReady({ view: '3d' });
          await sleep(800);
          await snap('p38-3d-1280.png', '대시보드에서 3D');
        });
        const Y = '1168010100';
        await step('P38 3D 계획(가상 예시)', async () => {
          await prep(1280, 1, 'baseline');
          // P37과 같은 시작 자리(c·z)에서 3D·계획 보기 → 가상 사업 전체 범위에 맞춤(A-4)
          await s('Page.navigate', { url: `${origin}/?bjd=${Y}&c=127.03350,37.50250&z=15.20&debug=1&v=3d&fv=plan` });
          await waitMapReady({ view: '3d', building: Y, futureView: 'plan', futureCount: 2 });
          await evalJs(fitFixtureExpr(fixtureBounds()));
          await sleep(500);
          await waitMapReady({ view: '3d', futureView: 'plan', futureCount: 2 });
          await sleep(700);
          await snap('p38-3d-plan-1280.png', '가상 예시 계획 보기(A-4 구도: 가상 사업 전체 범위에 맞춤)');
        });
        await step('P38 사업 카드(가상 예시)', async () => {
          await prep(1280, 1, 'baseline');
          await goto(`/?bjd=${Y}&sel=${encodeURIComponent('future:fixture-view-a')}`, '[data-testid="future-card"], [data-testid="future-project-card"]', 1500);
          await measure('사업 선택(가상 예시)');
          await snap('p38-inspector-project-1280.png', '가상 예시 사업 카드(대시보드 레이아웃)');
        });
        await step('P38 한양7차 실제 자료 계획', async () => {
          await prep(1280, 1, 'baseline', {}, true);
          const [[x0, y0], [x1, y1]] = realFutureBounds();
          const c = `${((x0 + x1) / 2).toFixed(5)},${((y0 + y1) / 2).toFixed(5)}`;
          await s('Page.navigate', { url: `${origin}/?bjd=1168011000&c=${c}&z=15.80&debug=1&v=3d&fv=plan` });
          try {
            // P42: P41-B부터 그리는 실제 사업이 2곳(한양7차·은마)
            await waitMapReady({ view: '3d', building: '1168011000', futureView: 'plan', futureCount: REAL_FUTURE_COUNT });
          } catch (e) {
            // 원인을 볼 수 있게 화면과 글을 남긴다
            const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
            fs.writeFileSync(path.join(OUT, 'p38-real-hanyang7-debug.png'), Buffer.from(data, 'base64'));
            console.error((await evalJs<string>(`document.body.innerText.slice(0, 600)`)).replace(/\n+/g, ' / '));
            throw e;
          }
          await evalJs(fitFixtureExpr(realFutureBounds()));
          await sleep(500);
          await waitMapReady({ view: '3d', futureView: 'plan', futureCount: REAL_FUTURE_COUNT });
          await sleep(700);
          await snap('p38-real-hanyang7-plan-1280.png', '실제 자료: 한양7차 계획 보기(압구정동, 3D)');
        });
        const probs = budgetProblems(budgets);
        const before = fs.existsSync(path.join(ROOT, 'docs', 'review', 'text-budget-before.json'))
          ? (JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'review', 'text-budget-before.json'), 'utf8')) as (AreaMeasure & { state: string })[])
          : [];
        writeReport(path.join(ROOT, 'docs', 'review', 'TEXT_BUDGET_P38.md'), textBudgetMarkdown(budgets, before), mode);
        writeReport(path.join(ROOT, 'docs', 'review', 'DASH_P38.md'), dashMarkdown(shotRows), mode);
        const ovBad = shotRows.filter((r) => r.overflow || r.overlaps.length);
        tally.add('TEXT_BUDGET_P38.md', budgets.length, probs.length);
        tally.add('DASH_P38.md', shotRows.length, ovBad.length);
        if (probs.length || ovBad.length) {
          process.exitCode = 1;
          console.error(`P38 글자 예산 문제 ${probs.length}건, 넘침·겹침 ${ovBad.length}건(docs/review/TEXT_BUDGET_P38.md·DASH_P38.md)`);
        } else console.log(`P38 대시보드 캡처 ${shotRows.length}장·글자 예산 ${budgets.length}개 영역 통과`);
      }
    }
    // P39 I-3 강남구 전체·동별·동 범위 캡처(대시보드 빌드만). 지도 준비 표시 data-scope·data-dong-badges를 기다린다
    if (runs('p39') && DASHBOARD) {
      const rows: { file: string; note: string; overflow: boolean; overlaps: string[]; badgeOverlaps: number }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const prep = async (width: number, scale: number, preset: PresetId | null, prefs: Record<string, unknown> = {}, real = false) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear();${preset ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(preset))});` : ''} localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true, ...prefs }))});${real ? ` localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` : ''} true`,
        );
      };
      const open = async (url: string, want: MapReadyWant | string, extra = 900) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        if (typeof want === 'string') {
          const t1 = Date.now();
          while (!(await evalJs<boolean>(`!!document.querySelector('${want}')`)) && Date.now() - t1 < 30_000) await sleep(250);
          if (!(await evalJs<boolean>(`!!document.querySelector('${want}')`))) throw new Error(`기다린 요소가 없어요: ${want}`);
        } else await waitMapReady(want);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 700) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const measure = async (state: string, area?: string) => {
        for (const m of await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)) if (!area || m.area === area) budgets.push({ state, ...m });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const ov = await evalJs<P38Overlap>(P38_OVERLAP_PROBE);
        const badgeOverlaps = await evalJs<number>(`Number(document.querySelector('[data-testid="map"]')?.getAttribute('data-dong-badge-overlaps') ?? 0)`);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        rows.push({ file, note, overflow: r.overflow, overlaps: ov.overlaps, badgeOverlaps });
        console.log(`[P39] ${file} — ${[r.overflow ? '가로 넘침' : '', ...ov.overlaps, badgeOverlaps ? `동 배지 겹침 ${badgeOverlaps}쌍` : ''].filter(Boolean).join('; ') || '문제 없음'}`);
      };
      const YS = '1168010100';
      const GU14: MapReadyWant = { scope: 'gu', dongBadges: 14 };
      await step('P39 구 전체 조건 없음', async () => {
        await prep(1280, 1, null);
        await open(PRO_HOME,GU14, 1200);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await snap('p39-gu-nocond-1280.png', '조건 없음: 동 배지 "단지 n", 동별 탭 안내 + [질문으로 채우기]');
      });
      await step('P39 구 전체 조건 있음', async () => {
        await prep(1280, 1, 'baseline');
        await open(PRO_HOME,GU14, 1200);
        await measure('구 전체(동별 탭)', 'left-panel');
        await snap('p39-gu-cond-1280.png', '조건 있음: 동 배지 초록·노랑, 동별 탭(가나다)');
        await click('[data-testid="dong-sort-most"]');
        await snap('p39-gu-sort-green-1280.png', '동별 탭 [초록 많은 순](같은 수는 가나다)');
        await click('[data-testid="view-3d"]', 500);
        await snap('p39-gu-3d-disabled-1280.png', '구 전체에서 3D 누름(P63-1 결정 F: 이제 바로 3D — 옛 이름 그대로)');
      });
      await step('P39 구 전체 줌 14', async () => {
        await prep(1280, 1, 'baseline');
        await open('/?c=127.05500,37.50000&z=14.20', { scope: 'gu', dongBadges: 0 }, 1200);
        await snap('p39-gu-zoom14-1280.png', '구 전체 줌 14 이상: 배지 대신 단지 핀');
      });
      await step('P39 동 범위 역삼동', async () => {
        await prep(1280, 1, 'baseline');
        await open(`/?d=${YS}`, { scope: `dong:${YS}`, dongBadges: 0 }, 1500);
        await measure('동 범위(역삼동)', 'left-panel');
        await snap('p39-dong-yeoksam-1280.png', '동 범위: 경로 "강남구 전체 › 역삼동", 색별 단지 묶음, 동 덮개');
      });
      await step('P39 동 범위 3D', async () => {
        await prep(1280, 1, 'baseline');
        if (process.env.P39_DEBUG)
          await s('Page.addScriptToEvaluateOnNewDocument', {
            source: `window.__errs=[];const ce=console.error;console.error=function(){try{window.__errs.push([].map.call(arguments,function(a){return a&&a.stack?a.stack:String(a)}).join(' | ').slice(0,1500))}catch(e){};return ce.apply(console,arguments)};`,
          });
        try {
          await open(`/?d=${YS}&v=3d`, { scope: `dong:${YS}`, view: '3d', building: YS }, 1200);
        } catch (e) {
          // 원인을 볼 수 있게 화면과 글을 남긴다
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          fs.writeFileSync(path.join(OUT, 'p39-dong-3d-debug.png'), Buffer.from(data, 'base64'));
          console.error((await evalJs<string>(`location.href + ' :: ' + document.body.innerText.slice(0, 500)`)).replace(/\n+/g, ' / '));
          if (process.env.P39_DEBUG) console.error(await evalJs<string>(`JSON.stringify(window.__errs || [])`));
          throw e;
        }
        await snap('p39-dong-3d-1280.png', '동 범위 3D(역삼동 + 이웃 동 건물)');
      });
      await step('P39 구 전체 계획 보기(한양7차 실제)', async () => {
        await prep(1280, 1, 'baseline', {}, true);
        await open('/?fv=plan', { scope: 'gu', futureView: 'plan', futureCount: REAL_FUTURE_COUNT }, 1200);
        await snap('p39-gu-plan-hanyang7-1280.png', '구 전체 계획 보기(2D): 한양7차 점선·라벨');
      });
      await step('P39 건물 나이 기준', async () => {
        await prep(1280, 1, 'baseline', { mapColorMode: 'age' });
        await open(PRO_HOME,{ scope: 'gu', dongBadges: 14, colorMode: 'age' }, 1200);
        await measure('구 전체(건물 나이)', 'left-panel');
        await snap('p39-age-mode-1280.png', '건물 나이 기준: 동별 탭 나이 3단계·새 건물 많은 순');
      });
      await step('P39 대청마을 사업 카드', async () => {
        await prep(1280, 1, 'baseline');
        await open('/?sel=project:2', '[data-testid="dash-project-card"]', 1500);
        await measure('사업 카드(대청마을, 기본)', 'inspector');
        await click('[data-testid="dash-project-sec-overview-head"]', 600);
        await snap('p39-project-card-daecheong-1280.png', '대청마을 사업 카드(개요 펼침): 고시 수치 2열 세로 목록, 페이지 가로 넘침 없음');
      });
      await step('P39 설정 조달', async () => {
        await prep(1280, 1, 'baseline');
        await open('/settings/funding', '[data-testid="settings-how-calc"]', 2500);
        await measure('설정 조달(기본)', 'settings-content');
        await snap('p39-settings-funding-1280.png', '설정 조달: 결과 숫자 + 접힌 "어떻게 계산했나요?"');
      });
      await step('P39 동 범위 900 아주 크게', async () => {
        await prep(900, 1.25, 'baseline');
        await open(`/?d=${YS}`, { scope: `dong:${YS}` }, 1500);
        await snap('p39-dong-900-x1.25.png', '900px × 글자 아주 크게, 동 범위');
      });
      const probs = budgetProblems(budgets.filter((b) => b.area === 'left-panel' || b.area === 'inspector'));
      const md = [
        '# P39 강남구 전체·동별·동 범위 캡처',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p39`)가 찍는다. 캡처는 docs/screens/review/p39-*.png(git에 넣지 않음).',
        '지도는 준비 표시(data-map-ready·data-scope·data-dong-badges)를 기다린 뒤 찍는다. 동 배지 겹침 = 이름을 빼고 숫자만으로 줄여도 겹친 쌍 수(실패가 아니라 보고).',
        '',
        '| 캡처 | 내용 | 가로 넘침 | 겹침 | 동 배지 겹침 |',
        '|---|---|---|---|---:|',
        ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} | ${r.overlaps.join('; ') || '없음'} | ${r.badgeOverlaps} |`),
        '',
        '## 글자 예산(공백 제외, 데이터 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 | 항목 수 | 한도 |',
        '|---|---|---:|---:|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} | ${b.items} | ${b.area === 'left-panel' ? 250 : b.area === 'inspector' ? 160 : '—'} |`),
        '',
        probs.length ? `넘은 곳: ${probs.map((p) => `${p.area} ${p.detail}`).join('; ')}` : '넘은 곳 없음.',
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'DONG_P39.md'), md, mode);
      // 동 배지 겹침은 실패가 아니라 보고(F-1 "그래도 겹치면 보고한다") — 이름을 뺀 숫자만으로도 겹친 쌍 수를 표에 적는다
      const bad = rows.filter((r) => r.overflow || r.overlaps.length);
      tally.add('DONG_P39.md', rows.length + budgets.length, bad.length + probs.length);
      if (probs.length || bad.length) {
        process.exitCode = 1;
        console.error(`P39 글자 예산 문제 ${probs.length}건, 넘침·겹침 ${bad.length}건(docs/review/DONG_P39.md)`);
      } else console.log(`P39 캡처 ${rows.length}장·글자 예산 ${budgets.length}개 영역 통과`);
    }
    // P40 I-2·I-3 빈 칸 팝업(문항·끝 화면)·내 조건 패널(두 칸·한 칸) × 900·1280·1440 × 글자 3단계: 가로 넘침·패널 모양·글자 예산 + 캡처 10장
    if (runs('p40') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; layout: string | null; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const prep = async (width: number, scale: number, preset: PresetId | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear();${preset ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(preset))});` : ''} localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', ...prefs }))}); true`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const open = async (url: string, sel: string, extra = 900) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        await waitFor(sel);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const measure = async (state: string, area: string) => {
        const ms = (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === area);
        for (const m of ms) budgets.push({ state, ...m });
        return ms;
      };
      const combo = async (state: string, width: number, scale: number, area: string, wantLayout?: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const layout = await evalJs<string | null>(`document.querySelector('[data-testid="condition-panel"]')?.getAttribute('data-layout') ?? null`);
        const ms = await measure(`${state} ${width}×${scale}`, area);
        const problems = [
          ...(r.overflow ? ['가로 넘침'] : []),
          ...(ms.length ? [] : [`${area} 영역 없음`]),
          ...budgetProblems(ms).map((p) => `${p.area} ${p.detail}`),
          ...(wantLayout && layout !== wantLayout ? [`패널 모양 ${layout} ≠ ${wantLayout}`] : []),
        ];
        combos.push({ state, width, scale, overflow: r.overflow, layout, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P40] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      for (const width of [900, 1280, 1440])
        for (const scale of [1, 1.125, 1.25]) {
          await step(`P40 팝업 ${width}×${scale}`, async () => {
            await prep(width, scale, null);
            await open(PRO_HOME,'[data-testid="question-popup"]', 700);
            await evalJs(PASS_PURPOSE_JS);
            await combo('팝업 문항', width, scale, 'question-popup');
            if (width === 900 && scale === 1.25) await snap('p40-popup-900-x1.25.png', '900px × 글자 아주 크게, 첫 방문 1/2(P46: 예산 먼저)');
            // P46 D111·D112: 첫 방문은 보유 자산 → 활용 방식(대출 문항 없음)
            await click('[data-testid="question-option-r3"]');
            await click('[data-testid="question-option-live"]');
            await waitFor('[data-testid="question-done"]', 5000);
            await combo('팝업 끝 화면', width, scale, 'question-popup');
          });
          await step(`P40 패널 ${width}×${scale}`, async () => {
            await prep(width, scale, 'baseline', { firstVisitDismissed: true });
            await open(PRO_HOME,MAP, 600);
            await click('[data-testid="my-conditions"]', 900);
            await waitFor('[data-testid="condition-panel"]', 10_000);
            await combo('패널', width, scale, 'condition-panel', width >= 1100 ? 'two' : 'one');
            if (width === 900 && scale === 1) await snap('p40-panel-900.png', '900px: 한 칸(위 묶음 탭)');
          });
        }
      await step('P40 첫 방문 팝업 캡처', async () => {
        await prep(1280, 1, null);
        await open(PRO_HOME,'[data-testid="question-popup"]', 900);
        await evalJs(PASS_PURPOSE_JS);
        await snap('p40-popup-first-q1-1280.png', '첫 방문 1/2(집 사는 데 쓸 수 있는 돈 — 구간 5개 + 직접 입력, 잘 모르겠어요 없음, P46)');
        await click('[data-testid="question-option-r3"]');
        await click('[data-testid="question-option-live"]');
        await waitFor('[data-testid="question-done"]', 5000);
        await snap('p40-popup-first-done-1280.png', '끝 화면: 내가 답함 2 · 답에서 정함 0(P46 대출 규칙 끔), 기본값으로 둔 조건 줄');
      });
      await step('P40 붙여넣기 뒤 팝업', async () => {
        await prep(1280, 1, null, { firstVisitDismissed: true });
        await open(PRO_HOME,MAP, 800);
        await evalJs(`window.__propediaPaste([{ key: 'listing.use', value: 'jeonse', said: true }, { key: 'listing.assetTypes', value: ['apartment'], said: false }]); true`);
        await waitFor('[data-testid="question-popup"][data-reason="paste"]', 10_000);
        await sleep(600);
        await snap('p40-popup-after-paste-1280.png', 'AI 붙여넣기 뒤 남은 질문(1/1 예산 + "AI는 돈 정보를 받지 않아요…") + 안내 "AI가 2개를 채웠어요(추론 1개) · 답에서 1개를 정했어요 · 남은 질문 1개"');
      });
      await step('P40 패널·상단 바·동 칩 없음 캡처', async () => {
        await prep(1280, 1, 'baseline', { firstVisitDismissed: true });
        await open(PRO_HOME,MAP, 1000);
        const chips = await evalJs<boolean>(`!!document.querySelector('[data-testid="dong-chips"]')`);
        if (chips) throw new Error('대시보드에 동 칩 줄이 있어요');
        await snap('p40-gu-no-dong-chips-1280.png', '강남구 전체: 지도 위 동 칩 줄 없음(동별 탭·동 배지로 고름)');
        await snap('p40-topbar-conditions-1280.png', '상단 바 "내 조건 n/m"');
        await click('[data-testid="my-conditions"]', 900);
        await waitFor('[data-testid="condition-panel"]', 10_000);
        await click('[data-testid="panel-group-money"]', 500);
        await snap('p40-panel-money-1280.png', '두 칸, 자산 묶음: 출처 배지 내가 고름·답에서 정함·기본값');
        // P46 D112 '대출' 줄은 "대출 더해 보기로 옮겼어요" — 근거 안내는 집 종류(답에서 정함 = 오피스텔 면적 해당 없음)로 본다
        await click('[data-testid="panel-group-home"]', 400);
        await click('[data-testid="condition-row-listing.assetTypes"] [data-testid="condition-row-edit"]', 600);
        await snap('p40-panel-edit-derived-hint-1280.png', "집 종류 [바꾸기] + \"이 값을 바꾸면 '답에서 정함' k개도 다시 정해져요\"(P46: 대출 칸은 규칙이 정하지 않음)");
        await click('[data-testid="panel-editor-cancel"]', 300);
        await click('[data-testid="panel-group-loan"]', 400);
        await snap('p40-panel-loan-moved-1280.png', "대출 정보 묶음: '대출' 줄 = \"대출 더해 보기로 옮겼어요\" + 같은 칸의 대출 더해 보기 섹션(P46)");
      });
      await step('P40 은마 고시(자료 대기)', async () => {
        await prep(1280, 1, 'baseline', { firstVisitDismissed: true });
        // 화면 검사용 빌드는 가상 예시 자료를 읽는다 — 실제 미래 사업·등록함 고시를 보려면 검사 키(P37)
        await evalJs(`localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1'); true`);
        await open(PRO_HOME,MAP, 800);
        await click('#left-tab-projects', 500);
        await click('[data-testid="dash-projects-view-notices"]', 600);
        // 피드는 7개까지 보이고 나머지는 [더 보기] 안(은마 고시는 날짜가 이른 편)
        await evalJs(`document.querySelector('[data-testid="feed-list-more"]')?.click(); true`);
        await sleep(500);
        await waitFor('[data-testid="feed-card"][data-doc*="seoul-2025-655"]', 5000);
        await evalJs(`document.querySelector('[data-testid="feed-card"][data-doc*="seoul-2025-655"]').scrollIntoView({ block: 'center' }); true`);
        await sleep(400);
        await snap('p40-eunma-card-1280.png', '은마: 구역 도형이 없어 지도·사업 목록에는 없고(자료 대기) 등록한 고시 두 건이 고시 피드 항목으로만 보임');
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P40 빈 칸 팝업·내 조건 패널',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p40`)가 잰다. 캡처는 docs/screens/review/p40-*.png(git에 넣지 않음).',
        `검사: 팝업(문항·끝 화면)·패널 × 900·1280·1440 × 글자 3단계 = ${combos.length}건. 가로 넘침 없음, 글자 예산(question-popup 120자·condition-panel 200자, 이름·숫자 제외), 패널은 1100px 이상 두 칸·그보다 좁으면 한 칸.`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 패널 모양 | 문제 |',
        '|---|---:|---:|---|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.layout ?? '-'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 예산(공백 제외, 이름·숫자 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 | 한도 |',
        '|---|---|---:|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} | ${b.area === 'question-popup' ? 120 : 200} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'COND_P40.md'), md, mode);
      tally.add('COND_P40.md', combos.length + shots.length, bad.length + shots.filter((x) => x.overflow).length);
      if (bad.length || shots.some((x) => x.overflow)) {
        process.exitCode = 1;
        console.error(`P40 팝업·패널 문제 ${bad.length}건(docs/review/COND_P40.md)`);
      } else console.log(`P40 팝업·패널 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P41: 첫 방문 3문항, '내 AI로 채우기' 시트(1단계·붙여넣기·못 읽음·미리보기), 조건 링크 미리보기(AI·공유), 설정 '내 AI 연결'
    //      × 900·1280·1440 × 글자 3단계: 가로 넘침·글자 예산(ai-fill 180자, 제목 12자) + 캡처 9장(docs/review/AIFILL_P41.md)
    if (runs('p41') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const prep = async (width: number, scale: number, preset: PresetId | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear();${preset ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(preset))});` : ''} localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', ...prefs }))}); true`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const open = async (url: string, sel: string, extra = 900) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        await waitFor(sel);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      /** React가 받는 방식으로 글 상자에 글 넣기 */
      const paste = async (text: string) => {
        await evalJs(
          `(() => { const t = document.querySelector('[data-testid="ai-fill-text"]'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, ${JSON.stringify(text)}); t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`,
        );
        await sleep(300);
      };
      const combo = async (state: string, width: number, scale: number, area: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const ms = (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === area);
        for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
        const problems = [...(r.overflow ? ['가로 넘침'] : []), ...(ms.length ? [] : [`${area} 영역 없음`]), ...budgetProblems(ms).map((p) => `${p.area} ${p.detail}`)];
        combos.push({ state, width, scale, overflow: r.overflow, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P41] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      const ANSWER = '네, 대화에서 찾은 조건이에요.\n\n```propedia\n{"v":1,"fields":{"listing.use":{"value":"jeonse","said":true},"regions.band":{"value":["20","30"]},"conditions.dongs":{"value":["역삼동"],"said":true},"pref.elementary":{"value":"nice"}}}\n```\n\n더 궁금한 점이 있으면 말해 주세요.';
      const AI_LINK = `/#c=${encodeLink({ 'listing.use': { value: 'jeonse', s: 'said' }, 'regions.band': { value: ['20'], s: 'llm' }, 'conditions.moveIn': { value: 'within_6m', s: 'llm' } })}`;
      const SHARED_LINK = `/#c=${encodeLink({ 'listing.use': { value: 'wolse', s: 'user' }, 'listing.assetTypes': { value: ['officetel'], s: 'user' }, 'regions.officetelBand': { value: ['O2'], s: 'user' } })}`;
      const openSheet = async () => {
        await open(PRO_HOME,MAP, 600);
        await click('[data-testid="my-conditions"]', 900);
        await waitFor('[data-testid="condition-panel"]', 10_000);
        await click('[data-testid="panel-ai-fill"]', 700);
        await waitFor('[data-testid="ai-fill-sheet"]', 10_000);
        // P42: 연결 코드가 켜진 미리보기 서버에서는 기본 탭이 [연결 코드] — P41 검사는 [링크·붙여넣기] 탭에서
        await sleep(400);
        await evalJs(`document.querySelector('[data-testid="ai-fill-tab-paste"]')?.click(); true`);
        await sleep(300);
      };
      for (const width of [900, 1280, 1440])
        for (const scale of [1, 1.125, 1.25]) {
          await step(`P41 시트 ${width}×${scale}`, async () => {
            await prep(width, scale, 'baseline', { firstVisitDismissed: true });
            await openSheet();
            await combo('시트 1단계', width, scale, 'ai-fill');
            await paste('조건이 없는 글');
            await click('[data-testid="ai-fill-read"]', 500);
            await waitFor('[data-testid="ai-fill-error"]', 5000);
            await combo('시트 못 읽음', width, scale, 'ai-fill');
            await paste(ANSWER);
            await click('[data-testid="ai-fill-read"]', 700);
            await waitFor('[data-testid="link-preview"]', 10_000);
            await combo('시트 미리보기', width, scale, 'link-preview');
          });
          await step(`P41 링크 미리보기 ${width}×${scale}`, async () => {
            await prep(width, scale, 'baseline', { firstVisitDismissed: true });
            await open(AI_LINK, '[data-testid="link-preview"]', 700);
            await combo('AI 링크 미리보기', width, scale, 'link-preview');
            await prep(width, scale, null, { firstVisitDismissed: true });
            await open(SHARED_LINK, '[data-testid="link-preview"]', 700);
            await combo('공유 링크 미리보기', width, scale, 'link-preview');
          });
          await step(`P41 설정 내 AI 연결 ${width}×${scale}`, async () => {
            await prep(width, scale, 'baseline', { firstVisitDismissed: true });
            await open('/settings/ai', '[data-testid="settings-ai"]', 600);
            await combo('설정 내 AI 연결', width, scale, 'settings-content');
          });
        }
      await step('P41 첫 방문 3문항 캡처', async () => {
        await prep(1280, 1, null);
        await open(PRO_HOME,'[data-testid="question-popup"]', 900);
        await evalJs(PASS_PURPOSE_JS);
        await click('[data-testid="question-option-r3"]');
        await snap('p41-first-visit-q1-1280.png', '첫 방문 2/2: 활용 방식(기본값이어도 첫 방문에는 묻는다, D62 — P46부터 예산 다음)');
        await click('[data-testid="question-option-jeonse"]');
        await waitFor('[data-testid="question-done-defaults"]', 5000);
        await snap('p41-first-visit-done-defaults-1280.png', '끝 화면: "기본값으로 둔 조건: 아파트 · 30평대 [바꾸기]"');
      });
      await step('P41 내 AI로 채우기 캡처', async () => {
        await prep(1280, 1, 'baseline', { firstVisitDismissed: true });
        await openSheet();
        await snap('p41-ai-fill-step1-1280.png', '1단계 [안내문 복사] · MCP 한 줄 + [내 AI 연결]');
        await paste(ANSWER);
        await snap('p41-ai-fill-step2-1280.png', '2단계: AI 답을 통째로 붙여 넣음(앞뒤 글 섞임)');
        await paste('```propedia\n{"v":1,"fields":{"listing.use":\n```');
        await click('[data-testid="ai-fill-read"]', 500);
        await waitFor('[data-testid="ai-fill-error"]', 5000);
        await snap('p41-ai-fill-error-1280.png', '못 읽음: "조건 묶음을 찾지 못했어요. AI에게 안내문을 다시 주고 답을 통째로 붙여 넣어 주세요."');
      });
      await step('P41 조건 링크 미리보기 캡처', async () => {
        await prep(1280, 1, 'baseline', { firstVisitDismissed: true });
        await open(AI_LINK, '[data-testid="link-preview"]', 900);
        await snap('p41-link-preview-ai-1280.png', 'AI가 만든 조건 링크: StatTile 새로 채움·바뀜·그대로 둠, 목록·출처 배지');
        await prep(900, 1, null, { firstVisitDismissed: true });
        await open(SHARED_LINK, '[data-testid="link-preview"]', 900);
        await snap('p41-link-preview-shared-900.png', '공유받은 조건 링크(900px)');
      });
      await step('P41 설정·은마 캡처', async () => {
        await prep(1280, 1, 'baseline', { firstVisitDismissed: true });
        await open('/settings/ai', '[data-testid="settings-ai"]', 900);
        await click('[data-testid="settings-ai-apps"] button', 400);
        await snap('p41-settings-ai-1280.png', "설정 '내 AI 연결': MCP 주소·[복사]·읽기 전용 두 줄·AI 앱별 연결 방법(앱 이름 + 일반 문장만)");
        await evalJs(`localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1'); true`);
        await open(PRO_HOME,MAP, 800);
        await click('#left-tab-projects', 500);
        await click('[data-testid="dash-projects-view-notices"]', 600);
        await evalJs(`document.querySelector('[data-testid="feed-list-more"]')?.click(); true`);
        await sleep(500);
        await waitFor('[data-testid="feed-card"][data-doc*="seoul-2025-655"] [data-testid="feed-number-note"]', 5000);
        await evalJs(`document.querySelector('[data-testid="feed-card"][data-doc*="seoul-2025-655"]').scrollIntoView({ block: 'center' }); true`);
        await sleep(400);
        await snap('p41-eunma-feed-note-1280.png', '은마 결정 고시 피드 항목: "세대수 5,893세대 · 건축위원회 심의에서 최종 결정(10쪽)"');
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P41 내 AI로 채우기·조건 링크·설정 내 AI 연결',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p41`)가 잰다. 캡처는 docs/screens/review/p41-*.png(git에 넣지 않음).',
        `검사: 시트(1단계·못 읽음·미리보기)·조건 링크 미리보기(AI·공유)·설정 '내 AI 연결' × 900·1280·1440 × 글자 3단계 = ${combos.length}건. 가로 넘침 없음, 글자 예산(ai-fill 180자 — 안내문 본문·단추 이름 제외, 제목 12자).`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 예산(공백 제외, 이름·단추 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 | 한도 |',
        '|---|---|---:|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} | ${b.area === 'ai-fill' ? 180 : '-'} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'AIFILL_P41.md'), md, mode);
      tally.add('AIFILL_P41.md', combos.length + shots.length, bad.length + shots.filter((x) => x.overflow).length);
      if (bad.length || shots.some((x) => x.overflow)) {
        process.exitCode = 1;
        console.error(`P41 시트·미리보기·설정 문제 ${bad.length}건(docs/review/AIFILL_P41.md)`);
      } else console.log(`P41 시트·미리보기·설정 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P42: '내 AI로 채우기' 연결 코드 탭(코드 표시·만료·오류) × 900·1280·1440 × 글자 3단계 — 가로 넘침·글자 예산(connect-tab 120자)
    //      + 캡처(연결 코드·받은 조건 미리보기·만료·오류·900×1.25·저장소 없음·설정·은마 철거). 미리보기 서버는 메모리 저장소(PROPEDIA_CONNECT_DEV=memory).
    //      만료·오류는 페이지의 fetch를 바꿔 만든다(만료 = 받기가 gone, 오류 = 코드 받기 네 번 실패). AI 보내기는 이 스크립트가 /api/mcp에 send_conditions.
    if (runs('p42') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const prep = async (width: number, scale: number, preset: PresetId | null = 'baseline') => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); document.cookie = '${REVIEW_CONNECT_OFF_COOKIE}; max-age=0; path=/';${preset ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(preset))});` : ''} localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true }))}); true`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      /** 지도 → 내 조건 → [내 AI로 채우기] 시트(연결 코드 탭이 기본) */
      const openSheet = async () => {
        await s('Page.navigate', { url: `${origin}${PRO_HOME}` });
        await waitFor(MAP);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(600);
        await click('[data-testid="my-conditions"]', 900);
        await waitFor('[data-testid="condition-panel"]', 10_000);
        await click('[data-testid="panel-ai-fill"]', 700);
        await waitFor('[data-testid="ai-fill-sheet"]', 10_000);
      };
      /**
       * 페이지 fetch 바꾸기(배치 검사용 — 서버의 코드 발급 횟수 제한(IP당 1분 5회)을 쓰지 않게 발급도 가짜로):
       * 'wait' = 가짜 코드 + 받기 waiting · 'gone' = 가짜 코드 + 받기 gone(만료) · 'fail' = 코드 받기가 늘 실패(오류)
       */
      const fakeFetch = (kind: 'wait' | 'gone' | 'fail') =>
        evalJs(
          `(() => { const f = window.fetch; const j = (o) => Promise.resolve(new Response(JSON.stringify(o), { status: 200 })); window.fetch = (u, i) => { const p = String(u); ${
            kind === 'fail'
              ? `if (p === '/api/connect') return Promise.reject(new TypeError('network'));`
              : `if (p === '/api/connect') return j({ code: '482915', secret: '${'A'.repeat(43)}', expiresAt: new Date(Date.now() + 600000).toISOString() }); if (p === '/api/connect/take') return j({ status: '${kind === 'gone' ? 'gone' : 'waiting'}' });`
          } return f(u, i); }; return true; })()`,
        );
      const toState = async (state: 'code' | 'expired' | 'error', real = false) => {
        await waitFor('[data-testid="connect-get"]', 15_000);
        if (!real) await fakeFetch(state === 'error' ? 'fail' : state === 'expired' ? 'gone' : 'wait');
        await click('[data-testid="connect-get"]', 700);
        await waitFor(state === 'code' ? '[data-testid="connect-code"]' : state === 'expired' ? '[data-testid="connect-expired"]' : '[data-testid="connect-error"]', 15_000);
        await sleep(300);
      };
      const combo = async (state: string, width: number, scale: number) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const ms = (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === 'connect-tab' || m.area === 'ai-fill');
        for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
        const problems = [
          ...(r.overflow ? ['가로 넘침'] : []),
          ...(ms.some((m) => m.area === 'connect-tab') ? [] : ['connect-tab 영역 없음']),
          ...budgetProblems(ms).map((p) => `${p.area} ${p.detail}`),
        ];
        combos.push({ state, width, scale, overflow: r.overflow, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P42] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      /** AI 자리: 화면의 코드로 /api/mcp send_conditions(메모리 저장소) */
      const aiSend = async () => {
        const code = (await evalJs<string>(`document.querySelector('[data-testid="connect-code"]').textContent`)).replace(/\s/g, '');
        const body = {
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'send_conditions',
            arguments: {
              code,
              fields: {
                'listing.use': { value: 'jeonse', said: true },
                'regions.band': { value: ['20', '30'] },
                'conditions.dongs': { value: ['역삼동', '대치'], said: true },
                'pref.elementary': { value: 'nice' },
              },
            },
          },
        };
        const r = await fetch(`${origin}/api/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) });
        const j = (await r.json()) as { result?: { structuredContent?: { status?: string } } };
        if (j.result?.structuredContent?.status !== 'ok') throw new Error(`send_conditions가 실패했어요: ${JSON.stringify(j).slice(0, 200)}`);
      };
      for (const width of [900, 1280, 1440])
        for (const scale of [1, 1.125, 1.25])
          for (const state of ['code', 'expired', 'error'] as const)
            await step(`P42 연결 코드 ${state} ${width}×${scale}`, async () => {
              await prep(width, scale);
              await openSheet();
              await toState(state);
              await combo(state === 'code' ? '코드 표시' : state === 'expired' ? '만료' : '오류', width, scale);
            });
      await step('P42 연결 코드 캡처', async () => {
        await prep(1280, 1);
        await openSheet();
        // 진짜 서버로 발급(메모리 저장소) — 아래 AI 보내기가 이 코드로 간다
        await toState('code', true);
        await snap('p42-connect-code-1280.png', '연결 코드 탭: 큰 글씨 코드·남은 시간·[복사]·[새 코드]·안내 한 줄');
        await aiSend();
        await waitFor('[data-testid="connect-arrived"]', 10_000);
        await click('[data-testid="connect-view"]', 900);
        await waitFor('[data-testid="link-preview"][data-variant="connect"]', 10_000);
        await snap('p42-connect-preview-1280.png', '연결 코드로 받은 조건 미리보기: "AI가 연결 코드로 보낸 조건이에요"');
        await prep(1280, 1);
        await openSheet();
        await toState('expired');
        await snap('p42-connect-expired-1280.png', '"코드 시간이 지났어요" + [새 코드]');
        await prep(1280, 1);
        await openSheet();
        await toState('error');
        await snap('p42-connect-error-1280.png', '"연결이 잠시 안 돼요. 링크·붙여넣기를 써 주세요" + [링크·붙여넣기로]');
        await prep(900, 1.25);
        await openSheet();
        await toState('code');
        await snap('p42-connect-code-900-x1.25.png', '연결 코드 탭 900px · 글자 아주 크게');
      });
      await step('P42 저장소 없음·설정 캡처', async () => {
        await prep(1280, 1);
        await evalJs(`document.cookie = '${REVIEW_CONNECT_OFF_COOKIE}; path=/'; true`);
        await openSheet();
        await sleep(800);
        if (await evalJs<boolean>(`!!document.querySelector('[data-testid="ai-fill-tabs"]')`)) throw new Error('저장소가 없는데 탭이 보여요');
        await snap('p42-ai-fill-disabled-1280.png', '저장소 없음(/api/connect/status enabled false): 탭 없이 P41 화면 그대로');
        await evalJs(`document.cookie = '${REVIEW_CONNECT_OFF_COOKIE}; max-age=0; path=/'; true`);
        await prep(1280, 1);
        await s('Page.navigate', { url: `${origin}/settings/ai` });
        await waitFor('[data-testid="settings-ai-connect-line"]', 15_000);
        await sleep(600);
        await snap('p42-settings-ai-1280.png', "설정 '내 AI 연결': 연결 코드가 켜져 있을 때 한 줄 더");
      });
      await step('P42 은마 철거 건물 캡처', async () => {
        const DAECHI = '1168010600';
        const CENTER: [number, number] = [127.065379, 37.497435];
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true }))}); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1'); true`,
        );
        await s('Page.navigate', { url: `${origin}/analyze/map?bjd=${DAECHI}&v=3d&fv=plan&c=${CENTER[0]},${CENTER[1]}&z=15.60&debug=1` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await waitMapReady({ view: '3d', building: DAECHI, futureView: 'plan', futureCount: REAL_FUTURE_COUNT });
        await sleep(1500);
        await evalJs(`document.querySelector('[data-testid="left-collapse"]')?.click(); document.querySelector('[data-testid="inspector-collapse"]')?.click(); document.querySelector('[data-testid="fit-legend-toggle"][aria-expanded="true"]')?.click(); true`);
        await sleep(800);
        for (let i = 0; i < 2; i++) {
          await evalJs(`window.__propediaMap.jumpTo({ center: ${JSON.stringify(CENTER)}, zoom: 15.6, pitch: 55, bearing: -20 }); true`);
          await sleep(2500);
        }
        const n = await evalJs<number>(`(() => { const m = window.__propediaMap; return m.getLayer('bld-demolish') ? m.queryRenderedFeatures({ layers: ['bld-demolish'] }).length : -1; })()`);
        // P60 D229: 은마는 계획 모형이 있어 철거 건물을 흐리게가 아니라 숨긴다 — 흐리게 0개면 모형 동이 보이는지로 판정
        const mm = await evalJs<number>(EUNMA_MASSING_PROBE);
        await snap('p42-eunma-demolish-1280.png', `계획 보기 3D: 은마 철거 건물 — 흐리게 ${n}개 · 계획 모형 동 ${mm}개(P60부터 모형이 있으면 철거 건물은 숨김)`);
        if (n <= 0 && mm <= 0) throw new Error(`은마 철거 건물(흐리게)도 계획 모형도 안 보여요(${n}·${mm})`);
        console.log(`[P42] bld-demolish 화면 도형 ${n}개 · 은마 계획 모형 동 ${mm}개`);
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P42 연결 코드 탭·받은 조건 미리보기·저장소 없음·설정·은마 철거',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p42`)가 잰다. 미리보기 서버는 연결 코드 메모리 저장소로 띄운다(PROPEDIA_CONNECT_DEV=memory). 캡처는 docs/screens/review/p42-*.png(git에 넣지 않음).',
        `검사: 연결 코드 탭(코드 표시·만료·오류) × 900·1280·1440 × 글자 3단계 = ${combos.length}건. 가로 넘침 없음, 글자 예산 connect-tab 120자(코드 숫자·남은 시간 제외)·ai-fill 180자.`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 예산(공백 제외, 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 | 한도 |',
        '|---|---|---:|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} | ${b.area === 'connect-tab' ? 120 : 180} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'CONNECT_P42.md'), md, mode);
      tally.add('CONNECT_P42.md', combos.length + shots.length, bad.length + shots.filter((x) => x.overflow).length);
      if (bad.length || shots.some((x) => x.overflow)) {
        process.exitCode = 1;
        console.error(`P42 연결 코드 문제 ${bad.length}건(docs/review/CONNECT_P42.md)`);
      } else console.log(`P42 연결 코드 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P42d: 추론 항목(AI가 추론 + why)이 있는 조건 링크 미리보기·내 조건 패널(배지 → why) × 900·1280·1440 × 글자 3단계 —
    //       가로 넘침·글자 예산(link-preview 제목·condition-panel 200자, why는 데이터라 뺌) + 캡처 5장(docs/review/INFER_P42D.md)
    if (runs('p42d') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const prep = async (width: number, scale: number, preset: PresetId | null) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear();${preset ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson(preset))});` : ''} localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true }))}); true`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const combo = async (state: string, width: number, scale: number, area: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const ms = (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === area);
        for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
        const problems = [...(r.overflow ? ['가로 넘침'] : []), ...(ms.length ? [] : [`${area} 영역 없음`]), ...budgetProblems(ms).map((p) => `${p.area} ${p.detail}`)];
        combos.push({ state, width, scale, overflow: r.overflow, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P42d] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      // 추론 4개(+ why 3개) + 내가 말함 1개 — 빈 프로필에서 열어 모두 '새로 채움'
      const INFER_LINK = `/#c=${encodeLink({
        'listing.use': { value: 'live', s: 'llm', why: '아이가 곧 초등학교에 들어간다고 해서 학교 가까운 곳에서 실제로 살 집을 찾는 것으로 봤어요' },
        'listing.assetTypes': { value: ['apartment'], s: 'llm', why: '오피스텔 이야기는 한 번도 없었어요' },
        'regions.band': { value: ['30'], s: 'llm', why: '네 식구라고 해서 방 세 개쯤으로 봤어요' },
        'conditions.moveIn': { value: 'within_1y', s: 'llm' },
        'conditions.dongs': { value: ['1168010100'], s: 'said' },
      })}`;
      const openPreview = async () => {
        await s('Page.navigate', { url: `${origin}${INFER_LINK}` });
        await waitFor('[data-testid="link-preview"]');
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(700);
        if (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="link-preview-inferred-head"]')`))) throw new Error('추론 머리 줄이 없어요');
      };
      /** 미리보기 [빈 칸만 채우기] → 빈 칸 팝업 닫기 → 내 조건 패널 → 활용 방식 줄 'AI가 추론' 배지 포커스(why) */
      const openPanelWhy = async () => {
        await click('[data-testid="link-fill"]', 900);
        await evalJs(`document.querySelector('[data-testid="question-close"]')?.click(); true`);
        await sleep(500);
        await waitFor(MAP);
        await click('[data-testid="my-conditions"]', 900);
        await waitFor('[data-testid="condition-panel"]', 10_000);
        await evalJs(`document.querySelector('[data-testid="condition-row-listing.use"] [data-testid="condition-row-source"]')?.focus(); true`);
        await waitFor('[data-testid="condition-row-listing.use"] [data-testid="condition-row-source-explain"]', 5000);
        await sleep(300);
      };
      for (const width of [900, 1280, 1440])
        for (const scale of [1, 1.125, 1.25])
          await step(`P42d 추론 미리보기·패널 ${width}×${scale}`, async () => {
            await prep(width, scale, null);
            await openPreview();
            await combo('추론 미리보기', width, scale, 'link-preview');
            await openPanelWhy();
            await combo('패널 추론 까닭', width, scale, 'condition-panel');
          });
      await step('P42d 캡처', async () => {
        await prep(1280, 1, null);
        await openPreview();
        await evalJs(`document.querySelector('[data-testid="link-preview-why"]')?.click(); true`);
        await sleep(300);
        await snap('p42d-preview-inferred-1280.png', "추론 4개 미리보기: 맨 위 한 줄·StatTile 4칸(한 줄)·'AI가 추론' 배지·why 줄(첫 줄은 눌러 전체)");
        await openPanelWhy();
        await snap('p42d-panel-inferred-why-1280.png', "내 조건 패널: 활용 방식 'AI가 추론' 배지 → 추론한 까닭");
        await prep(900, 1, null);
        await openPreview();
        const cols = await evalJs<string>(`getComputedStyle(document.querySelector('[data-testid="link-stats"]')).gridTemplateColumns.split(' ').length`);
        await snap('p42d-preview-inferred-900.png', `900px 미리보기: StatTile 2×2(열 ${cols}개)`);
        if (String(cols) !== '2') throw new Error(`900px StatTile 열이 2가 아니에요(${cols})`);
        await prep(1280, 1, 'baseline');
        await s('Page.navigate', { url: `${origin}${PRO_HOME}` });
        await waitFor(MAP);
        await click('[data-testid="my-conditions"]', 900);
        await waitFor('[data-testid="condition-panel"]', 10_000);
        await click('[data-testid="panel-ai-fill"]', 700);
        await waitFor('[data-testid="ai-fill-sheet"]', 10_000);
        await sleep(400);
        await evalJs(`document.querySelector('[data-testid="ai-fill-tab-paste"]')?.click(); true`);
        await sleep(300);
        await evalJs(`(() => { const b = document.querySelector('[data-testid="ai-fill-guide"] button'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); return true; })()`);
        await sleep(500);
        await evalJs(`document.querySelector('[data-testid="ai-fill-guide-text"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
        await snap('p42d-ai-fill-guide-1280.png', "'내 AI로 채우기' 안내문 보기: 새 '지켜 주세요'(말함 → 추론 + why → 근거 없으면 비움)");
      });
      await step('P42d 은마 철거 후보 캡처', async () => {
        const DAECHI = '1168010600';
        const CENTER: [number, number] = [127.065379, 37.497435];
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true }))}); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1'); true`,
        );
        await s('Page.navigate', { url: `${origin}/analyze/map?bjd=${DAECHI}&v=3d&fv=plan&c=${CENTER[0]},${CENTER[1]}&z=15.60&debug=1` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await waitMapReady({ view: '3d', building: DAECHI, futureView: 'plan', futureCount: REAL_FUTURE_COUNT });
        await sleep(1500);
        await evalJs(`document.querySelector('[data-testid="left-collapse"]')?.click(); document.querySelector('[data-testid="inspector-collapse"]')?.click(); document.querySelector('[data-testid="fit-legend-toggle"][aria-expanded="true"]')?.click(); true`);
        await sleep(800);
        for (let i = 0; i < 2; i++) {
          await evalJs(`window.__propediaMap.jumpTo({ center: ${JSON.stringify(CENTER)}, zoom: 15.6, pitch: 55, bearing: -20 }); true`);
          await sleep(2500);
        }
        const n = await evalJs<number>(`(() => { const m = window.__propediaMap; return m.getLayer('bld-demolish') ? m.queryRenderedFeatures({ layers: ['bld-demolish'] }).length : -1; })()`);
        const mm = await evalJs<number>(EUNMA_MASSING_PROBE);
        await snap('p42d-eunma-candidates-1280.png', `계획 보기 3D: 철거 표시(사업 파일 demolish — P43부터 48동) — 흐리게 ${n}개 · 계획 모형 동 ${mm}개(P60 D229: 모형이 있으면 철거 건물은 숨김)`);
        if (n <= 0 && mm <= 0) throw new Error(`은마 철거 건물(흐리게)도 계획 모형도 안 보여요(${n}·${mm})`);
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P42d 추론 항목 미리보기·내 조건 패널(배지 → 까닭)·새 안내문·은마 후보',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p42d`)가 잰다. 캡처는 docs/screens/review/p42d-*.png(git에 넣지 않음).',
        `검사: 추론 4개(why 3개) 조건 링크 미리보기 + 적용 뒤 내 조건 패널 'AI가 추론' 배지 까닭 × 900·1280·1440 × 글자 3단계 = ${combos.length}건. 가로 넘침 없음, 글자 예산(why는 데이터라 뺌).`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 예산(공백 제외, 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 |',
        '|---|---|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'INFER_P42D.md'), md, mode);
      tally.add('INFER_P42D.md', combos.length + shots.length, bad.length + shots.filter((x) => x.overflow).length);
      if (bad.length || shots.some((x) => x.overflow)) {
        process.exitCode = 1;
        console.error(`P42d 추론 화면 문제 ${bad.length}건(docs/review/INFER_P42D.md)`);
      } else console.log(`P42d 추론 화면 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P43: 왼쪽 '관심' 탭(빈·있음)·흐름 카드 3장(기본·② 펼침·③ 펼침)·중개사 0곳 × 900·1280·1440 × 글자 3단계 —
    //      가로 넘침·글자 예산(interest-tab 비었을 때 80·목록 120, interest-flow 기본 200) + 캡처 9장(docs/review/INTEREST_P43.md)
    if (runs('p43') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      // 관심 5곳(색 섞임): 기준 시나리오 2곳(노랑·빨강) + 초록·노랑·회색 1곳씩(2026-11-23 자료로 고른 id — 캡처용)
      const EXTRA_FAVS = [
        { id: 'aptseq:11680-141', bjd_code: '1168010800' },
        { id: 'kapt:A10019883', bjd_code: '1168010100' },
        { id: 'kapt:A10019854', bjd_code: '1168011800' },
      ];
      const FAV1 = presetById('baseline').build().favorites.find((f) => f.kind === 'complex')!;
      type FavMode = 'none' | 'preset' | 'five';
      const prep = async (width: number, scale: number, fav: FavMode, open?: [boolean, boolean, boolean]) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const ui: Record<string, unknown> = { fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true };
        if (open) ui.interestOpen = { [FAV1.id]: open };
        const extra = fav === 'five' ? EXTRA_FAVS : [];
        await evalJs(
          `(() => { localStorage.clear(); const st = JSON.parse(${JSON.stringify(persistedJson('baseline'))}); ` +
            `${fav === 'none' ? 'st.state.favorites = [];' : ''}` +
            `for (const [i, e] of ${JSON.stringify(extra)}.entries()) st.state.favorites.push({ key: 'complex:' + e.id, kind: 'complex', id: e.id, bjd_code: e.bjd_code, added_at: '2026-11-2' + (i + 1) + 'T00:00:00.000Z', order: st.state.favorites.length });` +
            `localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, JSON.stringify(st)); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(ui))}); return true; })()`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      /** area = 글자 예산을 잴 영역(펼친 상태는 기본 상태 예산 대상이 아니라 null — 넘침만) */
      const combo = async (state: string, width: number, scale: number, area: string | null, max?: number) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const ms = area ? (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === area) : [];
        for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
        const over = max !== undefined ? ms.filter((m) => netChars(m) > max).map((m) => `${m.area} ${netChars(m)}자 > ${max}`) : [];
        const problems = [
          ...(r.overflow ? ['가로 넘침'] : []),
          ...(area && !ms.length ? [`${area} 영역 없음`] : []),
          ...(max === undefined ? budgetProblems(ms).map((p) => `${p.area} ${p.detail}`) : over),
        ];
        combos.push({ state, width, scale, overflow: r.overflow, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P43] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      const openTab = async () => {
        await s('Page.navigate', { url: `${origin}${PRO_HOME}` });
        await waitFor(MAP);
        await click('[data-testid="left-tab-favorites"]', 800);
        await waitFor('[data-testid="interest-tab"]', 15_000);
        await sleep(600);
      };
      const openFlow = async (ready = '[data-testid="interest-flow"] [data-testid="dash-card-stats"]') => {
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(`cx:${FAV1.id}`)}` });
        await waitFor(MAP);
        await waitFor(ready, 20_000);
        await sleep(600);
      };
      for (const width of [900, 1280, 1440])
        for (const scale of [1, 1.125, 1.25])
          await step(`P43 관심 탭·흐름 카드 ${width}×${scale}`, async () => {
            await prep(width, scale, 'none');
            await openTab();
            await combo('관심 탭(빈)', width, scale, 'interest-tab', INTEREST_TAB_EMPTY_MAX);
            await prep(width, scale, 'five');
            await openTab();
            await combo('관심 탭(5곳)', width, scale, 'interest-tab');
            await prep(width, scale, 'preset');
            await openFlow();
            await combo('흐름 카드 기본(①만 펼침)', width, scale, 'interest-flow');
            await click('[data-testid="flow-card-2-toggle"]', 900);
            await waitFor('[data-testid="agents-body"]', 15_000);
            await combo('② 근처 중개사 펼침', width, scale, null);
            await click('[data-testid="flow-card-3-toggle"]', 900);
            await waitFor('[data-testid="talk-body"]', 15_000);
            await combo('③ 대화 준비 펼침', width, scale, null);
          });
      // 중개사 0곳: 실제 자료에는 같은 동에 등록된 사무소가 0곳인 단지가 없다(14개 동 모두 9곳 이상). 검사·캡처용으로만
      // 이 탭의 브라우저에서 자곡동(관심 1번 단지의 동) 사무소를 brokers.json 응답에서 빼서 그린다(파일·배포 자료는 그대로).
      const HIDE_DONG = FAV1.bjd_code;
      const hideScript = `(() => { const of = window.fetch; window.fetch = async (i, o) => { const r = await of(i, o); if (String(typeof i === 'string' ? i : i.url).includes('/data/gangnam/brokers.json')) { const j = await r.clone().json(); j.brokers = j.brokers.filter((b) => b.bjd_code !== '${HIDE_DONG}'); return new Response(JSON.stringify(j), { status: 200, headers: { 'content-type': 'application/json' } }); } return r; }; })();`;
      const withNoAgents = async (fn: () => Promise<void>) => {
        const { identifier } = (await s('Page.addScriptToEvaluateOnNewDocument', { source: hideScript })) as { identifier: string };
        try {
          await fn();
        } finally {
          await s('Page.removeScriptToEvaluateOnNewDocument', { identifier });
        }
      };
      for (const width of [900, 1280, 1440])
        for (const scale of [1, 1.125, 1.25])
          await step(`P43 중개사 0곳 ${width}×${scale}`, async () => {
            await withNoAgents(async () => {
              await prep(width, scale, 'preset', [true, true, false]);
              await openFlow();
              await waitFor('[data-testid="agents-none"]', 15_000);
              await combo('② 중개사 0곳(검사용)', width, scale, null);
            });
          });
      await step('P43 캡처', async () => {
        await prep(1280, 1, 'none');
        await openTab();
        await snap('p43-interest-empty-1280.png', "왼쪽 '관심' 탭 비었을 때: 두 줄 안내(단추 없음)");
        await prep(1280, 1, 'five');
        await openTab();
        await snap('p43-interest-list-1280.png', '관심 5곳(초록·노랑·빨강·회색 섞임): StatTile 3 · 정렬 [담은 순 | 가나다] · 목록');
        await prep(1280, 1, 'preset');
        await openFlow();
        await snap('p43-flow-step1-1280.png', '흐름 카드 ① 단지 확인(기본 펼침) · ② ③ 머리만, 단계 표시 1/3·2/3·3/3');
        await click('[data-testid="flow-card-2-toggle"]', 1200);
        await waitFor('[data-testid="agents-body"]', 15_000);
        const dots = await evalJs<number>(`document.querySelectorAll('[data-testid="broker-dot"]').length`);
        await snap('p43-flow-agents-1280.png', `② 근처 중개사 펼침: 가까운 순 7곳 + [더 보기], 지도 회색 점 ${dots}개(번호 없음)`);
        if (dots <= 0) throw new Error('지도 중개사 점이 없어요');
        await click('[data-testid="flow-card-2-toggle"]', 600);
        const after = await evalJs<number>(`document.querySelectorAll('[data-testid="broker-dot"]').length`);
        if (after !== 0) throw new Error(`카드를 접었는데 지도 점이 남았어요(${after})`);
        await click('[data-testid="flow-card-3-toggle"]', 1000);
        await waitFor('[data-testid="talk-body"]', 15_000);
        await evalJs(`(() => { const b = [...document.querySelectorAll('[data-testid="talk-asked"]')]; b[0]?.click(); b[2]?.click(); return true; })()`);
        await sleep(300);
        await evalJs(`document.querySelector('[data-testid="flow-card-3"]')?.scrollIntoView({ block: 'start' }); true`);
        await sleep(300);
        await snap('p43-flow-talk-1280.png', '③ 대화 준비 펼침: 물어볼 것 7개 + [더 보기](2개 물어봤음 체크) · 내 조건 요약 · 예산 범위 끔 · 대본 접힘');
        await prep(900, 1.25, 'preset');
        await openFlow();
        await snap('p43-flow-900-x1.25.png', '900px·아주 크게: 흐름 카드(인스펙터가 펼쳐지면 왼쪽 패널은 아이콘 줄)');
        await prep(1280, 1, 'five');
        await s('Page.navigate', { url: `${origin}/?d=1168010800&z=15.2&c=127.0335,37.5170` });
        await waitFor(MAP);
        await sleep(1500);
        const stars = await evalJs<number>(`document.querySelectorAll('[data-testid="fav-star-marker"]').length`);
        await snap('p43-interest-map-star-1280.png', `논현동 범위: 관심 단지 핀 위 ★(핀 크기·색 그대로) — 별 ${stars}개`);
      });
      await step('P43 중개사 0곳 캡처', async () => {
        await withNoAgents(async () => {
          await prep(1280, 1, 'preset', [false, true, false]);
          await openFlow('[data-testid="interest-flow"] [data-testid="agents-body"]');
          await waitFor('[data-testid="agents-none"]', 15_000);
          await snap('p43-flow-agents-none-1280.png', `② 중개사 0곳 안내(검사용: 이 탭에서만 ${HIDE_DONG} 사무소를 뺌 — 실제 자료에는 0곳인 단지가 없음)`);
        });
      });
      await step('P43 은마 철거 48동 캡처', async () => {
        const DAECHI = '1168010600';
        const CENTER: [number, number] = [127.065379, 37.497435];
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true }))}); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1'); true`,
        );
        await s('Page.navigate', { url: `${origin}/analyze/map?bjd=${DAECHI}&v=3d&fv=plan&c=${CENTER[0]},${CENTER[1]}&z=15.60&debug=1` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await waitMapReady({ view: '3d', building: DAECHI, futureView: 'plan', futureCount: REAL_FUTURE_COUNT });
        await sleep(1500);
        await evalJs(`document.querySelector('[data-testid="left-collapse"]')?.click(); document.querySelector('[data-testid="inspector-collapse"]')?.click(); document.querySelector('[data-testid="fit-legend-toggle"][aria-expanded="true"]')?.click(); true`);
        await sleep(800);
        for (let i = 0; i < 2; i++) {
          await evalJs(`window.__propediaMap.jumpTo({ center: ${JSON.stringify(CENTER)}, zoom: 15.6, pitch: 55, bearing: -20 }); true`);
          await sleep(2500);
        }
        const r = await evalJs<{ n: number; ids: number; flat: number }>(
          `(() => { const m = window.__propediaMap; if (!m.getLayer('bld-demolish')) return { n: -1, ids: 0, flat: 0 }; const f = m.queryRenderedFeatures({ layers: ['bld-demolish'] }); const ids = new Set(f.map((x) => x.properties.id)); const flat = new Set(f.filter((x) => x.properties.height_basis === 'none').map((x) => x.properties.id)); return { n: f.length, ids: ids.size, flat: flat.size }; })()`,
        );
        const mm = await evalJs<number>(EUNMA_MASSING_PROBE);
        await snap('p43-eunma-demolish-48-1280.png', `계획 보기 3D: 은마 철거 48동 — 흐리게 ${r.ids}동(높이 없는 ${r.flat}동은 바닥만) · 계획 모형 동 ${mm}개(P60 D229: 모형이 있으면 철거 건물은 숨김)`);
        if (r.n <= 0 && mm <= 0) throw new Error(`은마 철거 건물(흐리게)도 계획 모형도 안 보여요(${r.n}·${mm})`);
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        "# P43 관심 탭·흐름 카드(단지 확인·근처 중개사·대화 준비)",
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p43`)가 잰다. 캡처는 docs/screens/review/p43-*.png(git에 넣지 않음).',
        `검사: 관심 탭(빈·5곳)·흐름 카드(기본·② 펼침·③ 펼침)·중개사 0곳 × 900·1280·1440 × 글자 3단계 = ${combos.length}건. 가로 넘침 없음, 글자 예산(관심 탭 비었을 때 ${INTEREST_TAB_EMPTY_MAX}자·목록 ${TEXT_BUDGET_AREA_MAX['interest-tab']}자, 흐름 카드 기본 ${TEXT_BUDGET_AREA_MAX['interest-flow']}자 — 이름·숫자 제외).`,
        '중개사 0곳은 실제 자료에 없는 경우라 그 동 사무소를 브라우저 한 탭에서만 빼고 잰다(파일·배포 자료는 그대로).',
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 예산(공백 제외, 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 |',
        '|---|---|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'INTEREST_P43.md'), md, mode);
      tally.add('INTEREST_P43.md', combos.length + shots.length, bad.length + shots.filter((x) => x.overflow).length);
      if (bad.length || shots.some((x) => x.overflow)) {
        process.exitCode = 1;
        console.error(`P43 관심·흐름 카드 문제 ${bad.length}건(docs/review/INTEREST_P43.md)`);
      } else console.log(`P43 관심·흐름 카드 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P44: 단지 카드 '평형 정보'(접힘·펼침) × 단지 3곳(은마·래미안 레벤투스·실거래만 단지) × 900·1280·1440 × 글자 3단계 —
    //      가로 넘침·글자 예산(접힘 = inspector 160, 펼침 = area-info 120), 흐름 카드 ① 펼침 1280 + 캡처 7장(docs/review/AREA_P44.md)
    if (runs('p44') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      // 실거래만 단지: 거래된 면적 3가지 이상·위치 있음 중 id 순 첫 곳(파일에서 고름)
      const cxFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { complex_id: string; source: string; name: string; lat: number | null }[] };
      const areaFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-areas.json'), 'utf8')) as { complexes: Record<string, { areas: unknown[] }> };
      const rtms = cxFile.complexes
        .filter((c) => c.source === 'rtms_only' && c.lat !== null && (areaFile.complexes[c.complex_id]?.areas.length ?? 0) >= 3)
        .sort((a, b) => (a.complex_id < b.complex_id ? -1 : 1))[0]!;
      const SAMPLES = [
        { id: 'kapt:A13583507', label: '은마' },
        { id: 'kapt:A10019854', label: '래미안 레벤투스' },
        { id: rtms.complex_id, label: `${rtms.name}(실거래만)` },
      ];
      const prep = async (width: number, scale: number, favs: boolean) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const ui = { fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true };
        await evalJs(
          `(() => { localStorage.clear(); const st = JSON.parse(${JSON.stringify(persistedJson('baseline'))}); ${favs ? '' : 'st.state.favorites = [];'}` +
            `localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, JSON.stringify(st)); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(ui))}); return true; })()`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const combo = async (state: string, width: number, scale: number, area: string, max: number) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const ms = (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === area);
        for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
        const problems = [
          ...(r.overflow ? ['가로 넘침'] : []),
          ...(!ms.length ? [`${area} 영역 없음`] : []),
          ...ms.filter((m) => netChars(m) > max).map((m) => `${m.area} ${netChars(m)}자 > ${max}`),
          ...budgetProblems(ms).filter((p) => p.kind !== 'total').map((p) => `${p.area} ${p.detail}`),
        ];
        combos.push({ state, width, scale, overflow: r.overflow, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P44] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      const openCard = async (id: string) => {
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(`cx:${id}`)}` });
        await waitFor(MAP);
        await waitFor('[data-testid="dash-sec-area"]', 20_000);
        await sleep(600);
      };
      const expand = async () => {
        await click('[data-testid="dash-sec-area-head"]', 400);
        await waitFor('[data-testid="area-info-body"]', 15_000);
        await evalJs(`document.querySelector('[data-testid="dash-sec-area"]')?.scrollIntoView({ block: 'start' }); true`);
        await sleep(400);
      };
      for (const smp of SAMPLES)
        for (const width of [900, 1280, 1440])
          for (const scale of [1, 1.125, 1.25])
            await step(`P44 평형 정보 ${smp.label} ${width}×${scale}`, async () => {
              await prep(width, scale, false);
              await openCard(smp.id);
              // P49 D140: 단지 카드는 inspector-complex(200자)
              await combo(`${smp.label} 접힘`, width, scale, 'inspector-complex', TEXT_BUDGET_AREA_MAX['inspector-complex']!);
              await expand();
              await combo(`${smp.label} 펼침`, width, scale, 'area-info', TEXT_BUDGET_AREA_MAX['area-info']!);
            });
      const FAV1 = presetById('baseline').build().favorites.find((f) => f.kind === 'complex')!;
      const openFlow = async () => {
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(`cx:${FAV1.id}`)}` });
        await waitFor(MAP);
        await waitFor('[data-testid="interest-flow"] [data-testid="dash-sec-area"]', 20_000);
        await sleep(600);
      };
      await step('P44 흐름 카드 ① 평형 정보 1280', async () => {
        await prep(1280, 1, true);
        await openFlow();
        await combo('흐름 카드 ① 기본', 1280, 1, 'interest-flow', TEXT_BUDGET_AREA_MAX['interest-flow']!);
        await expand();
        await combo('흐름 카드 ① 평형 정보 펼침', 1280, 1, 'area-info', TEXT_BUDGET_AREA_MAX['area-info']!);
      });
      await step('P44 캡처', async () => {
        await prep(1280, 1, false);
        await openCard(SAMPLES[0]!.id);
        await evalJs(`document.querySelector('[data-testid="dash-sec-area"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
        await snap('p44-area-closed-1280.png', '은마 단지 카드: "왜 이 색이에요?" 아래 접힌 \'평형 정보\' 머리 줄(매매된 평형대 요약)');
        await expand();
        await snap('p44-area-open-eunma-1280.png', '은마 펼침: 거래된 전용면적 2줄 · 전용면적별 세대수(P44R: 맞지 않아 접힘) · 공급면적 안내 · 전용면적 기준');
        const my = await evalJs<number>(`document.querySelectorAll('[data-testid="area-my-band"]').length`);
        await snap('p44-area-my-band-1280.png', `조건 평형대 30평대(기준 시나리오): 30평대 줄에만 글자 "내 평형대" ${my}곳(색·별 없음)`);
        if (my <= 0) throw new Error('"내 평형대" 표시가 없어요(기준 시나리오 평형대 30평대)');
        await prep(1280, 1, false);
        await openCard(SAMPLES[1]!.id);
        await expand();
        await snap('p44-area-open-kapt-only-1280.png', '래미안 레벤투스: 최근 3년 거래 없음 · K-apt 세대 구성만');
        await prep(1280, 1, false);
        await openCard(SAMPLES[2]!.id);
        await expand();
        await snap('p44-area-open-rtms-1280.png', `${SAMPLES[2]!.label}: 거래 줄 7 + [더 보기], K-apt 칸 없음`);
        await prep(1280, 1, true);
        await openFlow();
        await expand();
        await snap('p44-area-flow-1280.png', '관심 단지 흐름 카드 ①: 같은 자리의 \'평형 정보\' 펼침("더 보기" 안에는 없음)');
        await prep(900, 1.25, false);
        await openCard(SAMPLES[0]!.id);
        await expand();
        await snap('p44-area-900-x1.25.png', '900px·아주 크게: 은마 평형 정보 펼침');
      });
      // P44R D104 전용면적별 세대수 네 상태(1280 × 보통): 은마 mismatch 기본·[자료 그대로 보기] 펼침, empty(id 순 첫 곳), 래미안 레벤투스 unchecked
      const kaptFile = areaFile as unknown as { complexes: Record<string, { kapt?: { check: string } }> };
      const emptyId = Object.keys(kaptFile.complexes)
        .filter((id) => kaptFile.complexes[id]!.kapt?.check === 'empty')
        .sort()[0]!;
      const kaptState = async (want: string) => {
        const got = await evalJs<string | null>(`document.querySelector('[data-testid="area-info-kapt"]')?.getAttribute('data-kapt-check') ?? null`);
        if (got !== want) throw new Error(`세대 구성 상태가 ${want}가 아니에요(${got})`);
        await evalJs(`document.querySelector('[data-testid="area-info-kapt"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
      };
      await step('P44R 세대 구성 네 상태 1280', async () => {
        await prep(1280, 1, false);
        await openCard(SAMPLES[0]!.id);
        await expand();
        await kaptState('mismatch');
        await combo('P44R 은마 mismatch 기본', 1280, 1, 'area-info', TEXT_BUDGET_AREA_MAX['area-info']!);
        await snap('p44r-area-eunma-mismatch-1280.png', '은마(mismatch): 세대 구성 네 줄을 접고 "면적 구간이 거래된 전용면적과 맞지 않아요" + [자료 그대로 보기]');
        await click('[data-testid="area-kapt-show-raw"]', 400);
        await kaptState('mismatch');
        await combo('P44R 은마 자료 그대로 보기 펼침', 1280, 1, 'area-info', TEXT_BUDGET_AREA_MAX['area-info']!);
        await snap('p44r-area-eunma-raw-1280.png', '은마 [자료 그대로 보기] 펼침: 네 줄(자료 그대로) + "자료 값 그대로예요."');
        await prep(1280, 1, false);
        await openCard(emptyId);
        await expand();
        await kaptState('empty');
        await combo(`P44R empty \`${emptyId}\``, 1280, 1, 'area-info', TEXT_BUDGET_AREA_MAX['area-info']!);
        await snap('p44r-area-empty-1280.png', `세대 구성 값이 빈 단지(empty, \`${emptyId}\`): 0세대 네 줄 없이 한 줄`);
        await prep(1280, 1, false);
        await openCard(SAMPLES[1]!.id);
        await expand();
        await kaptState('unchecked');
        await combo('P44R 래미안 레벤투스 unchecked', 1280, 1, 'area-info', TEXT_BUDGET_AREA_MAX['area-info']!);
        await snap('p44r-area-unchecked-1280.png', '래미안 레벤투스(unchecked): 네 줄 + "거래 자료가 없어 면적 기준을 맞춰 보지 못했어요."');
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        "# P44 단지 카드 '평형 정보'",
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p44`)가 잰다. 캡처는 docs/screens/review/p44-*.png(git에 넣지 않음).',
        `검사: 단지 3곳(${SAMPLES.map((x) => `${x.label} \`${x.id}\``).join(' · ')}) × 접힘·펼침 × 900·1280·1440 × 글자 3단계 + 흐름 카드 ① 1280 = ${combos.length}건.`,
        `가로 넘침 없음, 글자 예산(접힘 = 단지 카드 인스펙터 ${TEXT_BUDGET_AREA_MAX['inspector-complex']}자(P49 D140), 펼침 = area-info ${TEXT_BUDGET_AREA_MAX['area-info']}자, 흐름 카드 기본 ${TEXT_BUDGET_AREA_MAX['interest-flow']}자 — 이름·숫자·목록 데이터 제외).`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 예산(공백 제외, 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 |',
        '|---|---|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'AREA_P44.md'), md, mode);
      tally.add('AREA_P44.md', combos.length + shots.length, bad.length + shots.filter((x) => x.overflow).length);
      if (bad.length || shots.some((x) => x.overflow)) {
        process.exitCode = 1;
        console.error(`P44 평형 정보 문제 ${bad.length}건(docs/review/AREA_P44.md)`);
      } else console.log(`P44 평형 정보 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P45 근거 창 원문 쪽 이미지(D1·D9 이미지, D2 계획서·은마 DI 없음) × 1280·900 × 글자 보통·크게,
    //     "쉽게 말하면"(고시 탭 D1 → 사업 카드 개요·D10 고시 상세·D7 규제 화면·한양7차 사업 카드 기본) × 900·1280·1440 × 글자 3단계, 캡처 8장
    if (runs('p45') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; image: string; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const prep = async (width: number, scale: number) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const ui = { fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true };
        await evalJs(
          `(() => { localStorage.clear(); const st = JSON.parse(${JSON.stringify(persistedJson('baseline'))}); st.state.favorites = [];` +
            `localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, JSON.stringify(st)); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(ui))});` +
            // 화면 검사용 빌드는 가상 예시(P37)라 등록함 고시가 가상 — 실제 고시(은마 DI)를 보려고 실제 자료 키
            ` localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1'); return true; })()`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      const imageState = () =>
        evalJs<string>(
          `(() => { const i = document.querySelector('[data-testid="evidence-image"]'); if (i) return 'img:' + (i.getAttribute('data-state') || '') + ':' + (i.getAttribute('src') || ''); if (document.querySelector('[data-testid="evidence-excluded"]')) return 'none+원문 주소'; if (document.querySelector('[data-testid="evidence-no-image"]')) return 'none'; return 'modal 없음'; })()`,
        );
      const combo = async (state: string, width: number, scale: number, image: string, want: (img: string) => string | null, areas: { area: string; max: number }[]) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const all = await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`);
        const problems: string[] = [...(r.overflow ? ['가로 넘침'] : [])];
        const w = want(image);
        if (w) problems.push(w);
        for (const a of areas) {
          const ms = all.filter((m) => m.area === a.area);
          for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
          if (!ms.length) problems.push(`${a.area} 영역 없음`);
          problems.push(...ms.filter((m) => netChars(m) > a.max).map((m) => `${m.area} ${netChars(m)}자 > ${a.max}`));
          problems.push(...budgetProblems(ms).filter((p) => p.kind !== 'total').map((p) => `${p.area} ${p.detail}`));
        }
        combos.push({ state, width, scale, overflow: r.overflow, image, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P45] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const PLAIN_MAX = TEXT_BUDGET_AREA_MAX['gosi-plain']!;
      /** 사업 카드 열고 개요 펼치기(상자는 "현재 단계 근거" 아래) */
      const openProjectOverview = async (id: string) => {
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(`project:${id}`)}` });
        await waitFor(MAP);
        await waitFor('[data-testid="dash-project-card"]', 20_000);
        await sleep(500);
        await click('[data-testid="dash-project-sec-overview"] button', 500);
        await waitFor('[data-testid="dash-project-card"] [data-testid="gosi-plain"]', 15_000);
      };
      /** 고시 탭 목록에서 줄 누르기(8번째 뒤면 [더 보기]) */
      const openNoticeRow = async (doc: string) => {
        await s('Page.navigate', { url: `${origin}${PRO_HOME}` });
        await waitFor(MAP);
        await click('[data-testid="left-tab-projects"]', 400);
        await click('[data-testid="dash-projects-view-notices"]', 400);
        await waitFor('[data-testid="feed-list"]', 15_000);
        if (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="feed-card"][data-doc="${doc}"]')`))) await click('[data-testid="feed-list-more"]', 400);
        await click(`[data-testid="feed-card"][data-doc="${doc}"] button`, 600);
      };
      const openEvidenceFor = async (doc: string) => {
        if (doc === 'D1' || doc === 'D9') {
          await openProjectOverview(doc === 'D1' ? '1' : '2');
          await click('[data-testid="dash-project-card"] [data-testid="gosi-plain-open"]', 600);
        } else await openNoticeRow(doc);
        await waitFor('[data-testid="evidence-modal"]', 15_000);
        // 이미지가 오는 쪽은 다 그려질 때까지
        const t1 = Date.now();
        while (Date.now() - t1 < 10_000 && (await imageState()).startsWith('img:loading')) await sleep(200);
        await sleep(400);
      };
      const EVIDENCE = [
        { doc: 'D1', label: '한양7차 공람(D1)', want: (i: string) => (i.startsWith('img:ok:/data/pages/D1/') ? null : `이미지가 아니에요(${i})`) },
        { doc: 'D9', label: '모아타운 공람(D9)', want: (i: string) => (i.startsWith('img:ok:/data/pages/D9/') ? null : `이미지가 아니에요(${i})`) },
        { doc: 'D2', label: '계획서(D2)', want: (i: string) => (i === 'none+원문 주소' ? null : `계획서 안내가 아니에요(${i})`) },
        { doc: 'DI-seoul-2025-655', label: '은마 등록함 고시(DI)', want: (i: string) => (i === 'none' ? null : `이미지 없음 문구가 아니에요(${i})`) },
      ];
      for (const e of EVIDENCE)
        for (const width of [1280, 900])
          for (const scale of [1, 1.125])
            await step(`P45 근거 창 ${e.label} ${width}×${scale}`, async () => {
              await prep(width, scale);
              await openEvidenceFor(e.doc);
              await combo(`근거 창 ${e.label}`, width, scale, await imageState(), e.want, [{ area: 'gosi-plain', max: PLAIN_MAX }]);
            });
      const noModal = () => null;
      const PLAIN = [
        { key: 'd1', label: '고시 탭 D1 → 사업 카드 개요', open: async () => { await openNoticeRow('D1'); await waitFor('[data-testid="dash-project-card"]', 20_000); await sleep(500); await click('[data-testid="dash-project-sec-overview"] button', 500); await waitFor('[data-testid="dash-project-card"] [data-testid="gosi-plain"]', 15_000); }, areas: [{ area: 'gosi-plain', max: PLAIN_MAX }] },
        { key: 'd10', label: '고시 탭 D10 상세', open: async () => { await openNoticeRow('D10'); await waitFor('[data-testid="gosi-plain"][data-doc="D10"]', 20_000); }, areas: [{ area: 'gosi-plain', max: PLAIN_MAX }] },
        { key: 'd7', label: '규제 D7 인스펙터', open: async () => { await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent('regulation:D7')}` }); await waitFor(MAP); await waitFor('[data-testid="gosi-plain"][data-doc="D7"]', 20_000); }, areas: [{ area: 'gosi-plain', max: PLAIN_MAX }] },
        { key: 'project', label: '한양7차 사업 카드 기본', open: async () => { await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent('project:1')}` }); await waitFor(MAP); await waitFor('[data-testid="dash-project-card"]', 20_000); await sleep(600); }, areas: [{ area: 'inspector', max: TEXT_BUDGET_AREA_MAX.inspector! }] },
      ];
      for (const p of PLAIN)
        for (const width of [900, 1280, 1440])
          for (const scale of [1, 1.125, 1.25])
            await step(`P45 쉽게 말하면 ${p.label} ${width}×${scale}`, async () => {
              await prep(width, scale);
              await p.open();
              await sleep(400);
              await combo(`쉽게 말하면 ${p.label}`, width, scale, '-', noModal, p.areas);
            });
      await step('P45 캡처', async () => {
        await prep(1280, 1);
        await openEvidenceFor('D1');
        await snap('p45-evidence-d1-1280.png', '근거 창: 한양7차 공람(D1) 1쪽 원문 이미지(원본 바이트 그대로) + 오른쪽 위 "쉽게 말하면"');
        await prep(1280, 1);
        await openEvidenceFor('D2');
        await snap('p45-evidence-d2-plan-1280.png', '근거 창: 계획서(D2)는 이미지 없이 "계획서·보도자료는 원문 주소에서 볼 수 있어요." + 원문 주소');
        await prep(1280, 1);
        await openEvidenceFor('DI-seoul-2025-655');
        await snap('p45-evidence-di-none-1280.png', '근거 창: 은마 등록함 고시(DI) — 원본에 쪽 이미지가 없어 "원문 이미지는 이 앱에 없음"');
        await prep(1280, 1);
        await PLAIN[0]!.open();
        await evalJs(`document.querySelector('[data-testid="dash-project-card"] [data-testid="gosi-plain"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
        await snap('p45-plain-d1-1280.png', '고시 탭 D1 줄 → 사업 카드 "현재 단계 근거" 아래 "쉽게 말하면"(종류 한 줄 · 건별 한 줄 · 원문 안내 + [원문 보기])');
        await prep(1280, 1);
        await PLAIN[1]!.open();
        await snap('p45-plain-d10-1280.png', '고시 탭 D10 줄 → 고시 상세 인스펙터 제목 아래 "쉽게 말하면"');
        await prep(1280, 1);
        await PLAIN[2]!.open();
        await snap('p45-plain-d7-reg-1280.png', '규제 D7(조정대상지역) 인스펙터: "쉽게 말하면" 자리에 regulations.yaml 문구(새 원고 없음)');
        await prep(1280, 1);
        await openProjectOverview('1');
        await evalJs(`document.querySelector('[data-testid="dash-project-card"] [data-testid="gosi-plain"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
        await snap('p45-plain-project-1280.png', '한양7차 사업 카드: 개요 펼침 — "현재 단계 근거" 줄 바로 아래 상자(카드 기본 상태 160자 예산 때문에 접힌 개요 안)');
        await prep(900, 1.25);
        await openEvidenceFor('D9');
        await snap('p45-plain-900-x1.25.png', '900px·아주 크게: 근거 창(D9 이미지) + "쉽게 말하면"');
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P45 근거 창 원문 쪽 이미지·고시 "쉽게 말하면"',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p45`)가 잰다. 캡처는 docs/screens/review/p45-*.png(git에 넣지 않음).',
        `검사: 근거 창 4문서 × 1280·900 × 글자 보통·크게 = 16건(이미지 = 원문 쪽 이미지가 다 그려짐, 계획서는 "원문 주소" 줄, 등록함은 "이미지 없음") + "쉽게 말하면" 4자리 × 900·1280·1440 × 글자 3단계 = 36건.`,
        `가로 넘침 없음, 글자 예산(상자 gosi-plain ${PLAIN_MAX}자, 사업 카드 기본 inspector ${TEXT_BUDGET_AREA_MAX.inspector}자 — 이름·숫자·링크 이름 제외).`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 이미지 | 문제 |',
        '|---|---:|---:|---|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.image.replace(/\|/g, '/')} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 수(공백 제외, 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 |',
        '|---|---|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'GOSI_P45.md'), md, mode);
      // 계획한 52건 중 단계 예외로 행이 없는 것도 실패로 센다
      tally.add('GOSI_P45.md', 52 + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, 52 - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < 52) {
        process.exitCode = 1;
        console.error(`P45 근거 창·쉽게 말하면 문제 ${bad.length}건, 검사 ${combos.length}/52(docs/review/GOSI_P45.md)`);
      } else console.log(`P45 근거 창·쉽게 말하면 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P46 예산 팝업(첫 방문·AI 링크 뒤)·지도 위 띠 × 900·1280·1440 × 글자 3단계, 5색 범례 펼침·접힘·대출 더해 보기(자동·고정) × 1280·900,
    //     "왜 이 색이에요?" 초록·파랑 × 1280·900, 시나리오 1 파랑이 있는 동 지도 2D·3D, 캡처 10장
    if (runs('p46') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const ex = p46Examples();
      const BLUE_DONG = ex.blue?.bjd ?? '1168011200';
      /** preset null = 저장값 없음(첫 방문), 'rich' = 시나리오 1 + 보유 자산 30억(초록이 있게) */
      const prep = async (width: number, scale: number, preset: PresetId | 'rich' | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const state = preset === 'rich' ? richPersistedJson() : preset ? persistedJson(preset) : null;
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', ...prefs }))}); return true; })()`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const open = async (url: string, sel: string, extra = 800) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        await waitFor(sel);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 500) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const MAP = '[data-testid="map"][data-map-ready="1"]';
      const combo = async (state: string, width: number, scale: number, areas: { area: string; max: number | null }[], extraCheck?: () => Promise<string | null>) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const all = await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`);
        const problems: string[] = [...(r.overflow ? ['가로 넘침'] : [])];
        for (const a of areas) {
          const ms = all.filter((m) => m.area === a.area);
          for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
          if (!ms.length) problems.push(`${a.area} 영역 없음`);
          if (a.max !== null) problems.push(...ms.filter((m) => netChars(m) > a.max!).map((m) => `${m.area} ${netChars(m)}자 > ${a.max}`));
          problems.push(...budgetProblems(ms).filter((p) => p.kind !== 'total').map((p) => `${p.area} ${p.detail}`));
        }
        const w = extraCheck ? await extraCheck() : null;
        if (w) problems.push(w);
        combos.push({ state, width, scale, overflow: r.overflow, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P46] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const QP = TEXT_BUDGET_AREA_MAX['question-popup']!;
      const BB = TEXT_BUDGET_AREA_MAX['budget-banner']!;
      const budgetFirst = async () =>
        (await evalJs<boolean>(`(document.querySelector('[data-testid="question-title"]')?.textContent || '').startsWith('집 사는 데 쓸 수 있는 돈')`)) ? null : '첫 문항이 예산이 아니에요';
      const noUnknown = async () => ((await evalJs<boolean>(`!!document.querySelector('[data-testid="question-unknown"]')`)) ? "예산 문항에 '잘 모르겠어요'가 있어요" : null);
      const both = (a: () => Promise<string | null>, b: () => Promise<string | null>) => async () => (await a()) ?? (await b());
      const AI_LINK = `/#c=${encodeLink({ 'listing.use': { value: 'live', s: 'said' }, 'regions.band': { value: ['30'], s: 'llm' } })}`;
      for (const width of [900, 1280, 1440])
        for (const scale of [1, 1.125, 1.25]) {
          await step(`P46 첫 방문 예산 팝업 ${width}×${scale}`, async () => {
            await prep(width, scale, null);
            await open(PRO_HOME,'[data-testid="question-popup"]', 600);
            await evalJs(PASS_PURPOSE_JS);
            await combo('첫 방문 예산 팝업', width, scale, [{ area: 'question-popup', max: QP }], both(budgetFirst, noUnknown));
            if (width === 900 && scale === 1.25) await snap('p46-900-x1.25.png', '900px·아주 크게: 첫 방문 예산 문항(구간 5개 + 직접 입력, 잘 모르겠어요 없음)');
          });
          await step(`P46 AI 링크 뒤 예산 팝업 ${width}×${scale}`, async () => {
            await prep(width, scale, null, { firstVisitDismissed: true });
            await open(AI_LINK, '[data-testid="link-preview"]', 600);
            await click('[data-testid="link-fill"]', 900);
            await waitFor('[data-testid="question-popup"][data-reason="paste"]', 10_000);
            await combo('AI 링크 뒤 예산 팝업', width, scale, [{ area: 'question-popup', max: QP }], async () =>
              (await budgetFirst()) ?? ((await evalJs<boolean>(`!!document.querySelector('[data-testid="question-budget-ai-note"]')`)) ? null : 'AI 안내 줄이 없어요'),
            );
          });
          await step(`P46 지도 위 띠 ${width}×${scale}`, async () => {
            await prep(width, scale, null);
            await open(PRO_HOME,'[data-testid="question-popup"]', 500);
            await evalJs(PASS_PURPOSE_JS);
            await click('[data-testid="question-later"]', 600);
            await waitFor('[data-testid="budget-banner"]', 5000);
            await combo('지도 위 띠', width, scale, [{ area: 'budget-banner', max: BB }], async () => {
              const n = await evalJs<number>(`document.querySelectorAll('[data-testid="budget-banner"] button').length`);
              return n === 1 ? null : `띠 단추가 ${n}개(닫기 없이 [넣기] 하나여야 함)`;
            });
          });
        }
      const legendUrl = `/?d=${BLUE_DONG}&z=14.6`;
      for (const width of [1280, 900]) {
        await step(`P46 범례 펼침·접힘·대출 더해 보기 ${width}`, async () => {
          await prep(width, 1, 'baseline', { firstVisitDismissed: true, fitLegendCollapsed: false });
          await open(legendUrl, MAP, 1200);
          await waitFor('[data-testid="fit-legend-blue"]', 15_000);
          await combo('범례 펼침(5줄)', width, 1, [], async () => {
            // 색 줄만(아래 "위치 정보가 없는 단지" 줄도 data-count가 있어 뺀다)
            const rows = await evalJs<string[]>(
              `[...document.querySelectorAll('[data-testid="fit-legend"] [data-testid^="fit-legend-"][data-count]')].map((e) => e.getAttribute('data-testid')).filter((t) => /^fit-legend-(green|blue|yellow|red|gray)$/.test(t))`,
            );
            return rows.join(',') === 'fit-legend-green,fit-legend-blue,fit-legend-yellow,fit-legend-red,fit-legend-gray' ? null : `범례 줄 순서 ${rows.join(',')}`;
          });
          if (width === 1280) await snap('p46-legend-five-1280.png', '5색 범례: 초록 내 돈으로 · 파랑 대출을 더하면(₩, 대출 규칙 확인 전) · 노랑 · 빨강 · 회색');
          await click('[data-testid="fit-legend-loan-head"]', 500);
          await combo('대출 더해 보기(자동)', width, 1, []);
          await click('[data-testid="legend-loan-whatif-mode-fixed"]', 500);
          await combo('대출 더해 보기(금액 고정)', width, 1, []);
          if (width === 1280) await snap('p46-loan-panel-1280.png', '대출 더해 보기: [자동(집값 기준) | 금액 고정] · 대출 금액 · 연소득 · 기존 대출 월 상환액');
          await click('[data-testid="legend-loan-whatif-mode-auto"]', 400);
          await click('[data-testid="fit-legend-toggle"]', 500);
          await combo('범례 접힘(칩 한 줄)', width, 1, [], async () =>
            (await evalJs<string>(`document.querySelector('[data-testid="fit-legend"]')?.getAttribute('data-collapsed') || ''`)) === '1' ? null : '접히지 않았어요',
          );
          if (width === 1280) await snap('p46-legend-collapsed-1280.png', '접힌 색 기준 칩: "색 기준 ▸ 초록 n · 파랑 m · 노랑 k"(0 생략)');
        });
      }
      const why = async (preset: PresetId | 'rich', id: string, bjd: string, width: number, label: string, file?: string, note?: string) => {
        await prep(width, 1, preset, { firstVisitDismissed: true });
        await open(`/?d=${bjd}&sel=${encodeURIComponent(`cx:${id}`)}`, '[data-testid="dash-sec-fit-head"]', 900);
        await click('[data-testid="dash-sec-fit-head"]', 600);
        await combo(`왜 이 색이에요? ${label}`, width, 1, [], async () => {
          const st = await evalJs<string>(`document.querySelector('[data-testid="fit-why"]')?.getAttribute('data-status') || ''`);
          const want = label === '파랑' ? 'blue' : 'green';
          if (st !== want) return `색이 ${st}(기대 ${want})`;
          const line = await evalJs<boolean>(`!!document.querySelector('[data-testid="fit-why-${want === 'blue' ? 'loan' : 'cash'}"]')`);
          return line ? null : '계산 줄이 없어요';
        });
        if (file) await snap(file, note!);
      };
      for (const width of [1280, 900]) {
        if (ex.blue)
          await step(`P46 왜 이 색이에요? 파랑 ${width}`, async () =>
            why('baseline', ex.blue!.id, ex.blue!.bjd, width, '파랑', width === 1280 ? 'p46-why-blue-1280.png' : undefined, '파랑 단지 "왜 이 색이에요?": 내 돈 + 대출 추정 = 볼 수 있는 가격, 방법, 확인 전, "실제 대출 한도는 은행 심사로 정해져요."'),
          );
        if (ex.green) await step(`P46 왜 이 색이에요? 초록 ${width}`, async () => why('rich', ex.green!.id, ex.green!.bjd, width, '초록'));
      }
      await step('P46 첫 방문·AI 링크·띠 캡처', async () => {
        await prep(1280, 1, null);
        await open(PRO_HOME,'[data-testid="question-popup"]', 800);
        await evalJs(PASS_PURPOSE_JS);
        await snap('p46-first-visit-budget-1280.png', '첫 방문 1/2: "집 사는 데 쓸 수 있는 돈(보유 자산 합계)은 얼마쯤인가요?" — 구간 5개 + 직접 입력, 잘 모르겠어요 없음');
        await click('[data-testid="question-later"]', 700);
        await snap('p46-budget-banner-1280.png', '닫은 뒤 지도 위 띠: "집 사는 데 쓸 수 있는 돈을 넣어야 색이 정확해져요. [넣기]"(닫기 없음)');
        await prep(1280, 1, null, { firstVisitDismissed: true });
        await open(AI_LINK, '[data-testid="link-preview"]', 600);
        await click('[data-testid="link-fill"]', 900);
        await waitFor('[data-testid="question-popup"][data-reason="paste"]', 10_000);
        await snap('p46-ai-link-budget-1280.png', 'AI 링크 적용 뒤 팝업 첫 문항 = 예산 + "AI는 돈 정보를 받지 않아요. 여기서 직접 넣어 주세요."');
      });
      await step('P46 파랑이 있는 동 지도 2D·3D', async () => {
        await prep(1280, 1, 'baseline', { firstVisitDismissed: true, fitLegendCollapsed: false });
        await open(`/?d=${BLUE_DONG}&z=15`, MAP, 1500);
        await waitMapReady({ colorMode: 'fit', view: '2d' });
        await snap('p46-map-blue-2d-1280.png', `시나리오 1 파랑이 있는 동(${BLUE_DONG}) 2D: 파랑 핀(₩)`);
        await prep(1280, 1, 'baseline', { firstVisitDismissed: true, fitLegendCollapsed: false });
        await open(`/?d=${BLUE_DONG}&z=15.5&v=3d`, MAP, 1500);
        await waitMapReady({ colorMode: 'fit', view: '3d', building: BLUE_DONG });
        await sleep(800);
        await snap('p46-map-blue-3d-1280.png', `같은 동 3D: 단지 건물 색 = 핀과 같은 파랑`);
      });
      const bad = combos.filter((c) => c.problems.length);
      const planned = 27 + 8 + (ex.blue ? 2 : 0) + (ex.green ? 2 : 0);
      const md = [
        '# P46 예산 필수·5색·색 기준 패널',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p46`)가 잰다. 캡처는 docs/screens/review/p46-*.png(git에 넣지 않음).',
        `검사: 첫 방문 예산 팝업·AI 링크 뒤 예산 팝업·지도 위 띠 × 900·1280·1440 × 글자 3단계 = 27건 + 범례(펼침·대출 자동·고정·접힘) × 1280·900 = 8건 + "왜 이 색이에요?" 파랑·초록 × 1280·900 = 4건, 모두 ${planned}건.`,
        `예시 단지: 파랑 ${ex.blue ? `\`${ex.blue.id}\`(시나리오 1)` : '없음'} · 초록 ${ex.green ? `\`${ex.green.id}\`(시나리오 1 + 보유 자산 30억)` : '없음'}. 글자 예산 question-popup ${QP}자 · budget-banner ${BB}자(이름 제외).`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 수(공백 제외, 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 |',
        '|---|---|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'FIT_P46.md'), md, mode);
      tally.add('FIT_P46.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
        process.exitCode = 1;
        console.error(`P46 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/FIT_P46.md)`);
      } else console.log(`P46 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P47 '동별' 탭 조건 맞춤순(시나리오 1·3 + 역 가까움·신축·대단지) × 900·1280·1440 × 글자 3단계, 더 보기·신호등 필터 × 3폭,
    //     "왜 이 색이에요?" 역 가까움·신축·대단지 줄 × 1280, 옛 역 조건 저장값 안내 × 1280, 캡처 8장
    if (runs('p47') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const budgets: (AreaMeasure & { state: string })[] = [];
      const ex = p47Examples();
      const prep = async (width: number, scale: number, state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true, ...prefs }))}); return true; })()`,
        );
      };
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await evalJs<boolean>(`!!document.querySelector('${sel}')`))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const open = async (url: string, sel: string, extra = 800) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        await waitFor(sel);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 500) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      // P48 D128 본 목록은 가격 묶음(met·check·unmet) 목록 여럿 — 펼친 묶음의 줄
      const rowCount = () => evalJs<number>(`document.querySelectorAll('[data-testid="coverage-groups"] [data-coverage-list] [data-testid^="coverage-row-"]').length`);
      const combo = async (state: string, width: number, scale: number, areas: { area: string; max: number | null }[], extraCheck?: () => Promise<string | null>) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const all = await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`);
        const problems: string[] = [...(r.overflow ? ['가로 넘침'] : [])];
        for (const a of areas) {
          const ms = all.filter((m) => m.area === a.area);
          for (const m of ms) budgets.push({ state: `${state} ${width}×${scale}`, ...m });
          if (!ms.length) problems.push(`${a.area} 영역 없음`);
          if (a.max !== null) problems.push(...ms.filter((m) => netChars(m) > a.max!).map((m) => `${m.area} ${netChars(m)}자 > ${a.max}`));
          problems.push(...budgetProblems(ms).filter((p) => p.kind !== 'total').map((p) => `${p.area} ${p.detail}`));
        }
        const w = extraCheck ? await extraCheck() : null;
        if (w) problems.push(w);
        combos.push({ state, width, scale, overflow: r.overflow, problems });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P47] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const CL = TEXT_BUDGET_AREA_MAX['coverage-list']!;
      const LP = TEXT_BUDGET_AREA_MAX['left-panel']!;
      const AREAS = [{ area: 'coverage-list', max: CL }];
      const LIST = '[data-testid="coverage-groups"]';
      const noRank = async () => {
        const t = await evalJs<string>(`document.querySelector('[data-testid="coverage-view"]')?.textContent || ''`);
        return /1위|TOP|추천|베스트|순위|랭킹/.test(t) ? '순위 느낌 말이 있어요' : null;
      };
      const SC = [
        { id: 'baseline' as const, name: '시나리오 1', file: 'p47-coverage-s1-1280.png' },
        { id: 'officetel_wolse' as const, name: '시나리오 3', file: 'p47-coverage-s3-1280.png' },
      ];
      for (const sc of SC)
        for (const width of [900, 1280, 1440])
          for (const scale of [1, 1.125, 1.25])
            await step(`P47 조건 맞춤순 ${sc.name} ${width}×${scale}`, async () => {
              await prep(width, scale, p47PersistedJson(sc.id), { dongTabView: 'coverage' });
              await open(PRO_HOME,LIST, 900);
              await combo(`조건 맞춤순 ${sc.name}`, width, scale, width >= 1280 ? [...AREAS, { area: 'left-panel', max: LP }] : AREAS, async () =>
                (await noRank()) ?? ((await rowCount()) > 0 ? null : '줄이 없어요'),
              );
              if (width === 1280 && scale === 1) await snap(sc.file, `${sc.name} + 역 가까움·신축·대단지(꼭): 조건 맞춤순 — 고정 문구·범위 줄, 줄마다 신호등 점 · 단지명 · 법정동 · 맞음 a/b · n%`);
              if (sc.id === 'baseline' && width === 900 && scale === 1.25) await snap('p47-coverage-900-x1.25.png', '900px·아주 크게: 조건 맞춤순');
            });
      for (const width of [900, 1280, 1440]) {
        await step(`P47 조건 맞춤순 더 보기 ${width}`, async () => {
          await prep(width, 1, p47PersistedJson('baseline'), { dongTabView: 'coverage' });
          await open(PRO_HOME,LIST, 900);
          // P48: 더 보기는 가격 묶음마다 — 가장 큰 "가격이 안 맞아요"(기본 접힘)를 펼쳐 잰다
          const unmet = () => evalJs<number>(`document.querySelectorAll('[data-testid="coverage-list-unmet"] [data-testid^="coverage-row-"]').length`);
          await click('[data-testid="coverage-group-unmet-head"]', 600);
          const before = await unmet();
          await click('[data-testid="coverage-more-unmet"]', 600);
          const after = await unmet();
          await combo('더 보기 한 번(가격이 안 맞아요 묶음)', width, 1, AREAS, async () => (before === 50 && after === 100 ? null : `줄 수 ${before} → ${after}(50 → 100이어야 함)`));
        });
        await step(`P47 조건 맞춤순 신호등 필터 ${width}`, async () => {
          await prep(width, 1, p47PersistedJson('baseline'), { dongTabView: 'coverage', fitLegendCollapsed: false });
          await open(PRO_HOME,LIST, 900);
          await waitFor('[data-testid="fit-legend-red"]', 15_000);
          await click('[data-testid="fit-legend-red"]', 700);
          await combo('신호등 필터(빨강)', width, 1, AREAS, async () => {
            const st = await evalJs<string[]>(`[...document.querySelectorAll('[data-testid="coverage-groups"] [data-coverage-list] [data-testid^="coverage-row-"]')].map((e) => e.getAttribute('data-status'))`);
            return st.length && st.every((x) => x === 'red') ? null : `빨강만이어야 함(${[...new Set(st)].join(',') || '0줄'})`;
          });
          if (width === 1280) await snap('p47-coverage-filter-1280.png', '범례 신호등 필터(빨강)를 켠 조건 맞춤순: 빨강 줄만(필터 말고는 숨기지 않음)');
        });
      }
      await step('P47 회색 묶음 1280', async () => {
        await prep(1280, 1, p47PersistedJson('baseline'), { dongTabView: 'coverage' });
        await open(PRO_HOME,LIST, 900);
        // P49 D135: 맨 아래는 까닭 묶음 셋 — 회색 단지만 모인 ③ "판단할 자료가 없는 단지"를 편다
        const head = '[data-testid="coverage-bottom-no_data-head"]';
        await waitFor(head, 10_000);
        const before = await evalJs<string>(`document.querySelector('${head}')?.getAttribute('aria-expanded') || ''`);
        await click(head, 600);
        await evalJs(`document.querySelector('${head}')?.scrollIntoView({ block: 'start' }); true`);
        await sleep(300);
        await combo('회색 묶음 펼침', 1280, 1, AREAS, async () => {
          const main = await evalJs<string[]>(`[...document.querySelectorAll('[data-testid="coverage-groups"] [data-coverage-list] [data-testid^="coverage-row-"]')].map((e) => e.getAttribute('data-status'))`);
          const g = await evalJs<string[]>(`[...document.querySelectorAll('[data-testid="coverage-bottom-no_data-list"] [data-testid^="coverage-row-"]')].map((e) => e.getAttribute('data-status'))`);
          const after = await evalJs<string>(`document.querySelector('${head}')?.getAttribute('aria-expanded') || ''`);
          if (before !== 'false' || after !== 'true') return `묶음 펼침 ${before} → ${after}(false → true여야 함)`;
          if (main.includes('gray')) return '본 목록에 회색이 있어요';
          // ③ = 이 단지 거래 기록이 아예 없음(가격 자료 없음) — 신호등은 회색, '꼭' 조건이 안 맞으면 빨강. 가격 판정이 된 색(초록·파랑·노랑)은 없어야 함
          return g.length && g.includes('gray') && g.every((x) => x === 'gray' || x === 'red') ? null : `③ 묶음 줄 색이 회색·빨강 밖이에요(${g.length}줄)`;
        });
        await snap('p47-coverage-gray-group-1280.png', '조건 맞춤순 맨 아래 까닭 묶음 ③ "판단할 자료가 없는 단지 n곳"을 펼친 모습(기본 접힘, 묶음 안도 같은 정렬)');
      });
      const why = async (key: string, e: { id: string; bjd: string } | null, file?: string, note?: string) => {
        if (!e) throw new Error(`${key} 예시 단지가 없어요`);
        await prep(1280, 1, p47PersistedJson('baseline'));
        await open(`/?d=${e.bjd}&sel=${encodeURIComponent(`cx:${e.id}`)}`, '[data-testid="dash-sec-fit-head"]', 900);
        await click('[data-testid="dash-sec-fit-head"]', 600);
        await combo(`왜 이 색이에요? ${key}`, 1280, 1, [], async () => {
          const ok = await evalJs<boolean>(`!!document.querySelector('[data-testid="fit-item"][data-key="pref.${key}"] [data-testid="fit-item-source"]')`);
          return ok ? null : `pref.${key} 줄·출처 줄이 없어요`;
        });
        if (file) await snap(file, note!);
      };
      await step('P47 왜 이 색이에요? 역 가까움', async () => why('station_near', ex.station, 'p47-why-station-1280.png', '"역까지 직선 n m(○○역) — 기준 500m 안(걸어서 재는 거리가 아니에요)" + 출처 줄(역 대표점·강남구 밖 역 포함)'));
      await step('P47 왜 이 색이에요? 신축', async () => why('new_5y', ex.newBuild, 'p47-why-newbuild-1280.png', '"사용승인 YYYY.MM — 5년 이내" + 출처(건물 사용승인일·기준일)'));
      await step('P47 왜 이 색이에요? 대단지', async () => why('large_complex', ex.large));
      await step('P47 옛 역 조건 저장값 안내', async () => {
        await prep(1280, 1, p47LegacyPersistedJson());
        await open(PRO_HOME,'[data-testid="station-migrated-notice"]', 800);
        await combo('옛 역 조건 안내', 1280, 1, [], async () => {
          const t = await evalJs<string>(`document.querySelector('[data-testid="station-migrated-notice"]')?.textContent || ''`);
          return t.includes("역 조건을 '역 가까움 500m'로 바꿨어요") ? null : '안내 문구가 달라요';
        });
        await snap('p47-station-migrate-notice-1280.png', "옛 역 조건(역세권 10분) 저장값으로 연 화면: \"역 조건을 '역 가까움 500m'로 바꿨어요. 기준을 확인해 주세요. [바꾸기]\"(한 번)");
        await click('[data-testid="station-migrated-change"]', 900);
        await waitFor('[data-testid="condition-row-pref.station_near"]', 10_000);
        await click('[data-testid="condition-row-pref.station_near"] [data-testid="condition-row-edit"]', 600);
        await waitFor('[data-testid="panel-station-chips"]', 5000);
        await snap('p47-condition-panel-station-1280.png', '내 조건 패널 역 가까움 줄: 꼭 · 있으면 좋음 · 고르지 않음 + 기준 300·500(기본)·700·1,000m 칩, 직선거리 안내');
      });
      const bad = combos.filter((c) => c.problems.length);
      const planned = 18 + 6 + 1 + 3 + 1;
      const md = [
        '# P47 조건 맞춤순·역 가까움·신축·대단지',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p47`)가 잰다. 캡처는 docs/screens/review/p47-*.png(git에 넣지 않음).',
        `검사: 조건 맞춤순(시나리오 1·3 + 역 가까움·신축·대단지 '꼭') × 900·1280·1440 × 글자 3단계 = 18건 + 더 보기·신호등 필터 × 3폭 = 6건 + 회색 묶음 1건 + "왜 이 색이에요?" 역 가까움·신축·대단지 × 1280 = 3건 + 옛 역 조건 안내 1건, 모두 ${planned}건.`,
        `예시 단지: 역 가까움 ${ex.station ? `\`${ex.station.id}\`` : '없음'} · 신축 ${ex.newBuild ? `\`${ex.newBuild.id}\`` : '없음'} · 대단지 ${ex.large ? `\`${ex.large.id}\`` : '없음'}. 글자 예산 coverage-list ${CL}자 · left-panel ${LP}자(1280·1440, 이름 제외).`,
        '',
        '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 글자 수(공백 제외, 이름 제외)',
        '',
        '| 상태 | 영역 | 글자 | 이름 글자 |',
        '|---|---|---:|---:|',
        ...budgets.map((b) => `| ${b.state} | ${b.area} | ${netChars(b)} | ${b.nameChars} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'COVERAGE_P47.md'), md, mode);
      tally.add('COVERAGE_P47.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
        process.exitCode = 1;
        console.error(`P47 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/COVERAGE_P47.md)`);
      } else console.log(`P47 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P48 단지 고르면 줌 17·자동 레이어 켜기·되돌리기(은마 × 1280·900), 선택 중 사용자 레이어는 남음, 섹션 맨 위로 올리기
    //     (맨 아래 섹션 펼침 위치 × 1280·900 × 글자 3단계 + 움직임 줄이기 1회), 조건 맞춤순 가격 묶음 1280, 캡처 8장
    if (runs('p48') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[]; value?: string };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const positions: { width: number; scale: number; motion: string; section: string; top: number }[] = [];
      const EUNMA = 'kapt:A13583507';
      const ex = p48Example();
      const prep = async (width: number, scale: number, state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true, ...prefs }))}); return true; })()`,
        );
      };
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector('${sel}')`);
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await has(sel)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await has(sel))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const open = async (url: string, sel: string, extra = 800) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        await waitFor(sel);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 500) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const combo = async (state: string, width: number, scale: number, check: () => Promise<string[]>, value?: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const problems = [...(r.overflow ? ['가로 넘침'] : []), ...(await check())];
        combos.push({ state, width, scale, overflow: r.overflow, problems, ...(value ? { value } : {}) });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P48] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const zoomNow = () => evalJs<number>(`Number(new URLSearchParams(location.search).get('z') || 0)`);
      const urlLayers = () => evalJs<string>(`new URLSearchParams(location.search).get('layers') || ''`);
      const checked = (id: string) => evalJs<boolean | null>(`(() => { const e = document.querySelector('[data-testid="layer-toggle-${id}"]'); return e ? e.checked : null; })()`);
      const openLayers = async () => {
        // 900px(지도 mid): 인스펙터가 펼쳐지면 왼쪽 패널이 아이콘 줄이 된다(P38 F-3) — 인스펙터를 접어 레이어 탭을 연다(선택은 그대로)
        if (!(await has('[data-testid="left-tab-layers"]')) && (await has('[data-testid="inspector-collapse"]'))) await click('[data-testid="inspector-collapse"]', 600);
        await click('[data-testid="left-tab-layers"]', 500);
        // 대시보드 레이어 탭은 묶음이 접힌 채 시작 — 생활 인프라 묶음을 편다
        if (!(await has('[data-testid="layer-toggle-stations"]'))) await click('[data-testid="layer-group-infra"] button', 500);
      };
      // 지하철역·학교를 끈 주소로 연다(자동으로 켜지는 것을 보려고). 조건 = 시나리오 1 + 역 가까움 꼭 + 초품아 꼭
      const START = '/?layers=projects,impact250,impact500,parcels';
      for (const width of [1280, 900])
        await step(`P48 은마 고르기·자동 레이어·되돌리기 ${width}`, async () => {
          await prep(width, 1, p48PersistedJson(), { autoLayers: true });
          await open(START, '[data-testid="left-tab-favorites"]', 900);
          await click('[data-testid="left-tab-favorites"]', 600);
          await waitFor(`[data-testid="interest-open-${EUNMA}"]`, 20_000);
          await click(`[data-testid="interest-open-${EUNMA}"]`, 2200);
          const z = await zoomNow();
          const layersUrl = await urlLayers();
          if (width === 1280) await snap('p48-focus-zoom17-1280.png', '관심 탭에서 은마를 고른 직후: 줌 17, 은마 대표점이 보이는 지도 영역 가운데(인스펙터·왼쪽 패널 제외)');
          await openLayers();
          const on = { stations: await checked('stations'), schools: await checked('schools') };
          const marks = await evalJs<string[]>(`[...document.querySelectorAll('[data-testid^="layer-auto-"]')].map((e) => e.getAttribute('data-testid'))`);
          const noOfficial = await has('[data-testid="auto-layers-no-official"]');
          const diag = await evalJs<string>(`JSON.stringify(window.__propediaAutoLayers ? window.__propediaAutoLayers() : null)`);
          if (width === 1280) {
            await snap('p48-auto-layers-on-1280.png', '자동으로 켠 지하철역·학교(레이어 탭 "단지 선택으로 켬"), 공식 참고 묶음 머리 옆 "지금 켤 수 있는 공식 참고 레이어가 없어요"');
            await evalJs(`document.querySelector('[data-testid="auto-layers"]')?.scrollIntoView({ block: 'start' }); true`);
            await sleep(200);
            await snap('p48-layer-tab-switch-1280.png', '레이어 탭 스위치 "단지를 고르면 관련 레이어 켜기"(기본 켬) + 설명 한 줄');
          }
          // 선택 중 사용자가 버스정류장을 직접 켬 → 해제(Esc) 뒤에도 남아야 함
          await click('[data-testid="layer-toggle-bus_stops"]', 400);
          await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); true`);
          await sleep(800);
          const after = { stations: await checked('stations'), schools: await checked('schools'), bus: await checked('bus_stops') };
          const marksAfter = await evalJs<number>(`document.querySelectorAll('[data-testid^="layer-auto-"]').length`);
          const selGone = !(await has('[data-testid="app-card-body"]'));
          if (width === 1280) await snap('p48-auto-layers-restored-1280.png', 'Esc로 선택을 푼 뒤: 지하철역·학교는 원래대로 꺼짐, 선택 중 직접 켠 버스정류장은 남음');
          await combo(
            '은마 고르기 → 자동 레이어 → 해제',
            width,
            1,
            async () => [
              ...(z >= 17 ? [] : [`줌 ${z}(17 이상이어야 함)`]),
              ...(/stations|schools/.test(layersUrl) ? [`주소 layers=에 자동 레이어(${layersUrl})`] : []),
              ...(on.stations && on.schools ? [] : [`자동으로 켜지지 않음(역 ${on.stations}·학교 ${on.schools}, 상태 ${diag})`]),
              ...(marks.includes('layer-auto-stations') && marks.includes('layer-auto-schools') ? [] : ['"단지 선택으로 켬" 표시 없음']),
              // P51: 화면 검사 빌드는 WMS 3종이 준비됨이라 그 셋이 자동으로 켜지고 안내 글은 없다(D154) — 둘 중 하나여야 함
              //     (대시보드는 '공식 참고' 묶음이 접혀 있어 줄 표시는 안 보이므로 자동 켜기 상태 officialReady로 본다)
              ...(noOfficial || /"officialReady":[1-9]/.test(diag) ? [] : [`공식 참고 안내 글도 자동으로 켠 공식 참고 레이어도 없음(상태 ${diag.slice(0, 160)})`]),
              ...(selGone ? [] : ['Esc로 선택이 풀리지 않음']),
              ...(after.stations === false && after.schools === false ? [] : [`해제 뒤 원래대로가 아님(역 ${after.stations}·학교 ${after.schools})`]),
              ...(after.bus === true ? [] : ['선택 중 직접 켠 버스정류장이 꺼짐']),
              ...(marksAfter === 0 ? [] : ['해제 뒤에도 "단지 선택으로 켬" 표시']),
            ],
            `줌 ${z}`,
          );
        });
      const SECTION_MAX = 200;
      const promote = async (width: number, scale: number, reduced: boolean) => {
        if (!ex) throw new Error('섹션 7개 이상 예시 단지가 없어요');
        await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
        try {
          await prep(width, scale, p48PersistedJson());
          await open(`/?d=${ex.bjd}&sel=${encodeURIComponent(`cx:${ex.id}`)}`, '[data-promote-head]', 1200);
          const heads = await evalJs<string[]>(`[...document.querySelectorAll('[data-promote-head]')].map((e) => e.getAttribute('data-testid'))`);
          const last = heads[heads.length - 1]!;
          const key = last.replace(/-head$/, '');
          await click(`[data-testid="${last}"]`, reduced ? 300 : 900);
          const m = await evalJs<{ top: number; promoted: string | null; inSlot: boolean; motion: string | null; focus: string | null; expanded: string | null }>(`(() => {
            const sec = document.querySelector('[data-testid="${key}"]');
            const body = document.querySelector('[data-testid="${key}-body"]');
            const first = (body && (body.firstElementChild || body)) || null;
            const sc = document.querySelector('[data-testid="inspector-body"]');
            const slot = document.querySelector('[data-testid="promote-slot"]');
            return { top: first && sc ? Math.round(first.getBoundingClientRect().top - sc.getBoundingClientRect().top) : 9999,
              promoted: sec ? sec.getAttribute('data-promoted') : null, inSlot: !!(slot && sec && slot.contains(sec)),
              motion: slot ? slot.getAttribute('data-motion') : null,
              focus: document.activeElement ? document.activeElement.getAttribute('data-testid') : null,
              expanded: document.querySelector('[data-testid="${last}"]')?.getAttribute('aria-expanded') ?? null };
          })()`);
          positions.push({ width, scale, motion: reduced ? '줄이기' : '보통', section: `${key}(섹션 ${heads.length}개 중 맨 아래)`, top: m.top });
          if (width === 1280 && scale === 1 && !reduced) await snap('p48-promote-bottom-section-1280.png', `맨 아래 섹션(${key})을 펼친 모습: 카드 머리 바로 아래로 올라옴, 설명 첫 줄 위 끝 ${m.top}px`);
          if (width === 900 && scale === 1.25 && !reduced) await snap('p48-promote-900-x1.25.png', `900px·아주 크게: 맨 아래 섹션 펼침, 설명 첫 줄 위 끝 ${m.top}px`);
          await combo(
            `섹션 올리기${reduced ? '(움직임 줄이기)' : ''}`,
            width,
            scale,
            async () => [
              ...(heads.length >= 7 ? [] : [`섹션 ${heads.length}개(7개 이상이어야 함)`]),
              ...(m.top <= SECTION_MAX ? [] : [`설명 첫 줄 위 끝 ${m.top}px > ${SECTION_MAX}px`]),
              ...(m.promoted === '1' && m.inSlot ? [] : ['카드 머리 아래 자리로 올라가지 않음']),
              ...(m.expanded === 'true' ? [] : ['aria-expanded가 true가 아님']),
              ...(m.focus === last ? [] : [`포커스가 누른 머리에 없음(${m.focus})`]),
              ...(m.motion === (reduced ? 'reduced' : 'on') ? [] : [`움직임 표시 ${m.motion}`]),
            ],
            `${m.top}px`,
          );
        } finally {
          await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
        }
      };
      for (const width of [1280, 900]) for (const scale of [1, 1.125, 1.25]) await step(`P48 섹션 올리기 ${width}×${scale}`, () => promote(width, scale, false));
      await step('P48 섹션 올리기 움직임 줄이기 1280', () => promote(1280, 1, true));
      await step('P48 "더 보기" 세부 섹션 1280', async () => {
        await prep(1280, 1, p48PersistedJson());
        await open(`/?sel=${encodeURIComponent(`cx:${EUNMA}`)}`, '[data-testid="flow-more-head"]', 1200);
        await click('[data-testid="flow-more-head"]', 500);
        await click('[data-testid="dash-sec-price-head"]', 900);
        await combo('흐름 카드 ① "더 보기" 안 추정 시세', 1280, 1, async () => {
          const inSlot = await evalJs<boolean>(`!!document.querySelector('[data-testid="promote-slot"] [data-testid="dash-sec-price"]')`);
          const more = await evalJs<string | null>(`document.querySelector('[data-testid="flow-more-head"]')?.getAttribute('aria-expanded') ?? null`);
          return [...(inSlot ? [] : ['추정 시세가 카드 머리 아래로 올라가지 않음']), ...(more === 'true' ? [] : ['"더 보기"가 접힘'])];
        });
        await snap('p48-promote-more-subsection-1280.png', '흐름 카드 ①: "더 보기" 안 추정 시세를 펼치면 카드 머리 아래로 올라오고 "더 보기"는 펼친 채 제자리');
      });
      await step('P48 조건 맞춤순 가격 묶음 1280', async () => {
        await prep(1280, 1, p47PersistedJson('baseline'), { dongTabView: 'coverage' });
        await open(PRO_HOME,'[data-testid="coverage-groups"]', 900);
        const g = await evalJs<{ id: string; text: string; expanded: string | null; count: string | null }[]>(
          `[...document.querySelectorAll('[data-testid^="coverage-group-"][data-count]')].map((e) => ({ id: e.getAttribute('data-testid'), text: e.querySelector('button')?.textContent || '', expanded: e.querySelector('button')?.getAttribute('aria-expanded') ?? null, count: e.getAttribute('data-count') }))`,
        );
        await snap('p48-coverage-price-groups-1280.png', `시나리오 1 + 역 가까움·신축·대단지(꼭): 조건 맞춤순 가격 묶음 ${g.map((x) => x.text).join(' · ')}(③ 기본 접힘, 맨 아래 가격 자료 없음 묶음)`);
        await combo(
          '조건 맞춤순 가격 묶음',
          1280,
          1,
          async () => {
            const ids = g.map((x) => x.id);
            const unmet = g.find((x) => x.id === 'coverage-group-unmet');
            const noRank = g.every((x) => !/1위|TOP|추천|순위|점수/.test(x.text));
            return [
              ...(ids.join(',') === 'coverage-group-met,coverage-group-check,coverage-group-unmet' ? [] : [`묶음 순서·수가 다름(${ids.join(',')})`]),
              ...(unmet?.expanded === 'false' ? [] : ['"가격이 안 맞아요"가 펼쳐져 시작']),
              ...(g.filter((x) => x.id !== 'coverage-group-unmet').every((x) => x.expanded === 'true') ? [] : ['①·② 묶음이 접혀 시작']),
              ...(noRank ? [] : ['묶음 머리에 순위 말']),
            ];
          },
          g.map((x) => `${x.id.replace('coverage-group-', '')} ${x.count}`).join(' · '),
        );
      });
      const bad = combos.filter((c) => c.problems.length);
      const planned = 2 + 6 + 1 + 1 + 1;
      const md = [
        '# P48 단지 고르기 줌·자동 레이어·섹션 올리기·가격 묶음',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p48`)가 잰다. 캡처는 docs/screens/review/p48-*.png(git에 넣지 않음).',
        `검사: 은마 고르기 → 줌 17·자동 레이어(시나리오 1 + 역 가까움·초품아 '꼭', 지하철역·학교를 끈 주소로 시작) → 선택 중 버스정류장 직접 켬 → Esc 해제 × 1280·900 = 2건 + 섹션 올리기(맨 아래 섹션) × 1280·900 × 글자 3단계 = 6건 + 움직임 줄이기 1건 + 흐름 카드 "더 보기" 세부 1건 + 조건 맞춤순 가격 묶음 1건, 모두 ${planned}건.`,
        `섹션 올리기 완료 기준: 맨 아래 섹션을 펼쳤을 때 설명 첫 줄 위 끝이 인스펙터 보이는 영역 위에서 ${SECTION_MAX}px 안. 예시 단지 ${ex ? `\`${ex.id}\`` : '없음'}.`,
        '',
        '| 상태 | 폭 | 글자 | 값 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.value ?? '-'} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 섹션 올리기 위치(설명 첫 줄 위 끝 − 인스펙터 보이는 영역 위, px)',
        '',
        '| 폭 | 글자 | 움직임 | 섹션 | 위치 |',
        '|---:|---:|---|---|---:|',
        ...positions.map((p) => `| ${p.width} | ${p.scale} | ${p.motion} | ${p.section} | ${p.top} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'FOCUS_P48.md'), md, mode);
      tally.add('FOCUS_P48.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
        process.exitCode = 1;
        console.error(`P48 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/FOCUS_P48.md)`);
      } else console.log(`P48 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P49 단지 카드 "좋은 점·아쉬운 점"·"계획대로 되면"·내 AI에게 물어보기(은마 × 1280·900 × 글자 3단계), 레벤투스 이전 단지 기록, 사업 없는 단지,
    //     조건 없음·예산 없음 안내, 조건 맞춤순 까닭 묶음, 캡처 8장 → docs/review/PROSCONS_P49.md
    if (runs('p49') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[]; value?: string };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const EUNMA = 'kapt:A13583507';
      const prep = async (width: number, scale: number, state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          // 화면 검사 빌드는 미래 사업 가상 예시 모드 — 은마·한양7차 실제 자료로 보려고 검사 키(P37 F)를 켠다
          `(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('propedia-review-real-future', '1');${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true, ...prefs }))}); return true; })()`,
        );
      };
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector('${sel}')`);
      const waitFor = async (sel: string, ms = 30_000) => {
        const t1 = Date.now();
        while (!(await has(sel)) && Date.now() - t1 < ms) await sleep(250);
        if (!(await has(sel))) throw new Error(`기다린 요소가 없어요: ${sel}`);
      };
      const open = async (url: string, sel: string, extra = 800) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        await waitFor(sel);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const click = async (sel: string, wait = 500) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const text = (sel: string) => evalJs<string>(`document.querySelector('${sel}')?.textContent ?? ''`);
      const budgets = async (areas: string[]) => {
        const ms = (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => areas.includes(m.area));
        return { ms, probs: budgetProblems(ms).map((p) => `${p.area} ${p.detail}`), missing: areas.filter((a) => !ms.some((m) => m.area === a)).map((a) => `${a} 영역 없음`) };
      };
      const combo = async (state: string, width: number, scale: number, check: () => Promise<string[]>, value?: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const problems = [...(r.overflow ? ['가로 넘침'] : []), ...(await check())];
        combos.push({ state, width, scale, overflow: r.overflow, problems, ...(value ? { value } : {}) });
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P49] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      // 클립보드는 헤드리스 권한이 없어 쓰기 함수를 받는 것으로 바꾼다(복사한 글은 저장하지 않고 길이·돈 패턴만 본다)
      const stubClipboard = () => evalJs(`(() => { window.__p49Copied = ''; navigator.clipboard.writeText = (t) => { window.__p49Copied = t; return Promise.resolve(); }; return true; })()`);
      for (const width of [1280, 900])
        for (const scale of [1, 1.125, 1.25])
          await step(`P49 은마 좋은 점·아쉬운 점·계획대로 되면 ${width}×${scale}`, async () => {
            await prep(width, scale, p49PersistedJson());
            await open(`/?d=1168010600&sel=${encodeURIComponent(`cx:${EUNMA}`)}`, '[data-testid="dash-sec-proscons-head"]', 1200);
            // 미래 사업 자료는 지도 첫 idle 뒤 받는다(P37) — 계획대로 되면 섹션이 생길 때까지
            await waitFor('[data-testid="dash-sec-plan-head"]', 20_000);
            const closed = await budgets(['inspector-complex', 'interest-flow']);
            const closedOne = closed.ms.length ? [] : ['인스펙터 글자 예산 영역 없음'];
            await click('[data-testid="dash-sec-proscons-head"]', 900);
            await waitFor('[data-testid="proscons-body"]', 15_000);
            const pc = await budgets(['pros-cons']);
            const lines = await evalJs<string[]>(`[...document.querySelectorAll('[data-testid="proscons-line"]')].map((e) => e.getAttribute('data-key'))`);
            const footer = await text('[data-testid="proscons-footer"]');
            if (width === 1280 && scale === 1) await snap('p49-proscons-eunma-1280.png', `은마(시나리오 1 + 역 가까움 꼭) 좋은 점·아쉬운 점 펼침: 줄 ${lines.join(', ')}`);
            if (width === 900 && scale === 1.25) await snap('p49-900-x1.25.png', '900px·아주 크게: 은마 좋은 점·아쉬운 점 펼침');
            await stubClipboard();
            await click('[data-testid="ask-ai"]', 600);
            const copied = await evalJs<string>(`window.__p49Copied || ''`);
            const status = await text('[data-testid="ask-ai-status"]');
            if (width === 1280 && scale === 1) await snap('p49-ask-ai-copied-1280.png', `[내 AI에게 물어보기] 누른 뒤 "${status}"(복사 글 ${copied.length}자, 돈 값 없음)`);
            await click('[data-testid="dash-sec-plan-head"]', 900);
            await waitFor('[data-testid="plan-body"]', 15_000);
            const po = await budgets(['plan-outlook']);
            const head = await text('[data-testid="dash-sec-plan-summary"]');
            const pfooter = await text('[data-testid="plan-footer"]');
            if (width === 1280 && scale === 1) await snap('p49-plan-outlook-eunma-1280.png', `은마 "계획대로 되면" 펼침: ${head}`);
            let view3d = '';
            if (width === 1280 && scale === 1) {
              const btn = (await has('[data-testid="plan-3d"]')) ? 'plan-3d' : 'plan-2d';
              await click(`[data-testid="${btn}"]`, 2500);
              view3d = `${btn} → 보기 ${await evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('data-future-view') || ''`)} · ${await evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('data-view') || ''`)}`;
              await snap('p49-plan-outlook-3d-1280.png', `"계획대로 지어지면" 단추를 누른 뒤(${view3d})`);
            }
            await combo(
              '은마 좋은 점·아쉬운 점·계획대로 되면',
              width,
              scale,
              async () => [
                ...closedOne,
                ...closed.probs,
                ...pc.missing,
                ...pc.probs,
                ...po.missing,
                ...po.probs,
                ...(lines.length ? [] : ['좋은 점·아쉬운 점 줄 없음']),
                ...(footer.includes('좋은 단지인지는 정하지 않아요') ? [] : ['고정 문구 없음']),
                ...(pfooter === '계획은 바뀔 수 있어요. 언제 끝날지는 알 수 없어요.' ? [] : ['계획 고정 문구 없음']),
                ...(head.includes('은마') ? [] : [`계획 머리 "${head}"`]),
                ...(status === '복사했어요. AI 대화창에 붙여 넣으세요.' ? [] : [`복사 알림 "${status}"`]),
                ...(copied.length > 0 && copied.length <= 600 ? [] : [`복사 글 ${copied.length}자`]),
                ...(/\d[\d,]*\s*억|내 돈|대출 추정|보유 자산/.test(copied) ? ['복사 글에 돈 값'] : []),
                ...(view3d && !/plan/.test(view3d) ? [`계획 보기로 바뀌지 않음(${view3d})`] : []),
              ],
              `pros-cons ${pc.ms[0] ? netChars(pc.ms[0]) : '-'}자 · plan-outlook ${po.ms[0] ? netChars(po.ms[0]) : '-'}자 · 카드 ${closed.ms.map((m) => `${m.area} ${netChars(m)}`).join(',')}자`,
            );
          });
      await step('P49 래미안 레벤투스 이전 단지 기록·사업 없음 1280', async () => {
        await prep(1280, 1, p49PersistedJson());
        await open(`/?d=1168011800&sel=${encodeURIComponent('apt:11680-335')}`, '[data-testid="dash-sec-origin-head"]', 1200);
        const plan = await has('[data-testid="dash-sec-plan"]');
        await click('[data-testid="dash-sec-origin-head"]', 900);
        const prev = await text('[data-testid="origin-previous-head"]');
        const none = await text('[data-testid="origin-none"]');
        const name = await text('[data-testid="dash-card-head"] [data-role="name"]');
        await snap('p49-raemian-leventus-fixed-1280.png', `래미안 레벤투스 '실거래·단지 정보': "${none}" + 접힌 줄 "${prev}"(옛 기록은 지우지 않음)`);
        await combo('레벤투스 이전 단지 기록', 1280, 1, async () => [
          ...(name.includes('레벤투스') ? [] : [`카드 이름 "${name}"`]),
          ...(prev.includes('삼호') && prev.includes('1984') ? [] : [`이전 단지 줄 "${prev}"`]),
          ...(none ? [] : ['이 단지 기록 없음 안내 없음']),
        ]);
        // P61-2: 도곡개포한신 구역이 그려져 레벤투스도 1km 안에 사업이 생김 — "사업 없음" 화면은 단위 테스트(p49-plan-outlook-ui, 세곡동 단지)가 본다
        await combo('레벤투스: 계획대로 되면 섹션 있음(P61-2 도곡개포한신 1km 안)', 1280, 1, async () => (plan ? [] : ['계획대로 되면 섹션이 없음']));
      });
      await step('P49 조건 없음 안내 1280', async () => {
        await prep(1280, 1, null);
        await open(`/?d=1168010600&sel=${encodeURIComponent(`cx:${EUNMA}`)}`, '[data-testid="dash-sec-proscons-head"]', 1500);
        await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
        await sleep(400);
        await click('[data-testid="dash-sec-proscons-head"]', 900);
        const t = await text('[data-testid="proscons-no-conditions"]');
        await snap('p49-proscons-no-conditions-1280.png', `조건이 하나도 없을 때: "${t}"`);
        await combo('조건 없음 안내', 1280, 1, async () => (t.includes('조건을 넣으면 비교해 드려요') ? [] : [`안내 "${t}"`]));
      });
      await step('P49 예산 없음 안내 1280', async () => {
        await prep(1280, 1, null);
        await open(`/?d=1168010600&sel=${encodeURIComponent(`cx:${EUNMA}`)}`, '[data-testid="dash-sec-proscons-head"]', 1500);
        // 돈 없는 조건을 붙여넣기 입구로(활용 방식 — 사람·AI가 채운 조건이 생기고 예산은 빈 칸)
        await evalJs(`window.__propediaPaste([{ key: 'listing.use', value: 'live', said: true }]); true`);
        await sleep(800);
        await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
        await sleep(400);
        await click('[data-testid="dash-sec-proscons-head"]', 900);
        const t = await text('[data-testid="proscons-no-budget"]');
        await combo('예산 없음 안내', 1280, 1, async () => (t === '예산을 넣으면 가격도 비교해요' ? [] : [`안내 "${t}"`]));
      });
      await step('P49 조건 맞춤순 까닭 묶음 1280', async () => {
        await prep(1280, 1, p47PersistedJson('baseline'), { dongTabView: 'coverage' });
        await open(PRO_HOME,'[data-testid="coverage-bottom"]', 900);
        const g = await evalJs<{ id: string; count: string | null; expanded: string | null }[]>(
          `[...document.querySelectorAll('[data-testid^="coverage-bottom-"][data-count]')].map((e) => ({ id: e.getAttribute('data-testid'), count: e.getAttribute('data-count'), expanded: e.querySelector('button')?.getAttribute('aria-expanded') ?? null }))`,
        );
        await evalJs(`document.querySelector('[data-testid="coverage-bottom"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
        await snap('p49-coverage-bottom-groups-1280.png', `시나리오 1 조건 맞춤순 맨 아래 까닭 묶음 ${g.map((x) => `${x.id.replace('coverage-bottom-', '')} ${x.count}`).join(' · ')}(모두 기본 접힘)`);
        await combo(
          '조건 맞춤순 까닭 묶음',
          1280,
          1,
          async () => [
            ...(g.map((x) => x.id).join(',') === 'coverage-bottom-no_band_trades,coverage-bottom-no_estimate,coverage-bottom-no_data' ? [] : [`묶음 순서·수(${g.map((x) => x.id).join(',')})`]),
            ...(g.every((x) => x.expanded === 'false') ? [] : ['펼쳐진 채 시작']),
          ],
          g.map((x) => `${x.id.replace('coverage-bottom-', '')} ${x.count}`).join(' · '),
        );
      });
      const bad = combos.filter((c) => c.problems.length);
      const planned = 6 + 2 + 1 + 1 + 1;
      const md = [
        '# P49 단지 카드 좋은 점·아쉬운 점·계획대로 되면·내 AI에게 물어보기',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p49`)가 잰다. 캡처는 docs/screens/review/p49-*.png(git에 넣지 않음).',
        `검사: 은마(시나리오 1 + 역 가까움 꼭) 좋은 점·아쉬운 점 펼침 → [내 AI에게 물어보기] → 계획대로 되면 펼침 × 1280·900 × 글자 3단계 = 6건(1280×1은 계획대로 지어지면 단추까지) + 래미안 레벤투스 이전 단지 기록·사업 없음 2건 + 조건 없음·예산 없음 2건 + 조건 맞춤순 까닭 묶음 1건, 모두 ${planned}건.`,
        `글자 예산: pros-cons ${TEXT_BUDGET_AREA_MAX['pros-cons']}자 · plan-outlook ${TEXT_BUDGET_AREA_MAX['plan-outlook']}자 · 단지 카드 inspector-complex ${TEXT_BUDGET_AREA_MAX['inspector-complex']}자(D140) · 흐름 카드 interest-flow ${TEXT_BUDGET_AREA_MAX['interest-flow']}자(이름·숫자·출처 줄 제외). 복사 글 600자 이내·돈 값 없음.`,
        '',
        '| 상태 | 폭 | 글자 | 값 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.value ?? '-'} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'PROSCONS_P49.md'), md, mode);
      tally.add('PROSCONS_P49.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
        process.exitCode = 1;
        console.error(`P49 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/PROSCONS_P49.md)`);
      } else console.log(`P49 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P50 2D 단지 영역(무늬 채우기 + 굵은 선 + 작은 기호 배지): 영현 피드백 화면(역삼자이·대우디오빌 일대) 줌 15·17 × 1280·900 × 글자 3단계,
    //     흑백·5색·규제 겹침·줌 14 핀·3D 숨김·영역 누르기·마우스, 필지 눈 대조 10곳, 이동 프레임 p95(핀만 = 색 기준 '건물 나이' ↔ 영역) → docs/review/AREA_P50.md
    if (runs('p50') && DASHBOARD) {
      type Combo = { state: string; width: number; scale: number; overflow: boolean; problems: string[]; value?: string };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const YEOKSAM = '1168010100';
      const FEEDBACK_C = '127.04360,37.50100';
      const prep = async (width: number, scale: number, state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: scale, mapColorMode: 'fit', firstVisitDismissed: true, fitLegendCollapsed: false, ...prefs }))}); return true; })()`,
        );
      };
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitAttr = async (name: string, ok: (v: string) => boolean, ms = 30_000) => {
        const t1 = Date.now();
        while (!ok(await attr(name)) && Date.now() - t1 < ms) await sleep(300);
        return attr(name);
      };
      const open = async (url: string, extra = 1500) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        await waitAttr('data-map-ready', (v) => v === '1');
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
        await sleep(extra);
      };
      const count = (sel: string) => evalJs<number>(`document.querySelectorAll('${sel}').length`);
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P50] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const combo = async (state: string, width: number, scale: number, check: () => Promise<string[]>, value?: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const problems = [...(r.overflow ? ['가로 넘침'] : []), ...(await check())];
        combos.push({ state, width, scale, overflow: r.overflow, problems, ...(value ? { value } : {}) });
      };
      const base = persistedJson('baseline');
      // 1) 영현 피드백 화면: 역삼자이·대우디오빌 일대, 줌 15·17 × 1280·900 × 글자 3단계
      for (const z of [15, 17])
        for (const width of [1280, 900])
          for (const scale of [1, 1.125, 1.25])
            await step(`P50 역삼 일대 줌 ${z} ${width}×${scale}`, async () => {
              await prep(width, scale, base);
              await open(`/?d=${YEOKSAM}&c=${FEEDBACK_C}&z=${z}`);
              const n = Number(await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000));
              const badges = await count('[data-testid="area-badge"]');
              const names = await count('[data-testid="area-name"]');
              const swatch = await count('[data-testid^="pattern-swatch-"]');
              const src = await evalJs<string>(`document.querySelector('[data-testid="fit-legend-area-source"]')?.textContent ?? ''`);
              if (z === 17 && width === 900 && scale === 1.25) await snap('p50-900-x1.25.png', '900px·아주 크게: 역삼 일대 줌 17 영역·배지·이름');
              await combo(`역삼 일대 줌 ${z}`, width, scale, async () => [
                ...(n > 0 ? [] : ['영역으로 그린 단지 0']),
                ...(badges > 0 ? [] : ['기호 배지 없음']),
                ...(z >= 17 && names === 0 ? ['줌 17인데 단지 이름 없음'] : []),
                ...(z < 17 && names > 0 ? ['줌 17 밑에서 이름'] : []),
                ...(swatch >= 5 ? [] : [`범례 무늬 견본 ${swatch}개`]),
                ...(src.includes('단지 영역') ? [] : ['범례 출처 줄 없음']),
              ], `영역 ${n} · 배지 ${badges} · 이름 ${names}`);
            });
      // 장면 캡처는 지도가 잘 보이게 좌측 패널·인스펙터·범례를 접는다(검사 조합은 기본 배치 그대로)
      const CLEAR = { fitLegendCollapsed: true, collapsed: { mapLeft: true, mapRight: true, appLeft: false, appRight: false } };
      for (const z of [15, 17])
        await step(`P50 역삼 장면 캡처 줌 ${z}`, async () => {
          await prep(1280, 1, base, CLEAR);
          await open(`/?d=${YEOKSAM}&c=${FEEDBACK_C}&z=${z}`);
          const n = Number(await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000));
          await snap(`p50-yeoksam-z${z}-1280.png`, `역삼자이·대우디오빌 일대 줌 ${z}(패널 접음): 영역 ${n}곳·배지 ${await count('[data-testid="area-badge"]')}개·이름 ${await count('[data-testid="area-name"]')}개`);
          if (z === 17) {
            await evalJs(`(() => { const m = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (m) m.style.filter = 'grayscale(1)'; return true; })()`);
            await sleep(400);
            await snap('p50-yeoksam-z17-gray-1280.png', '같은 화면 흑백(지도 캔버스 grayscale(1)) — 다섯 무늬가 색 없이 구분되는지 사람이 본다');
            await evalJs(`(() => { const m = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (m) m.style.filter = ''; return true; })()`);
          }
        });
      // 2) 5색이 모두 보이는 장면(시나리오 1 + 보유 자산 20억, 논현동 줌 16)
      await step('P50 5색 논현동 줌 16 1280', async () => {
        const st = JSON.parse(base) as { state: Record<string, unknown>; version: number };
        const rich = JSON.stringify({ ...st, state: { ...st.state, funding: { ...(st.state.funding as Record<string, unknown>), totalAssetsMan: 200000 }, conditionProfile: null } });
        await prep(1280, 1, rich, CLEAR);
        await open('/?d=1168010800&c=127.03300,37.50950&z=16');
        await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000);
        const st5 = await evalJs<string[]>(`[...new Set([...document.querySelectorAll('[data-testid="area-badge"]')].map((e) => e.getAttribute('data-status')))].sort()`);
        await snap('p50-five-colors-z16-1280.png', `시나리오 1 + 보유 자산 20억, 논현동 줌 16: 보이는 배지 색 ${st5.join('·')}`);
        await combo('5색 논현동 줌 16', 1280, 1, async () => (st5.length >= 4 ? [] : [`보이는 색 ${st5.join('·')}`]), st5.join('·'));
      });
      // 3) 규제 구역과 겹치는 단지(압구정 일대) 줌 16 — D145 규제 채우기 끔
      await step('P50 규제 구역 겹침 압구정 줌 16 1280', async () => {
        await prep(1280, 1, base, CLEAR);
        await open('/?d=1168011000&c=127.02800,37.53000&z=16&layers=regulations&debug=1');
        await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000);
        await snap('p50-regulation-overlap-z16-1280.png', '압구정 일대 줌 16: 규제 구역은 테두리만(D145), 단지 영역 무늬와 겹침');
        const regFill = await evalJs<string>(`(() => { const m = window.__propediaMap; return m && m.getLayer('propedia-regulation-fill') ? String(m.getPaintProperty('propedia-regulation-fill', 'fill-pattern') ?? 'none') : 'no-map'; })()`);
        await combo('규제 겹침 압구정 줌 16', 1280, 1, async () => (regFill === 'none' ? [] : [`규제 빗금이 남음·확인 못함(${regFill})`]), `규제 fill-pattern ${regFill}`);
      });
      // 4) 줌 14 핀 그대로 → 줌 15 영역
      await step('P50 줌 14 핀 → 줌 15 영역 1280', async () => {
        await prep(1280, 1, base, CLEAR);
        await open(`/?d=${YEOKSAM}&c=${FEEDBACK_C}&z=14`);
        const a14 = Number(await attr('data-fit-areas'));
        const pins14 = await count('[data-testid="fit-pin-icon"]');
        await snap('p50-z14-pins-1280.png', `줌 14: 핀 ${pins14}개·영역 ${a14}(영역 없음)`);
        await combo('줌 14 핀 그대로', 1280, 1, async () => [...(a14 === 0 ? [] : [`줌 14인데 영역 ${a14}`]), ...(pins14 > 0 ? [] : ['핀 없음'])], `핀 ${pins14}`);
        await open(`/?d=${YEOKSAM}&c=${FEEDBACK_C}&z=15.2`);
        const a15 = Number(await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000));
        await combo('줌 15 영역으로 바뀜', 1280, 1, async () => (a15 > 0 ? [] : ['줌 15인데 영역 0']), `영역 ${a15}`);
      });
      // 5) 3D에서는 영역 층을 숨긴다
      await step('P50 3D 영역 숨김 1280', async () => {
        await prep(1280, 1, base, { ...CLEAR, mapView: '3d' });
        await open(`/?d=${YEOKSAM}&c=${FEEDBACK_C}&z=16&v=3d`, 3000);
        const view = await waitAttr('data-view', (v) => v === '3d', 20_000);
        const a = Number(await attr('data-fit-areas'));
        await snap('p50-3d-hidden-1280.png', `3D(${view}): 영역 ${a}(그리지 않음), 지금 3D 건물 색 그대로`);
        await combo('3D 영역 숨김', 1280, 1, async () => (view !== '3d' ? [`3D로 바뀌지 않음(${view})`] : a === 0 ? [] : [`3D인데 영역 ${a}`]), view);
      });
      // 6) 영역 누르기 → 인스펙터, 마우스 올림, 범례 견본
      await step('P50 영역 누르기·마우스 1280', async () => {
        await prep(1280, 1, base, { collapsed: { mapLeft: true, mapRight: false, appLeft: false, appRight: false } });
        await open(`/?d=${YEOKSAM}&c=${FEEDBACK_C}&z=17&debug=1`);
        await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000);
        // 그려진 영역 하나의 화면 점(채우기 층 렌더 결과) → 그 점에서 마우스·누르기
        // 패널에 가리지 않은(그 자리 맨 위가 지도 캔버스인) 영역 안 점: 화면을 격자로 훑어 채우기 층이 있는 첫 점
        const pt = await evalJs<{ x: number; y: number; id: string } | null>(`(() => { const m = window.__propediaMap; if (!m) return null; const ls = m.getStyle().layers.map((l) => l.id).filter((id) => /^fit-area-.*-fill-/.test(id)); const cv = m.getCanvas(); const r = cv.getBoundingClientRect(); for (let y = 40; y < r.height - 40; y += 12) for (let x = 40; x < r.width - 40; x += 12) { const el = document.elementFromPoint(r.left + x, r.top + y); if (el !== cv) continue; const f = m.queryRenderedFeatures([x, y], { layers: ls })[0]; if (f) return { x: r.left + x, y: r.top + y, id: String(f.properties.id) }; } return null; })()`);
        let hover = ''
        let sel = ''
        if (pt) {
          await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
          await sleep(500);
          hover = await evalJs<string>(`document.querySelector('[data-testid="map-tooltip"]')?.textContent ?? ''`);
          await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
          await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
          await sleep(1800);
          sel = await evalJs<string>(`document.querySelector('[data-testid="dash-card-head"] [data-role="name"]')?.textContent ?? ''`);
        }
        await snap('p50-legend-swatch-1280.png', `영역 누르기 뒤 인스펙터 "${sel}" · 마우스 말풍선 "${hover}" · 범례 무늬 견본`);
        await combo('영역 누르기 → 인스펙터', 1280, 1, async () => [...(pt ? [] : ['그려진 영역을 찾지 못함']), ...(sel ? [] : ['인스펙터가 열리지 않음']), ...(hover ? [] : ['마우스 말풍선 없음'])], `${pt?.id ?? '-'} → ${sel}`);
      });
      // 7) 필지로 그린 단지 + 건물 얇은 선, 필지 눈 대조 10곳(줌 17)
      const parcelsFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-parcels.json'), 'utf8')) as { features: { properties: { id: string; check: string } }[] };
      const pointsFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-points.json'), 'utf8')) as { points: Record<string, { lng: number; lat: number }> };
      const okIds = parcelsFile.features.filter((f) => f.properties.check === 'ok' && pointsFile.points[f.properties.id]).map((f) => f.properties.id).sort();
      const named = ['kapt:A13583507', 'kapt:A10027474', 'kapt:A10019854', 'aptseq:11680-5083'];
      const step6 = Math.max(1, Math.floor(okIds.length / 7));
      const sample = [...named, ...okIds.filter((id) => !named.includes(id)).filter((_, i) => i % step6 === step6 - 1).slice(0, 6)];
      const checkOf = new Map(parcelsFile.features.map((f) => [f.properties.id, f.properties.check]));
      const eye: { id: string; check: string; file: string }[] = [];
      for (const id of sample) {
        const p = pointsFile.points[id];
        if (!p) {
          eye.push({ id, check: `${checkOf.get(id) ?? '필지 없음'} · 위치 없음`, file: '-' });
          continue;
        }
        const file = `p50-parcel-check-${id.replace(/[^a-zA-Z0-9-]/g, '_')}.png`;
        await step(`P50 필지 눈 대조 ${id}`, async () => {
          await prep(1280, 1, base, CLEAR);
          await open(`/?c=${p.lng.toFixed(5)},${p.lat.toFixed(5)}&z=17`, 1800);
          await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000);
          await snap(file, `필지 눈 대조 ${id}(check ${checkOf.get(id) ?? '필지 없음'})`);
        });
        eye.push({ id, check: checkOf.get(id) ?? '필지 없음', file });
        if (id === 'kapt:A13583507') {
          const f2 = 'p50-parcel-vs-building-z17-1280.png';
          fs.copyFileSync(path.join(OUT, file), path.join(OUT, f2));
          shots.push({ file: f2, note: '은마 필지 영역(굵은 선 + 무늬) + 건물 윤곽 얇은 선', overflow: false });
        }
      }
      // 8) 이동 프레임 p95(5초 왕복 이동): 핀만(색 기준 '건물 나이' — 영역 없음) ↔ 영역(조건 비교), 은마 일대 줌 15·17
      const perf: { zoom: number; pins: number; areas: number; ratio: number }[] = [];
      const FRAME = `(async () => { const m = window.__propediaMap; if (!m) return -1; const t = []; let last = performance.now(); let run = true; const loop = (n) => { t.push(n - last); last = n; if (run) requestAnimationFrame(loop); }; requestAnimationFrame(loop); const end = performance.now() + 5000; let dir = 1; while (performance.now() < end) { m.panBy([dir * 240, 0], { duration: 480 }); dir = -dir; await new Promise((r) => setTimeout(r, 500)); } run = false; t.shift(); t.sort((a, b) => a - b); return Math.round(t[Math.floor(t.length * 0.95)] * 10) / 10; })()`;
      for (const z of [15, 17])
        await step(`P50 이동 프레임 줌 ${z}`, async () => {
          const res: number[] = [];
          for (const mode of ['age', 'fit'] as const) {
            await prep(1280, 1, base, { mapColorMode: mode });
            await open(`/?d=1168010600&c=127.06540,37.49750&z=${z}&debug=1`, 2000);
            if (mode === 'fit') await waitAttr('data-fit-areas', (v) => Number(v) > 0, 20_000);
            res.push(await evalJs<number>(FRAME));
          }
          const [pins, areas] = res as [number, number];
          perf.push({ zoom: z, pins, areas, ratio: pins > 0 ? Math.round((areas / pins) * 100) / 100 : 0 });
        });
      const bad = combos.filter((c) => c.problems.length);
      const planned = 12 + 1 + 1 + 2 + 1 + 1; // 장면 캡처(역삼 줌 15·17·흑백)는 검사 수 밖
      const md = [
        '# P50 2D 단지 영역(무늬 채우기 + 굵은 선 + 작은 기호 배지)',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p50`)가 잰다. 캡처는 docs/screens/review/p50-*.png(git에 넣지 않음).',
        `검사: 역삼자이·대우디오빌 일대(시나리오 1) 줌 15·17 × 1280·900 × 글자 3단계 = 12건 + 5색 1건 + 규제 겹침 1건 + 줌 14 핀·줌 15 영역 2건 + 3D 숨김 1건 + 영역 누르기 1건, 모두 ${planned}건.`,
        '',
        '| 상태 | 폭 | 글자 | 값 | 가로 넘침 | 문제 |',
        '|---|---:|---:|---|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.width} | ${c.scale} | ${c.value ?? '-'} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 이동 프레임 p95(ms, 5초 왕복 이동, 은마 일대)',
        '',
        '기준값 = 같은 빌드에서 색 기준 \'건물 나이\'(영역을 그리지 않고 핀만 — P49 핀 방식과 같은 그리기). 헤드리스 Chrome이라 화면 주사율에 묶인다(참고값).',
        '',
        '| 줌 | 핀만 | 영역 | 배수 |',
        '|---:|---:|---:|---:|',
        ...perf.map((p) => `| ${p.zoom} | ${p.pins} | ${p.areas} | ${p.ratio} |`),
        '',
        '## 필지 눈 대조 10곳(줌 17)',
        '',
        '| 단지 | 검사 | 캡처 |',
        '|---|---|---|',
        ...eye.map((e) => `| ${e.id} | ${e.check} | ${e.file} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'AREA_P50.md'), md, mode);
      tally.add('AREA_P50.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
        process.exitCode = 1;
        console.error(`P50 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/AREA_P50.md)`);
      } else console.log(`P50 ${combos.length}건·캡처 ${shots.length}장 통과 · 프레임 ${perf.map((p) => `z${p.zoom} ${p.pins}→${p.areas}`).join(' · ')}`);
    }

    // P51 공식 참고 WMS 3종(화면 검사 빌드만 켬 — VITE_WMS_REVIEW): 은마 일대 용도지역 줌 14 · 지구단위계획구역 줌 15 · 지적도 줌 17,
    //     단지 선택 → 셋 자동 켜짐 → Esc 되돌림, 실패 흉내 → 그 줄 안내·다시 시도, 레이어 탭. 그림은 가짜(브이월드 WMS가 CORS 헤더를 보내지 않음) → docs/review/WMS_P51.md
    if (runs('p51') && DASHBOARD) {
      type Combo = { state: string; overflow: boolean; problems: string[]; value?: string };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const EUNMA_C = '127.06540,37.49750';
      const prep = async (state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, ...prefs }))}); return true; })()`,
        );
      };
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector('${sel}')`);
      const click = async (sel: string, wait = 500) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const open = async (url: string, extra = 2500) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while ((await evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('data-map-ready') ?? ''`)) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const openLayers = async () => {
        if (!(await has('[data-testid="left-tab-layers"]')) && (await has('[data-testid="inspector-collapse"]'))) await click('[data-testid="inspector-collapse"]', 600);
        await click('[data-testid="left-tab-layers"]', 600);
        // 대시보드는 묶음이 접힌 채 시작 — '공식 참고' 묶음을 편다
        if ((await evalJs<string | null>(`document.querySelector('[data-testid="layer-group-reference"]')?.getAttribute('aria-expanded') ?? null`)) === 'false')
          await click('[data-testid="layer-group-reference"] button', 400);
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P51] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const combo = async (state: string, check: () => Promise<string[]>, value?: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        combos.push({ state, overflow: r.overflow, problems: [...(r.overflow ? ['가로 넘침'] : []), ...(await check())], ...(value ? { value } : {}) });
      };
      const checked = (id: string) => evalJs<boolean | null>(`(() => { const e = document.querySelector('[data-testid="layer-toggle-${id}"]'); return e ? e.checked : null; })()`);
      // 지도 층 순서·보임(지도 객체는 ?debug=1일 때만)
      const layerInfo = (id: string) =>
        evalJs<{ vis: string | null; idx: number; base: number; area: number; proj: number } | null>(
          `(() => { const m = window.__propediaMap; if (!m) return null; const ids = m.getStyle().layers.map((l) => l.id); const vis = m.getLayer('${id}-raster') ? (m.getLayoutProperty('${id}-raster', 'visibility') ?? 'visible') : null; return { vis, idx: ids.indexOf('${id}-raster'), base: ids.findIndex((x) => x.startsWith('basemap-')), area: ids.findIndex((x) => x.startsWith('fit-area-')), proj: ids.indexOf('propedia-project-fill') }; })()`,
        );
      const base = persistedJson('baseline');
      const CLEAR = { fitLegendCollapsed: true, collapsed: { mapLeft: false, mapRight: true, appLeft: false, appRight: false } };
      const scenes: [string, number, string, string][] = [
        ['ref-zoning', 14, 'lt_c_uq111', 'p51-zoning-z14-1280.png'],
        ['ref-district', 15, 'lt_c_upisuq161', 'p51-district-plan-z15-1280.png'],
        ['ref-cadastral', 17, 'lp_pa_cbnd_bubun', 'p51-cadastral-z17-1280.png'],
      ];
      for (const [id, z, layer, file] of scenes)
        await step(`P51 ${id} 줌 ${z} 1280`, async () => {
          await prep(base, CLEAR)
          const before = wmsCalls.length;
          await open(`/?d=1168010600&c=${EUNMA_C}&z=${z}&layers=${id}&debug=1`, 3000);
          const info = await layerInfo(id);
          const calls = wmsCalls.slice(before).filter((x) => x === layer).length;
          await openLayers();
          const src = await evalJs<string>(`document.querySelector('[data-testid="wms-source-${id}"]')?.textContent ?? ''`);
          await evalJs(`document.querySelector('[data-testid="layer-row-${id}"]')?.scrollIntoView({ block: 'center' }); true`);
          await sleep(300);
          await snap(file, `${id} 켬(주소 layers=) 줌 ${z}: 그림 요청 ${calls}장(가짜 그림), 층 순서 배경 ${info?.base} < 이 층 ${info?.idx} < 사업 ${info?.proj}, 출처 줄 "${src}"`);
          await combo(`${id} 줌 ${z}`, async () => [
            ...(info && info.vis === 'visible' ? [] : [`층이 보이지 않음(${JSON.stringify(info)})`]),
            ...(calls > 0 ? [] : ['그림 요청 없음']),
            ...(info && info.base < info.idx && (info.proj < 0 || info.idx < info.proj) && (info.area < 0 || info.idx < info.area) ? [] : [`층 순서(${JSON.stringify(info)})`]),
            ...(src.includes('브이월드') ? [] : ['출처 줄 없음']),
            ...((await has(`[data-testid="layer-row-${id}"] [data-testid="layer-zoomhint-${id}"]`)) ? ['줌이 충분한데 "더 확대" 안내'] : []),
          ], `그림 ${calls}장`);
        });
      await step('P51 줌이 모자랄 때 안내(지적도 줌 15) 1280', async () => {
        await prep(base, CLEAR);
        await open(`/?d=1168010600&c=${EUNMA_C}&z=15&layers=ref-cadastral&debug=1`, 2000);
        await openLayers();
        const hint = await has('[data-testid="layer-zoomhint-ref-cadastral"]');
        await combo('지적도 줌 15: 더 확대하면 보여요', async () => (hint ? [] : ['"더 확대" 안내 없음']));
      });
      await step('P51 단지 선택 → 자동 켜짐 → Esc 되돌림 1280', async () => {
        await prep(base, { autoLayers: true });
        await open(`/?d=1168010600&sel=${encodeURIComponent('cx:kapt:A13583507')}&debug=1`, 3500);
        await openLayers();
        const on = { zoning: await checked('ref-zoning'), district: await checked('ref-district'), cadastral: await checked('ref-cadastral'), seoulplan: await checked('ref-seoulplan'), uije: await checked('ref-uije') };
        const urlLayers = await evalJs<string>(`new URLSearchParams(location.search).get('layers') || ''`);
        const noOfficial = await has('[data-testid="auto-layers-no-official"]');
        await evalJs(`document.querySelector('[data-testid="layer-row-ref-zoning"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
        await snap('p51-auto-on-1280.png', `은마 선택 → 자동으로 켬: 용도지역 ${on.zoning} · 지구단위계획구역 ${on.district} · 지적도 ${on.cadastral}(서울플랜+·의제처리구역 ${on.seoulplan}·${on.uije})`);
        await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); true`);
        await sleep(900);
        const after = { zoning: await checked('ref-zoning'), district: await checked('ref-district'), cadastral: await checked('ref-cadastral') };
        await combo('단지 선택 → 자동 켜짐 → Esc 되돌림', async () => [
          ...(on.zoning && on.district && on.cadastral ? [] : [`자동으로 켜지지 않음 ${JSON.stringify(on)}`]),
          ...(on.seoulplan || on.uije ? ['서울플랜+·의제처리구역이 켜짐'] : []),
          ...(/ref-/.test(urlLayers) ? [`주소 layers=에 자동 레이어(${urlLayers})`] : []),
          ...(noOfficial ? ['"켤 수 있는 공식 참고 레이어가 없어요"가 보임'] : []),
          ...(after.zoning || after.district || after.cadastral ? [`Esc 뒤 되돌리지 않음 ${JSON.stringify(after)}`] : []),
        ], `켬 ${JSON.stringify(on)} → 해제 ${JSON.stringify(after)}`);
      });
      await step('P51 실패 흉내 → 그 줄 안내 → 다시 시도 1280', async () => {
        await prep(base, CLEAR);
        wmsFailLayers.add('lt_c_uq111');
        try {
          await open(`/?d=1168010600&c=${EUNMA_C}&z=15&layers=ref-zoning,ref-district&debug=1`, 5000);
          await openLayers();
          await evalJs(`document.querySelector('[data-testid="layer-row-ref-zoning"]')?.scrollIntoView({ block: 'center' }); true`);
          await sleep(300);
          const failed = await has('[data-testid="wms-failed-ref-zoning"]');
          const otherFailed = await has('[data-testid="wms-failed-ref-district"]');
          const zInfo = await layerInfo('ref-zoning');
          const dInfo = await layerInfo('ref-district');
          const wmsState = await evalJs<string>(`JSON.stringify(window.__propediaWms ? window.__propediaWms() : null)`);
          const failCalls = wmsCalls.filter((x) => x === 'lt_c_uq111').length;
          await snap('p51-failure-row-1280.png', `용도지역 그림만 실패(가짜 오류 응답): 그 줄 "지금 불러올 수 없어요 [다시 시도]"·그 층만 숨김(${zInfo?.vis}), 지구단위계획구역은 그대로(${dInfo?.vis})`);
          wmsFailLayers.delete('lt_c_uq111');
          if (failed) await click('[data-testid="wms-retry-ref-zoning"]', 3000);
          const stillFailed = await has('[data-testid="wms-failed-ref-zoning"]');
          await combo('실패 → 안내 → 다시 시도', async () => [
            ...(failed ? [] : [`실패 안내 없음(상태 ${wmsState}, 용도지역 요청 누적 ${failCalls})`]),
            ...(otherFailed ? ['다른 레이어도 실패로 표시'] : []),
            ...(zInfo?.vis === 'none' ? [] : [`실패한 층이 숨지 않음(${zInfo?.vis})`]),
            ...(dInfo?.vis === 'visible' ? [] : [`다른 층이 꺼짐(${dInfo?.vis})`]),
            ...(stillFailed ? ['다시 시도 뒤에도 실패 안내'] : []),
          ]);
        } finally {
          wmsFailLayers.delete('lt_c_uq111');
        }
      });
      await step('P51 레이어 탭 1280', async () => {
        await prep(base, CLEAR);
        await open(`/?d=1168010600&c=${EUNMA_C}&z=16&layers=ref-zoning,ref-cadastral`, 2000);
        await openLayers();
        const pending = await evalJs<string[]>(`['ref-zoning','ref-district','ref-cadastral'].filter((id) => /준비 중/.test(document.querySelector('[data-testid="layer-row-' + id + '"]')?.textContent ?? ''))`);
        await evalJs(`document.querySelector('[data-testid="layer-row-ref-district"]')?.scrollIntoView({ block: 'center' }); true`);
        await sleep(300);
        await snap('p51-layer-tab-1280.png', `레이어 탭 공식 참고 묶음: WMS 3종 켤 수 있음(준비 중 배지 ${pending.length}개), 투명도·"더 확대" 안내·출처 줄`);
        await combo('레이어 탭 WMS 3종 준비됨', async () => (pending.length ? [`'준비 중'이 남음: ${pending.join(',')}`] : []));
      });
      const bad = combos.filter((c) => c.problems.length);
      const planned = 3 + 1 + 1 + 1 + 1;
      const md = [
        '# P51 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도)',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p51`)가 잰다. 캡처는 docs/screens/review/p51-*.png(git에 넣지 않음).',
        '**그림은 가짜다**: (P51R) 브라우저는 같은 출처 그림 전달 함수 /api/wms를 부르는데, 화면 검사 빌드(미리보기)에는 그 함수가 없다. 실행기가 /api/wms 요청을 가로채 레이어마다 다른 가짜 그림으로 답한다 — 브이월드에는 요청하지 않는다.',
        '(P51R) 운영은 FEATURES.wmsLayers true이고, 실제로 켜지는지는 실행 때 시험 그림 1장으로 정한다(docs/review/WMS_P51R.md).',
        `검사: 세 레이어 켬 3건 + 줌 모자람 안내 1건 + 자동 켜기·되돌리기 1건 + 실패·다시 시도 1건 + 레이어 탭 1건, 모두 ${planned}건.`,
        '',
        '| 상태 | 값 | 가로 넘침 | 문제 |',
        '|---|---|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.value ?? '-'} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'WMS_P51.md'), md, mode);
      tally.add('WMS_P51.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
        process.exitCode = 1;
        console.error(`P51 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/WMS_P51.md)`);
      } else console.log(`P51 ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P51R 같은 출처 /api/wms 실행 때 판정(D157): 시험 그림 성공 → 세 레이어 준비됨 / 실패 → "브이월드 연결 확인 중이에요(준비 중)" + 다시 시도,
    //      자동 켜기가 시험 결과를 기다림(시험 그림을 늦게 답함), C-3 다섯 무늬 컬러·흑백 캡처 → docs/review/WMS_P51R.md
    if (runs('p51r') && DASHBOARD) {
      type Combo = { state: string; overflow: boolean; problems: string[]; value?: string };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const EUNMA_C = '127.06540,37.49750';
      const WMS = ['ref-zoning', 'ref-district', 'ref-cadastral'];
      const prep = async (state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, ...prefs }))}); return true; })()`,
        );
      };
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector('${sel}')`);
      const count = (sel: string) => evalJs<number>(`document.querySelectorAll('${sel}').length`);
      const click = async (sel: string, wait = 500) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector('${sel}'); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        if (!ok) throw new Error(`누를 요소가 없어요: ${sel}`);
        await sleep(wait);
      };
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const open = async (url: string, extra = 1500) => {
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(extra);
      };
      const openLayers = async () => {
        if (!(await has('[data-testid="left-tab-layers"]')) && (await has('[data-testid="inspector-collapse"]'))) await click('[data-testid="inspector-collapse"]', 600);
        // P63-2b 자동 진행 중 수정: 390은 이제 창 폭 그대로(하단 시트) — 시트의 '레이어' 탭
        if (await has('[data-testid="left-tab-layers"]')) await click('[data-testid="left-tab-layers"]', 600);
        else await click('[data-testid="sheet-tab-layers"]', 600);
        for (let t = 0; t < 20 && !(await has('[data-testid="layer-group-reference"]')); t++) await sleep(200);
        await evalJs(`document.querySelector('[data-testid="layer-group-reference"]')?.scrollIntoView({ block: 'center' }); true`);
        if ((await evalJs<string | null>(`document.querySelector('[data-testid="layer-group-reference"]')?.getAttribute('aria-expanded') ?? null`)) === 'false')
          await click('[data-testid="layer-group-reference"] button', 400);
      };
      const snap = async (file: string, note: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P51R] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const combo = async (state: string, check: () => Promise<string[]>, value?: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        combos.push({ state, overflow: r.overflow, problems: [...(r.overflow ? ['가로 넘침'] : []), ...(await check())], ...(value ? { value } : {}) });
      };
      const rowState = () =>
        evalJs<Record<string, { pending: boolean; checking: boolean; failedNote: boolean; retry: boolean; disabled: boolean; checked: boolean }>>(
          `Object.fromEntries(${JSON.stringify(WMS)}.map((id) => { const t = (x) => document.querySelector('[data-testid="' + x + '"]'); const box = t('layer-toggle-' + id); return [id, { pending: /준비 중/.test(t('layer-row-' + id)?.textContent ?? ''), checking: !!t('wms-checking-' + id), failedNote: !!t('wms-pending-' + id), retry: !!t('wms-probe-retry-' + id), disabled: !!box?.disabled, checked: !!box?.checked }]; }))`,
        );
      const base = persistedJson('baseline');
      const CLEAR = { fitLegendCollapsed: true, collapsed: { mapLeft: false, mapRight: true, appLeft: false, appRight: false } };
      const five = p51rFiveScene();
      try {
        await step('P51R 시험 그림 성공 → 세 레이어 준비됨 1280', async () => {
          wmsProbe.mode = 'ok';
          wmsProbe.delayMs = 0;
          const before = wmsProbe.calls;
          await prep(base, CLEAR);
          await open(`/?d=1168010600&c=${EUNMA_C}&z=16`, 1500);
          const beforeTab = wmsProbe.calls - before;
          await openLayers();
          await sleep(1200);
          const st = await rowState();
          const probes = wmsProbe.calls - before;
          await evalJs(`document.querySelector('[data-testid="layer-row-ref-district"]')?.scrollIntoView({ block: 'center' }); true`);
          await sleep(300);
          await snap('p51r-ready-1280.png', `시험 그림 성공(가짜 200 image/png): 세 줄 모두 켤 수 있음(준비 중 ${WMS.filter((id) => st[id]!.pending).length}개), 시험 요청 ${probes}번(레이어 탭 열기 전 ${beforeTab})`);
          await combo('시험 성공 → 준비됨', async () => [
            ...(WMS.every((id) => !st[id]!.pending && !st[id]!.disabled && !st[id]!.checking && !st[id]!.failedNote) ? [] : [`준비됨이 아님 ${JSON.stringify(st)}`]),
            ...(beforeTab === 0 ? [] : [`레이어 탭을 열기 전에 시험(${beforeTab}번)`]),
            ...(probes === 1 ? [] : [`시험 요청 ${probes}번(1번이어야 함)`]),
          ], `시험 ${probes}번`);
        });
        await step('P51R 시험 그림 실패 → 준비 중 안내 → 다시 시도 1280', async () => {
          wmsProbe.mode = 'fail';
          wmsProbe.delayMs = 0;
          const before = wmsProbe.calls;
          await prep(base, CLEAR);
          await open(`/?d=1168010600&c=${EUNMA_C}&z=16`, 1200);
          await openLayers();
          await sleep(1200);
          const st = await rowState();
          // 다시 열어도(탭 다시 그림) 같은 세션에서는 저절로 다시 시험하지 않는다
          await click('[data-testid="left-tab-dong"]', 400).catch(() => undefined);
          await openLayers();
          await sleep(600);
          const probesAfterReopen = wmsProbe.calls - before;
          const text = await evalJs<string>(`document.querySelector('[data-testid="wms-pending-ref-zoning"]')?.textContent ?? ''`);
          await evalJs(`document.querySelector('[data-testid="layer-row-ref-zoning"]')?.scrollIntoView({ block: 'center' }); true`);
          await sleep(300);
          await snap('p51r-pending-1280.png', `시험 그림 실패(가짜 502 domain_not_registered): 세 줄 "${text}" — 사유는 화면에 없음, 시험 ${probesAfterReopen}번`);
          wmsProbe.mode = 'ok';
          await click('[data-testid="wms-probe-retry-ref-zoning"]', 1500);
          const after = await rowState();
          const probesTotal = wmsProbe.calls - before;
          await combo('시험 실패 → 준비 중 안내 → 다시 시도', async () => [
            ...(WMS.every((id) => st[id]!.pending && st[id]!.failedNote && st[id]!.retry && st[id]!.disabled) ? [] : [`준비 중 안내가 없음 ${JSON.stringify(st)}`]),
            // P63-1 결정 D 문구
            ...(text.includes('지금은 브이월드에서 이 지도를 받지 못하고 있어요') ? [] : [`안내 문구(${text})`]),
            ...(/domain_not_registered|도메인/.test(text) ? ['사유가 화면에 보임'] : []),
            ...(probesAfterReopen === 1 ? [] : [`실패 뒤 저절로 다시 시험(${probesAfterReopen}번)`]),
            ...(WMS.every((id) => !after[id]!.pending && !after[id]!.disabled) ? [] : [`다시 시도 뒤 준비됨이 아님 ${JSON.stringify(after)}`]),
            ...(probesTotal === 2 ? [] : [`다시 시도 요청 수 ${probesTotal}(2여야 함)`]),
          ], `시험 ${probesTotal}번`);
        });
        await step('P51R 자동 켜기가 시험 결과를 기다림 1280', async () => {
          wmsProbe.mode = 'ok';
          wmsProbe.delayMs = 3000;
          await prep(base, { autoLayers: true });
          await s('Page.navigate', { url: `${origin}/?d=1168010600&sel=${encodeURIComponent('cx:kapt:A13583507')}` });
          const t1 = Date.now();
          while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(200);
          const midTiles = wmsCalls.length;
          const mid = await evalJs<{ layers: Record<string, boolean>; target: { official: string[] } } | null>(`window.__propediaAutoLayers ? window.__propediaAutoLayers() : null`);
          const midMs = Date.now() - t1;
          await sleep(4000);
          await openLayers();
          await sleep(500);
          const end = await rowState();
          const endAuto = await evalJs<{ layers: Record<string, boolean>; target: { official: string[] } } | null>(`window.__propediaAutoLayers ? window.__propediaAutoLayers() : null`);
          const tilesAfter = wmsCalls.length - midTiles;
          await evalJs(`document.querySelector('[data-testid="layer-row-ref-zoning"]')?.scrollIntoView({ block: 'center' }); true`);
          await sleep(300);
          await snap('p51r-auto-wait-1280.png', `은마 선택(시험 그림 3초 늦게 답함): 결과 전 ${midMs}ms 자동 대상 ${JSON.stringify(mid?.target.official ?? null)} → 결과 뒤 세 레이어 켬 ${WMS.map((id) => end[id]!.checked).join('·')}`);
          await combo('자동 켜기가 시험 결과를 기다림', async () => [
            ...(mid && mid.target.official.length === 0 && WMS.every((id) => !mid.layers[id]) ? [] : [`결과 전에 켜짐 ${JSON.stringify(mid)}`]),
            ...(WMS.every((id) => end[id]!.checked) ? [] : [`결과 뒤 자동으로 켜지지 않음 ${JSON.stringify(end)}`]),
            ...(endAuto && WMS.every((id) => endAuto.target.official.includes(id)) ? [] : [`자동 대상 ${JSON.stringify(endAuto?.target ?? null)}`]),
          ], `결과 뒤 그림 ${tilesAfter}장`);
          wmsProbe.delayMs = 0;
        });
        // C-3 다섯 무늬가 한 장면에(컬러·흑백) — 장면은 아래 try 밖 five
        await step('P51R 다섯 무늬 컬러·흑백 1280', async () => {
          wmsProbe.mode = 'ok';
          const st = JSON.parse(base) as { state: Record<string, unknown>; version: number };
          const rich = JSON.stringify({ ...st, state: { ...st.state, funding: { ...(st.state.funding as Record<string, unknown>), totalAssetsMan: five.budget }, conditionProfile: null } });
          await prep(rich, { fitLegendCollapsed: true, collapsed: { mapLeft: true, mapRight: true, appLeft: false, appRight: false } });
          // debug=1: 지도 객체 노출(MapView exposeMap — 화면은 그대로). P51S 작은 영역 확대가 영역 도형을 읽는다
          await open(`/?d=${five.bjd}&c=${five.lng.toFixed(5)},${five.lat.toFixed(5)}&z=${five.zoom}&debug=1`, 1500);
          const t1 = Date.now();
          while (Number(await attr('data-fit-areas')) <= 0 && Date.now() - t1 < 20_000) await sleep(300);
          await sleep(800);
          const colors = await evalJs<string[]>(`[...new Set([...document.querySelectorAll('[data-testid="area-badge"]')].map((e) => e.getAttribute('data-status')))].sort()`);
          const nBadges = await count('[data-testid="area-badge"]');
          await snap('p51r-five-patterns-1280.png', `시나리오 1 + 보유 자산 ${five.budget / 10000}억, ${five.bjdName} 줌 ${five.zoom}: 보이는 영역 색 ${colors.join('·')}(배지 ${nBadges}개)`);
          await evalJs(`(() => { const m = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (m) m.style.filter = 'grayscale(1)'; return true; })()`);
          await sleep(400);
          await snap('p51r-five-patterns-gray-1280.png', '같은 화면 흑백(지도 캔버스 grayscale(1)) — 다섯 무늬가 색 없이 구분되는지 사람이 본다');
          // P51S D164 파랑 굵은 가로 줄무늬: 같은 장면을 docs/screens/p51s-*.png로 + 흑백에서 상태마다 화면 안 가장 작은 영역 하나를 3배로 잘라 한 장에
          const P51S_DIR = path.join(ROOT, 'docs', 'screens');
          const raw = async (clip?: { x: number; y: number; width: number; height: number; scale: number }) =>
            ((await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, ...(clip ? { clip } : {}) })) as { data: string }).data;
          fs.writeFileSync(path.join(P51S_DIR, 'p51s-five-patterns-gray-1280.png'), Buffer.from(await raw(), 'base64'));
          const small = await evalJs<{ st: string; x: number; y: number; w: number; h: number; name: string }[]>(`(() => {
            const m = window.__propediaMap; if (!m) return [];
            const r = m.getCanvas().getBoundingClientRect();
            const out = [];
            for (const st of ['green', 'blue', 'yellow', 'red', 'gray']) {
              const layers = ['parcel', 'building'].map((k) => 'fit-area-' + k + '-fill-' + st).filter((id) => m.getLayer(id));
              if (!layers.length) continue;
              let best = null;
              for (const f of m.queryRenderedFeatures({ layers })) {
                const g = f.geometry;
                const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
                let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
                for (const p of polys) for (const c of p[0]) { const q = m.project(c); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
                const w = x1 - x0, h = y1 - y0;
                if (w < 12 || h < 12 || x0 < 8 || y0 < 8 || x1 > r.width - 8 || y1 > r.height - 8) continue;
                if (!best || w * h < best.w * best.h) best = { x: r.left + x0, y: r.top + y0, w, h, name: String((f.properties && f.properties.name) || '') };
              }
              if (best) out.push({ st, ...best });
            }
            return out; })()`);
          const crops: { st: string; label: string; src: string }[] = [];
          for (const c of small) {
            const pad = 6;
            const data = await raw({ x: c.x - pad, y: c.y - pad, width: c.w + pad * 2, height: c.h + pad * 2, scale: 3 });
            const fp = FIT_PATTERNS[c.st as keyof typeof FIT_PATTERNS];
            crops.push({ st: c.st, label: `${c.st} · ${fp.name} · 화면 ${Math.round(c.w)}×${Math.round(c.h)}px`, src: `data:image/png;base64,${data}` });
          }
          await evalJs(`(() => { const d = document.createElement('div'); d.id = 'p51s-zoom'; d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;display:flex;flex-wrap:wrap;gap:16px;padding:16px;overflow:hidden;align-content:flex-start;font:13px sans-serif;color:#111';
            for (const c of ${JSON.stringify(crops)}) { const f = document.createElement('figure'); f.style.cssText = 'margin:0;max-width:400px'; const i = document.createElement('img'); i.src = c.src; i.style.cssText = 'display:block;max-width:400px;max-height:380px;border:1px solid #888'; const t = document.createElement('figcaption'); t.textContent = c.label; f.append(i, t); d.append(f); }
            document.body.append(d); return true; })()`);
          await sleep(500);
          fs.writeFileSync(path.join(P51S_DIR, 'p51s-five-patterns-gray-small-zoom.png'), Buffer.from(await raw(), 'base64'));
          await evalJs(`(() => { document.getElementById('p51s-zoom')?.remove(); return true; })()`);
          shots.push({ file: '../p51s-five-patterns-gray-small-zoom.png', note: `흑백 작은 영역 3배: ${crops.map((c) => c.label).join(' / ')}`, overflow: false });
          await combo('P51S 흑백 작은 영역 다섯 무늬', async () => (crops.length === 5 ? [] : [`잘라 낸 상태 ${crops.map((c) => c.st).join('·')}`]), crops.map((c) => c.st).join('·'));
          await evalJs(`(() => { const m = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (m) m.style.filter = ''; return true; })()`);
          await sleep(400);
          fs.writeFileSync(path.join(P51S_DIR, 'p51s-five-patterns-1280.png'), Buffer.from(await raw(), 'base64'));
          await combo('다섯 무늬 한 장면', async () => (['blue', 'gray', 'green', 'red', 'yellow'].every((c) => colors.includes(c)) ? [] : [`보이는 색 ${colors.join('·')}`]), `${five.budget / 10000}억 · ${colors.join('·')}`);
        });
      } finally {
        wmsProbe.mode = 'ok';
        wmsProbe.delayMs = 0;
      }
      const bad = combos.filter((c) => c.problems.length);
      const planned = 4;
      const md = [
        '# P51R 공식 참고 WMS 3종 — 같은 출처 그림 전달(/api/wms)과 실행 때 판정',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p51r`)가 잰다. 캡처는 docs/screens/review/p51r-*.png(git에 넣지 않음).',
        '**그림은 가짜다**: 화면 검사 빌드(미리보기)에는 /api/wms 함수가 없어, 실행기가 /api/wms 요청을 가로채 가짜 그림(성공 200 image/png) 또는 가짜 오류(502 {"reason":"domain_not_registered"})로 답한다. 브이월드에는 요청하지 않는다.',
        '시험 그림(D157)은 은마 일대 용도지역 1장(bbox ' + WMS_PROBE_BBOX + '), 세션(페이지)당 한 번이고 실패해도 [다시 시도]를 누를 때만 다시 한다.',
        `다섯 무늬 장면: 시나리오 1(보유 자산 12억)은 초록 0곳이라 다섯 색이 한 장면에 모일 수 없어, 보유 자산을 ${five.tried.join('·')}억 순서로 올려 보며 위치가 있는 단지로 다섯 색이 모이는 첫 장면을 골랐다 — ${five.budget / 10000}억 · ${five.bjdName} 줌 ${five.zoom}(계산 근거: ${five.note}).`,
        '',
        '| 상태 | 값 | 가로 넘침 | 문제 |',
        '|---|---|---|---|',
        ...combos.map((c) => `| ${c.state} | ${c.value ?? '-'} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
        '',
        '## 캡처',
        '',
        '| 캡처 | 내용 | 가로 넘침 |',
        '|---|---|---|',
        ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'WMS_P51R.md'), md, mode);
      tally.add('WMS_P51R.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
      if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
        process.exitCode = 1;
        console.error(`P51R 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/WMS_P51R.md)`);
      } else console.log(`P51R ${combos.length}건·캡처 ${shots.length}장 통과`);
    }

    // P52 지도 멀리 보기: 0-B·2-6 측정(상자·핀 수, 줌 13 끌기 프레임) + 2-5 캡처. P52_PHASE=before면 측정만 → docs/review/far-p52-before.json
    if (runs('p52') && DASHBOARD) {
      const before = process.env.P52_PHASE === 'before';
      type Combo = { state: string; overflow: boolean; problems: string[]; value?: string };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const GU_C: [number, number] = [127.063, 37.496];
      const DAECHI = '1168010600';
      const DAECHI_C: [number, number] = [127.063, 37.4985];
      const W = 1280;
      const H = 800;
      const CLEAR = { fitLegendCollapsed: true, collapsed: { mapLeft: true, mapRight: true, appLeft: false, appRight: false } };
      const prep = async (state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, ...prefs }))}); return true; })()`,
        );
      };
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      // 지도 idle 뒤에 찍는다(P51S에서 새 캡처 단계가 지도 객체를 못 잡은 일 — debug=1로 지도 객체를 노출하고 idle을 기다림)
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      /** esc=false: 고른 단지가 있는 장면(P48 Esc는 선택을 푼다) */
      const open = async (url: string, extra = 1500, esc = true) => {
        await s('Page.navigate', { url: `${origin}${url}${url.includes('?') ? '&' : '?'}debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click();${esc ? ` document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));` : ''} true`);
        await sleep(extra);
        await waitIdle();
        await sleep(300);
      };
      const snap = async (file: string, note: string) => {
        await waitIdle();
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(ROOT, 'docs', 'screens', file), Buffer.from(data, 'base64'));
        shots.push({ file, note, overflow: r.overflow });
        console.log(`[P52] ${file} — ${r.overflow ? '가로 넘침' : '문제 없음'}`);
      };
      const combo = async (state: string, check: () => Promise<string[]>, value?: string) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        combos.push({ state, overflow: r.overflow, problems: [...(r.overflow ? ['가로 넘침'] : []), ...(await check())], ...(value ? { value } : {}) });
      };
      const gray = (on: boolean) => evalJs(`(() => { const m = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (m) m.style.filter = ${on ? "'grayscale(1)'" : "''"}; return true; })()`);
      /** 시나리오 1 + 예산 25억. loan=false면 가격 기준을 25억으로 고정(D115 — 대출 계산을 쓰지 않아 파랑 판정이 없음) */
      const base = persistedJson('baseline');
      const stateWith = (loan: boolean, extra: Record<string, unknown> = {}) => {
        const st = JSON.parse(base) as { state: Record<string, unknown>; version: number };
        const regions = { ...((st.state.regions as Record<string, unknown> | undefined) ?? {}), ...(loan ? {} : { limitOverrideMan: 250000 }) };
        return JSON.stringify({ ...st, state: { ...st.state, funding: { ...(st.state.funding as Record<string, unknown>), totalAssetsMan: 250000 }, regions, conditionProfile: null, ...extra } });
      };
      type Counts = { boxes: number; htmlBoxes: number; pills: number; clusterCircles: number; pins: Record<string, number>; numCircles: number; numCircleSources?: string[]; dongBadges: number; areaBadges: number; pillCells: { green: number; blue: number; yellow: number } };
      /** 화면에 그려진 묶음 상자·핀 수(map.queryRenderedFeatures + HTML 마커) */
      const countFar = () =>
        evalJs<Counts>(`(() => { const m = window.__propediaMap; const q = (ls) => { ls = ls.filter((l) => m.getLayer(l) && m.getLayoutProperty(l, 'visibility') !== 'none'); return ls.length ? m.queryRenderedFeatures({ layers: ls }) : []; };
          const pins = {}; const seen = new Set();
          for (const f of q(['app-cx-circle', 'app-cx-x-circle'])) { const id = String(f.properties.id); if (seen.has(id)) continue; seen.add(id); const st = String(f.properties.status); pins[st] = (pins[st] || 0) + 1; }
          const pillFeats = q(['app-cx-pill']); const pillIds = new Set(); const cells = { green: 0, blue: 0, yellow: 0 };
          for (const f of pillFeats) { const k = String(f.properties.cluster_id); if (pillIds.has(k)) continue; pillIds.add(k); cells.green += Number(f.properties.green || 0); cells.blue += Number(f.properties.blue || 0); cells.yellow += Number(f.properties.yellow || 0); }
          const htmlBoxes = document.querySelectorAll('[data-testid="fit-cluster"]').length;
          return { boxes: htmlBoxes + pillIds.size, htmlBoxes, pills: pillIds.size, clusterCircles: new Set(q(['app-cx-cluster']).map((f) => String(f.properties.cluster_id))).size, pins,
            numCircles: document.querySelectorAll('[data-testid="cluster-count"]').length,
            numCircleSources: [...new Set([...document.querySelectorAll('[data-testid="cluster-count"]')].map((e) => e.getAttribute('data-source')))].sort(), dongBadges: document.querySelectorAll('[data-testid="dong-badge"]').length,
            areaBadges: document.querySelectorAll('[data-testid="area-badge"]').length, pillCells: cells }; })()`);
      /** 줌 13 좌→우 600px·1초 끌기 5번, 회차마다 requestAnimationFrame 간격 평균 → 가운데값. 시작점은 버튼(동 배지)·패널 밖 */
      const dragPerf = async (center: [number, number]) => {
        const start = await evalJs<{ x: number; y: number } | null>(`(() => { const bad = [...document.querySelectorAll('button, [role="dialog"], [data-testid="fit-legend"], header, nav, aside')].map((e) => e.getBoundingClientRect());
          const map = document.querySelector('[data-testid="map"]').getBoundingClientRect();
          for (let y = map.top + map.height * 0.65; y > map.top + 60; y -= 20) for (let x = map.left + 40; x < map.left + map.width - 640; x += 20) { if (!bad.some((r) => x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4)) return { x, y }; }
          return null; })()`);
        if (!start) throw new Error('끌기 시작점을 찾지 못했어요');
        const runs5: { meanMs: number; frames: number; movedPx: number }[] = [];
        for (let i = 0; i < 5; i++) {
          await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ center: ${JSON.stringify(center)}, zoom: 13 }); return true; })()`);
          await waitIdle();
          await sleep(400);
          const c0 = await evalJs<{ x: number; y: number }>(`(() => { const m = window.__propediaMap; const p = m.project(${JSON.stringify(center)}); return { x: p.x, y: p.y }; })()`);
          await evalJs(`(() => { window.__p52 = { t: [], on: true }; const tick = (ts) => { if (!window.__p52.on) return; window.__p52.t.push(ts); requestAnimationFrame(tick); }; requestAnimationFrame(tick); return true; })()`);
          await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.x, y: start.y, button: 'left', buttons: 1, clickCount: 1 });
          const t0 = Date.now();
          const N = 30;
          for (let k = 1; k <= N; k++) {
            await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + (600 * k) / N, y: start.y, button: 'left', buttons: 1 });
            const wait = t0 + (1000 * k) / N - Date.now();
            if (wait > 0) await sleep(wait);
          }
          await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start.x + 600, y: start.y, button: 'left', buttons: 0, clickCount: 1 });
          const t = await evalJs<number[]>(`(() => { window.__p52.on = false; return window.__p52.t; })()`);
          const c1 = await evalJs<{ x: number; y: number }>(`(() => { const m = window.__propediaMap; const p = m.project(${JSON.stringify(center)}); return { x: p.x, y: p.y }; })()`);
          const d = t.slice(1).map((v, j) => v - t[j]!);
          runs5.push({ meanMs: d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 100) / 100 : 0, frames: t.length, movedPx: Math.round(c1.x - c0.x) });
          await sleep(600);
        }
        const sorted = runs5.map((r) => r.meanMs).sort((a, b) => a - b);
        return { start, runs: runs5, medianMs: sorted[2]! };
      };
      type Measure = { scene: string; url: string; counts: Counts; drag?: Awaited<ReturnType<typeof dragPerf>> };
      const measures: Measure[] = [];
      const SCENES = [
        { key: 'gu', label: '강남구 전체(동 미선택) 줌 13', url: `/?c=${GU_C[0]},${GU_C[1]}&z=13`, center: GU_C },
        { key: 'dong', label: '대치동 범위 줌 13(강남구 전체가 보임)', url: `/?d=${DAECHI}&c=${DAECHI_C[0]},${DAECHI_C[1]}&z=13`, center: DAECHI_C },
      ] as const;
      for (const sc of SCENES)
        for (const loan of [false, true])
          await step(`P52 측정 ${sc.key} 대출 ${loan ? '켬' : '끔'}`, async () => {
            await prep(stateWith(loan), CLEAR);
            await open(sc.url, 2500);
            const counts = await countFar();
            const drag = sc.key === 'dong' && !loan ? await dragPerf(sc.center as [number, number]) : undefined;
            measures.push({ scene: `${sc.label} · 대출 더해 보기 ${loan ? '켬' : '끔'}`, url: sc.url, counts, ...(drag ? { drag } : {}) });
            console.log(`[P52] ${sc.key} 대출 ${loan ? '켬' : '끔'} ${JSON.stringify(counts)}${drag ? ` 끌기 가운데값 ${drag.medianMs}ms` : ''}`);
          });
      const beforeFile = path.join(ROOT, 'docs', 'review', 'far-p52-before.json');
      if (before) {
        writeReport(beforeFile, JSON.stringify({ phase: 'before', commit: process.env.P52_COMMIT ?? null, measures }, null, 2) + '\n', mode);
        console.log(`P52 고치기 전 측정 ${measures.length}건 → docs/review/far-p52-before.json`);
      } else {
        // 캡처·검사는 아래(P52 커밋 1 코드가 있어야 함)
        // 2-5 캡처(docs/screens/p52-*.png, git에 넣음). 유리 상자는 동 범위에서만 생긴다(강남구 전체 줌 14 미만은 동 배지 — P39) → 강남구 전체가 보이는 대치동 범위로 찍는다
        const DAECHI_URL = `/?d=${DAECHI}&c=${DAECHI_C[0]},${DAECHI_C[1]}`;
        const layerInfo = () =>
          evalJs<{ icon: string; vis: string; circleVis: string; images: number; extraRed: number; extraGray: number }>(`(() => { const m = window.__propediaMap; const L = 'app-cx-pill';
            const ex = m.getLayer('app-cx-x-circle') ? m.queryRenderedFeatures({ layers: ['app-cx-x-circle'] }) : [];
            return { icon: JSON.stringify(m.getLayer(L) ? m.getLayoutProperty(L, 'icon-image') : null), vis: String(m.getLayer(L) ? m.getLayoutProperty(L, 'visibility') : 'none'),
              circleVis: String(m.getLayoutProperty('app-cx-cluster', 'visibility') ?? 'visible'), images: m.listImages().filter((i) => String(i).startsWith('fit-pill|')).length,
              extraRed: ex.filter((f) => f.properties.status === 'red').length, extraGray: ex.filter((f) => f.properties.status === 'gray').length }; })()`);
        const zoomTo = async (z: number, center?: [number, number]) => {
          await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ zoom: ${z}${center ? `, center: ${JSON.stringify(center)}` : ''} }); return true; })()`);
          await sleep(1200);
          await waitIdle();
        };
        const farChecks = (c: Counts, li: Awaited<ReturnType<typeof layerInfo>>, allowRed = false) => [
          ...(c.pills > 0 ? [] : ['유리 상자 0']),
          ...(c.htmlBoxes === 0 ? [] : [`HTML 묶음 글자 ${c.htmlBoxes}`]),
          ...(allowRed || ((c.pins.red ?? 0) === 0 && (c.pins.gray ?? 0) === 0) ? [] : [`멀리서 빨강 ${c.pins.red ?? 0}·회색 ${c.pins.gray ?? 0} 핀`]),
          ...(li.vis === 'visible' && li.circleVis === 'none' ? [] : [`층 보임 상자 ${li.vis}·원 ${li.circleVis}`]),
          ...(li.images > 0 ? [] : ['유리 상자 그림 없음']),
        ];
        await step('P52 캡처 줌 12·13·14 대출 끔', async () => {
          await prep(stateWith(false), CLEAR);
          await open(`${DAECHI_URL}&z=12`, 2500);
          let c = await countFar();
          let li = await layerInfo();
          await snap('p52-far-z12-1280.png', `대치동 범위 줌 12, 예산 25억, 대출 끔(가격 기준 고정): 유리 상자 ${c.pills}개 · 빨강 핀 ${c.pins.red ?? 0} · 회색 핀 ${c.pins.gray ?? 0}`);
          await combo('줌 12 대출 끔', async () => farChecks(c, li), `상자 ${c.pills}`);
          await zoomTo(13);
          c = await countFar();
          li = await layerInfo();
          await snap('p52-far-z13-1280.png', `줌 13 같은 조건: 유리 상자 ${c.pills}개(칸 합 초록 ${c.pillCells.green}·노랑 ${c.pillCells.yellow}) · 빨강·회색 핀 ${(c.pins.red ?? 0) + (c.pins.gray ?? 0)}`);
          await combo('줌 13 대출 끔(파랑 칸 없음)', async () => [...farChecks(c, li), ...(li.icon.includes('"|","0","|"') ? [] : [`파랑 칸 식 ${li.icon}`])], `상자 ${c.pills}`);
          await gray(true);
          await sleep(300);
          await snap('p52-far-z13-gray-1280.png', '줌 13 흑백(지도 캔버스 grayscale(1)) — 칸 위치만으로 초록·노랑을 읽을 수 있는지 사람이 본다');
          await gray(false);
          await zoomTo(14);
          c = await countFar();
          li = await layerInfo();
          await snap('p52-far-z14-1280.png', `줌 14: 유리 상자 ${c.pills}개 · 핀 ${JSON.stringify(c.pins)}`);
          await combo('줌 14 대출 끔', async () => farChecks(c, li), `상자 ${c.pills}`);
        });
        await step('P52 캡처 줌 13 대출 켬(파랑 칸)', async () => {
          await prep(stateWith(true), CLEAR);
          await open(`${DAECHI_URL}&z=13`, 2500);
          const c = await countFar();
          const li = await layerInfo();
          await snap('p52-far-z13-loan-1280.png', `줌 13, 대출 더해 보기 켬(가격 기준 고정 없음): 유리 상자 ${c.pills}개(칸 합 초록 ${c.pillCells.green}·파랑 ${c.pillCells.blue}·노랑 ${c.pillCells.yellow})`);
          await combo('줌 13 대출 켬(파랑 칸 있음)', async () => [...farChecks(c, li), ...(li.icon.includes('"blue"') && li.icon.includes('"1"') ? [] : [`파랑 칸 식 ${li.icon}`])], `파랑 칸 합 ${c.pillCells.blue}`);
        });
        await step('P52 캡처 줌 13 위성', async () => {
          await prep(stateWith(false), CLEAR);
          await open(`${DAECHI_URL}&z=13&base=satellite`, 2500);
          const li = await layerInfo();
          await snap('p52-far-z13-satellite-1280.png', '줌 13, 위성 지도(바탕 불투명도 0.86 — 화면 검사 빌드는 배경 키가 없어 배경 그림 없이 회색)');
          await combo('위성 바탕', async () => (li.icon.includes('photo') ? [] : [`바탕 식 ${li.icon}`]), 'photo');
        });
        await step('P52 캡처 줌 13 투명도 줄이기', async () => {
          await prep(stateWith(false), CLEAR);
          let emulated = true;
          await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }).catch(() => {
            emulated = false;
          });
          const mm = await evalJs<boolean>(`matchMedia('(prefers-reduced-transparency: reduce)').matches`);
          // 브라우저가 흉내 내지 못하면 디버그 매개변수(rt=1)로 강제
          await open(`${DAECHI_URL}&z=13${mm ? '' : '&rt=1'}`, 2500);
          const li = await layerInfo();
          await snap('p52-far-z13-reduced-1280.png', `줌 13, 투명도 줄이기(${emulated && mm ? 'CDP 미디어 흉내' : '디버그 매개변수 rt=1'}): 불투명 바탕·빛 반사 없음`);
          await s('Emulation.setEmulatedMedia', { features: [] }).catch(() => undefined);
          await combo('투명도 줄이기', async () => (li.icon.includes('solid') ? [] : [`바탕 식 ${li.icon}`]), emulated && mm ? 'media' : 'rt=1');
        });
        let redId: string | null = null;
        await step('P52 캡처 줌 13 범례 스위치 켬', async () => {
          await prep(stateWith(false), { ...CLEAR, fitLegendCollapsed: false, farRed: true, farGray: true });
          await open(`${DAECHI_URL}&z=13`, 2500);
          const c = await countFar();
          const li = await layerInfo();
          redId = await evalJs<string | null>(`(() => { const m = window.__propediaMap; const f = m.queryRenderedFeatures({ layers: ['app-cx-x-circle'] }).find((x) => x.properties.status === 'red'); return f ? String(f.properties.id) : null; })()`);
          const help = await evalJs<string>(`document.querySelector('[data-testid="far-switches-help"]')?.textContent ?? ''`);
          const on = await evalJs<string[]>(`[...document.querySelectorAll('[data-testid^="far-switch-"]')].map((e) => e.getAttribute('aria-checked'))`);
          await snap('p52-far-z13-switches-on-1280.png', `줌 13, 범례 스위치 2개 켬: 빨강 핀 ${li.extraRed} · 회색 핀 ${li.extraGray}(묶지 않음), 유리 상자 ${c.pills}개`);
          await combo('스위치 켜면 멀리서도 빨강·회색', async () => [
            ...(li.extraRed > 0 ? [] : ['빨강 핀 0']),
            ...(li.extraGray > 0 ? [] : ['회색 핀 0']),
            ...(on.length === 2 && on.every((v) => v === 'true') ? [] : [`스위치 ${on.join('·')}`]),
            ...(help.includes('멀리 볼 때는 맞거나 거의 맞는 단지만 보여요') ? [] : ['도움말 없음']),
          ], `빨강 ${li.extraRed} · 회색 ${li.extraGray}`);
        });
        await step('P52 캡처 고른 빨강 단지 줌 12(예외)', async () => {
          if (!redId) throw new Error('빨강 단지를 찾지 못했어요');
          await prep(stateWith(false), CLEAR);
          await open(`${DAECHI_URL}&z=15&sel=${encodeURIComponent(redId)}`, 2500, false);
          await zoomTo(12);
          const li = await layerInfo();
          const shown = await evalJs<string[]>(`(() => { const m = window.__propediaMap; return m.queryRenderedFeatures({ layers: ['app-cx-x-circle', 'app-cx-x-selected'] }).map((f) => String(f.properties.id)); })()`);
          await snap('p52-selected-red-z12-1280.png', `빨강 단지(${redId})를 고른 뒤 줌 12: 스위치 꺼짐인데 고른 단지는 보임(빨강 핀 ${li.extraRed})`);
          await combo('고른 빨강 단지는 줌 12에서도', async () => (shown.includes(redId!) ? [] : [`고른 단지 안 보임 ${shown.join(',')}`]), redId!);
        });
        await step('P52 캡처 줌 15 도곡동(가까이 — 빨강·회색 다시)', async () => {
          await prep(stateWith(false), CLEAR);
          await open('/?d=1168011800', 2000);
          await zoomTo(15);
          const st = await evalJs<string[]>(`[...new Set([...document.querySelectorAll('[data-testid="area-badge"]')].map((e) => e.getAttribute('data-status')))].sort()`);
          const c = await countFar();
          await snap('p52-near-z15-1280.png', `도곡동 줌 15: 영역 배지 색 ${st.join('·')} · 핀 ${JSON.stringify(c.pins)} · 유리 상자 ${c.pills}`);
          await combo('줌 15 빨강·회색 다시 보임', async () => [
            ...(st.includes('red') || (c.pins.red ?? 0) > 0 ? [] : ['빨강 없음']),
            ...(c.pills === 0 ? [] : [`줌 15인데 유리 상자 ${c.pills}`]),
          ], st.join('·'));
        });
        await step('P52 캡처 회색 점선 줌 16 흑백', async () => {
          await prep(stateWith(false), CLEAR);
          let found: { dong: string; at: [number, number] } | null = null;
          for (const dong of ['1168011800', '1168010600', '1168010300', '1168010100', '1168010800', '1168011000']) {
            await open(`/?d=${dong}`, 1500);
            await zoomTo(15);
            const grays = await evalJs<[number, number][]>(`(() => { const m = window.__propediaMap; return [...document.querySelectorAll('[data-testid="area-badge"][data-status="gray"]')].slice(0, 8).map((e) => { const r = e.getBoundingClientRect(); const c = m.getCanvas().getBoundingClientRect(); const p = m.unproject([r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top]); return [p.lng, p.lat]; }); })()`);
            for (const g of grays) {
              await zoomTo(16, g);
              const st = await evalJs<string[]>(`[...new Set([...document.querySelectorAll('[data-testid="area-badge"]')].map((e) => e.getAttribute('data-status')))]`);
              if (st.includes('gray') && st.includes('yellow')) {
                found = { dong, at: g };
                break;
              }
            }
            if (found) break;
          }
          if (!found) throw new Error('회색·노랑 영역이 같이 있는 줌 16 장면을 찾지 못했어요');
          const paint = await evalJs<{ pattern: unknown; color: unknown; opacity: unknown; dash: unknown }>(`(() => { const m = window.__propediaMap; const f = 'fit-area-parcel-fill-gray'; const l = 'fit-area-parcel-line-gray';
            return { pattern: m.getPaintProperty(f, 'fill-pattern') ?? null, color: m.getPaintProperty(f, 'fill-color') ?? null, opacity: m.getPaintProperty(f, 'fill-opacity') ?? null, dash: m.getPaintProperty(l, 'line-dasharray') ?? null }; })()`);
          await gray(true);
          await sleep(300);
          await snap('p52-gray-dashed-z16-gray-1280.png', `${dongNameOf(found.dong) ?? found.dong} 줌 16 흑백: 회색(옅은 채움 + 점선 테두리)과 노랑(벽돌)이 같이 있는 장면`);
          await gray(false);
          await combo('회색 영역 무늬 없음·점선', async () => [
            ...(paint.pattern === null ? [] : [`회색 무늬 남음 ${JSON.stringify(paint.pattern)}`]),
            ...(paint.opacity === 0.18 ? [] : [`채움 불투명도 ${JSON.stringify(paint.opacity)}`]),
            ...(JSON.stringify(paint.dash) === '[2,1.5]' ? [] : [`점선 ${JSON.stringify(paint.dash)}`]),
          ], JSON.stringify(paint));
        });
        const prev = fs.existsSync(beforeFile) ? (JSON.parse(fs.readFileSync(beforeFile, 'utf8')) as { measures: Measure[] }).measures : [];
        const red = (c: Counts) => (c.pins.red ?? 0) + (c.pins.gray ?? 0) + c.boxes;
        const cmp = measures.map((m) => {
          const b = prev.find((p) => p.scene === m.scene);
          return { m, b };
        });
        await combo('상자 + 빨강 핀 + 회색 핀(대치동 줌 13 끔)', async () => {
          const r = cmp.find((x) => x.m.scene.startsWith('대치동') && x.m.scene.endsWith('끔'));
          if (!r || !r.b) return ['고치기 전 측정이 없음'];
          return red(r.m.counts) < red(r.b.counts) ? [] : [`줄지 않음 ${red(r.b.counts)} → ${red(r.m.counts)}`];
        });
        await combo('끌기 프레임 간격 가운데값 10% 안', async () => {
          const r = cmp.find((x) => x.m.drag && x.b?.drag);
          if (!r) return ['끌기 측정이 없음'];
          return r.m.drag!.medianMs <= r.b!.drag!.medianMs * 1.1 ? [] : [`${r.b!.drag!.medianMs}ms → ${r.m.drag!.medianMs}ms`];
        });
        const row = (c?: Counts) =>
          c ? `${c.boxes} | ${c.pins.red ?? 0} | ${c.pins.gray ?? 0} | ${c.pins.yellow ?? 0} | ${(c.pins.green ?? 0) + (c.pins.blue ?? 0)} | ${c.numCircles}${c.numCircleSources?.length ? `(${c.numCircleSources.join('·')})` : ''} | 동 배지 ${c.dongBadges} · 영역 배지 ${c.areaBadges}` : '- | - | - | - | - | - | -';
        const bad = combos.filter((c) => c.problems.length);
        // 측정 비교 2 + 캡처 검사 10(줌 12·13·14, 대출 켬, 위성, 투명도 줄이기, 스위치, 고른 빨강, 줌 15, 회색 점선)
        const planned = 12;
        const md = [
          '# P52 지도 멀리 보기 — 유리 상자·빨강/회색 숨김·회색 점선',
          '',
          '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p52`)가 잰다. 고치기 전 측정은 `P52_PHASE=before REVIEW_ONLY=p52`로 docs/review/far-p52-before.json에 남겼다.',
          '장면: 시나리오 1 + 보유 자산 25억, 1280×800, 범례·패널 접음. "대출 더해 보기 끔" = 가격 기준 25억 고정(D115 — 대출 계산을 쓰지 않음, 파랑 판정 없음), "켬" = 고정 없음(파랑 판정 가능).',
          '글자 상자 = 묶음 HTML 글자(`fit-cluster`) + 유리 상자(`app-cx-pill` 기호 층). 핀 수 = 그려진 핀(`app-cx-circle`·`app-cx-x-circle`, id 중복 제거). 숫자 원 = 생활 인프라 묶음 개수(`cluster-count`).',
          '',
          '| 장면 | 때 | 글자 상자 | 빨강 핀 | 회색 핀 | 노랑 핀 | 초록·파랑 핀 | 숫자 원 | 기타 |',
          '|---|---|---|---|---|---|---|---|---|',
          ...cmp.flatMap(({ m, b }) => [`| ${m.scene} | 전 | ${row(b?.counts)} |`, `| ${m.scene} | 후 | ${row(m.counts)} |`]),
          '',
          '## 끌기(줌 13, 좌→우 600px·1초, 5번)',
          '',
          '| 때 | 회차별 평균 프레임 간격(ms) | 가운데값(ms) | 지도 이동(px) |',
          '|---|---|---|---|',
          ...cmp.filter((x) => x.m.drag).flatMap(({ m, b }) => [
            `| 전 | ${b?.drag?.runs.map((r) => r.meanMs).join(' · ') ?? '-'} | ${b?.drag?.medianMs ?? '-'} | ${b?.drag?.runs.map((r) => r.movedPx).join(' · ') ?? '-'} |`,
            `| 후 | ${m.drag!.runs.map((r) => r.meanMs).join(' · ')} | ${m.drag!.medianMs} | ${m.drag!.runs.map((r) => r.movedPx).join(' · ')} |`,
          ]),
          '',
          '| 상태 | 값 | 가로 넘침 | 문제 |',
          '|---|---|---|---|',
          ...combos.map((c) => `| ${c.state} | ${c.value ?? '-'} | ${c.overflow ? '있음' : '없음'} | ${c.problems.join('; ') || '-'} |`),
          '',
          '## 캡처(docs/screens/, git에 넣음)',
          '',
          '| 캡처 | 내용 | 가로 넘침 |',
          '|---|---|---|',
          ...shots.map((r) => `| ${r.file} | ${r.note} | ${r.overflow ? '있음' : '없음'} |`),
          '',
        ].join('\n');
        writeReport(path.join(ROOT, 'docs', 'review', 'FAR_P52.md'), md, mode);
        tally.add('FAR_P52.md', planned + shots.length, bad.length + shots.filter((x) => x.overflow).length + Math.max(0, planned - combos.length));
        if (bad.length || shots.some((x) => x.overflow) || combos.length < planned) {
          process.exitCode = 1;
          console.error(`P52 문제 ${bad.length}건, 검사 ${combos.length}/${planned}(docs/review/FAR_P52.md)`);
        } else console.log(`P52 ${combos.length}건·캡처 ${shots.length}장 통과`);
      }
    }

    // P53 목적 고르기: 첫 방문 1단계(목적) → 2단계(예산), 목적 칩·팝오버, 투자 경로 파랑 안내, 목적 링크로 첫 방문 → docs/screens/p53-*.png(git에 넣음)
    // 지도 idle과 팝업 열림을 기다린 뒤 찍는다(P51S·P52에서 새 캡처 단계가 지도 객체를 못 잡은 일 — debug=1로 지도 객체를 노출)
    if (runs('p53') && DASHBOARD) {
      type Combo = { state: string; overflow: boolean; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string; overflow: boolean }[] = [];
      const H = 800;
      const prep = async (w: number, state: string | null, prefs: Record<string, unknown> = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width: w, height: H, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear();${state ? ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` : ''}` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', fitLegendCollapsed: true, ...prefs }))}); return true; })()`,
        );
      };
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      const waitFor = async (sel: string, ms = 20_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      /** 주소(해시 포함)를 열고 지도 준비·지도 객체·idle을 기다린다 */
      const open = async (pathAndHash: string) => {
        const [p, h] = pathAndHash.split('#');
        await s('Page.navigate', { url: `${origin}${p}${p!.includes('?') ? '&' : '?'}debug=1${h ? `#${h}` : ''}` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(1200);
        await waitIdle();
      };
      const click = (sel: string) => evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
      const text = (sel: string) => evalJs<string>(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
      /** pageOverflowKnown: 대시보드 자체는 900px 미만 폭을 지원하지 않아(P28 검사 범위 900·1280·1440) 페이지 넘침은 메모로만 — 대신 팝업이 화면 안인지 본다 */
      const snap = async (file: string, note: string, problems: string[] = [], pageOverflowKnown = false) => {
        await waitIdle();
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(ROOT, 'docs', 'screens', file), Buffer.from(data, 'base64'));
        const overflow = r.overflow && !pageOverflowKnown;
        const n = r.overflow && pageOverflowKnown ? `${note}(대시보드 자체의 가로 넘침은 기존 — 900px 미만 미지원, 팝업만 검사)` : note;
        shots.push({ file, note: n, overflow });
        combos.push({ state: file, overflow, problems: [...(overflow ? ['가로 넘침'] : []), ...problems] });
        console.log(`[P53] ${file} — ${overflow || problems.length ? `문제 ${[...(overflow ? ['가로 넘침'] : []), ...problems].join(', ')}` : '문제 없음'}`);
      };
      const budgetOf = async (area: string) =>
        budgetProblems((await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === area)).map((p) => `${p.area} ${p.detail}`);
      const checked = (p: string) => evalJs<string>(`document.querySelector('[data-testid="purpose-card-${p}"]')?.getAttribute('aria-checked') ?? ''`);
      const stateWithPurpose = (purpose: string, use?: string) => {
        const st = JSON.parse(persistedJson('baseline')) as { state: Record<string, unknown>; version: number };
        st.state.purpose = purpose;
        st.state.pathTouchedByUser = !!use;
        if (use) st.state.listing = { ...((st.state.listing as Record<string, unknown> | undefined) ?? {}), use };
        return JSON.stringify(st);
      };
      const PLANNED = 8;
      await step('P53 첫 방문 목적 단계 1280(아무것도 안 고름 → 원정 투자자 → 예산)', async () => {
        await prep(1280, null, { firstVisitDismissed: false });
        await open(PRO_HOME);
        const ok = await waitFor('[data-testid="purpose-step"]');
        const probs = [
          ...(ok ? [] : ['목적 단계가 뜨지 않음']),
          ...((await evalJs<number>(`document.querySelectorAll('[data-testid="purpose-step"] [role="radio"]').length`)) === 4 ? [] : ['카드 4개 아님']),
          ...((await evalJs<boolean>(`document.querySelector('[data-testid="purpose-next"]')?.disabled === true`)) ? [] : ['고르기 전 [다음]이 켜져 있음']),
          ...(await budgetOf('purpose-step')),
        ];
        await snap('p53-first-visit-purpose-1280.png', '저장값 없는 첫 방문, 1단계 "어떤 목적으로 보세요?"(아무것도 안 고름, [다음] 꺼짐)', probs);
        await click('[data-testid="purpose-card-remote_investor"]');
        await sleep(300);
        await snap('p53-first-visit-purpose-selected-1280.png', '"원정 투자자"를 고른 상태(테두리 2px + 체크, [다음] 켜짐)', (await checked('remote_investor')) === 'true' ? [] : ['원정 투자자가 골라지지 않음']);
        await click('[data-testid="purpose-card-unset"]');
        await click('[data-testid="purpose-next"]');
        await waitFor('[data-testid="question-title"]');
        const title = await text('[data-testid="question-title"]');
        await snap('p53-first-visit-budget-1280.png', `2단계 예산(P46 팝업 그대로): "${title}"`, title === BUDGET_QUESTION ? [] : [`예산 문항이 아님(${title})`]);
      });
      await step('P53 첫 방문 목적 단계 390', async () => {
        await prep(390, null, { firstVisitDismissed: false });
        await open(PRO_HOME);
        const ok = await waitFor('[data-testid="purpose-step"]');
        // 카드가 길면 팝업 안이 스크롤되고 [다음]은 아래에 붙어 화면 안에 있어야 한다
        const nextIn = await evalJs<boolean>(`(() => { const b = document.querySelector('[data-testid="purpose-next"]'); if (!b) return false; const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0 && r.right <= innerWidth; })()`);
        const popIn = await evalJs<boolean>(`(() => { const d = document.querySelector('[data-testid="question-popup"]'); if (!d) return false; const r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && d.scrollWidth <= d.clientWidth + 1; })()`);
        await snap('p53-first-visit-purpose-390.png', '390px 폭: 카드 4개 세로, [다음]은 아래에 고정', [...(ok ? [] : ['목적 단계가 뜨지 않음']), ...(nextIn ? [] : ['[다음]이 화면 밖']), ...(popIn ? [] : ['팝업이 화면 밖·가로 넘침'])], true);
      });
      await step('P53 목적 칩·팝오버·파랑 안내 1280', async () => {
        await prep(1280, stateWithPurpose('remote_investor'), { firstVisitDismissed: true });
        await open(PRO_HOME);
        await click('[data-testid="my-conditions"]');
        await waitFor('[data-testid="purpose-chip"]');
        await sleep(400);
        const chip = await text('[data-testid="purpose-chip"]');
        await snap('p53-purpose-chip-1280.png', `내 조건 패널 맨 위 칩: "${chip}"`, chip === '내 목적: 원정 투자자 ✎' ? [] : [`칩 글이 다름(${chip})`]);
        await click('[data-testid="purpose-chip"]');
        const pop = await waitFor('[data-testid="purpose-chip-popover"]', 5000);
        await snap('p53-purpose-popover-1280.png', '칩 팝오버(카드 4개, 지금 목적 골라져 있음)', [...(pop ? [] : ['팝오버가 열리지 않음']), ...((await checked('remote_investor')) === 'true' ? [] : ['지금 목적이 골라져 있지 않음'])]);
        await evalJs(`document.querySelector('[data-testid="purpose-chip-popover"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
        await prep(1280, stateWithPurpose('remote_investor', 'jeonse'), { firstVisitDismissed: true });
        await open(PRO_HOME);
        await click('[data-testid="my-conditions"]');
        await waitFor('[data-testid="panel-group-loan"]');
        await click('[data-testid="panel-group-loan"]');
        const note = await waitFor('[data-testid="panel-loan-whatif-off"]', 5000);
        const t = await text('[data-testid="panel-loan-whatif-off"]');
        await snap('p53-blue-note-1280.png', `투자 경로(원정 투자자·전세 놓기)의 파랑 안내 한 줄: "${t}"`, note && t === PURPOSE_BLUE_NOTE ? [] : ['파랑 안내가 없거나 다름']);
      });
      await step('P53 목적 링크(purpose=move_up)로 첫 방문', async () => {
        await prep(1280, null, { firstVisitDismissed: false });
        const hash = conditionLinkUrl('', { 'listing.assetTypes': { value: ['apartment'], s: 'said' } }, { purpose: 'move_up' }).replace(/^\/?/, '');
        // DS10 S13(D577): 조건 링크는 이제 `/import`(가져오기)로 열리고 링크가 붙여 넣기 칸에 채워진다 → [읽기] 뒤 목적이 저장된다(D522·D570)
        await open(`/${hash}`);
        const lp = await waitFor('[data-testid="import-paste"]');
        const filled = await evalJs<boolean>(`(document.querySelector('[data-testid="import-paste"]')?.value ?? '').includes('purpose=move_up')`);
        await click('[data-testid="import-read"]');
        const ok = await waitFor('[data-testid="import-understood"]');
        const purpose = await evalJs<string>(`(() => { try { return JSON.parse(localStorage.getItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}) ?? '{}').state?.purpose ?? ''; } catch { return ''; } })()`);
        await sleep(300);
        await snap('p53-share-link-purpose-1280.png', 'purpose=move_up 링크로 첫 방문: `/import`에 링크가 채워지고 [읽기] 뒤 목적이 "갈아타기 1주택자"로 저장됨', [
          ...(lp && filled ? [] : ['가져오기 칸에 링크가 채워지지 않음']),
          ...(ok ? [] : ['읽은 결과 화면이 뜨지 않음']),
          ...(purpose === 'move_up' ? [] : [`목적이 저장되지 않음(${purpose || '없음'})`]),
        ]);
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P53 목적 고르기 — 첫 방문 목적 단계·칩·팝오버·파랑 안내·목적 링크',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p53`)가 찍는다. 캡처는 docs/screens/p53-*.png(git에 넣음).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...shots.map((x) => {
          const c = combos.find((y) => y.state === x.file);
          return `| ${x.file} | ${x.note} | ${c && c.problems.length ? `실패: ${c.problems.join(', ')}` : '통과'} |`;
        }),
        '',
        `캡처 ${shots.length}/${PLANNED}장, 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'PURPOSE_P53.md'), md, mode);
      tally.add('PURPOSE_P53.md', PLANNED, bad.length + Math.max(0, PLANNED - shots.length));
      if (bad.length || shots.length < PLANNED) console.error(`P53 문제 ${bad.length}건, 캡처 ${shots.length}/${PLANNED}(docs/review/PURPOSE_P53.md)`);
      else console.log(`P53 캡처 ${shots.length}장 통과`);
    }

    // P54 단지 카드 "나에게 중요한 것": 은마 세 목적·오피스텔 원정 투자자·초록 단지·unset·기타 규칙 펼침 → docs/screens/p54-*.png(git에 넣음)
    // 카드를 열고(sel=cx:…) 섹션을 펼친 뒤 지도 idle까지 기다려 찍는다. 은마 세 장은 인스펙터만 잘라 나란히 붙인 그림 하나(p54-card-eunma-3up.png)
    if (runs('p54') && DASHBOARD) {
      type Combo = { state: string; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string }[] = [];
      const panels: Record<string, Buffer> = {};
      const H = 900;
      const EUNMA = 'kapt:A13583507';
      // 시나리오 3(오피스텔 월세)에서 초록이고 지도 위치가 있는 오피스텔(be6c4d25·a14ad8a8은 위치가 없어 카드가 열리지 않음)
      const OFF_GREEN = 'OF-1168010100-9cd4006a';
      const OFF_OTHER = 'OF-1168010100-c672ba7f';
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      const waitFor = async (sel: string, ms = 20_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      const click = (sel: string) => evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
      const text = (sel: string) => evalJs<string>(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
      /** 저장값: 프리셋(없으면 빈 섹션 = 예산 없음) + 목적 + (있으면) 활용 방식을 직접 고른 상태 */
      const stateOf = (preset: PresetId | null, purpose: string, use?: string) => {
        const st = preset
          ? (JSON.parse(persistedJson(preset)) as { state: Record<string, unknown>; version: number })
          : { state: { analysisId: 'review-p54-empty', updatedAt: Date.parse('2026-11-16T09:00:00.000Z'), recent: [], nav: {}, favorites: [] } as Record<string, unknown>, version: ANALYSIS_STORE_VERSION };
        st.state.purpose = purpose;
        st.state.pathTouchedByUser = !!use;
        if (use) st.state.listing = { ...((st.state.listing as Record<string, unknown> | undefined) ?? { assetTypes: ['apartment'] }), use };
        return JSON.stringify(st);
      };
      const openCard = async (state: string, complexId: string) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: H, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          // 실제 미래 사업 자료(가상 예시 말고 — 은마 재건축 구역 = 정비사업 판정): 검사 빌드의 실제 자료 키
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` +
            ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', fitLegendCollapsed: true, firstVisitDismissed: true }))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(`cx:${complexId}`)}&debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        const ok = await waitFor('[data-testid="dash-sec-purpose-head"]');
        // 미래 사업 목록은 지도 첫 idle 뒤에 받는다(정비사업 판정) — 받은 뒤 펼친다
        while ((await attr('data-future-count')) === '' && Date.now() - t1 < 30_000) await sleep(250);
        await waitIdle();
        if (ok) await click('[data-testid="dash-sec-purpose-head"]');
        await waitFor('[data-testid="purpose-body"]', 5000);
        await sleep(800);
        return ok;
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        await waitIdle();
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        // P56 1-5 운영 캡처면 docs/screens/prod/에 고른 장면만
        const out = shotPathFor(ROOT, file, capture);
        if (out) fs.writeFileSync(out, Buffer.from(data, 'base64'));
        const all = [...(r.overflow ? ['가로 넘침'] : []), ...problems];
        shots.push({ file, note });
        combos.push({ state: file, problems: all });
        console.log(`[P54] ${file} — ${all.length ? `문제 ${all.join(', ')}` : '문제 없음'}`);
      };
      /** 인스펙터만 잘라 둔다(은마 세 장 비교 그림) */
      const keepPanel = async (key: string) => {
        const rect = await evalJs<{ x: number; y: number; w: number; h: number } | null>(
          `(() => { const e = document.querySelector('[data-testid="right-panel"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.max(0, r.left), y: Math.max(0, r.top), w: Math.min(innerWidth, r.right) - Math.max(0, r.left), h: Math.min(innerHeight, r.bottom) - Math.max(0, r.top) }; })()`,
        );
        if (!rect || rect.w < 10 || rect.h < 10) return;
        const { data } = (await s('Page.captureScreenshot', { format: 'png', clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h, scale: 1 } })) as { data: string };
        panels[key] = Buffer.from(data, 'base64');
      };
      const summaryId = () => evalJs<string>(`document.querySelector('[data-testid="purpose-summary"]')?.getAttribute('data-template') ?? ''`);
      const firstRules = () => evalJs<string[]>(`[...document.querySelectorAll('[data-testid="purpose-rules"] [data-testid="purpose-rule"]')].map((e) => e.getAttribute('data-id'))`);
      const report: string[] = [];
      const record = async (label: string) => {
        const t = await text('[data-testid="purpose-summary"]');
        const r = await firstRules();
        report.push(`| ${label} | ${t ? t.replace(/확인 전$/, '').trim() : '(상자 없음)'} | ${r.join(' → ') || '—'} |`);
        return r;
      };
      const PLANNED = 8;
      // 은마는 예산을 넣지 않은 상태(목적이 미리 고른 활용 방식) — 가격 판정이 없어 목적별 요약이 서로 달라진다(빨강·가격이면 모두 1번)
      for (const [p, use, file, want] of [
        ['first_home', 'live', 'p54-card-first-home-eunma-1280.png', '7'],
        ['move_up', 'live', 'p54-card-move-up-eunma-1280.png', '3'],
        ['remote_investor', 'jeonse', 'p54-card-remote-eunma-1280.png', '2'],
      ] as const) {
        await step(`P54 은마 ${p}`, async () => {
          const ok = await openCard(stateOf(null, p, use), EUNMA);
          await waitFor('[data-testid="purpose-rule"]', 8000);
          const id = await summaryId();
          const rules = await record(`은마 · ${p}`);
          await snap(file, `은마, 목적 ${p}(활용 방식 ${use}, 예산 없음): 요약 ${id}번 · 앞 규칙 ${rules.join(', ')}`, [
            ...(ok ? [] : ['카드가 열리지 않음']),
            ...(id === want ? [] : [`요약 ${want}번이 아님(${id || '없음'})`]),
            ...((await evalJs<string>(`document.querySelector('[data-testid="purpose-tab-${p}"]')?.getAttribute('aria-selected') ?? ''`)) === 'true' ? [] : ['탭이 골라지지 않음']),
          ]);
          await keepPanel(p);
        });
      }
      await step('P54 오피스텔 원정 투자자', async () => {
        const ok = await openCard(stateOf('officetel_wolse', 'remote_investor', 'wolse'), OFF_OTHER);
        await waitFor('[data-testid="purpose-rule"]', 8000);
        const rules = await record('오피스텔 · remote_investor');
        await snap('p54-card-remote-officetel-1280.png', `오피스텔 1곳(${OFF_OTHER}), 원정 투자자: 앞 규칙 ${rules.join(', ')}`, [
          ...(ok ? [] : ['카드가 열리지 않음']),
          ...(rules.includes('reg_land_permit') ? ['오피스텔에 토지거래허가가 나옴'] : []),
        ]);
      });
      await step('P54 초록 단지 무주택 실수요자', async () => {
        const ok = await openCard(stateOf('officetel_wolse', 'first_home', 'wolse'), OFF_GREEN);
        await waitFor('[data-testid="purpose-rule"]', 8000);
        const id = await summaryId();
        await record('초록 오피스텔 · first_home');
        await snap('p54-card-green-first-home-1280.png', `초록 단지(${OFF_GREEN}), 무주택 실수요자: 요약 ${id}번`, [...(ok ? [] : ['카드가 열리지 않음']), ...(id === '4' || id === '5' ? [] : [`요약 4·5번이 아님(${id || '없음'})`])]);
      });
      await step('P54 목적 unset', async () => {
        const ok = await openCard(stateOf('baseline', 'unset'), EUNMA);
        await waitFor('[data-testid="purpose-rule"]', 8000);
        await record('은마 · unset');
        const hint = await text('[data-testid="purpose-unset-hint"]');
        await snap('p54-card-unset-1280.png', '목적 unset: 요약 상자 없음·안내 한 줄·기존 순서', [
          ...(ok ? [] : ['카드가 열리지 않음']),
          ...((await waitFor('[data-testid="purpose-summary"]', 500)) ? ['unset인데 요약 상자가 있음'] : []),
          ...(hint ? [] : ['안내 한 줄이 없음']),
        ]);
      });
      await step('P54 기타 규칙 펼침', async () => {
        const ok = await openCard(stateOf(null, 'remote_investor', 'jeonse'), EUNMA);
        await waitFor('[data-testid="purpose-others-toggle"]', 8000);
        await click('[data-testid="purpose-others-toggle"]');
        const list = await waitFor('[data-testid="purpose-others-list"]', 3000);
        await evalJs(`document.querySelector('[data-testid="purpose-others-list"]')?.scrollIntoView({ block: 'center' }); true`);
        await snap('p54-card-expanded-others-1280.png', '은마 원정 투자자 "기타 규칙 n개" 펼침', [...(ok ? [] : ['카드가 열리지 않음']), ...(list ? [] : ['펼치지 못함'])]);
      });
      await step('P54 은마 세 장 비교 그림', async () => {
        const keys = ['first_home', 'move_up', 'remote_investor'].filter((k) => panels[k]);
        const problems = keys.length === 3 ? [] : [`인스펙터 그림 ${keys.length}/3`];
        if (keys.length === 3) {
          const sharp = (await import('sharp')).default;
          const metas = await Promise.all(keys.map((k) => sharp(panels[k]!).metadata()));
          const gap = 16;
          const w = metas.reduce((n, m) => n + (m.width ?? 0), 0) + gap * 2;
          const h = Math.max(...metas.map((m) => m.height ?? 0));
          let x = 0;
          const layers = keys.map((k, i) => {
            const l = { input: panels[k]!, left: x, top: 0 };
            x += (metas[i]!.width ?? 0) + gap;
            return l;
          });
          await sharp({ create: { width: w, height: h, channels: 3, background: '#ffffff' } }).composite(layers).png().toFile(path.join(ROOT, 'docs', 'screens', 'p54-card-eunma-3up.png'));
        }
        shots.push({ file: 'p54-card-eunma-3up.png', note: '은마 무주택 실수요자 · 갈아타기 1주택자 · 원정 투자자 인스펙터를 나란히' });
        combos.push({ state: 'p54-card-eunma-3up.png', problems });
        console.log(`[P54] p54-card-eunma-3up.png — ${problems.length ? `문제 ${problems.join(', ')}` : '문제 없음'}`);
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P54 단지 카드 "나에게 중요한 것" — 목적 탭·한 줄 요약·규칙 순서',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p54`)가 찍는다. 캡처는 docs/screens/p54-*.png(git에 넣음).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...shots.map((x) => {
          const c = combos.find((y) => y.state === x.file);
          return `| ${x.file} | ${x.note} | ${c && c.problems.length ? `실패: ${c.problems.join(', ')}` : '통과'} |`;
        }),
        '',
        '## 목적별 요약·앞 규칙',
        '',
        '| 장면 | 한 줄 요약 | 처음 펼친 규칙 |',
        '|---|---|---|',
        ...report,
        '',
        `캡처 ${shots.length}/${PLANNED}장, 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'IMPORTANT_P54.md'), md, mode);
      tally.add('IMPORTANT_P54.md', PLANNED, bad.length + Math.max(0, PLANNED - shots.length));
      if (bad.length || shots.length < PLANNED) console.error(`P54 문제 ${bad.length}건, 캡처 ${shots.length}/${PLANNED}(docs/review/IMPORTANT_P54.md)`);
      else console.log(`P54 캡처 ${shots.length}장 통과`);
    }

    // P55 유형 칩: 조건 패널 "목적별 유형" 묶음(원정·갈아타기)·"왜 다른가요?"·무주택 "더 보기"·0곳 칩(있으면)·칩을 켠 지도(줌 13 유리 상자)·경매 안내 카드·은마 카드 "이 유형만 보기"
    // → docs/screens/p55-*.png(git에 넣음). 패널이 열리고 지도 idle 뒤 찍는다
    if (runs('p55') && DASHBOARD) {
      type Combo = { state: string; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string }[] = [];
      const skipped: string[] = [];
      const H = 900;
      const EUNMA = 'kapt:A13583507';
      const DAECHI = '1168010600';
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      const waitFor = async (sel: string, ms = 20_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      const click = (sel: string) => evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
      /** 저장값: 프리셋(없으면 빈 섹션) + 목적 + 켤 유형 칩(conditions.preferences) + 집 종류 */
      const stateOf = (preset: PresetId | null, purpose: string, lenses: string[] = [], assetTypes?: string[]) => {
        const st = preset
          ? (JSON.parse(persistedJson(preset)) as { state: Record<string, unknown>; version: number })
          : { state: { analysisId: 'review-p55-empty', updatedAt: Date.parse('2026-11-16T09:00:00.000Z'), recent: [], nav: {}, favorites: [] } as Record<string, unknown>, version: ANALYSIS_STORE_VERSION };
        st.state.purpose = purpose;
        const cond = (st.state.conditions as Record<string, unknown> | undefined) ?? {};
        st.state.conditions = { ...cond, preferences: [...(((cond.preferences as string[] | undefined) ?? []).filter((x) => !lenses.includes(x))), ...lenses] };
        if (assetTypes) st.state.listing = { ...((st.state.listing as Record<string, unknown> | undefined) ?? {}), assetTypes };
        return JSON.stringify(st);
      };
      const openAt = async (state: string, url: string) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: H, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` +
            ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', fitLegendCollapsed: true, firstVisitDismissed: true }))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}${url}${url.includes('?') ? '&' : '?'}debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(800);
        await waitIdle();
      };
      /** 조건 패널을 열고 유형 칩 개수까지 기다림 */
      const openPanel = async () => {
        await click('[data-testid="my-conditions"]');
        const ok = await waitFor('[data-testid="type-lens-section"]', 10_000);
        await waitFor('[data-testid^="lens-count-"]', 15_000);
        await sleep(300);
        return ok;
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        await waitIdle();
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        // P56 1-5 운영 캡처면 docs/screens/prod/에 고른 장면만
        const out = shotPathFor(ROOT, file, capture);
        if (out) fs.writeFileSync(out, Buffer.from(data, 'base64'));
        const all = [...(r.overflow ? ['가로 넘침'] : []), ...problems];
        shots.push({ file, note });
        combos.push({ state: file, problems: all });
        console.log(`[P55] ${file} — ${all.length ? `문제 ${all.join(', ')}` : '문제 없음'}`);
      };
      const chipIds = (sel: string) => evalJs<string[]>(`[...document.querySelectorAll('${sel} [data-testid^="lens-chip-"]')].map((e) => e.getAttribute('data-testid').replace('lens-chip-', ''))`);
      let PLANNED = 8;
      await step('P55 원정 투자자 패널·왜 다른가요?·경매 카드', async () => {
        await openAt(stateOf('baseline', 'remote_investor'), PRO_HOME);
        const ok = await openPanel();
        const ids = await chipIds('[data-testid="lens-group-chips"]');
        await snap('p55-panel-remote-1280.png', `원정 투자자 "목적별 유형" 묶음: ${ids.join(' · ')}`, [
          ...(ok ? [] : ['유형 칩 묶음이 없음']),
          ...(ids.join(',') === 'outside_land_permit,in_redevelopment,officetel_only' ? [] : [`칩 순서가 다름(${ids.join(',')})`]),
        ]);
        await click('[data-testid="lens-why-toggle"]');
        const why = await waitFor('[data-testid="lens-why-officetel_only"]', 8000);
        await evalJs(`document.querySelector('[data-testid="lens-why-list"]')?.scrollIntoView({ block: 'center' }); true`);
        await snap('p55-panel-remote-why-1280.png', '"왜 다른가요?" 펼침(칩마다 설명·확인 전·근거 보기)', why ? [] : ['설명이 펼쳐지지 않음']);
        await click('[data-testid="auction-card-toggle"]');
        const ac = await waitFor('[data-testid="auction-card-link"]', 8000);
        await evalJs(`document.querySelector('[data-testid="auction-card"]')?.scrollIntoView({ block: 'center' }); true`);
        const href = await evalJs<string>(`document.querySelector('[data-testid="auction-card-link"]')?.getAttribute('href') ?? ''`);
        await snap('p55-auction-card-1280.png', `경매 안내 카드 펼침(링크 ${href})`, [...(ac ? [] : ['카드가 펼쳐지지 않음']), ...(href === 'https://www.courtauction.go.kr' ? [] : ['링크 주소가 다름'])]);
      });
      await step('P55 갈아타기 패널', async () => {
        await openAt(stateOf('baseline', 'move_up'), PRO_HOME);
        await openPanel();
        const ids = await chipIds('[data-testid="lens-group-chips"]');
        await snap('p55-panel-move-up-1280.png', `갈아타기 1주택자 묶음: ${ids.join(' · ')}`, ids.join(',') === 'in_redevelopment' ? [] : [`칩이 다름(${ids.join(',')})`]);
      });
      await step('P55 무주택 더 보기·0곳 칩', async () => {
        await openAt(stateOf('baseline', 'first_home'), PRO_HOME);
        await openPanel();
        const group = await waitFor('[data-testid="lens-group"]', 500);
        await click('[data-testid="lens-more-toggle"]');
        await waitFor('[data-testid="lens-more-chips"]', 5000);
        await waitFor('[data-testid="lens-more-chips"] [data-testid^="lens-count-"]', 15_000);
        const ids = await chipIds('[data-testid="lens-more-chips"]');
        await snap('p55-panel-first-home-more-1280.png', `무주택: 묶음 없음, "더 보기" 안 새 칩 ${ids.length}개`, [...(group ? ['무주택인데 묶음이 있음'] : []), ...(ids.length === 3 ? [] : [`칩 ${ids.length}개`])]);
        const zero = await evalJs<string | null>(`document.querySelector('[data-testid^="lens-chip-"][data-zero="1"]')?.getAttribute('data-testid') ?? null`);
        if (zero) {
          PLANNED++;
          await click(`[data-testid="${zero}"]`);
          await waitFor('[data-testid="lens-zero-msg"]', 3000);
          await snap('p55-zero-chip-1280.png', `0곳 칩(${zero})을 누른 상태`, (await waitFor('[data-testid="lens-zero-msg"]', 100)) ? [] : ['0곳 안내가 없음']);
        } else skipped.push('p55-zero-chip-1280.png — 지금 자료에 0곳 칩이 없어 찍지 않음(D187 동작은 tests/p55-zero-state)');
      });
      await step('P55 오피스텔 칩을 켠 지도 줌 13', async () => {
        // 예산 없는 상태(가격 판정 없음 — 칩 효과만 보이게): 오피스텔은 노랑(예산), 아파트는 칩 때문에 빨강
        await openAt(stateOf(null, 'remote_investor', ['officetel_only'], ['apartment', 'officetel']), `/?d=1168010100&c=127.0366,37.5006&z=13`);
        await sleep(1500);
        const n = await evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('data-map-ready') ?? ''`);
        await snap('p55-officetel-on-map-z13-1280.png', '역삼동 줌 13, 예산 없음 + 오피스텔 칩(꼭) 켬 — 아파트는 조건 밖이라 유리 상자에서 빠지고 오피스텔만 노랑 칸', n === '1' ? [] : ['지도 준비 안 됨']);
      });
      await step('P55 정비사업 칩을 켠 지도 줌 13', async () => {
        // 예산 없는 상태: 정비사업 구역 안 단지(은마)만 노랑(예산), 나머지는 칩 때문에 빨강
        await openAt(stateOf(null, 'move_up', ['in_redevelopment']), `/?d=${DAECHI}&c=127.0635,37.4995&z=13`);
        await sleep(1500);
        const y = await evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('data-map-ready') ?? ''`);
        await snap('p55-redev-on-map-z13-1280.png', '대치동 줌 13, 예산 없음 + 정비사업 칩(꼭) 켬 — 은마 구역 안 단지만 노랑 칸', y === '1' ? [] : ['지도 준비 안 됨']);
      });
      await step('P55 은마 카드 이 유형만 보기', async () => {
        await openAt(stateOf('baseline', 'remote_investor'), `/?sel=${encodeURIComponent(`cx:${EUNMA}`)}`);
        const ok = await waitFor('[data-testid="dash-sec-purpose-head"]');
        const t2 = Date.now();
        while ((await attr('data-future-count')) === '' && Date.now() - t2 < 30_000) await sleep(250);
        await click('[data-testid="dash-sec-purpose-head"]');
        const link = await waitFor('[data-testid="purpose-rule-lens"]', 10_000);
        await evalJs(`document.querySelector('[data-testid="purpose-rule-lens"]')?.scrollIntoView({ block: 'center' }); true`);
        await snap('p55-card-lens-link-eunma-1280.png', '은마 카드 "나에게 중요한 것" 토지거래허가구역 항목의 "이 유형만 보기"', [...(ok ? [] : ['카드가 열리지 않음']), ...(link ? [] : ['링크가 없음'])]);
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P55 유형 칩 — 목적별 묶음·더 보기·0곳·지도·경매 카드·카드 연결',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p55`)가 찍는다. 캡처는 docs/screens/p55-*.png(git에 넣음).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...shots.map((x) => {
          const c = combos.find((y) => y.state === x.file);
          return `| ${x.file} | ${x.note} | ${c && c.problems.length ? `실패: ${c.problems.join(', ')}` : '통과'} |`;
        }),
        '',
        ...(skipped.length ? ['찍지 않은 것:', ...skipped.map((x) => `- ${x}`), ''] : []),
        `캡처 ${shots.length}/${PLANNED}장, 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'TYPES_P55.md'), md, mode);
      tally.add('TYPES_P55.md', PLANNED, bad.length + Math.max(0, PLANNED - shots.length));
      if (bad.length || shots.length < PLANNED) console.error(`P55 문제 ${bad.length}건, 캡처 ${shots.length}/${PLANNED}(docs/review/TYPES_P55.md)`);
      else console.log(`P55 캡처 ${shots.length}장 통과`);
    }

    // P56 카드 맨 위 요약(D190·D191 — 은마 예산 25억 세 목적 + 비교 그림)·동 단위 고시 항목(D192) → docs/screens/p56-*.png(git에 넣음)
    // 운영 캡처(capture:prod)도 이 장면 정의를 그대로 쓴다(shotPathFor — 운영이면 docs/screens/prod/에 고른 장면만)
    if (runs('p56') && DASHBOARD) {
      type Combo = { state: string; problems: string[] };
      const combos: Combo[] = [];
      const shots: { file: string; note: string }[] = [];
      const panels: Record<string, Buffer> = {};
      const report: string[] = [];
      const EUNMA = 'kapt:A13583507';
      const HANYANG7 = 'aptseq:11680-384';
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      const waitFor = async (sel: string, ms = 20_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      const click = (sel: string) => evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
      const text = (sel: string) => evalJs<string>(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
      /** 저장값: 빈 섹션 + 예산(만 원) + 목적 + 활용 방식 */
      const stateOf = (purpose: string, use: string, budgetMan: number | null, purposeAnswers?: Record<string, Record<string, unknown>>) =>
        JSON.stringify({
          state: {
            analysisId: 'review-p56',
            updatedAt: Date.parse('2026-11-16T09:00:00.000Z'),
            recent: [],
            nav: {},
            favorites: [],
            purpose,
            pathTouchedByUser: true,
            listing: { assetTypes: ['apartment'], use },
            ...(budgetMan ? { funding: { totalAssetsMan: budgetMan } } : {}),
            ...(purposeAnswers ? { purposeAnswers: { first_home: {}, move_up: {}, remote_investor: {}, ...purposeAnswers } } : {}),
          },
          version: ANALYSIS_STORE_VERSION,
        });
      const openCard = async (state: string, complexId: string) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` +
            ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', fitLegendCollapsed: true, firstVisitDismissed: true }))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(`cx:${complexId}`)}&debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        const ok = await waitFor('[data-testid="dash-card-head"]');
        while ((await attr('data-future-count')) === '' && Date.now() - t1 < 30_000) await sleep(250);
        await waitIdle();
        await sleep(800);
        return ok;
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        await waitIdle();
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, file, capture);
        if (out) fs.writeFileSync(out, Buffer.from(data, 'base64'));
        const all = [...(r.overflow ? ['가로 넘침'] : []), ...problems];
        shots.push({ file, note });
        combos.push({ state: file, problems: all });
        console.log(`[P56] ${file} — ${all.length ? `문제 ${all.join(', ')}` : '문제 없음'}`);
      };
      const keepPanel = async (key: string) => {
        const rect = await evalJs<{ x: number; y: number; w: number; h: number } | null>(
          `(() => { const e = document.querySelector('[data-testid="right-panel"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.max(0, r.left), y: Math.max(0, r.top), w: Math.min(innerWidth, r.right) - Math.max(0, r.left), h: Math.min(innerHeight, r.bottom) - Math.max(0, r.top) }; })()`,
        );
        if (!rect || rect.w < 10 || rect.h < 10) return;
        const { data } = (await s('Page.captureScreenshot', { format: 'png', clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h, scale: 1 } })) as { data: string };
        panels[key] = Buffer.from(data, 'base64');
      };
      const budgetOfCard = async () =>
        (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === 'inspector-complex').map((m) => netChars(m))[0] ?? 0;
      // 캡처 7장(원정 투자자 카드 · 세 장 비교 · 압구정 동 고시 · 더 알려 주기 4장) — 무주택·갈아타기 카드는 세 장 비교 그림에만 들어간다
      const PLANNED = 6;
      const tops: string[] = [];
      const cardTexts: string[] = [];
      for (const [p, use] of [
        ['first_home', 'live'],
        ['move_up', 'live'],
        ['remote_investor', 'jeonse'],
      ] as const) {
        await step(`P56 은마 예산 25억 ${p}`, async () => {
          const ok = await openCard(stateOf(p, use, 250000), EUNMA);
          await waitFor('[data-testid="card-top-summary"]', 10_000);
          await sleep(500);
          const t = (await text('[data-testid="card-top-summary"]')).replace(/●?확인 전$/, '').trim();
          const chars = await budgetOfCard();
          tops.push(t);
          report.push(`| 은마 · ${p} · ${use} | ${t || '(없음)'} | ${chars}자 |`);
          // 카드 글 구성(이름 제외, 공백 줄임) — 글자 예산을 넘을 때 무엇이 세어졌는지 보기 위해
          const areaText = await evalJs<string>(
            `(() => { const a = document.querySelector('[data-text-budget="inspector-complex"]'); if (!a) return ''; const c = a.cloneNode(true); c.querySelectorAll('[data-role="name"],.sr-only,[hidden],[aria-hidden="true"]').forEach((e) => e.remove()); return (c.textContent || '').replace(/\\s+/g, ' ').trim(); })()`,
          );
          cardTexts.push(`- ${p}: ${areaText}`);
          if (p === 'remote_investor')
            await snap('p56-card-top-summary-remote-eunma-25eok-1280.png', `은마 예산 25억, 원정 투자자(전세 놓기): 맨 위 "${t}" · 카드 ${chars}자`, [
              ...(ok ? [] : ['카드가 열리지 않음']),
              ...(t ? [] : ['맨 위 요약이 없음']),
              ...(chars <= TEXT_BUDGET_AREA_MAX['inspector-complex']! ? [] : [`카드 ${chars}자 > 200`]),
            ]);
          await keepPanel(p);
        });
      }
      await step('P56 은마 25억 세 장 비교 그림', async () => {
        const keys = ['first_home', 'move_up', 'remote_investor'].filter((k) => panels[k]);
        const problems = [...(keys.length === 3 ? [] : [`인스펙터 그림 ${keys.length}/3`]), ...(new Set(tops).size >= 2 ? [] : ['세 목적 요약이 모두 같음'])];
        // 실거주 두 목적(틀 1·7)은 첫 문장이 같고 2문장째로 갈린다 — 카드가 200자를 넘어 2문장째를 뺀 경우 둘이 같게 보인다(보고서에 적음)
        if (new Set(tops).size < 3) report.push('', '실거주 두 목적의 맨 위 요약이 같게 보여요(카드 글자 예산 때문에 2문장째를 뺌).');
        const out = shotPathFor(ROOT, 'p56-eunma-25eok-3up.png', capture);
        if (keys.length === 3 && out) {
          const sharp = (await import('sharp')).default;
          const metas = await Promise.all(keys.map((k) => sharp(panels[k]!).metadata()));
          const gap = 16;
          const w = metas.reduce((n, m) => n + (m.width ?? 0), 0) + gap * 2;
          const h = Math.max(...metas.map((m) => m.height ?? 0));
          let x = 0;
          const layers = keys.map((k, i) => {
            const l = { input: panels[k]!, left: x, top: 0 };
            x += (metas[i]!.width ?? 0) + gap;
            return l;
          });
          await sharp({ create: { width: w, height: h, channels: 3, background: '#ffffff' } }).composite(layers).png().toFile(out);
        }
        shots.push({ file: 'p56-eunma-25eok-3up.png', note: '은마 예산 25억 — 무주택 · 갈아타기 · 원정 투자자 카드 맨 위 요약' });
        combos.push({ state: 'p56-eunma-25eok-3up.png', problems });
        console.log(`[P56] p56-eunma-25eok-3up.png — ${problems.length ? `문제 ${problems.join(', ')}` : '문제 없음'}`);
      });
      await step('P56 압구정 단지 이 동에 걸린 고시', async () => {
        const ok = await openCard(stateOf('first_home', 'live', 250000), HANYANG7);
        await click('[data-testid="dash-sec-purpose-head"]');
        await waitFor('[data-testid="purpose-rule"]', 10_000);
        if (!(await waitFor('[data-testid="purpose-rule"][data-id="reg_dong_notice"]', 500))) await click('[data-testid="purpose-others-toggle"]');
        const has = await waitFor('[data-testid="purpose-rule"][data-id="reg_dong_notice"]', 5000);
        await evalJs(`document.querySelector('[data-testid="purpose-rule"][data-id="reg_dong_notice"]')?.scrollIntoView({ block: 'center' }); true`);
        await snap('p56-dong-notice-apgujeong-1280.png', '압구정동 한양7 — "이 동에 걸린 고시" 항목(근거 = 그 동 고시 원문 링크)', [...(ok ? [] : ['카드가 열리지 않음']), ...(has ? [] : ['동 고시 항목이 없음'])]);
      });
      // P56 2장 "더 알려 주기"(은마, 예산 25억): 펼친 입력 영역 · 답한 뒤 "내 답 반영"
      const followUp = async (opts: { file: string; note: string; purpose: string; use: string; answers?: Record<string, Record<string, unknown>>; openArea: boolean; scrollTo: string; expect: string[] }) =>
        step(`P56 ${opts.file.replace(/^p56-|-1280\.png$/g, '')}`, async () => {
          const ok = await openCard(stateOf(opts.purpose, opts.use, 250000, opts.answers), EUNMA);
          await click('[data-testid="dash-sec-purpose-head"]');
          await waitFor('[data-testid="purpose-rule"]', 10_000);
          if (opts.openArea) {
            await click('[data-testid="followup-toggle"]');
            await waitFor('[data-testid="followup-area"]', 5000);
          }
          await evalJs(`document.querySelector(${JSON.stringify(opts.scrollTo)})?.scrollIntoView({ block: 'center' }); true`);
          const missing: string[] = [];
          for (const sel of opts.expect) if (!(await waitFor(sel, 3000))) missing.push(`${sel} 없음`);
          await snap(opts.file, opts.note, [...(ok ? [] : ['카드가 열리지 않음']), ...missing]);
        });
      await followUp({
        file: 'p56-followup-remote-1280.png',
        note: '원정 투자자 "더 알려 주기" 펼침(답 없음) — 집 수·직접 살 계획, 안내 한 줄',
        purpose: 'remote_investor',
        use: 'jeonse',
        openArea: true,
        scrollTo: '[data-testid="followup-area"]',
        expect: ['[data-testid="followup-ri_home_count"]', '[data-testid="followup-ri_live_plan"]', '[data-testid="followup-note"]'],
      });
      await followUp({
        file: 'p56-followup-remote-answered-1280.png',
        note: '집 1채 · 직접 살 계획 없음으로 답한 뒤 — 규칙 목록의 "내 답 반영" 표시',
        purpose: 'remote_investor',
        use: 'jeonse',
        answers: { remote_investor: { ri_home_count: '1', ri_live_plan: 'none' } },
        openArea: false,
        scrollTo: '[data-testid="purpose-rule-variant"]',
        expect: ['[data-testid="purpose-rule-variant"]'],
      });
      await followUp({
        file: 'p56-followup-move-up-1280.png',
        note: '갈아타기 지금 집 산 때(연·월) 입력 — 화면에만, 바깥으로는 "입력함"',
        purpose: 'move_up',
        use: 'live',
        answers: { move_up: { mu_bought_when: { year: 2019, month: 5 }, mu_sell_plan: 'has' } },
        openArea: true,
        scrollTo: '[data-testid="followup-area"]',
        expect: ['[data-testid="followup-mu_bought_when-year"]', '[data-testid="followup-mu_bought_when-month"]'],
      });
      await followUp({
        file: 'p56-followup-first-home-1280.png',
        note: '무주택 질문 — 생애 첫 집·함께 사는 가족',
        purpose: 'first_home',
        use: 'live',
        openArea: true,
        scrollTo: '[data-testid="followup-area"]',
        expect: ['[data-testid="followup-fh_first_purchase"]', '[data-testid="followup-fh_household_no_home"]'],
      });
      const bad = combos.filter((c) => c.problems.length);
      const md = [
        '# P56 카드 맨 위 요약·동 단위 고시',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p56`)가 찍는다. 캡처는 docs/screens/p56-*.png(git에 넣음).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...shots.map((x) => {
          const c = combos.find((y) => y.state === x.file);
          return `| ${x.file} | ${x.note} | ${c && c.problems.length ? `실패: ${c.problems.join(', ')}` : '통과'} |`;
        }),
        '',
        '## 은마 예산 25억 세 목적 맨 위 요약',
        '',
        '| 장면 | 맨 위 요약 | 카드 글자 |',
        '|---|---|---|',
        ...report,
        '',
        '카드 글(이름·읽기 프로그램 전용 제외):',
        '',
        ...cardTexts,
        '',
        `캡처 ${shots.length}/${PLANNED + 1}장, 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'SUMMARY_P56.md'), md, mode);
      tally.add('SUMMARY_P56.md', PLANNED + 1, bad.length + Math.max(0, PLANNED + 1 - shots.length));
      if (bad.length || shots.length < PLANNED + 1) console.error(`P56 문제 ${bad.length}건, 캡처 ${shots.length}/${PLANNED + 1}(docs/review/SUMMARY_P56.md)`);
      else console.log(`P56 캡처 ${shots.length}장 통과`);
    }

    // P57 8장 조감도·평면도 캡처(1280, 카드가 열리고 지도 idle 뒤): 사업 카드 조감도 · 은마 "주변 사업 조감도" · 평면도 버튼(검사용 가짜 기록) · 기록 없는 단지
    // 조감도 기록이 아직 없으면(커밋 1) 앞의 두 장은 찍지 않고 "기록 없음"으로 적는다(지시 8장 — 생략하고 이유 적기). → docs/review/MEDIA_P57.md
    if (runs('p57') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[]; skipped?: string };
      const rows: Row[] = [];
      const EUNMA = 'kapt:A13583507';
      const NO_MEDIA = 'aptseq:11680-384';
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      const waitFor = async (sel: string, ms = 20_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      const click = (sel: string) => evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
      const state = JSON.stringify({
        state: { analysisId: 'review-p57', updatedAt: Date.parse('2026-11-16T09:00:00.000Z'), recent: [], nav: {}, favorites: [], purpose: 'unset', pathTouchedByUser: true, listing: { assetTypes: ['apartment'], use: 'live' }, funding: { totalAssetsMan: 250000 } },
        version: ANALYSIS_STORE_VERSION,
      });
      const open = async (sel: string, ready: string) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` +
            ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', fitLegendCollapsed: true, firstVisitDismissed: true }))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(sel)}&debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        const ok = await waitFor(ready);
        while ((await attr('data-future-count')) === '' && Date.now() - t1 < 30_000) await sleep(250);
        await waitIdle();
        await sleep(600);
        return ok;
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        await waitIdle();
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, file, capture);
        if (out) fs.writeFileSync(out, Buffer.from(data, 'base64'));
        rows.push({ file, note, problems: [...(r.overflow ? ['가로 넘침'] : []), ...problems] });
      };
      const future = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { id: string; renderings: { confirmed?: boolean }[] }[] };
      const withRend = future.projects.find((p) => p.renderings.length > 0) ?? null;
      const eunmaRend = future.projects.find((p) => p.id === 'daechi-eunma')?.renderings.length ?? 0;
      await step('P57 사업 카드 조감도', async () => {
        if (!withRend) return void rows.push({ file: 'p57-project-rendering-card-1280.png', note: '사업 카드 조감도 섹션', problems: [], skipped: '조감도 기록이 아직 없어 찍지 않음(커밋 2에서 찾은 기록이 생기면 찍음)' });
        const ok = await open(`future:${withRend.id}`, '[data-testid="future-acc-renderings"]');
        await click('[data-testid="future-acc-renderings-head"]');
        const has = await waitFor('[data-testid="future-rendering"]', 5000);
        await evalJs(`document.querySelector('[data-testid="future-renderings"]')?.scrollIntoView({ block: 'center' }); true`);
        // P63-0 §1-2 '확인 전' 배지 = 확인 전 기록 수(영현이 확인한 기록은 배지 없음)
        const wantBadge = withRend.renderings.filter((r) => r.confirmed === false).length;
        const gotBadge = await evalJs<number>(`document.querySelectorAll('[data-testid="future-renderings"] [data-testid="media-source-unconfirmed"]').length`);
        await snap('p57-project-rendering-card-1280.png', `사업 카드(${withRend.id}) 조감도 섹션 — 출처 카드(확인 전 ${gotBadge}건 · 기록 기준 ${wantBadge}건)`, [
          ...(ok ? [] : ['사업 카드가 열리지 않음']),
          ...(has ? [] : ['조감도 카드가 없음']),
          ...(gotBadge === wantBadge ? [] : [`'확인 전' 배지 ${gotBadge}건(기록 기준 ${wantBadge}건)`]),
        ]);
      });
      await step('P57 은마 주변 사업 조감도', async () => {
        if (!eunmaRend) return void rows.push({ file: 'p57-complex-nearby-renderings-eunma-1280.png', note: '은마 "계획대로 되면" 안 "주변 사업 조감도"', problems: [], skipped: '은마 관련 사업 조감도 기록이 아직 없어 찍지 않음' });
        const ok = await open(`cx:${EUNMA}`, '[data-testid="dash-card-head"]');
        await click('[data-testid="dash-sec-plan-head"]');
        const has = await waitFor('[data-testid="nearby-renderings"]', 8000);
        await evalJs(`document.querySelector('[data-testid="nearby-renderings"]')?.scrollIntoView({ block: 'center' }); true`);
        const gotBadge = await evalJs<number>(`document.querySelectorAll('[data-testid="nearby-renderings"] [data-testid="media-source-unconfirmed"]').length`);
        await snap('p57-complex-nearby-renderings-eunma-1280.png', `은마 "계획대로 되면" 안 "주변 사업 조감도" — 구역 안·출처 카드('확인 전' ${gotBadge}건)`, [...(ok ? [] : ['카드가 열리지 않음']), ...(has ? [] : ['주변 사업 조감도가 없음'])]);
      });
      await step('P57 평면도 버튼(검사용 가짜 기록)', async () => {
        floorplanFixture.body = JSON.stringify({
          source: 'data-src/manual/floorplans.yaml',
          version: 1,
          complexes: { [EUNMA]: [{ exclusive_m2: 84.43, source_org: '검사용 기관', source_title: '검사용 가짜 기록(화면 검사 전용)', source_date: null, source_url: 'https://www.applyhome.co.kr/', rights: 'link_only', image: null, confirmed: true }] },
        });
        try {
          const ok = await open(`cx:${EUNMA}`, '[data-testid="dash-card-head"]');
          await click('[data-testid="dash-sec-area-head"]');
          const btn = await waitFor('[data-testid="area-floorplan-button"]', 8000);
          await click('[data-testid="area-floorplan-button"]');
          const card = await waitFor('[data-testid="area-floorplan-card"]', 5000);
          await evalJs(`document.querySelector('[data-testid="area-floorplan-card"]')?.scrollIntoView({ block: 'center' }); true`);
          await snap('p57-floorplan-button-fixture-1280.png', '은마 평형 줄 [평면도]와 펼친 출처 카드 — **검사용 가짜 기록**(평면도 결과 JSON 응답만 바꿈)', [
            ...(ok ? [] : ['카드가 열리지 않음']),
            ...(btn ? [] : ['평면도 버튼이 없음']),
            ...(card ? [] : ['출처 카드가 펼쳐지지 않음']),
          ]);
        } finally {
          floorplanFixture.body = null;
        }
      });
      await step('P57 기록 없는 단지', async () => {
        const ok = await open(`cx:${NO_MEDIA}`, '[data-testid="dash-card-head"]');
        await click('[data-testid="dash-sec-area-head"]');
        await waitFor('[data-testid="area-info-body"]', 8000);
        await sleep(500);
        const btn = await evalJs<boolean>(`!!document.querySelector('[data-testid="area-floorplan-button"]')`);
        const near = await evalJs<boolean>(`!!document.querySelector('[data-testid="nearby-renderings"]')`);
        await snap('p57-no-media-complex-1280.png', '기록이 없는 단지(한양7 aptseq:11680-384) — [평면도] 버튼·주변 사업 조감도 없음', [...(ok ? [] : ['카드가 열리지 않음']), ...(btn ? ['평면도 버튼이 보임'] : []), ...(near ? ['주변 사업 조감도가 보임'] : [])]);
      });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P57 조감도·평면도 화면',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p57`)가 찍는다. 캡처는 docs/screens/p57-*.png(git에 넣음).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        // 찍지 않은 장면은 결과 칸 '-'(실패 아님), 까닭은 장면 칸에
        ...rows.map((r) => `| ${r.file} | ${r.note}${r.skipped ? ` — 찍지 않음: ${r.skipped}` : ''} | ${r.skipped ? '-' : r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `찍은 캡처 ${rows.filter((r) => !r.skipped).length}장 · 찍지 않음 ${rows.filter((r) => r.skipped).length}장 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'MEDIA_P57.md'), md, mode);
      tally.add('MEDIA_P57.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P57] ${r.file} — ${r.skipped ? `찍지 않음(${r.skipped})` : r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
    }

    // P58 4장 공시지가 추이 캡처: 접힘('확인 전' 배지·카드 200자) · 펼침(은마 자료 있음 · 필지 여러 개 · 자료 없음 · 못 받음 — 결과 JSON 요청만 503) · 390 폭 · 흑백 → docs/review/LAND_PRICE_P58.md
    if (runs('p58') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[] };
      const rows: Row[] = [];
      const EUNMA = 'kapt:A13583507';
      // 필지 2개 + 대표 필지 자료가 2024년에 끝나는 단지(대치푸르지오써밋 — 지도 위치 있음)
      const MULTI = 'kapt:A10023162';
      const EUNMA_PNU = '1168010600103160000';
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      const waitFor = async (sel: string, ms = 20_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      const click = (sel: string) => evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
      const text = (sel: string) => evalJs<string>(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
      const state = JSON.stringify({
        state: { analysisId: 'review-p58', updatedAt: Date.parse('2026-11-16T09:00:00.000Z'), recent: [], nav: {}, favorites: [], purpose: 'unset', pathTouchedByUser: true, listing: { assetTypes: ['apartment', 'officetel'], use: 'live' }, funding: { totalAssetsMan: 250000 } },
        version: ANALYSIS_STORE_VERSION,
      });
      const open = async (sel: string, width = 1280, height = 900) => {
        await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
        await settleTab();
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1');` +
            // P59: 실제 미래 사업 자료로(운영과 같은 카드 — 가상 예시 모드에서는 은마 "계획대로 되면"이 없어 운영 카드보다 짧게 재어졌다)
            ` localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` +
            ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(state)});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', fitLegendCollapsed: true, firstVisitDismissed: true }))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}/?sel=${encodeURIComponent(sel)}&debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        const ok = await waitFor('[data-testid="dash-sec-landprice"]');
        await waitIdle();
        await sleep(500);
        return ok;
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, file, capture);
        if (out) fs.writeFileSync(out, Buffer.from(data, 'base64'));
        rows.push({ file, note, problems: [...(r.overflow ? ['가로 넘침'] : []), ...problems] });
      };
      const expand = async () => {
        await click('[data-testid="dash-sec-landprice-head"]');
        const ok = await waitFor('[data-testid="land-price-body"], [data-testid="land-price-error"]', 10_000);
        await evalJs(`document.querySelector('[data-testid="dash-sec-landprice"]')?.scrollIntoView({ block: 'start' }); true`);
        return ok;
      };
      const cardChars = async () => (await evalJs<AreaMeasure[]>(`${MEASURE_SOURCE}(document)`)).filter((m) => m.area === 'inspector-complex').map((m) => netChars(m))[0] ?? 0;
      const bodyBad = async () => {
        const t = await text('[data-testid="land-price-body"]');
        return [...(/평당|원\/평|\d평|시세/.test(t) ? ['평 단위·시세 말이 보임'] : []), ...forbiddenIn(t).map((w) => `금지어 ${w}`)];
      };
      await step('P58 은마 접힘(확인 전 배지)', async () => {
        const ok = await open(`cx:${EUNMA}`);
        const badge = await text('[data-testid="land-price-unverified"]');
        // P63-2d: 배지는 H-60 확인 전일 때만(SOURCE.json verified = LAND_PRICE_VERIFIED) — 기대값을 그 파일에서
        const landVerified = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'land-price', 'SOURCE.json'), 'utf8')) as { verified?: boolean }).verified === true;
        const chars = await cardChars();
        await evalJs(`document.querySelector('[data-testid="dash-sec-landprice"]')?.scrollIntoView({ block: 'center' }); true`);
        await snap('p58-eunma-collapsed-1280.png', `은마 카드 접힘 — '공시지가 추이' 제목 옆 '${badge}' 배지 · 카드 ${chars}자`, [
          ...(ok ? [] : ['공시지가 섹션이 없음']),
          ...(landVerified ? (badge ? ['확인된 자료인데 확인 전 배지가 있음'] : []) : badge === '확인 전' ? [] : ['확인 전 배지가 없음']),
          ...(chars <= TEXT_BUDGET_AREA_MAX['inspector-complex']! ? [] : [`카드 ${chars}자 > 200`]),
        ]);
      });
      await step('P58 은마 펼침(자료 있음)', async () => {
        const ok = (await open(`cx:${EUNMA}`)) && (await expand());
        const n = await evalJs<number>(`document.querySelectorAll('[data-testid="land-price-row"]').length`);
        await snap('p58-eunma-expanded-1280.png', `은마 펼침 — 최근 값·그래프·표 ${n}줄·고정 문장·출처`, [...(ok ? [] : ['펼친 내용이 없음']), ...(n > 0 ? [] : ['표가 비어 있음']), ...(await bodyBad())]);
        await evalJs(`(() => { document.documentElement.style.filter = 'grayscale(1)'; return true; })()`);
        await snap('p58-eunma-expanded-gray-1280.png', '같은 화면 흑백(grayscale(1)) — 선 그래프·표가 색 없이 읽히는지 사람이 본다', []);
        await evalJs(`(() => { document.documentElement.style.filter = ''; return true; })()`);
      });
      await step('P58 필지 여러 개 단지', async () => {
        const ok = (await open(`cx:${MULTI}`)) && (await expand());
        const multi = await waitFor('[data-testid="land-price-multi"]', 5000);
        const ended = await waitFor('[data-testid="land-price-ended"]', 2000);
        await snap('p58-multi-parcel-1280.png', `대치푸르지오써밋(필지 2개) — 대표 필지 값 + "단지 안 필지마다 값이 다를 수 있어요" + 대표 필지 자료가 2024년까지(D217)`, [
          ...(ok ? [] : ['펼친 내용이 없음']),
          ...(multi ? [] : ['필지 여러 개 안내가 없음']),
          ...(ended ? [] : ['자료가 일찍 끝난다는 줄이 없음']),
        ]);
      });
      await step('P58 자료 없음(검사용 응답)', async () => {
        landPriceFixture.dropParcel = EUNMA_PNU;
        try {
          const ok = (await open(`cx:${EUNMA}`)) && (await expand());
          const empty = await waitFor('[data-testid="land-price-empty"]', 5000);
          await snap('p58-no-data-fixture-1280.png', '"자료 없음"(0이 아님) — **검사용 응답**: 결과 JSON에서 은마 대표 필지 값만 뺌(자료 없는 실제 두 단지는 지도 위치가 없어 카드를 열 수 없음)', [
            ...(ok ? [] : ['펼친 내용이 없음']),
            ...(empty ? [] : ['자료 없음 줄이 없음']),
          ]);
        } finally {
          landPriceFixture.dropParcel = null;
        }
      });
      await step('P58 못 받음(결과 JSON 503)', async () => {
        landPriceFixture.fail = true;
        try {
          const ok = (await open(`cx:${EUNMA}`)) && (await expand());
          const err = await waitFor('[data-testid="land-price-error"]', 8000);
          const t = await text('[data-testid="land-price-error"]');
          await snap('p58-load-fail-1280.png', '자료 파일을 못 받으면 "자료를 불러오지 못했어요" + 다시 시도(오류 창·0 없음)', [
            ...(ok ? [] : ['섹션이 열리지 않음']),
            ...(err && t.includes('자료를 불러오지 못했어요') ? [] : ['빈 상태 문장이 없음']),
          ]);
        } finally {
          landPriceFixture.fail = false;
        }
      });
      await step('P58 은마 390 폭', async () => {
        const ok = (await open(`cx:${EUNMA}`, 390, 844)) && (await expand());
        await snap('p58-eunma-expanded-390.png', '은마 펼침 — 390 폭(하단 시트)', [...(ok ? [] : ['펼친 내용이 없음']), ...(await bodyBad())]);
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P58 공시지가 추이 화면',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p58`)가 찍는다. 캡처는 docs/screens/p58-*.png(git에 넣음). 자료: OA-1180(H-60 확인 전).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `캡처 ${rows.length}장 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'LAND_PRICE_P58.md'), md, mode);
      tally.add('LAND_PRICE_P58.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P58] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
    }

    // P59 3-B 멀리 보기 점검 캡처(docs/screens/p59/): 대치동 범위 줌 12·13·14·15 × 대출 더해 보기 끔·켬 + 흑백(켬),
    //     빨강 숨김 예외 — '동별' 탭 빨강 묶음에서 누른 단지·검색(Ctrl K → 지도에서 보기)한 은마를 고른 뒤 줌 12에서도 보이는지. → docs/review/AUDIT_P59.md
    if (runs('p59') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[] };
      const rows: Row[] = [];
      const DAECHI = '1168010600';
      const C: [number, number] = [127.063, 37.4985];
      const EUNMA = 'kapt:A13583507';
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitIdle = () =>
        evalJs<boolean>(`new Promise((res) => { const m = window.__propediaMap; if (!m) return res(false); setTimeout(() => res(false), 6000); m.once('idle', () => res(true)); m.triggerRepaint(); })`);
      const waitFor = async (sel: string, ms = 15_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      const base = persistedJson('baseline');
      const stateWith = (loan: boolean) => {
        const st = JSON.parse(base) as { state: Record<string, unknown>; version: number };
        const regions = { ...((st.state.regions as Record<string, unknown> | undefined) ?? {}), ...(loan ? {} : { limitOverrideMan: 250000 }) };
        return JSON.stringify({ ...st, state: { ...st.state, funding: { ...(st.state.funding as Record<string, unknown>), totalAssetsMan: 250000 }, regions, conditionProfile: null } });
      };
      const open = async (loan: boolean, url: string, panels = false) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const prefs = { fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, fitLegendCollapsed: true, ...(panels ? {} : { collapsed: { mapLeft: true, mapRight: true, appLeft: false, appRight: false } }) };
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(stateWith(loan))});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(prefs))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}${url}&debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(1500);
        await waitIdle();
      };
      const pins = () =>
        evalJs<Record<string, number>>(`(() => { const m = window.__propediaMap; const ls = ['app-cx-circle', 'app-cx-x-circle'].filter((l) => m.getLayer(l)); const out = {}; const seen = new Set();
          for (const f of (ls.length ? m.queryRenderedFeatures({ layers: ls }) : [])) { const id = String(f.properties.id); if (seen.has(id)) continue; seen.add(id); const st = String(f.properties.status); out[st] = (out[st] || 0) + 1; } return out; })()`);
      const pills = () => evalJs<number>(`(() => { const m = window.__propediaMap; return m.getLayer('app-cx-pill') ? new Set(m.queryRenderedFeatures({ layers: ['app-cx-pill'] }).map((f) => String(f.properties.cluster_id))).size : 0; })()`);
      const gray = (on: boolean) => evalJs(`(() => { const m = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (m) m.style.filter = ${on ? "'grayscale(1)'" : "''"}; return true; })()`);
      const snap = async (file: string, note: string, problems: string[]) => {
        await waitIdle();
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, `p59/${file}`, capture);
        if (out) {
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data, 'base64'));
        }
        rows.push({ file: `p59/${file}`, note, problems: [...(r.overflow ? ['가로 넘침'] : []), ...problems] });
      };
      for (const z of [12, 13, 14, 15])
        for (const loan of [false, true])
          await step(`P59 멀리 보기 줌 ${z} 대출 ${loan ? '켬' : '끔'}`, async () => {
            await open(loan, `/?d=${DAECHI}&c=${C[0]},${C[1]}&z=${z}`);
            const p = await pins();
            const n = await pills();
            const hidden = z < 15 ? !(p.red || p.gray) : true;
            await snap(`p59-far-z${z}-${loan ? 'loan' : 'noloan'}-1280.png`, `대치동 줌 ${z} · 대출 더해 보기 ${loan ? '켬' : '끔'}: 유리 상자 ${n} · 핀 ${JSON.stringify(p)}`, [
              ...(hidden ? [] : ['줌 15 미만인데 빨강·회색 핀이 보임']),
              ...(z >= 15 && n > 0 ? ['줌 15 이상인데 유리 상자가 있음'] : []),
            ]);
            if (loan) {
              await gray(true);
              await snap(`p59-far-z${z}-loan-gray-1280.png`, `같은 화면 흑백(지도 캔버스 grayscale(1))`, []);
              await gray(false);
            }
          });
      const zoomOutAndCheck = async (id: string) => {
        await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ center: ${JSON.stringify(C)}, zoom: 12 }); return true; })()`);
        await sleep(800);
        await waitIdle();
        // 범례 스위치가 꺼져 있어 줌 12의 묶지 않는 소스(app-cx-x)에 남는 빨강 핀은 고른 단지 하나뿐(D168) — 점 id는 원본 지도 id일 수 있어 상태로 센다
        void id;
        return evalJs<boolean>(`(() => { const m = window.__propediaMap; if (!m.getLayer('app-cx-x-circle')) return false; const f = m.queryRenderedFeatures({ layers: ['app-cx-x-circle'] }); return f.length > 0 && new Set(f.map((x) => String(x.properties.id))).size === 1 && f.every((x) => String(x.properties.status) === 'red'); })()`);
      };
      await step('P59 예외: 동별 탭 빨강 묶음에서 누른 단지', async () => {
        await open(false, `/?d=${DAECHI}&c=${C[0]},${C[1]}&z=13`, true);
        const head = await waitFor('[data-testid="dong-group-red-head"]', 10_000);
        await evalJs(`document.querySelector('[data-testid="dong-group-red-head"]')?.click(); true`);
        await waitFor('[data-testid="dong-group-red-list"] button', 5000);
        const id = await evalJs<string>(`(() => { const b = document.querySelector('[data-testid="dong-group-red-list"] button'); if (!b) return ''; b.click(); return (b.getAttribute('data-testid') || '').replace('dong-member-', ''); })()`);
        await sleep(1500);
        const seen = id ? await zoomOutAndCheck(id) : false;
        await snap('p59-exception-dongtab-z12-1280.png', `'동별' 탭 빨강 묶음에서 누른 단지(${id || '없음'}) → 줌 12: 고른 단지 핀이 보임`, [...(head ? [] : ['빨강 묶음이 없음']), ...(seen ? [] : ['줌 12에서 고른 단지가 안 보임'])]);
      });
      await step('P59 예외: 검색(Ctrl K)한 은마', async () => {
        await open(false, `/?d=${DAECHI}&c=${C[0]},${C[1]}&z=13`);
        await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); true`);
        const input = await waitFor('input[role="combobox"]', 8000);
        await evalJs(`(() => { const i = document.querySelector('input[role="combobox"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, '은마'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
        await waitFor('[role="option"]', 8000);
        await evalJs(`(() => { const o = [...document.querySelectorAll('[role="option"]')].find((e) => /^은마/.test(e.textContent || '') && /아파트/.test(e.textContent || '')); o?.click(); return !!o; })()`);
        const link = await waitFor('[data-testid="summary-map"] [data-testid="map-link"]', 8000);
        await evalJs(`document.querySelector('[data-testid="summary-map"] [data-testid="map-link"]')?.click(); true`);
        await sleep(2000);
        const seen = await zoomOutAndCheck(EUNMA);
        await snap('p59-exception-search-z12-1280.png', '검색(Ctrl K → 은마 → 지도에서 보기)으로 고른 은마(빨강) → 줌 12: 보임', [...(input && link ? [] : ['검색 창·지도에서 보기 버튼을 찾지 못함']), ...(seen ? [] : ['줌 12에서 은마가 안 보임'])]);
      });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P59 점검 캡처(멀리 보기)',
        '',
        '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p59`)가 찍는다. 캡처는 docs/screens/p59/(git에 넣음). 장면: 시나리오 1 + 보유 자산 25억, 1280×800, 대치동 범위. 대출 끔 = 가격 기준 25억 고정(D115).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `캡처 ${rows.length}장 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'AUDIT_P59.md'), md, mode);
      tally.add('AUDIT_P59.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P59] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
    }

    // P60 계획 모형(동별 3D): 가상 사업 fixture-view-a(가상 예시 모드)로 계획 켬·끔·위에서·동 누름·투명도 줄이기·흑백, 실제 자료 한양7차는 모형이 없어 육면체(LOD0).
    //     배경 지도는 화면 검사 빌드에 키가 없어 늘 회색 바탕(브이월드 점검 K2와 무관). → docs/review/MASSING_P60.md · docs/screens/p60/
    //     P61-1: 같은 장면 도구로 은마 저층부·동 번호 문구 캡처(REVIEW_ONLY=p61 → docs/review/MASSING_P61.md · docs/screens/p61/). 부분 실행은 자기 보고서만(P33 A-2)
    if ((runs('p60') || runs('p61') || runs('p612')) && DASHBOARD) {
      const doP60 = runs('p60');
      const doP61 = runs('p61');
      const doP612 = runs('p612');
      const noStep: typeof step = async () => true;
      const step60 = doP60 ? step : noStep;
      const step61 = doP61 ? step : noStep;
      const step612 = doP612 ? step : noStep;
      type Row = { file: string; note: string; problems: string[] };
      const rows: Row[] = [];
      const rows61: Row[] = [];
      const rows612: Row[] = [];
      const Y = '1168010100';
      const zoneA = (
        JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'out', 'future-projects.fixture.json'), 'utf8')) as { projects: { id: string; zone: unknown }[] }
      ).projects.find((p) => p.id === 'fixture-view-a')!.zone;
      const realH7 = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { id: string; zone: unknown }[] }).projects.find(
        (p) => p.id === 'apgujeong-6-1-hanyang7',
      )!.zone;
      /** project: 육면체를 셀 사업(없으면 화면의 모든 A 사업) — 은마 화면에는 한양7차 육면체도 함께 보인다 */
      const probe = (project?: string) =>
        evalJs<{ massing: number; boxA: number; vis: string; opacity: unknown; pitch: number; labels: number; hidden: number; diag?: string }>(`(() => { const only = ${JSON.stringify(project ?? null)};
          const m = window.__propediaMap; if (!m) return { massing: -1, boxA: -1, vis: '', opacity: null, pitch: 0, labels: 0, hidden: 0 };
          const q = (l) => (m.getLayer(l) ? m.queryRenderedFeatures({ layers: [l] }) : []);
          return {
            massing: new Set(q('future-massing-fill').map((f) => f.properties.fid)).size,
            boxA: new Set(q('future-fill').filter((f) => f.properties.precision === 'A' && (!only || f.properties.project_id === only)).map((f) => f.properties.project_id)).size,
            vis: m.getLayer('future-massing-fill') ? String(m.getLayoutProperty('future-massing-fill', 'visibility') ?? 'visible') : 'none',
            opacity: m.getLayer('future-massing-fill') ? m.getPaintProperty('future-massing-fill', 'fill-extrusion-opacity') : null,
            pitch: Math.round(m.getPitch()),
            labels: document.querySelectorAll('[data-testid="future-label"]').length,
            hidden: (() => { try { const f = m.getFilter('bld-existing'); return JSON.stringify(f || '').includes('literal') ? 1 : 0; } catch { return 0; } })(),
            // P63-2 결정 B: 모형이 모자라면 원인을 보려고 레이어·소스 유무·범위를 함께 적는다
            diag: 'src ' + (m.getSource('future-massing') ? 1 : 0) + ' · 층 ' + (m.getLayer('future-massing-fill') ? 1 : 0) + ' · 범위 ' + (document.querySelector('[data-testid="map"]')?.getAttribute('data-scope') ?? '?') + ' · 보기 ' + (document.querySelector('[data-testid="map"]')?.getAttribute('data-future-view') ?? '?'),
          };
        })()`);
      const open = async (url: string, want: MapReadyWant, opts: { real?: boolean; bounds?: unknown } = {}) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const prefs = { fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, fitLegendCollapsed: true };
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(prefs))});${opts.real ? ` localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` : ''} return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 30_000) await sleep(250);
        await waitMapReady(want);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await evalJs(fitFixtureExpr(boundsOfZones([opts.bounds ?? zoneA])));
        await sleep(600);
        // 오른쪽 위 지도 버튼 묶음(보기 시점·2D/3D·배경)에 구역이 가리지 않게 조금 왼쪽 아래로, 조금 멀리
        await evalJs(`(() => { const m = window.__propediaMap; m.panBy([150, -90], { duration: 0 }); m.jumpTo({ zoom: m.getZoom() - 0.3 }); return true; })()`);
        // P63-2c §6 원인: 옮긴 가운데가 옆 동(논현동)에 들어가면 "지도 따라가기"(멈춘 뒤 0.8초, D249·D257)가 범위를 그 동으로 바꾸고,
        //     그 동에서는 다른 동 사업 모형을 그리지 않는다(P13 동 강조). 측정이 따라가기 전·후 어느 쪽에 걸리느냐로 결과가 갈렸다(P63-2b·P63-2c 전체 실행 각 1번).
        //     → 따라가기가 끝날 시간을 기다리고, 범위가 바뀌었으면 옮긴 것을 되돌려 고른 동 안에서 잰다(그 뒤 범위를 다시 확인).
        await sleep(DONG_FOLLOW.settleMs + 500);
        const scopeNow = () => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('data-scope') ?? ''`);
        if (want.building && (await scopeNow()) !== `dong:${want.building}`) {
          console.log(`[P60 장면] 옮긴 가운데가 고른 동 밖이라 따라가기가 범위를 ${await scopeNow()}로 바꿈 → 옮기지 않고 다시 열기(${url})`);
          await s('Page.navigate', { url: `${origin}${url}` });
          const t3 = Date.now();
          while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t3 < 30_000) await sleep(250);
          await waitMapReady(want);
          await evalJs(fitFixtureExpr(boundsOfZones([opts.bounds ?? zoneA])));
          await sleep(DONG_FOLLOW.settleMs + 500);
          if ((await scopeNow()) !== `dong:${want.building}`) throw new Error(`검사 장면의 지도 가운데가 고른 동 밖이에요(범위 ${await scopeNow()})`);
        }
        await waitMapReady(want);
        // 모형 파일은 화면에 들어온 뒤 받는다 — 받을 때까지(최대 8초)
        const t2 = Date.now();
        while (!opts.real && (await probe()).massing <= 0 && want.view === '3d' && want.futureView === 'plan' && Date.now() - t2 < 8000) await sleep(300);
        await sleep(800);
      };
      const snapIn = async (dir: 'p60' | 'p61' | 'p61-2', file: string, note: string, problems: string[], gray = false) => {
        if (gray) await evalJs(`(() => { const c = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (c) c.style.filter = 'grayscale(1)'; return true; })()`);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, `${dir}/${file}`, capture);
        if (out) {
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data, 'base64'));
        }
        (dir === 'p60' ? rows : dir === 'p61' ? rows61 : rows612).push({ file: `${dir}/${file}`, note, problems: [...(r.overflow ? ['가로 넘침'] : []), ...problems] });
      };
      const snap = (file: string, note: string, problems: string[], gray = false) => snapIn('p60', file, note, problems, gray);
      const base = `/?d=${Y}&c=127.03100,37.50585&z=16.2&debug=1`;
      await step60('P60 계획 켬 3D(가상 모형)', async () => {
        await open(`${base}&v=3d&fv=plan`, { view: '3d', building: Y, futureView: 'plan' });
        const p = await probe();
        await snap('p60-plan-on-1280.png', `가상 사업 A 계획 보기 3D: 모형 동 ${p.massing} · A 육면체 ${p.boxA} · 라벨 ${p.labels} · 기울기 ${p.pitch}°`, [
          ...(p.massing === 4 ? [] : [`모형 동이 ${p.massing}개(4개여야 함 — ${p.diag ?? ''})`]),
          ...(p.boxA === 0 ? [] : ['모형이 있는데 A 육면체가 보임']),
          ...(p.labels > 0 ? [] : ['라벨 없음']),
        ]);
      });
      await step60('P60 계획 끔 3D', async () => {
        await open(`${base}&v=3d`, { view: '3d', building: Y, futureView: 'now' });
        const p = await probe();
        await snap('p60-plan-off-1280.png', `같은 자리 지금 보기: 모형 레이어 ${p.vis} · 모형 동 ${p.massing}`, [...(p.massing <= 0 ? [] : ['지금 보기인데 모형이 보임'])]);
      });
      await step60('P60 위에서 내려다봄 · 동 누름', async () => {
        await open(`${base}&v=3d&fv=plan`, { view: '3d', building: Y, futureView: 'plan' });
        await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ pitch: 0, bearing: 0 }); return true; })()`);
        await sleep(900);
        const p = await probe();
        await snap('p60-plan-top-1280.png', `위에서(기울기 ${p.pitch}°): 동 바닥 모양 ${p.massing}개`, [...(p.massing === 4 ? [] : [`모형 동이 ${p.massing}개(${p.diag ?? ''})`])]);
        // 버튼·라벨에 가리지 않은(그 자리 맨 위 요소가 지도 캔버스인) 동 하나를 누른다
        const pt = await evalJs<{ x: number; y: number; id: string } | null>(`(() => { const m = window.__propediaMap; const b = m.getCanvas().getBoundingClientRect();
          for (const f of m.queryRenderedFeatures({ layers: ['future-massing-fill'] })) {
            const r = f.geometry.coordinates[0]; const c = r.slice(0, -1).reduce((a, q) => [a[0] + q[0] / (r.length - 1), a[1] + q[1] / (r.length - 1)], [0, 0]); const s = m.project(c);
            const x = s.x + b.left, y = s.y + b.top; if (document.elementFromPoint(x, y) === m.getCanvas()) return { x, y, id: String(f.properties.id) };
          } return null; })()`);
        if (pt) {
          await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
          await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
          await sleep(800);
        }
        const text = await evalJs<string>(`document.querySelector('[data-testid="building-popup-text"]')?.textContent ?? ''`);
        // P61-1 2-2: 화면 이름은 label(101·102 → "101동", 103 저층부 → "커뮤니티"), 104는 label이 없어 "동 번호 확인 전"
        const want = { '101': '101동 · 약 35층 (층수 자료 없음)', '102': '102동 · 약 28층 (조감도로 어림)', '103': '커뮤니티 · 약 2층 (조감도로 어림)', '104': '동 번호 확인 전 · 약 22층 (조감도로 어림)' } as Record<string, string>;
        await snap('p60-popup-1280.png', `동 누름(${pt?.id ?? '없음'}동): "${text}"`, [
          ...(pt ? [] : ['누를 수 있는 동이 없음']),
          ...(pt && text === want[pt.id] ? [] : [`팝업 글이 다름: "${text}"`]),
        ]);
      });
      await step60('P60 투명도 줄이기 · 흑백', async () => {
        await open(`${base}&v=3d&fv=plan&rt=1`, { view: '3d', building: Y, futureView: 'plan' });
        const p = await probe();
        await snap('p60-plan-reduced-1280.png', `투명도 줄이기(debug rt=1): 모형 불투명도 ${String(p.opacity)}`, [...(p.opacity === 1 ? [] : [`불투명도 ${String(p.opacity)}(1이어야 함)`])]);
        await snap('p60-plan-gray-1280.png', '흑백(지도 캔버스 grayscale): 모형 바닥 테두리 실선으로 지금 건물과 구분', [], true);
      });
      await step60('P60 한양7차 LOD0(실제 자료, 모형 없음)', async () => {
        await open(`/?d=1168011000&debug=1&v=3d&fv=plan`, { view: '3d', building: '1168011000', futureView: 'plan' }, { real: true, bounds: realH7 });
        const p = await probe();
        await snap('p60-hanyang7-lod0-1280.png', `한양7차: A 육면체 ${p.boxA} · 모형 동 ${p.massing}`, [...(p.boxA >= 1 ? [] : ['육면체가 없음']), ...(p.massing <= 0 ? [] : ['모형이 없는데 모형 동이 보임'])]);
      });
      // P60-2 은마(실제 자료, 검사 키): 계획 켬·끔·위에서·동 누름·투명도 줄이기·흑백·사업 카드(배치도 버전 줄)·겹쳐 보기 도구 50%·100%
      const realEunma = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { id: string; zone: unknown }[] }).projects.find(
        (p) => p.id === 'daechi-eunma',
      )!.zone;
      const D = '1168010600';
      /** onlyTower: true = 탑만, false = 저층부·시설만, 없으면 아무 동(P61-1) */
      const clickMassing = async (onlyTower?: boolean) => {
        const pt = await evalJs<{ x: number; y: number; want: string } | null>(`(() => { const m = window.__propediaMap; const b = m.getCanvas().getBoundingClientRect(); const only = ${JSON.stringify(onlyTower ?? null)};
          for (const f of m.queryRenderedFeatures({ layers: ['future-massing-fill'] })) {
            if (only !== null && (f.properties.part === 'tower') !== only) continue;
            const r = f.geometry.coordinates[0]; const c = r.slice(0, -1).reduce((a, q) => [a[0] + q[0] / (r.length - 1), a[1] + q[1] / (r.length - 1)], [0, 0]); const s = m.project(c);
            const x = s.x + b.left, y = s.y + b.top; const p = f.properties; const src = { notice: '고시', site_plan: '배치도 표기', rendering_estimate: '조감도로 어림', unknown: '층수 자료 없음' }[p.floors_source];
            const name = p.part === 'tower' ? (p.label ? p.label + '동' : '동 번호 확인 전') : (p.label || '부대시설');
            if (document.elementFromPoint(x, y) === m.getCanvas()) return { x, y, part: String(p.part), want: name + ' · 약 ' + (Number(p.base_floors) + Number(p.floors)) + '층 (' + src + ')' };
          } return null; })()`);
        if (pt) {
          await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
          await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
          await sleep(800);
        }
        return { want: pt?.want ?? null, text: await evalJs<string>(`document.querySelector('[data-testid="building-popup-text"]')?.textContent ?? ''`) };
      };
      const eunmaBase = `/?d=${D}&debug=1`;
      await step60('P60-2 은마 계획 켬·끔 3D', async () => {
        await open(`${eunmaBase}&v=3d&fv=plan`, { view: '3d', building: D, futureView: 'plan' }, { real: true, bounds: realEunma });
        const t2 = Date.now();
        while ((await probe()).massing <= 0 && Date.now() - t2 < 8000) await sleep(300);
        await sleep(600);
        const p = await probe('daechi-eunma');
        await snap('p60-eunma-plan-on-1280.png', `은마 계획 보기 3D: 모형 동 ${p.massing} · 은마 육면체 ${p.boxA} · 라벨 ${p.labels} · 기울기 ${p.pitch}°`, [
          ...(p.massing >= 20 ? [] : [`모형 동이 ${p.massing}개(29개 중 화면에 20개 이상이어야 함 — ${p.diag ?? ''})`]),
          ...(p.boxA === 0 ? [] : ['모형이 있는데 은마 육면체가 보임']),
        ]);
        await open(`${eunmaBase}&v=3d`, { view: '3d', building: D, futureView: 'now' }, { real: true, bounds: realEunma });
        const q = await probe();
        await snap('p60-eunma-plan-off-1280.png', `은마 지금 보기 3D: 모형 동 ${q.massing}`, [...(q.massing <= 0 ? [] : ['지금 보기인데 모형이 보임'])]);
      });
      await step60('P60-2 은마 위에서 · 동 누름', async () => {
        await open(`${eunmaBase}&v=3d&fv=plan`, { view: '3d', building: D, futureView: 'plan' }, { real: true, bounds: realEunma });
        const t2 = Date.now();
        while ((await probe()).massing <= 0 && Date.now() - t2 < 8000) await sleep(300);
        await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ pitch: 0, bearing: 0 }); return true; })()`);
        await sleep(1000);
        const p = await probe();
        await snap('p60-eunma-top-1280.png', `은마 위에서(기울기 ${p.pitch}°): 동 바닥 ${p.massing}개 · 구역 점선`, [...(p.massing >= 20 ? [] : [`모형 동이 ${p.massing}개(${p.diag ?? ''})`])]);
        await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ pitch: 60, bearing: -20 }); return true; })()`);
        await sleep(1000);
        const c = await clickMassing();
        await snap('p60-eunma-popup-1280.png', `은마 동 누름: "${c.text}"`, [...(c.want ? [] : ['누를 수 있는 동이 없음']), ...(c.want && c.text === c.want ? [] : [`팝업 글이 다름: "${c.text}" (기대 "${c.want}")`])]);
      });
      await step60('P60-2 은마 투명도 줄이기 · 흑백 · 사업 카드', async () => {
        await open(`${eunmaBase}&v=3d&fv=plan&rt=1`, { view: '3d', building: D, futureView: 'plan' }, { real: true, bounds: realEunma });
        const t2 = Date.now();
        while ((await probe()).massing <= 0 && Date.now() - t2 < 8000) await sleep(300);
        const p = await probe();
        await snap('p60-eunma-reduced-1280.png', `은마 투명도 줄이기: 불투명도 ${String(p.opacity)}`, [...(p.opacity === 1 ? [] : [`불투명도 ${String(p.opacity)}(1이어야 함)`])]);
        await snap('p60-eunma-gray-1280.png', '은마 흑백(지도 캔버스 grayscale): 동 바닥 실선으로 지금 건물과 구분', [], true);
        await evalJs(`(() => { const c = document.querySelector('[data-testid="map"] .maplibregl-canvas'); if (c) c.style.filter = ''; const l = document.querySelector('[data-testid="future-label"][data-project="daechi-eunma"]'); l?.click(); return !!l; })()`);
        const t3 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="massing-note"]')`)) && Date.now() - t3 < 8000) await sleep(300);
        await sleep(500);
        // 카드 글자 수(공백 제외, 데이터 이름 data-role="name" 제외 — P38 글자 예산 방식): 사업 카드 200자 이하
        const note = await evalJs<{ badge: boolean; pre: boolean; text: string; chars: number }>(
          `(() => { const card = document.querySelector('[data-testid="future-card"]'); let chars = -1;
            if (card) { const c = card.cloneNode(true); c.querySelectorAll('[data-role="name"]').forEach((e) => e.remove()); chars = (c.textContent || '').replace(/\\s+/g, '').length; }
            return { badge: !!document.querySelector('[data-testid="massing-badge"]'), pre: !!document.querySelector('[data-testid="massing-pre-notice"]'), text: document.querySelector('[data-testid="massing-note"]')?.textContent ?? '', chars }; })()`,
        );
        await snap('p60-eunma-card-1280.png', `은마 사업 카드: 배지 ${note.badge ? '있음' : '없음'} · 배치도 버전 줄 ${note.pre ? '있음' : '없음'} · 글자 ${note.chars}자(공백·이름 제외)`, [
          // P63-2d: 배지는 모형이 확인 전일 때만(FutureCard `!m.confirmed`) — 기대값을 결과 파일 confirmed에서
          ...((() => {
            const confirmed = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'massing', 'daechi-eunma.json'), 'utf8')) as { confirmed?: boolean }).confirmed === true;
            if (confirmed) return note.badge ? ["확인된 모형인데 '추정·확인 전' 배지가 있음"] : [];
            return note.badge ? [] : ["'추정·확인 전' 배지 없음"];
          })()),
          ...(note.pre ? [] : ['배치도 버전 줄 없음']),
          ...(note.chars > 200 ? [`카드 글자 ${note.chars}자 > 200`] : []),
          ...(forbiddenIn(note.text).length ? [`금지어 ${forbiddenIn(note.text).join(',')}`] : []),
        ]);
      });
      const overlayHtmlFile = path.join(ROOT, 'docs', 'review', 'massing-overlay', 'daechi-eunma.html');
      if (fs.existsSync(overlayHtmlFile))
        await step60('P60-2 은마 겹쳐 보기 도구 50%·100%', async () => {
          await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
          await s('Page.navigate', { url: pathToFileURL(overlayHtmlFile).href });
          await sleep(1500);
          for (const op of ['0.5', '1']) {
            await evalJs(`(() => { const r = document.getElementById('op'); if (!r) return false; r.value = '${op}'; r.dispatchEvent(new Event('input')); return true; })()`);
            await sleep(400);
            const has = await evalJs<boolean>(`!!document.getElementById('src')`);
            await snap(`p60-eunma-overlay-${op === '1' ? '100' : '50'}-1280.png`, `겹쳐 보기(배경 지도 없음): 원본 배치도 투명도 ${op === '1' ? '100' : '50'}% · 모형 바닥·맞춘 점 오차`, [...(has ? [] : ['원본 배치도 그림이 없음'])]);
          }
        });
      // §9 성능: 3D 줌 15·16에서 왼→오 400px·0.8초 끌기 3번(requestAnimationFrame 간격 평균의 가운데값), 계획 켬·끔 비교(실패 기준 없음 — 기록만)
      const perf: { zoom: number; plan: boolean; medianMs: number; runs: number[]; scene: string }[] = [];
      const centerOf = (z: unknown): [number, number] => {
        const b = boundsOfZones([z]);
        return [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];
      };
      const SCENES = [
        { scene: '가상 사업 A', url: base, bjd: Y, center: centerOf(zoneA), real: false, bounds: zoneA },
        { scene: '은마(29동)', url: eunmaBase, bjd: D, center: centerOf(realEunma), real: true, bounds: realEunma },
      ];
      for (const sc of SCENES)
      for (const plan of [false, true])
        await step60(`P60 끌기 시간 ${sc.scene} 계획 ${plan ? '켬' : '끔'}`, async () => {
          const centerA = sc.center;
          await open(`${sc.url}&v=3d${plan ? '&fv=plan' : ''}`, { view: '3d', building: sc.bjd, futureView: plan ? 'plan' : 'now' }, { real: sc.real, bounds: sc.bounds });
          const start = await evalJs<{ x: number; y: number }>(`(() => { const r = document.querySelector('[data-testid="map"]').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.8 }; })()`);
          for (const zoom of [15, 16]) {
            const ms: number[] = [];
            for (let i = 0; i < 3; i++) {
              await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ center: ${JSON.stringify(centerA)}, zoom: ${zoom} }); return true; })()`);
              await sleep(900);
              await evalJs(`(() => { window.__p60 = { t: [], on: true }; const tick = (ts) => { if (!window.__p60.on) return; window.__p60.t.push(ts); requestAnimationFrame(tick); }; requestAnimationFrame(tick); return true; })()`);
              await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.x, y: start.y, button: 'left', buttons: 1, clickCount: 1 });
              const t0 = Date.now();
              for (let k = 1; k <= 24; k++) {
                await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + (400 * k) / 24, y: start.y, button: 'left', buttons: 1 });
                const wait = t0 + (800 * k) / 24 - Date.now();
                if (wait > 0) await sleep(wait);
              }
              await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start.x + 400, y: start.y, button: 'left', buttons: 0, clickCount: 1 });
              const t = await evalJs<number[]>(`(() => { window.__p60.on = false; return window.__p60.t; })()`);
              const d = t.slice(1).map((v, j) => v - t[j]!);
              ms.push(d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 100) / 100 : 0);
            }
            perf.push({ zoom, plan, runs: ms, medianMs: [...ms].sort((a, b) => a - b)[1]!, scene: sc.scene });
          }
        });
      // ── P61-1 은마 저층부·동 번호 문구·계획 단계 줄·조감도 방향(docs/screens/p61/) ──
      const snap61 = (file: string, note: string, problems: string[], gray = false) => snapIn('p61', file, note, problems, gray);
      const TEMP_ID = /\bu\d+\b/;
      const countParts = () =>
        evalJs<{ towers: number; low: number }>(`(() => { const m = window.__propediaMap; const fs = m.getLayer('future-massing-fill') ? m.queryRenderedFeatures({ layers: ['future-massing-fill'] }) : [];
          const t = new Set(), l = new Set(); for (const f of fs) (f.properties.part === 'tower' ? t : l).add(f.properties.fid); return { towers: t.size, low: l.size }; })()`);
      const openEunma61 = async (extra = '') => {
        await open(`${eunmaBase}&v=3d&fv=plan${extra}`, { view: '3d', building: D, futureView: 'plan' }, { real: true, bounds: realEunma });
        const t2 = Date.now();
        while ((await probe()).massing <= 0 && Date.now() - t2 < 8000) await sleep(300);
        await sleep(600);
      };
      await step61('P61 은마 계획 켬 3D(저층부 포함)', async () => {
        await openEunma61();
        const c = await countParts();
        await snap61('p61-eunma-plan-on-1280.png', `은마 계획 보기 3D(P60과 같은 각도): 탑 ${c.towers} · 저층부·시설 ${c.low}`, [
          ...(c.towers >= 20 ? [] : [`탑이 ${c.towers}개(화면에 20개 이상이어야 함)`]),
          ...(c.low >= 1 ? [] : ['저층부·시설이 화면에 없음']),
        ]);
      });
      await step61('P61 은마 위에서 · 동 누름(탑·저층부)', async () => {
        await openEunma61();
        await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ pitch: 0, bearing: 0 }); return true; })()`);
        await sleep(1000);
        const c = await countParts();
        await snap61('p61-eunma-top-1280.png', `은마 위에서: 탑 ${c.towers} · 저층부·시설 ${c.low}`, [...(c.low >= 1 ? [] : ['저층부·시설이 화면에 없음'])]);
        await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ pitch: 60, bearing: -20 }); return true; })()`);
        await sleep(1000);
        const low = await clickMassing(false);
        await snap61('p61-eunma-popup-facility-1280.png', `은마 저층부 누름: "${low.text}"`, [
          ...(low.want ? [] : ['누를 수 있는 저층부가 없음']),
          ...(low.want && low.text === low.want ? [] : [`팝업 글이 다름: "${low.text}" (기대 "${low.want}")`]),
          ...(TEMP_ID.test(low.text) ? ['임시 동 번호가 보임'] : []),
        ]);
        await evalJs(`(() => { document.querySelector('[data-testid="building-popup"] button')?.click(); return true; })()`);
        await sleep(400);
        const tw = await clickMassing(true);
        await snap61('p61-eunma-popup-tower-1280.png', `은마 탑 누름: "${tw.text}"`, [
          ...(tw.want ? [] : ['누를 수 있는 탑이 없음']),
          ...(tw.want && tw.text === tw.want ? [] : [`팝업 글이 다름: "${tw.text}" (기대 "${tw.want}")`]),
          ...(tw.text.startsWith('동 번호 확인 전') ? [] : ['탑 글이 "동 번호 확인 전"으로 시작하지 않음']),
          ...(TEMP_ID.test(tw.text) ? ['임시 동 번호가 보임'] : []),
        ]);
      });
      await step61('P61 은마 조감도 방향', async () => {
        await openEunma61();
        // 조감도는 남쪽(아래 큰길) 위에서 북쪽을 내려다본 그림 — 북쪽이 위(방위 0°), 기울기 55°
        await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ center: ${JSON.stringify(centerOf(realEunma))}, pitch: 55, bearing: 0, zoom: 16 }); m.panBy([-60, 80], { duration: 0 }); return true; })()`);
        await sleep(1200);
        const c = await countParts();
        await snap61('p61-eunma-rendering-view-1280.png', `은마 조감도 방향(북쪽 위·기울기 55°): 탑 ${c.towers} · 저층부·시설 ${c.low}`, [...(c.low >= 1 ? [] : ['저층부·시설이 화면에 없음'])]);
      });
      await step61('P61 계획 단계 줄(가상 사업 A = concept)', async () => {
        await open(`${base}&v=3d&fv=plan`, { view: '3d', building: Y, futureView: 'plan' });
        await evalJs(`(() => { const l = document.querySelector('[data-testid="future-label"][data-project="fixture-view-a"]'); l?.click(); return !!l; })()`);
        const t3 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="massing-note"]')`)) && Date.now() - t3 < 8000) await sleep(300);
        await sleep(500);
        const line = await evalJs<string>(`document.querySelector('[data-testid="massing-plan-stage"]')?.textContent ?? ''`);
        await snap61('p61-plan-stage-card-1280.png', `가상 사업 A 카드 계획 단계 줄: "${line}"`, [...(line === '구상 단계의 예시 배치예요. 크게 바뀔 수 있어요.' ? [] : [`계획 단계 줄이 다름: "${line}"`])]);
      });
      const perf61: { zoom: number; plan: boolean; medianMs: number; runs: number[] }[] = [];
      for (const plan of [false, true])
        await step61(`P61 끌기 시간 은마 계획 ${plan ? '켬' : '끔'}`, async () => {
          await open(`${eunmaBase}&v=3d${plan ? '&fv=plan' : ''}`, { view: '3d', building: D, futureView: plan ? 'plan' : 'now' }, { real: true, bounds: realEunma });
          const start = await evalJs<{ x: number; y: number }>(`(() => { const r = document.querySelector('[data-testid="map"]').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.8 }; })()`);
          for (const zoom of [15, 16]) {
            const ms: number[] = [];
            for (let i = 0; i < 3; i++) {
              await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ center: ${JSON.stringify(centerOf(realEunma))}, zoom: ${zoom} }); return true; })()`);
              await sleep(900);
              await evalJs(`(() => { window.__p60 = { t: [], on: true }; const tick = (ts) => { if (!window.__p60.on) return; window.__p60.t.push(ts); requestAnimationFrame(tick); }; requestAnimationFrame(tick); return true; })()`);
              await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.x, y: start.y, button: 'left', buttons: 1, clickCount: 1 });
              const t0 = Date.now();
              for (let k = 1; k <= 24; k++) {
                await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + (400 * k) / 24, y: start.y, button: 'left', buttons: 1 });
                const wait = t0 + (800 * k) / 24 - Date.now();
                if (wait > 0) await sleep(wait);
              }
              await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start.x + 400, y: start.y, button: 'left', buttons: 0, clickCount: 1 });
              const t = await evalJs<number[]>(`(() => { window.__p60.on = false; return window.__p60.t; })()`);
              const d = t.slice(1).map((v, j) => v - t[j]!);
              ms.push(d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 100) / 100 : 0);
            }
            perf61.push({ zoom, plan, runs: ms, medianMs: [...ms].sort((a, b) => a - b)[1]! });
          }
        });
      // ── P61-2 도곡개포한신 구역·모형(실제 자료, 검사 키) — docs/screens/p61-2/ · docs/review/MASSING_P61_2.md ──
      const realDogok = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { id: string; zone: unknown }[] }).projects.find(
        (p) => p.id === 'dogok-gaepo-hanshin',
      )?.zone;
      const G = '1168011800';
      const dogokBase = `/?d=${G}&debug=1`;
      const snap612 = (file: string, note: string, problems: string[], gray = false) => snapIn('p61-2', file, note, problems, gray);
      const dogokCount = () =>
        evalJs<{ towers: number; low: number; box: number }>(`(() => { const m = window.__propediaMap; const q = (l) => (m.getLayer(l) ? m.queryRenderedFeatures({ layers: [l] }) : []);
          const t = new Set(), l = new Set(); for (const f of q('future-massing-fill')) if (f.properties.project_id === 'dogok-gaepo-hanshin') (f.properties.part === 'tower' ? t : l).add(f.properties.fid);
          return { towers: t.size, low: l.size, box: new Set(q('future-fill').filter((f) => f.properties.project_id === 'dogok-gaepo-hanshin').map((f) => f.properties.project_id)).size }; })()`);
      const openDogok = async (extra: string, futureView: 'plan' | 'now', view: '3d' | '2d' = '3d') => {
        // 2D에서는 동별 건물 파일을 받지 않는다(P35) — 준비 기대값에 건물을 넣지 않음
        await open(`${dogokBase}${view === '3d' ? '&v=3d' : ''}${futureView === 'plan' ? '&fv=plan' : ''}${extra}`, { view, ...(view === '3d' ? { building: G } : {}), futureView }, { real: true, bounds: realDogok });
        const t2 = Date.now();
        while (futureView === 'plan' && view === '3d' && (await dogokCount()).towers <= 0 && Date.now() - t2 < 8000) await sleep(300);
        await sleep(600);
      };
      if (realDogok) {
        await step612('P61-2 도곡 계획 켬·끔 3D', async () => {
          await openDogok('', 'plan');
          const c = await dogokCount();
          await snap612('p61-2-dogok-plan-on-1280.png', `도곡 계획 보기 3D: 탑 ${c.towers} · 시설 ${c.low} · 도곡 육면체 ${c.box}`, [
            ...(c.towers === 7 ? [] : [`탑이 ${c.towers}개(7개여야 함)`]),
            ...(c.box === 0 ? [] : ['모형이 있는데 도곡 육면체가 보임']),
          ]);
          await openDogok('', 'now');
          const q = await dogokCount();
          await snap612('p61-2-dogok-plan-off-1280.png', `도곡 지금 보기 3D: 모형 탑 ${q.towers}`, [...(q.towers <= 0 ? [] : ['지금 보기인데 모형이 보임'])]);
        });
        await step612('P61-2 도곡 구역(2D 계획 보기) · 위에서 · 동 누름', async () => {
          await openDogok('', 'plan', '2d');
          const z = await evalJs<number>(`(() => { const m = window.__propediaMap; const l = ['future-outline'].find((x) => m.getLayer(x)); return l ? m.queryRenderedFeatures({ layers: [l] }).filter((f) => f.properties.project_id === 'dogok-gaepo-hanshin').length : -1; })()`);
          await snap612('p61-2-dogok-zone-2d-1280.png', `도곡 구역 점선(2D 계획 보기): 구역 도형 ${z}`, [...(z > 0 ? [] : ['구역 점선이 화면에 없음'])]);
          await openDogok('', 'plan');
          await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ pitch: 0, bearing: 0 }); return true; })()`);
          await sleep(1000);
          const c = await dogokCount();
          await snap612('p61-2-dogok-top-1280.png', `도곡 위에서: 탑 ${c.towers} · 시설 ${c.low}`, [...(c.towers === 7 ? [] : [`탑이 ${c.towers}개`])]);
          await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ pitch: 60, bearing: -20 }); return true; })()`);
          await sleep(1000);
          const tw = await clickMassing(true);
          await snap612('p61-2-dogok-popup-1280.png', `도곡 탑 누름: "${tw.text}"`, [
            ...(tw.want ? [] : ['누를 수 있는 탑이 없음']),
            ...(tw.want && tw.text === tw.want ? [] : [`팝업 글이 다름: "${tw.text}" (기대 "${tw.want}")`]),
            ...(/\d{3}동 · 약 \d+층 \(배치도 표기\)/.test(tw.text) ? [] : ['탑 글이 "1xx동 · 약 n층 (배치도 표기)" 꼴이 아님']),
          ]);
        });
        await step612('P61-2 도곡 사업 카드(조감도 출처·배치도 버전·계획 단계)', async () => {
          await openDogok('', 'plan');
          await evalJs(`(() => { const l = document.querySelector('[data-testid="future-label"][data-project="dogok-gaepo-hanshin"]'); l?.click(); return !!l; })()`);
          const t3 = Date.now();
          while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="massing-note"]')`)) && Date.now() - t3 < 8000) await sleep(300);
          await evalJs(`(() => { document.querySelector('[data-testid="future-acc-renderings-head"]')?.click(); return true; })()`);
          await sleep(600);
          const r = await evalJs<{ stage: string; pre: boolean; rend: number; chars: number; text: string }>(
            `(() => { const card = document.querySelector('[data-testid="future-card"]'); let chars = -1;
              if (card) { const c = card.cloneNode(true); c.querySelectorAll('[data-role="name"]').forEach((e) => e.remove()); c.querySelectorAll('[hidden]').forEach((e) => e.remove()); chars = (c.textContent || '').replace(/\\s+/g, '').length; }
              return { stage: document.querySelector('[data-testid="massing-plan-stage"]')?.textContent ?? '', pre: !!document.querySelector('[data-testid="massing-pre-notice"]'),
                rend: document.querySelectorAll('[data-testid="future-rendering"]').length, chars, text: card?.textContent ?? '' }; })()`,
          );
          await snap612('p61-2-dogok-card-1280.png', `도곡 사업 카드: 계획 단계 줄 "${r.stage}" · 배치도 버전 줄 ${r.pre ? '있음' : '없음'} · 조감도 출처 ${r.rend}건`, [
            ...(r.stage === '계획 단계를 확인하지 못했어요.' ? [] : [`계획 단계 줄이 다름: "${r.stage}"`]),
            ...(r.pre ? [] : ['배치도 버전 줄 없음']),
            ...(r.rend >= 1 ? [] : ['조감도 출처 카드가 없음(D222 숨김이 풀려야 함)']),
            ...(forbiddenIn(r.text).length ? [`금지어 ${forbiddenIn(r.text).join(',')}`] : []),
          ]);
        });
        await step612('P61-2 도곡 390 모바일', async () => {
          await openDogok('', 'plan');
          await s('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
          await sleep(1200);
          await evalJs(fitFixtureExpr(boundsOfZones([realDogok])));
          await sleep(1200);
          const c = await dogokCount();
          await snap612('p61-2-dogok-mobile-390.png', `390 모바일 계획 보기: 탑 ${c.towers}`, [...(c.towers >= 1 ? [] : ['모형이 화면에 없음'])]);
        });
        const overlay612 = path.join(ROOT, 'docs', 'review', 'massing-overlay', 'dogok-gaepo-hanshin.html');
        if (fs.existsSync(overlay612))
          await step612('P61-2 도곡 겹쳐 보기 50%·100%(git 제외)', async () => {
            await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
            await s('Page.navigate', { url: pathToFileURL(overlay612).href });
            await sleep(1500);
            for (const op of ['0.5', '1']) {
              await evalJs(`(() => { const r = document.getElementById('op'); if (!r) return false; r.value = '${op}'; r.dispatchEvent(new Event('input')); return true; })()`);
              await sleep(400);
              const has = await evalJs<boolean>(`!!document.getElementById('src')`);
              await snap612(`p61-2-dogok-overlay-${op === '1' ? '100' : '50'}-1280.png`, `겹쳐 보기(배경 지도 없음): 원본 배치도 ${op === '1' ? '100' : '50'}%`, [...(has ? [] : ['원본 배치도 그림이 없음'])]);
            }
          });
      }
      const perf612: { zoom: number; plan: boolean; medianMs: number; runs: number[] }[] = [];
      if (realDogok)
        for (const plan of [false, true])
          await step612(`P61-2 끌기 시간 도곡 계획 ${plan ? '켬' : '끔'}`, async () => {
            await openDogok('', plan ? 'plan' : 'now');
            const start = await evalJs<{ x: number; y: number }>(`(() => { const r = document.querySelector('[data-testid="map"]').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.8 }; })()`);
            for (const zoom of [15, 16]) {
              const ms: number[] = [];
              for (let i = 0; i < 3; i++) {
                await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ center: ${JSON.stringify(centerOf(realDogok))}, zoom: ${zoom} }); return true; })()`);
                await sleep(900);
                await evalJs(`(() => { window.__p60 = { t: [], on: true }; const tick = (ts) => { if (!window.__p60.on) return; window.__p60.t.push(ts); requestAnimationFrame(tick); }; requestAnimationFrame(tick); return true; })()`);
                await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.x, y: start.y, button: 'left', buttons: 1, clickCount: 1 });
                const t0 = Date.now();
                for (let k = 1; k <= 24; k++) {
                  await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + (400 * k) / 24, y: start.y, button: 'left', buttons: 1 });
                  const wait = t0 + (800 * k) / 24 - Date.now();
                  if (wait > 0) await sleep(wait);
                }
                await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start.x + 400, y: start.y, button: 'left', buttons: 0, clickCount: 1 });
                const t = await evalJs<number[]>(`(() => { window.__p60.on = false; return window.__p60.t; })()`);
                const d = t.slice(1).map((v, j) => v - t[j]!);
                ms.push(d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 100) / 100 : 0);
              }
              perf612.push({ zoom, plan, runs: ms, medianMs: [...ms].sort((a, b) => a - b)[1]! });
            }
          });
      if (doP612) {
        // 기준(P60·P61): 은마 계획 켬 16.68ms — 20% 넘게 늘면 실패
        const BASE_MS = 16.68;
        const slow = perf612.filter((p) => p.plan && p.medianMs > BASE_MS * 1.2);
        if (slow.length) rows612.push({ file: '(끌기 시간)', note: '도곡 계획 켬 끌기 시간', problems: slow.map((p) => `줌 ${p.zoom} ${p.medianMs}ms > ${Math.round(BASE_MS * 1.2 * 100) / 100}ms`) });
        if (!realDogok) rows612.push({ file: '(자료)', note: '도곡개포한신 구역', problems: ['future-projects.json에 도곡개포한신 구역이 없음'] });
        const bad612 = rows612.filter((r) => r.problems.length);
        const md612 = [
          '# P61-2 도곡개포한신 구역·계획 모형 캡처',
          '',
          '`npm run build:review && REVIEW_ONLY=p612 npm run review:screens`. 실제 자료(검사 키). 화면 검사 빌드에는 배경 지도 키가 없어 바탕은 회색이다.',
          '겹쳐 보기 캡처(p61-2-dogok-overlay-*.png)는 원본 배치도가 보여 git에 넣지 않는다.',
          '',
          '| 캡처 | 장면 | 결과 |',
          '|---|---|---|',
          ...rows612.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
          '',
          `캡처·검사 ${rows612.length}건 · 문제 ${bad612.length}건.`,
          '',
          '## 끌기 시간(도곡, 3D, 프레임 간격 평균 ms — 기준 은마 16.68ms, +20% 이내)',
          '',
          '| 줌 | 계획 끔(3번 · 가운데) | 계획 켬(3번 · 가운데) |',
          '|---|---|---|',
          ...[15, 16].map((z) => {
            const off = perf612.find((p) => p.zoom === z && !p.plan);
            const on = perf612.find((p) => p.zoom === z && p.plan);
            return `| ${z} | ${off ? `${off.runs.join(' · ')} → ${off.medianMs}` : '-'} | ${on ? `${on.runs.join(' · ')} → ${on.medianMs}` : '-'} |`;
          }),
          '',
        ].join('\n');
        writeReport(path.join(ROOT, 'docs', 'review', 'MASSING_P61_2.md'), md612, mode);
        tally.add('MASSING_P61_2.md', rows612.length, bad612.length);
        for (const r of rows612) console.log(`[P61-2] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
      }
      if (doP61) {
        // 기준(P60): 줌 15·16 은마 계획 켬 16.68ms — 20% 넘게 늘면 실패
        const P60_MS = 16.68;
        const slow = perf61.filter((p) => p.plan && p.medianMs > P60_MS * 1.2);
        if (slow.length) rows61.push({ file: '(끌기 시간)', note: '은마 계획 켬 끌기 시간', problems: slow.map((p) => `줌 ${p.zoom} ${p.medianMs}ms > ${Math.round(P60_MS * 1.2 * 100) / 100}ms`) });
        const bad61 = rows61.filter((r) => r.problems.length);
        const md61 = [
          '# P61-1 은마 저층부·동 번호 문구·계획 단계 캡처',
          '',
          '`npm run build:review && REVIEW_ONLY=p61 npm run review:screens`. 은마는 실제 자료(검사 키), 계획 단계 줄은 가상 사업 A(plan_stage: concept). 화면 검사 빌드에는 배경 지도 키가 없어 바탕은 회색이다.',
          '임시 동 번호(u1~)는 화면에 나오면 실패. 조감도 원본 그림은 커밋하지 않는다(보고서에서만 비교).',
          '',
          '| 캡처 | 장면 | 결과 |',
          '|---|---|---|',
          ...rows61.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
          '',
          `캡처·검사 ${rows61.length}건 · 문제 ${bad61.length}건.`,
          '',
          '## 끌기 시간(은마, 3D, 프레임 간격 평균 ms — 기준 P60 16.68ms, +20% 이내)',
          '',
          '| 줌 | 계획 끔(3번 · 가운데) | 계획 켬(3번 · 가운데) |',
          '|---|---|---|',
          ...[15, 16].map((z) => {
            const off = perf61.find((p) => p.zoom === z && !p.plan);
            const on = perf61.find((p) => p.zoom === z && p.plan);
            return `| ${z} | ${off ? `${off.runs.join(' · ')} → ${off.medianMs}` : '-'} | ${on ? `${on.runs.join(' · ')} → ${on.medianMs}` : '-'} |`;
          }),
          '',
        ].join('\n');
        writeReport(path.join(ROOT, 'docs', 'review', 'MASSING_P61.md'), md61, mode);
        tally.add('MASSING_P61.md', rows61.length, bad61.length);
        for (const r of rows61) console.log(`[P61] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
      }
      if (doP60) {
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P60 계획 모형(동별 3D) 캡처',
        '',
        '`npm run build:review && REVIEW_ONLY=p60 npm run review:screens`. 가상 예시 모드의 가상 사업 fixture-view-a(tests/fixtures/future-view/massing/fixture-view-a.yaml — 동 4개: 탑 3 · 저층부 1, 탑 하나는 저층부 위)로 찍는다.',
        '한양7차·은마(P60-2, 29동)는 같은 빌드의 실제 자료(검사 키)로 찍는다 — 한양7차는 모형이 없어 육면체(LOD0) 그대로. 겹쳐 보기 도구 캡처는 `npm run massing:overlay -- daechi-eunma`가 만든 로컬 HTML(원본 배치도가 있을 때만).',
        '화면 검사 빌드에는 배경 지도 키가 없어 바탕은 늘 회색이다. 캡처 docs/screens/p60/(겹쳐 보기 캡처에는 원본 배치도가 보여 git에 넣지 않는다 — p60-eunma-overlay-*).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `캡처 ${rows.length}장 · 문제 ${bad.length}건.`,
        '',
        '## 끌기 시간(3D, 프레임 간격 평균 ms — 헤드리스 소프트웨어 그리기라 절대값보다 켬·끔 차이를 본다)',
        '',
        '| 장면 | 줌 | 계획 끔(3번 · 가운데) | 계획 켬(3번 · 가운데) |',
        '|---|---|---|---|',
        ...SCENES.flatMap((sc) =>
          [15, 16].map((z) => {
            const off = perf.find((p) => p.scene === sc.scene && p.zoom === z && !p.plan);
            const on = perf.find((p) => p.scene === sc.scene && p.zoom === z && p.plan);
            return `| ${sc.scene} | ${z} | ${off ? `${off.runs.join(' · ')} → ${off.medianMs}` : '-'} | ${on ? `${on.runs.join(' · ')} → ${on.medianMs}` : '-'} |`;
          }),
        ),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'MASSING_P60.md'), md, mode);
      tally.add('MASSING_P60.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P60] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
      }
    }

    // P63-1 화면 문제 바로잡기: 필지 세 경우(실시간·저장된 자료·둘 다 없음, 응답을 바꿔 끼움) · WMS 시험 성공·실패·다시 시도 · 서울시 두 레이어 까닭 ·
    //   동 따라가기(지도 옮김·카드 연 채·줌 13·빠르게 세 동·조건 유지) · 3D 바로 켜기(구 전체·줌 13 안내·동 넘어가기·끌기 시간) · 연차 배지(기본 0·고름·스위치)
    //   → docs/review/SCREEN_P63_1.md · docs/screens/p63-1/
    if (runs('p631') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[] };
      const rows: Row[] = [];
      const DAECHI = '1168010600';
      const YEOKSAM = '1168010100';
      const EUNMA: [number, number] = [127.06579, 37.49802];
      const DOGOK: [number, number] = [127.04861, 37.48698];
      const ROAD: [number, number] = [127.056, 37.505];
      const OUTSIDE: [number, number] = [127.0325, 37.4837];
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      const text = (sel: string) => evalJs<string>(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
      const waitFor = async (sel: string, ms = 12_000) => {
        const t1 = Date.now();
        while (!(await has(sel)) && Date.now() - t1 < ms) await sleep(200);
        return has(sel);
      };
      const click = async (sel: string, wait = 500) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        await sleep(wait);
        return ok;
      };
      const scopeNow = () => evalJs<string>(`new URLSearchParams(location.search).get('d') ?? ''`);
      // A01 D-4: `/pro` 위 띠(ProBanner)만큼 지도 영역이 낮아져, 이 절의 고정 경위도 누르기 자리가 위쪽 덮개 밑으로 들어갔다.
      // 폭마다 띠 높이를 한 번 재고 창 높이에 더해 지도 영역을 A01 전과 같은 크기로 연다(띠는 그대로 보인다).
      const bannerExtra = new Map<number, number>();
      const open = async (url: string, w = 1280, h = 800, prefs: Record<string, unknown> = {}): Promise<void> => {
        await s('Emulation.setDeviceMetricsOverride', { width: w, height: h + (bannerExtra.get(w) ?? 0), deviceScaleFactor: 1, mobile: w < 600 });
        await settleTab();
        const st = persistedJson('baseline');
        const p = { fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, fitLegendCollapsed: true, ...prefs };
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(st)});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(p))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}${url}${url.includes('?') ? '&' : '?'}debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        if (!bannerExtra.has(w)) {
          const bh = Math.ceil(await evalJs<number>(`document.querySelector('[data-testid="pro-banner"]')?.getBoundingClientRect().height ?? 0`));
          bannerExtra.set(w, bh);
          if (bh > 0) return open(url, w, h, prefs);
        }
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(1200);
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, `p63-1/${file}`, capture);
        if (out) {
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data, 'base64'));
        }
        rows.push({ file: `p63-1/${file}`, note, problems: [...(r.overflow ? ['가로 넘침'] : []), ...problems] });
      };
      /** 지도의 그 경위도 자리를 마우스로 누른다(필지·건물·핀 누르기 — 실제 클릭 처리 길) */
      const clickAt = async (ll: [number, number]) => {
        const p = await evalJs<{ x: number; y: number } | null>(
          `(() => { const m = window.__propediaMap; if (!m) return null; const r = m.getCanvas().getBoundingClientRect(); const q = m.project(${JSON.stringify(ll)}); return { x: r.left + q.x, y: r.top + q.y }; })()`,
        );
        if (!p) return false;
        await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', buttons: 1, clickCount: 1 });
        await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', buttons: 0, clickCount: 1 });
        return true;
      };
      const jump = (c: [number, number], z: number) => evalJs(`(() => { window.__propediaMap.jumpTo({ center: ${JSON.stringify(c)}, zoom: ${z} }); return true; })()`);
      const openLayers = async () => {
        if (!(await has('[data-testid="left-tab-layers"]')) && (await has('[data-testid="inspector-collapse"]'))) await click('[data-testid="inspector-collapse"]', 600);
        // P63-2b 자동 진행 중 수정: 390은 이제 창 폭 그대로(하단 시트) — 시트의 '레이어' 탭
        if (await has('[data-testid="left-tab-layers"]')) await click('[data-testid="left-tab-layers"]', 600);
        else await click('[data-testid="sheet-tab-layers"]', 600);
        await waitFor('[data-testid="layer-group-reference"]', 4000);
        await evalJs(`document.querySelector('[data-testid="layer-group-reference"]')?.scrollIntoView({ block: 'center' }); true`);
        if ((await evalJs<string | null>(`document.querySelector('[data-testid="layer-group-reference"]')?.getAttribute('aria-expanded') ?? null`)) === 'false')
          await click('[data-testid="layer-group-reference"] button', 400);
      };
      let switchMs = -1;
      let threeMs = -1;
      // P63-1 §7 운영 확인(--base-url): 응답을 바꿔 끼우지 않고 다섯 가지를 1280·390으로(docs/screens/prod/, 보고서는 쓰지 않음)
      if (capture.baseUrl)
        for (const [w, h] of [[1280, 800], [390, 844]] as const)
          await step(`P63-1 운영 확인 ${w}`, async () => {
            await open(`/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=17&sel=parcel:1168010600103160000`, w, h);
            await waitFor('[data-testid="parcel-card"][data-status="ok"], [data-testid="parcel-card"][data-status="error"]', 15_000);
            const stored = await has('[data-testid="parcel-stored-note"]');
            const ok = await has('[data-testid="parcel-card"][data-status="ok"]');
            const bld = await text('[data-testid="parcel-building"]');
            await snap(`prod-1-parcel-${w}.png`, `운영 필지(은마 316): ${ok ? (stored ? '저장된 자료' : '실시간') : '못 받음'} · 건축물 "${bld.slice(0, 40)}"`, ok ? [] : ['필지 정보가 안 나옴']);
            await openLayers();
            const t1 = Date.now();
            while ((await has('[data-testid="wms-checking-ref-zoning"]')) && Date.now() - t1 < 10_000) await sleep(300);
            const wmsOn = await evalJs<boolean>(`['ref-zoning','ref-district','ref-cadastral'].every((id) => { const b = document.querySelector('[data-testid="layer-toggle-' + id + '"]'); return !!b && !b.disabled; })`);
            await snap(`prod-2-wms-${w}.png`, `운영 레이어 탭 WMS 3종: ${wmsOn ? '켤 수 있음' : '막힘'}`, wmsOn ? [] : ['WMS가 켜지지 않음']);
            await open(`/?d=${YEOKSAM}&c=${EUNMA[0]},${EUNMA[1]}&z=16`, w, h);
            await clickAt(EUNMA);
            await sleep(2500);
            const d = await scopeNow();
            await snap(`prod-3-dong-${w}.png`, `운영 역삼동 범위에서 은마 누름: d=${d}`, d === DAECHI ? [] : [`바로 안 넘어감(${d})`]);
            await open(`/?c=${EUNMA[0]},${EUNMA[1]}&z=16`, w, h);
            await click('[data-testid="view-3d"]', 200);
            const t2 = Date.now();
            while ((await attr('data-buildings-loaded')) === '' && Date.now() - t2 < 15_000) await sleep(200);
            const view = await attr('data-view');
            const badges = await evalJs<number>(`document.querySelectorAll('[data-testid="age-badge"]').length`);
            await snap(`prod-4-3d-${w}.png`, `운영 동 고르지 않고 3D: view=${view} · 건물 동 ${await attr('data-buildings-loaded')}`, view === '3d' ? [] : ['3D가 아님']);
            await snap(`prod-5-age-${w}.png`, `운영 3D 기본 연차 배지 ${badges}개`, badges === 0 ? [] : [`기본인데 ${badges}개`]);
          });
      else
      try {
        // ---- §2 필지 세 경우 ----
        for (const [mode, file, label] of [
          ['ok', 'parcel-live-eunma-1280.png', '실시간 성공(검사용 응답)'],
          ['fail', 'parcel-stored-eunma-1280.png', '실시간 안 됨 → 저장된 자료'],
        ] as const)
          await step(`P63-1 필지 ${label} · 은마`, async () => {
            parcelFake.mode = mode;
            // 단지 안을 누르면 단지 카드가 열린다 → 단지 땅의 필지는 카드의 "필지 보기"와 같은 길(sel=parcel:PNU)로 연다
            await open(`/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=17&sel=parcel:1168010600103160000`);
            await waitFor('[data-testid="parcel-card"][data-status="ok"], [data-testid="parcel-card"][data-status="error"]');
            const stored = await has('[data-testid="parcel-stored-note"]');
            const note = await text('[data-testid="parcel-stored-note"]');
            await snap(file, `${label}: 카드 ${(await evalJs<string>(`document.querySelector('[data-testid="parcel-card"]')?.getAttribute('data-status') ?? '없음'`))} · ${stored ? `"${note.slice(0, 60)}…"` : '저장 자료 줄 없음'}`, [
              ...(mode === 'ok' && stored ? ['실시간인데 저장 자료 줄이 보임'] : []),
              ...(mode === 'fail' && !stored ? ['저장 자료 줄이 없음'] : []),
              ...(mode === 'fail' && stored && !/^실시간 정보를 불러오지 못해 저장된 자료로 보여 드려요\(기준: /.test(note) ? ['기준 문구가 다름'] : []),
            ]);
          });
        await step('P63-1 필지 저장된 자료 · 도곡개포한신 · 390', async () => {
          parcelFake.mode = 'fail';
          await open(`/?d=1168011800&c=${DOGOK[0]},${DOGOK[1]}&z=17&sel=parcel:1168011800104640000`, 390, 844);
          await waitFor('[data-testid="parcel-card"]');
          await sleep(1500);
          const stored = await has('[data-testid="parcel-stored-note"]');
          await snap('parcel-stored-dogok-390.png', `도곡개포한신 대지(390): ${stored ? '저장된 자료' : '저장 자료 없음'}`, stored ? [] : ['저장 자료 줄이 없음']);
        });
        await step('P63-1 필지 둘 다 없음 · 도로 위 → 다시 시도', async () => {
          parcelFake.mode = 'fail';
          await open(`/?d=${YEOKSAM}&c=${ROAD[0]},${ROAD[1]}&z=17`);
          await clickAt(ROAD);
          await waitFor('[data-testid="parcel-card"][data-status="error"]');
          const msg = await text('[data-testid="parcel-message"]');
          const retry = await has('[data-testid="parcel-retry"]');
          const before = parcelFake.calls;
          if (retry) await click('[data-testid="parcel-retry"]', 1500);
          await snap('parcel-none-road-1280.png', `도로 위: "${msg}" · 다시 시도 ${retry ? `있음(누르면 요청 ${parcelFake.calls - before}번)` : '없음'}`, [
            ...(msg === '이 자리의 필지 정보를 불러오지 못했어요. 잠시 뒤 다시 눌러 보세요.' ? [] : [`문구가 다름: "${msg}"`]),
            ...(retry ? [] : ['다시 시도 없음']),
            ...(parcelFake.calls - before === 1 ? [] : [`다시 시도 요청 ${parcelFake.calls - before}번`]),
          ]);
        });
        await step('P63-1 필지 강남구 밖', async () => {
          parcelFake.mode = 'fail';
          await open(`/?d=${YEOKSAM}&c=${OUTSIDE[0]},${OUTSIDE[1]}&z=15`);
          await clickAt(OUTSIDE);
          await waitFor('[data-testid="parcel-card"]');
          await snap('parcel-outside-gu-1280.png', `강남구 밖: ${await text('[data-testid="parcel-message"]')}`, []);
        });
        parcelFake.mode = 'off';

        // ---- §3 WMS 시험 성공·실패·다시 시도 + 서울시 두 레이어 ----
        await step('P63-1 공식 참고: WMS 실패 → 문구 → 다시 시도 → 켜짐 · 서울시 두 레이어 까닭', async () => {
          wmsProbe.mode = 'fail';
          await open(`/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=16`, 1280, 900, { fitLegendCollapsed: true, collapsed: { mapLeft: false, mapRight: true, appLeft: false, appRight: false } });
          await openLayers();
          await sleep(1200);
          const failText = await text('[data-testid="wms-pending-ref-zoning"]');
          const refOff = await text('[data-testid="layer-ref-off-ref-seoulplan"]');
          await snap('ref-wms-fail-1280.png', `시험 그림이 안 올 때 문구 "${failText}" · 서울시 도시계획사업 "${refOff}"`, [
            ...(failText.includes('지금은 브이월드에서 이 지도를 받지 못하고 있어요') ? [] : [`실패 문구: "${failText}"`]),
            ...(refOff === REF_LAYERS_OFF_SHORT ? [] : [`서울시 레이어 까닭: "${refOff}"`]),
          ]);
          wmsProbe.mode = 'ok';
          await click('[data-testid="wms-probe-retry-ref-zoning"]', 1500);
          const ok = !(await has('[data-testid="wms-pending-ref-zoning"]')) && !(await evalJs<boolean>(`!!document.querySelector('[data-testid="layer-toggle-ref-zoning"]')?.disabled`));
          await snap('ref-wms-retry-ok-1280.png', `다시 시도 → ${ok ? '켤 수 있음' : '아직 막힘'}`, ok ? [] : ['다시 시도 뒤에도 막힘']);
        });
        await step('P63-1 공식 참고 · 390', async () => {
          wmsProbe.mode = 'ok';
          await open(`/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=16`, 390, 844);
          await openLayers();
          await sleep(800);
          await snap('ref-layers-390.png', `레이어 탭(390): WMS 켤 수 있음 · 서울시 두 레이어 "${REF_LAYERS_OFF_SHORT}"`, []);
        });

        // ---- §4 동 따라가기 ----
        await step('P63-1 동 따라가기: 지도를 옮기면 바뀜 + 알림', async () => {
          await open(`/?d=${YEOKSAM}&c=127.0365,37.5005&z=15`);
          await jump([EUNMA[0], EUNMA[1]], 15);
          await sleep(1300);
          const d = await scopeNow();
          const notice = await text('[data-testid="dong-switch-notice"]');
          await snap('dong-follow-move-1280.png', `역삼 → 은마 쪽으로 옮김: d=${d} · 알림 "${notice}"`, [
            ...(d === DAECHI ? [] : [`동이 안 바뀜(${d})`]),
            ...(notice === '대치동으로 바꿨어요' ? [] : [`알림: "${notice}"`]),
          ]);
        });
        await step('P63-1 동 따라가기: 줌 13에서는 안 바뀜 · 빠르게 세 동 지나가면 마지막 동만', async () => {
          await open(`/?d=${YEOKSAM}&c=127.0365,37.5005&z=13`);
          await jump([EUNMA[0], EUNMA[1]], 13);
          await sleep(1300);
          const d13 = await scopeNow();
          await jump([127.0365, 37.5005], 15);
          await sleep(200);
          await jump([127.0547, 37.5087], 15); // 삼성동
          await sleep(200);
          await jump([EUNMA[0], EUNMA[1]], 15); // 대치동
          await sleep(1400);
          const hist = await evalJs<number>(`history.length`);
          const dLast = await scopeNow();
          await snap('dong-follow-z13-fast-1280.png', `줌 13: d=${d13}(바뀌지 않아야) · 빠르게 세 동 → d=${dLast}`, [
            ...(d13 === YEOKSAM ? [] : [`줌 13에서 바뀜(${d13})`]),
            ...(dLast === DAECHI ? [] : [`마지막 동이 아님(${dLast})`]),
          ]);
          void hist;
        });
        await step('P63-1 동 따라가기: 단지 카드를 연 채 옮기면 그대로, 닫으면 바뀜 · 조건 유지', async () => {
          await open(`/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=16`);
          await clickAt(EUNMA);
          await waitFor('[data-testid="inspector-header"]', 8000);
          const before = await evalJs<string>(`localStorage.getItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}) ?? ''`);
          await jump([127.0365, 37.5005], 16);
          await sleep(1300);
          const dOpen = await scopeNow();
          await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
          await sleep(1500);
          const dClosed = await scopeNow();
          const after = await evalJs<string>(`localStorage.getItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}) ?? ''`);
          const cond = (s0: string) => {
            try {
              const st = (JSON.parse(s0) as { state: Record<string, unknown> }).state;
              return JSON.stringify([st.funding, st.purpose, st.conditions, st.listing]);
            } catch {
              return '';
            }
          };
          await snap('dong-follow-card-open-1280.png', `카드 연 채: d=${dOpen}(대치동 그대로) · 닫은 뒤 d=${dClosed} · 조건 ${cond(before) === cond(after) ? '그대로' : '바뀜'}`, [
            ...(dOpen === DAECHI ? [] : [`카드 연 채로 바뀜(${dOpen})`]),
            ...(dClosed === YEOKSAM ? [] : [`닫은 뒤 안 바뀜(${dClosed})`]),
            ...(cond(before) === cond(after) ? [] : ['조건이 바뀜']),
          ]);
        });
        await step('P63-1 다른 동 단지 누름 → 바로 그 동 + 카드(시간)', async () => {
          await open(`/?d=${YEOKSAM}&c=${EUNMA[0]},${EUNMA[1]}&z=16`);
          const t0 = Date.now();
          await clickAt(EUNMA);
          const ok = await waitFor('[data-text-budget="inspector-complex"], [data-text-budget="interest-flow"]', 8000);
          switchMs = Date.now() - t0;
          const d = await scopeNow();
          const prompt = await has('[data-testid="parcel-switch-dong"]');
          await snap('dong-click-switch-1280.png', `역삼동 범위에서 은마 누름: d=${d} · 카드 ${ok ? '열림' : '안 열림'} · ${switchMs}ms · 동 바꾸기 안내 카드 ${prompt ? '보임' : '안 보임'}`, [
            ...(d === DAECHI ? [] : [`동이 안 바뀜(${d})`]),
            ...(ok ? [] : ['카드가 안 열림']),
            ...(prompt ? ['동 바꾸기 버튼이 보임'] : []),
          ]);
        });

        // ---- §5 3D ----
        await step('P63-1 3D: 동을 고르지 않고 버튼 → 바로 3D + 건물', async () => {
          await open(`/?c=${EUNMA[0]},${EUNMA[1]}&z=15`);
          const t0 = Date.now();
          await evalJs(`performance.mark('propedia-3d-start'); true`);
          await click('[data-testid="view-3d"]', 200);
          const t1 = Date.now();
          while ((await attr('data-buildings-loaded')) === '' && Date.now() - t1 < 15_000) await sleep(150);
          threeMs = Date.now() - t0;
          const loadedDongs = await attr('data-buildings-loaded');
          const view = await attr('data-view');
          await snap('three-gu-1280.png', `구 전체 3D: view=${view} · 건물 동 ${loadedDongs} · 버튼 → 첫 건물 ${threeMs}ms`, [
            ...(view === '3d' ? [] : [`3D가 아님(${view})`]),
            ...(loadedDongs ? [] : ['건물이 안 들어옴']),
            // 한 번에 받는 동은 최대 4개(viewportDongs), 기울인 뒤 다시 보이는 동이 더해져 메모리에는 최근 8개까지
            ...(loadedDongs.split(',').filter(Boolean).length <= 8 ? [] : [`메모리 동 ${loadedDongs.split(',').length}개(8개 이하)`]),
          ]);
          await jump([127.0365, 37.5005], 15);
          await sleep(2500);
          await snap('three-cross-dong-1280.png', `3D로 역삼 쪽으로: view=${await attr('data-view')} · 건물 동 ${await attr('data-buildings-loaded')} · d=${await scopeNow()}`, (await attr('data-view')) === '3d' ? [] : ['3D가 풀림']);
          await jump([127.0365, 37.5005], 13);
          await sleep(1500);
          const n = await text('[data-testid="dong-switch-notice"]');
          await snap('three-z13-1280.png', `3D 줌 13: 알림 "${n}"`, n === '가까이 보면 건물이 보여요' ? [] : [`줌 13 안내: "${n}"`]);
        });
        await step('P63-1 3D · 390', async () => {
          await open(`/?c=${EUNMA[0]},${EUNMA[1]}&z=15&v=3d`, 390, 844);
          const t1 = Date.now();
          while ((await attr('data-buildings-loaded')) === '' && Date.now() - t1 < 15_000) await sleep(200);
          await snap('three-gu-390.png', `390 구 전체 v=3d: view=${await attr('data-view')}`, (await attr('data-view')) === '3d' ? [] : ['3D가 아님']);
        });

        // ---- §6 연차 배지 ----
        await step('P63-1 연차 배지: 기본 0 → 누르면 그 단지만 → 스위치 켜면 모두', async () => {
          await open(`/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=16.5`);
          await sleep(800);
          const n0 = await evalJs<number>(`document.querySelectorAll('[data-testid="age-badge"]').length`);
          await snap('age-default-1280.png', `기본: 연차 배지 ${n0}개`, n0 === 0 ? [] : [`기본인데 ${n0}개`]);
          await clickAt(EUNMA);
          await sleep(1800);
          const n1 = await evalJs<number>(`document.querySelectorAll('[data-testid="age-badge"]').length`);
          await snap('age-selected-1280.png', `은마 누름: 연차 배지 ${n1}개`, n1 === 1 ? [] : [`고른 단지만이 아님(${n1}개)`]);
          // 여러 단지가 보이게 은마 서쪽(대치동 가운데) 줌 16
          await open(`/?d=${DAECHI}&c=127.0605,37.4985&z=16`, 1280, 800, { ageBadgesAll: true });
          await sleep(1500);
          const n2 = await evalJs<number>(`document.querySelectorAll('[data-testid="age-badge"]').length`);
          await snap('age-all-1280.png', `"준공 연차 모두 보기" 켬: ${n2}개`, n2 > 1 ? [] : [`모두가 아님(${n2}개)`]);
        });
        await step('P63-1 연차 배지 3D · 390', async () => {
          await open(`/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=16.5&v=3d`, 390, 844);
          await sleep(2000);
          const n = await evalJs<number>(`document.querySelectorAll('[data-testid="age-badge"]').length`);
          await snap('age-3d-390.png', `3D 기본: 연차 배지 ${n}개`, n === 0 ? [] : [`3D 기본인데 ${n}개`]);
        });
      } finally {
        parcelFake.mode = 'off';
        wmsProbe.mode = 'ok';
      }
      // ---- 끌기 시간(줌 13·15·16, 2D 배지 숨김 · 3D 4개 동) ----
      const perf: { label: string; runs: number[]; medianMs: number }[] = [];
      if (!capture.baseUrl) await step('P63-1 끌기 시간', async () => {
        for (const [label, url, zooms] of [
          ['2D', `/?d=${DAECHI}&c=${EUNMA[0]},${EUNMA[1]}&z=15`, [13, 15, 16]],
          ['3D(보이는 동 최대 4개)', `/?c=${EUNMA[0]},${EUNMA[1]}&z=15&v=3d`, [15, 16]],
        ] as const) {
          await open(url);
          await sleep(2500);
          const start = await evalJs<{ x: number; y: number }>(`(() => { const r = document.querySelector('[data-testid="map"]').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.8 }; })()`);
          for (const zoom of zooms) {
            const ms: number[] = [];
            for (let i = 0; i < 3; i++) {
              await jump(EUNMA, zoom);
              await sleep(1500);
              await evalJs(`(() => { window.__p631 = { t: [], on: true }; const tick = (ts) => { if (!window.__p631.on) return; window.__p631.t.push(ts); requestAnimationFrame(tick); }; requestAnimationFrame(tick); return true; })()`);
              await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.x, y: start.y, button: 'left', buttons: 1, clickCount: 1 });
              const t0 = Date.now();
              for (let k = 1; k <= 24; k++) {
                await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + (300 * k) / 24, y: start.y, button: 'left', buttons: 1 });
                const wait = t0 + (800 * k) / 24 - Date.now();
                if (wait > 0) await sleep(wait);
              }
              await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start.x + 300, y: start.y, button: 'left', buttons: 0, clickCount: 1 });
              const t = await evalJs<number[]>(`(() => { window.__p631.on = false; return window.__p631.t; })()`);
              const d = t.slice(1).map((v, j) => v - t[j]!);
              ms.push(d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 100) / 100 : 0);
            }
            perf.push({ label: `${label} 줌 ${zoom}`, runs: ms, medianMs: [...ms].sort((a, b) => a - b)[1]! });
          }
        }
      });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P63-1 화면 문제 바로잡기(필지·공식 참고·동 전환·3D·연차 배지)',
        '',
        '`npm run build:review && REVIEW_ONLY=p631 npm run review:screens`. 시나리오 1. 필지 실시간 응답·WMS 시험 그림은 실행기가 바꿔 끼운다(실제 브이월드에 요청하지 않음). 캡처 docs/screens/p63-1/.',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note.replaceAll('|', '/')} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `캡처 ${rows.length}장 · 문제 ${bad.length}건 · 다른 동 단지 누름 → 카드 ${switchMs}ms · 3D 버튼 → 첫 건물 ${threeMs}ms.`,
        '',
        '## 끌기 시간(은마, 프레임 간격 평균 ms — 참고 P62 2D 줌 15 16.68)',
        '',
        '| 보기·줌 | 3번 · 가운데 |',
        '|---|---|',
        ...perf.map((p) => `| ${p.label} | ${p.runs.join(' · ')} → ${p.medianMs} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'SCREEN_P63_1.md'), md, mode);
      tally.add('SCREEN_P63_1.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P63-1] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
    }

    // P63-2: ① 계획 보기 중 동 바꾸기(결정 B — 누름·따라가기 × 2D·3D × 은마·도곡, 다른 동에 갔다가 돌아와 모형이 있는가)
    //        ② 면책 문구 자리(결정 A)와 ③ 공개 전 기준 화면(§4-1, 1280·390·흑백, docs/screens/p63/ — 장면 목록은 docs/review/RELEASE_SCREENS.md)
    //        → docs/review/SCREEN_P63_2.md. 실제 미래 사업 자료(검사 키 P37_REAL_KEY)로 찍는다.
    if (runs('p632') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[] };
      const rows: Row[] = [];
      const DAECHI = '1168010600';
      const DOGOK_DONG = '1168011800';
      const YEOKSAM = '1168010100';
      const EUNMA_ID = 'kapt:A13583507';
      const NOLOC_ID = 'kapt:A10023132';
      const EUNMA_PT: [number, number] = [127.06579, 37.49802];
      const projects = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { id: string; zone: unknown }[] }).projects;
      const centerOf = (id: string): [number, number] => {
        const xs: number[] = [];
        const ys: number[] = [];
        const walk = (c: unknown): void => {
          if (Array.isArray(c) && typeof c[0] === 'number') {
            xs.push(c[0] as number);
            ys.push(c[1] as number);
          } else if (Array.isArray(c)) c.forEach(walk);
        };
        walk(projects.find((p) => p.id === id)!.zone);
        return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      };
      const pts = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-points.json'), 'utf8')) as { points: Record<string, { lng: number; lat: number }> }).points;
      const cx = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { complex_id: string; bjd_code: string }[] }).complexes;
      const yeoksamCx = cx.find((c) => c.bjd_code === YEOKSAM && pts[c.complex_id])!;
      const YEOKSAM_PT: [number, number] = [pts[yeoksamCx.complex_id]!.lng, pts[yeoksamCx.complex_id]!.lat];
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      const waitFor = async (sel: string, ms = 12_000) => {
        const t1 = Date.now();
        while (!(await has(sel)) && Date.now() - t1 < ms) await sleep(200);
        return has(sel);
      };
      const click = async (sel: string, wait = 600) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return !!e; })()`);
        await sleep(wait);
        return ok;
      };
      const scopeNow = () => evalJs<string>(`new URLSearchParams(location.search).get('d') ?? ''`);
      const open = async (url: string, w = 1280, h = 800, o: { prefs?: Record<string, unknown>; purpose?: string; empty?: boolean } = {}) => {
        // mobile: false — 다른 390 장면(P53 등)과 같은 흉내(mobile: true면 첫 방문 팝업이 오른쪽 아래로 밀려 찍힘 — 앱 문제 아님)
        await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const st = JSON.parse(persistedJson('baseline')) as { state: Record<string, unknown> };
        if (o.purpose) st.state.purpose = o.purpose;
        const p = { fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, fitLegendCollapsed: true, ...(o.prefs ?? {}) };
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` +
            (o.empty ? '' : ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(JSON.stringify(st))});`) +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(p))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}${url}${url.includes('?') ? '&' : '?'}debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(1500);
      };
      /** 좁은 창 경계(P63-2b 결정 B: 대시보드는 900px 미만에서 최소 폭 없이 창 폭에 맞춤 — 옛 흐름 AppShell만 min-w-[900px]) */
      const DASH_MIN_W = 900;
      const snapTo = async (file: string, note: string, problems: string[], gray = false) => {
        if (gray) await evalJs(`(() => { document.documentElement.style.filter = 'grayscale(1)'; return true; })()`);
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        // 좁은 창도 문서 폭 = 창 폭이어야 한다(P63-2b). scrollIntoView가 민 가로 위치는 되돌린 뒤 찍는다.
        const vw = await evalJs<{ inner: number; sw: number }>(`({ inner: innerWidth, sw: document.documentElement.scrollWidth })`);
        const narrow = vw.inner < DASH_MIN_W;
        const shifted = await evalJs<number>(`(() => { const e = document.scrollingElement; const x = (e ? e.scrollLeft : 0) + window.scrollX; if (e) e.scrollLeft = 0; window.scrollTo(0, window.scrollY); return x; })()`);
        if (shifted > 0 && !narrow) problems = [...problems, `문서가 가로로 ${Math.round(shifted)}px 밀려 있었음(되돌리고 찍음)`];
        // P63-2b 결정 B: 900px 미만도 창 폭 그대로라 가로 스크롤이 없어야 한다(문서 폭 = 창 폭)
        if (narrow) note = `${note} · 문서 폭 ${vw.sw}/${vw.inner}px`;
        await sleep(200);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        if (gray) await evalJs(`(() => { document.documentElement.style.filter = ''; return true; })()`);
        const out = shotPathFor(ROOT, file, capture);
        if (out) {
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data, 'base64'));
        }
        const over = narrow ? vw.sw > vw.inner + 1 : r.overflow;
        rows.push({ file, note, problems: [...(over ? [narrow ? `가로 넘침(문서 ${vw.sw}px > 창 ${vw.inner}px)` : '가로 넘침'] : []), ...problems] });
      };
      const clickAt = async (ll: [number, number]) => {
        const p = await evalJs<{ x: number; y: number } | null>(
          `(() => { const m = window.__propediaMap; if (!m) return null; const r = m.getCanvas().getBoundingClientRect(); const q = m.project(${JSON.stringify(ll)}); return { x: r.left + q.x, y: r.top + q.y }; })()`,
        );
        if (!p) return false;
        await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', buttons: 1, clickCount: 1 });
        await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', buttons: 0, clickCount: 1 });
        return true;
      };
      const jump = (c: [number, number], z: number) => evalJs(`(() => { window.__propediaMap.jumpTo({ center: ${JSON.stringify(c)}, zoom: ${z} }); return true; })()`);
      /** 화면의 그 사업 모형 동 수(3D = 덩어리, 2D = 바닥 테두리) · 구역 안 지금 건물 숨김 필터 유무 */
      const massingCount = (project: string) =>
        evalJs<{ n: number; hidden: boolean; diag: string }>(`(() => { const m = window.__propediaMap; if (!m) return { n: -1, hidden: false, diag: '' };
          const fs2 = ['future-massing-fill', 'future-massing-line'].filter((l) => m.getLayer(l) && m.getLayoutProperty(l, 'visibility') !== 'none');
          const n = new Set((fs2.length ? m.queryRenderedFeatures({ layers: fs2 }) : []).filter((f) => f.properties.project_id === ${JSON.stringify(project)}).map((f) => f.properties.fid)).size;
          let hidden = false; try { hidden = JSON.stringify(m.getFilter('bld-existing') || '').includes('literal'); } catch { hidden = false; }
          const el = document.querySelector('[data-testid="map"]');
          return { n, hidden, diag: 'src ' + (m.getSource('future-massing') ? 1 : 0) + ' · 층 ' + fs2.length + ' · 범위 ' + (el?.getAttribute('data-scope') ?? '?') + ' · 보기 ' + (el?.getAttribute('data-future-view') ?? '?') }; })()`);
      const waitMassing = async (project: string, ms = 10_000) => {
        const t1 = Date.now();
        let r = await massingCount(project);
        while (r.n <= 0 && Date.now() - t1 < ms) {
          await sleep(400);
          r = await massingCount(project);
        }
        return r;
      };
      // ① 계획 보기 중 동 바꾸기(P63-2d: REVIEW_P632_SCENE으로 장면을 골랐으면 건너뜀)
      const pickedScenes = !!(process.env.REVIEW_P632_SCENE ?? '').trim();
      for (const [label, project, dong] of (pickedScenes ? [] : [
        ['은마', 'daechi-eunma', DAECHI],
        ['도곡개포한신', 'dogok-gaepo-hanshin', DOGOK_DONG],
      ] as const))
        for (const view of ['2d', '3d'] as const)
          for (const how of ['click', 'follow'] as const)
            await step(`P63-2 계획 보기 동 바꾸기 ${label} ${view} ${how === 'click' ? '누름' : '따라가기'}`, async () => {
              const c = centerOf(project);
              await open(`/?d=${dong}&c=${c[0].toFixed(5)},${c[1].toFixed(5)}&z=16${view === '3d' ? '&v=3d' : ''}&fv=plan`);
              const before = await waitMassing(project);
              let away: string;
              if (how === 'click') {
                // 다른 동(역삼동) 단지 핀을 누름 → 바로 그 동 → 카드를 닫고(Esc) 사업 자리로 돌아오면 따라가기로 원래 동
                await jump(YEOKSAM_PT, 16);
                await sleep(1500);
                await clickAt(YEOKSAM_PT);
                await sleep(2000);
                away = await scopeNow();
                await s('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
                await s('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
                await sleep(800);
              } else {
                await jump(YEOKSAM_PT, 16);
                await sleep(2500);
                away = await scopeNow();
              }
              await jump(c, 16);
              await sleep(2500);
              const back = await scopeNow();
              const after = await waitMassing(project);
              const file = `p63/p632-plan-switch-${project}-${view}-${how}-1280.png`;
              await snapTo(file, `${label} ${view.toUpperCase()} ${how === 'click' ? '다른 동 단지 누름' : '지도 따라가기'}: 처음 모형 ${before.n} → 다른 동(${away}) → 돌아옴(${back}) 모형 ${after.n}${view === '3d' ? ` · 지금 건물 숨김 ${after.hidden ? '있음' : '없음'}` : ''}`, [
                ...(before.n > 0 ? [] : [`처음부터 모형이 없음(${before.diag})`]),
                ...(away === YEOKSAM ? [] : [`다른 동으로 바뀌지 않음(${away})`]),
                ...(back === dong ? [] : [`돌아온 동이 다름(${back})`]),
                ...(after.n >= before.n && after.n > 0 ? [] : [`돌아온 뒤 모형 ${after.n} < 처음 ${before.n}(${after.diag})`]),
                ...(view === '3d' && !after.hidden ? ['돌아온 뒤 구역 안 지금 건물 숨김이 없음'] : []),
              ]);
            });
      // ② 면책 문구 자리 + ③ 공개 전 기준 화면 — 장면마다 1280 · 390 · 흑백(1280)
      const D = `/?d=${DAECHI}&c=${EUNMA_PT[0]},${EUNMA_PT[1]}`;
      const dogok = centerOf('dogok-gaepo-hanshin');
      const openPanel = async () => {
        await click('[data-testid="my-conditions"]', 1500);
        return (await waitFor('[data-testid="condition-panel"]')) ? [] : ['패널이 안 열림'];
      };
      type Scene = { id: string; note: string; url: string; o?: Parameters<typeof open>[3]; before?: () => void; after?: () => void; act?: () => Promise<string[]> };
      const scenes: Scene[] = [
        { id: '01-first', note: '첫 화면(강남구 전체)', url: '/' },
        // 내 조건 패널은 주소 cp=1을 새로 고침하면 지운다(D58) — 상단 바 '내 조건' 단추로 연다
        { id: '02-panel-unset', note: '내 조건 패널 · 목적 아직 안 정함', url: '/', act: openPanel },
        { id: '03-panel-remote', note: '내 조건 패널 · 원정 투자자', url: '/', o: { purpose: 'remote_investor' }, act: openPanel },
        ...([12, 13, 15] as const).flatMap((z) =>
          (['2d', '3d'] as const).map((v): Scene => ({ id: `04-map-z${z}-${v}`, note: `지도 줌 ${z} ${v.toUpperCase()}(대치동)`, url: `${D}&z=${z}${v === '3d' ? '&v=3d' : ''}` })),
        ),
        { id: '05-eunma-card', note: '은마 카드(접힘)', url: `/?sel=${encodeURIComponent(`cx:${EUNMA_ID}`)}`, act: async () => ((await waitFor('[data-testid="app-card-body"]')) ? [] : ['카드가 안 열림']) },
        {
          id: '06-eunma-card-open', note: '은마 카드 "나에게 중요한 것" 펼침', url: `/?sel=${encodeURIComponent(`cx:${EUNMA_ID}`)}`,
          act: async () => {
            if (!(await waitFor('[data-testid="dash-sec-purpose-head"]'))) return ['섹션이 없음'];
            await click('[data-testid="dash-sec-purpose-head"]', 1000);
            return (await has('[data-testid="purpose-body"]')) ? [] : ['펼쳐지지 않음'];
          },
        },
        { id: '07-dogok-plan', note: '도곡개포한신 계획 보기 3D', url: `/?d=${DOGOK_DONG}&c=${dogok[0].toFixed(5)},${dogok[1].toFixed(5)}&z=16&v=3d&fv=plan`, act: async () => ((await waitMassing('dogok-gaepo-hanshin')).n > 0 ? [] : ['모형이 없음']) },
        {
          id: '08-parcel-live', note: '필지 카드(실시간 — 검사용 응답)', url: `${D}&z=17&sel=parcel:1168010600103160000`, before: () => (parcelFake.mode = 'ok'), after: () => (parcelFake.mode = 'off'),
          act: async () => ((await waitFor('[data-testid="parcel-card"][data-status="ok"]', 15_000)) ? [] : ['필지 카드가 안 나옴']),
        },
        {
          id: '09-parcel-stored', note: '필지 카드(실시간 실패 → 저장된 자료)', url: `${D}&z=17&sel=parcel:1168010600103160000`, before: () => (parcelFake.mode = 'fail'), after: () => (parcelFake.mode = 'off'),
          act: async () => ((await waitFor('[data-testid="parcel-stored-note"]', 15_000)) ? [] : ['저장된 자료 안내가 없음']),
        },
        {
          id: '10-layers', note: '레이어 패널(공식 참고)', url: `${D}&z=15`,
          act: async () => {
            if (!(await has('[data-testid="left-tab-layers"]')) && (await has('[data-testid="inspector-collapse"]'))) await click('[data-testid="inspector-collapse"]');
            // P63-2b 결정 B: 390은 이제 창 폭 그대로(지도 폭 < 760 → 하단 시트) — 시트의 '레이어' 탭
            if (await has('[data-testid="left-tab-layers"]')) await click('[data-testid="left-tab-layers"]');
            else await click('[data-testid="sheet-tab-layers"]');
            await waitFor('[data-testid="layer-group-reference"]', 4000);
            await evalJs(`document.querySelector('[data-testid="layer-group-reference"]')?.scrollIntoView({ block: 'center' }); true`);
            if ((await evalJs<string | null>(`document.querySelector('[data-testid="layer-group-reference"]')?.getAttribute('aria-expanded') ?? null`)) === 'false') await click('[data-testid="layer-group-reference"] button', 400);
            return (await has('[data-testid="layer-group-reference"]')) ? [] : ['공식 참고 묶음이 없음'];
          },
        },
        {
          id: '11-disclaimer', note: '면책 줄 "더 알아보기" 펼침(자료 기준일·어림값·세무)', url: `${D}&z=15`,
          act: async () => {
            const ok = await evalJs<boolean>(`(() => { const d = document.querySelector('[data-testid="disclaimer-more"]'); if (!d) return false; d.open = true; d.scrollIntoView({ block: 'end' }); return true; })()`);
            await sleep(400);
            const t = await evalJs<string>(`document.querySelector('[data-testid="disclaimer-more"]')?.textContent ?? ''`);
            return ok && t.includes('세무 조언이 아니에요') && t.includes('어림값') ? [] : ['면책 "더 알아보기"가 없거나 문장이 다름'];
          },
        },
        {
          id: '12-disclaimer-purpose', note: '첫 방문 목적 단계 — 카드 아래 "이 기기에만 저장"', url: '/', o: { prefs: { firstVisitDismissed: false }, empty: true },
          act: async () => {
            const ok = await waitFor('[data-testid="purpose-step-cards-storage"]');
            await sleep(1200); // 팝업이 다 나타난 뒤 찍는다
            return ok ? [] : ['목적 카드 아래 문장이 없음'];
          },
        },
        {
          id: '13-disclaimer-followup', note: '은마 카드 "더 알려 주기" — "이 기기에만 저장"', url: `/?sel=${encodeURIComponent(`cx:${EUNMA_ID}`)}`, o: { purpose: 'move_up' },
          act: async () => {
            if (!(await waitFor('[data-testid="dash-sec-purpose-head"]'))) return ['섹션이 없음'];
            await click('[data-testid="dash-sec-purpose-head"]', 1000);
            await click('[data-testid="followup-toggle"]', 600);
            await evalJs(`document.querySelector('[data-testid="followup-note"]')?.scrollIntoView({ block: 'center' }); true`);
            const t = await evalJs<string>(`document.querySelector('[data-testid="followup-note"]')?.textContent ?? ''`);
            return t.includes('이 기기(브라우저)에만') ? [] : ['"더 알려 주기" 안내가 없거나 문장이 다름'];
          },
        },
        { id: '14-noloc-card', note: '위치 없는 단지 카드(디아크리온강남)', url: `/?sel=${encodeURIComponent(`cx:${NOLOC_ID}`)}`, act: async () => ((await waitFor('[data-testid="card-no-location"]', 10_000)) ? [] : ['카드가 안 열림']) },
        {
          id: '15-basemap-fail', note: '배경 지도 실패(타일이 그림이 아님)', url: `${D}&z=15`, before: () => ((basemapFake.on = true), (basemapFake.tiles = 0)), after: () => (basemapFake.on = false),
          act: async () => {
            const shown = () => evalJs<boolean>(`document.body.innerText.includes('배경 지도를 잠시 불러오지 못했어요')`);
            // 자리표 키를 받기 전에 배경이 '회색'으로 정해지면 타일을 요청하지 않는다 — 안 뜨면 한 번 새로 고친다
            for (let attempt = 0; attempt < 2 && !(await shown()); attempt++) {
              if (attempt === 1) {
                await s('Page.reload', {});
                const t0 = Date.now();
                while ((await attr('data-map-ready')) !== '1' && Date.now() - t0 < 30_000) await sleep(300);
              }
              const t1 = Date.now();
              while (!(await shown()) && Date.now() - t1 < 12_000) await sleep(300);
            }
            if (await shown()) return [];
            // P63-2c: 안 뜨는 까닭을 보려고 세션 닫힘 표시·배경 소스·안내 자리를 함께 적는다
            const diag = await evalJs<string>(`(() => { const m = window.__propediaMap; const src = m ? Object.keys(m.getStyle()?.sources ?? {}).filter((k) => /base|vworld|wmts/i.test(k)).join('+') : '?';
              return '세션 닫힘 ' + (sessionStorage.getItem('propedia-basemap-notice-closed') ?? '없음') + ' · 배경 소스 ' + (src || '없음') + ' · 안내 요소 ' + document.querySelectorAll('[data-testid*="basemap-notice"]').length; })()`);
            return [`배경 실패 안내가 없음(타일 ${basemapFake.tiles}장 · ${diag})`];
          },
        },
      ];
      // P63-2d §3: REVIEW_P632_SCENE=15-basemap-fail(쉼표로 여럿)이면 그 장면만 — 간헐 실패를 여러 번 되풀이해 보려고(보고서는 그 장면만 적음)
      const onlyScenes = (process.env.REVIEW_P632_SCENE ?? '').split(',').map((x) => x.trim()).filter(Boolean);
      for (const sc of scenes.filter((x) => !onlyScenes.length || onlyScenes.includes(x.id)))
        for (const [w, h, gray] of [[1280, 800, false], [390, 844, false], [1280, 800, true]] as const)
          await step(`P63-2 기준 화면 ${sc.id} ${w}${gray ? ' 흑백' : ''}`, async () => {
            sc.before?.();
            try {
              await open(sc.url, w, h, sc.o);
              const problems = sc.act ? await sc.act() : [];
              await snapTo(`p63/${sc.id}-${w}${gray ? '-gray' : ''}.png`, `${sc.note} · ${w}${gray ? ' · 흑백' : ''}`, problems, gray);
            } finally {
              sc.after?.();
            }
          });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P63-2 계획 모형 동 바꾸기 · 면책 문구 자리 · 공개 전 기준 화면',
        '',
        '`npm run build:review && REVIEW_ONLY=p632 npm run review:screens`. 시나리오 1(기준), 실제 미래 사업 자료(검사 키). 필지 응답·배경 타일은 실행기가 바꿔 끼운다. 캡처 docs/screens/p63/(장면 목록 docs/review/RELEASE_SCREENS.md).',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note.replaceAll('|', '/')} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `캡처 ${rows.length}장 · 문제 ${bad.length}건 · 이 실행까지 CSP 위반(보고만) ${cspViolations.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'SCREEN_P63_2.md'), md, mode);
      tally.add('SCREEN_P63_2.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P63-2] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
    }

    // P63-2b 결정 B 모바일: 390·430·768 × 세로·가로에서 문서 가로 스크롤 0, 핵심 동작(조건·동 전환·단지·3D·레이어·계획 보기·면책)마다 다시 잼,
    // 보이는 누름 칸 44px 미만 목록(지도 위 덮개 안만). → docs/review/MOBILE_P63_2B.md · docs/screens/p63/mobile-*.png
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
      // DS9: `/pro` 지도 준비 표시(data-testid="map")도 다시 받는다
      const READY_ANY = '[data-testid="home-v2"], [data-testid="page-title"], [data-testid="map"][data-map-ready="1"], [data-testid="list-map"][data-map-ready="1"], [data-testid="list-map-none"], [data-testid="list-map-failed"], main h1';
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
            const stored = preset ? intakePersistedJson(preset, cartSet ? { checkCart: cartSet } : {}) : persistedJson('baseline');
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
    if (runs('a01') && DASHBOARD) {
      type Row = { path: string; width: number; problems: string[]; info: string; shot: string | null };
      const rows: Row[] = [];
      const ROUTES: { path: string; name: string; shot: boolean; ready: string }[] = [
        // `/`·`/list`는 새 디자인이 켜져 있으면(DS3·DS4) 새 화면 준비 표시로 — 화면 검사 빌드는 `?ui=v1`을 보지 않는다(개발 모드만).
        // 새 홈은 조건이 있는 재방문이면 `/list`로 보내므로(D389) 로고 주소 `/?home=1`로 연다
        { path: UI_V2_FLAGS['/'] === true ? '/?home=1' : '/', name: 'start-choice', shot: true, ready: '[data-testid="start-choice"], [data-testid="home-v2"]' },
        { path: '/start', name: 'start', shot: true, ready: '[data-testid="page-title"]' },
        { path: '/import', name: 'import', shot: false, ready: '[data-testid="page-title"]' },
        { path: '/profile', name: 'profile', shot: false, ready: '[data-testid="page-title"]' },
        { path: '/list', name: 'list', shot: true, ready: '[data-testid="page-title"], [data-testid="list-v2"], [data-testid="list-v2-empty"]' },
        // DS7: `/complex/:id`는 새 상세(`/list?c=&d=1`)로 넘어감 · 요청·보고서는 새 디자인 준비 표시로(데모 id는 남의 요청처럼 "볼 수 없는 요청" 또는 로그인 안내)
        // DS11 T0(D578, D577 되돌림): 이 절의 저장값(baseline)은 새 조건이 확인 전이라도 그 단지 상세(조건 없음 안내 한 줄)가 열린다
        { path: `/complex/${encodeURIComponent('kapt:A13583507')}`, name: 'complex', shot: false, ready: '[data-testid="v2d-nocond"], [data-testid="v2-detail"]' },
        { path: '/check/new', name: 'check-new', shot: false, ready: '[data-testid="page-title"], [data-testid="v2r-page"]' },
        { path: '/report', name: 'report-list', shot: false, ready: '[data-testid="page-title"]' },
        { path: '/report/demo', name: 'report', shot: false, ready: '[data-testid="page-title"], [data-testid="v2rep-page"]' },
        // DS6: `/watch`도 새 디자인(찜)이 켜지면 새 화면 준비 표시로
        { path: '/watch', name: 'watch', shot: false, ready: '[data-testid="page-title"], [data-testid="watch-v2"]' },
        { path: PRO_HOME, name: 'pro', shot: true, ready: '[data-testid="map"][data-map-ready="1"]' },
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
                ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))});` +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, firstVisitDismissed: true, fitLegendCollapsed: true }))}); return true; })()`,
            );
            await s('Page.navigate', { url: `${origin}${r.path}` });
            const t1 = Date.now();
            while (!(await has(r.ready)) && Date.now() - t1 < 30_000) await sleep(250);
            const ready = await has(r.ready);
            await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
            await sleep(r.path === PRO_HOME ? 1200 : 400);
            const m = await evalJs<{ iw: number; sw: number; out: string[]; tabs: number[]; current: string }>(MEASURE(mobile));
            const problems: string[] = [];
            if (!ready) problems.push(`준비 표시 없음(${r.ready})`);
            if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px(${m.out.join(', ') || '요소 못 찾음'})`);
            if (r.path !== PRO_HOME && m.tabs.some((t) => t < 44)) problems.push(`하단 탭 높이 44px 미만(${m.tabs.join('·')})`);
            let shot: string | null = null;
            if (r.shot) {
              shot = shotPathFor(ROOT, `a01/${r.name}-${w}.png`, capture);
              if (shot) {
                const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
                fs.mkdirSync(path.dirname(shot), { recursive: true });
                fs.writeFileSync(shot, Buffer.from(data, 'base64'));
              }
            }
            rows.push({ path: r.path, width: w, problems, info: `문서 폭 ${m.sw}/${m.iw}px${m.current ? ` · 지금 탭 ${m.current}` : ''}`, shot: shot ? path.relative(ROOT, shot).split(path.sep).join('/') : null });
          });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# A01 새 모바일 셸·빈 화면·`/pro` — 가로 넘침',
        '',
        '`npm run build:review && REVIEW_ONLY=a01 npm run review:screens`. 시나리오 1(기준) 저장값, 360·390은 `mobile: true` 흉내(기준 기기 폭), 1280은 데스크톱.',
        '가로 넘침 = 문서 폭(`scrollWidth`·`innerWidth` 중 큰 값) > 기기 폭. 새 셸은 하단 탭 높이 44px 이상도 본다. 캡처는 `/`·`/start`·`/list`·`/pro`만(docs/screens/a01/).',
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

    // A05 `/list` 리스트 화면: 프리셋 N1c~N4c(모든 칸 확인됨 — 앱 저장 함수로 만든 저장값) × 아파트·오피스텔 탭 × 기본·빠진 단지 보기 × 360·390·1280
    // + 빈 상태 + 담기 시트. 준비 표시(list-ready)·가로 넘침(360·390은 기기 폭)·하단 탭 44px·번호/점수 말·"도보" 말. → docs/review/LIST_A05.md · 대표 캡처 docs/screens/a05/
    if (runs('a05') && DASHBOARD) {
      type Row = { scene: string; width: number; problems: string[]; info: string; shot: string | null };
      const rows: Row[] = [];
      const WIDTHS: [number, number, boolean][] = [
        [360, 780, true],
        [390, 844, true],
        [1280, 900, false],
      ];
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      const SHOTS = new Set(['N2c-apt-list-390', 'N2c-apt-list-1280', 'N3c-officetel-list-390', 'N4c-apt-excluded-390', 'cart-sheet-390', 'empty-390']);
      type Scene = { name: string; preset: string | null; path: string; after?: 'cart' };
      const scenes: Scene[] = [{ name: 'empty', preset: null, path: '/list' }];
      for (const p of ['N1c', 'N2c', 'N3c', 'N4c'])
        for (const t of ['apt', 'officetel'])
          for (const v of ['list', 'excluded']) scenes.push({ name: `${p}-${t}-${v}`, preset: p, path: `/list?type=${t}${v === 'excluded' ? '&view=excluded' : ''}` });
      // 옛 담기 시트는 옛 리스트에만 있다 — `/list`가 새 디자인이면(DS4, 담기 알약 → /check/new) 이 장면은 ds4-list 절이 맡는다
      if (UI_V2_FLAGS['/list'] !== true) scenes.push({ name: 'cart-sheet', preset: 'N2c', path: '/list', after: 'cart' });
      const MEASURE = (mobile: boolean) => `(() => {
        const iw = ${mobile ? 'screen.width' : 'innerWidth'}, sw = Math.max(document.documentElement.scrollWidth, innerWidth);
        const out = [];
        for (const e of document.querySelectorAll('body *')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > iw + 1 || r.left < -1) out.push((e.getAttribute('data-testid') || e.tagName.toLowerCase()) + ' ' + Math.round(Math.max(r.right - iw, -r.left)) + 'px');
        }
        const tabs = [...document.querySelectorAll('[data-testid="home-tabs"] a')].map((a) => Math.round(a.getBoundingClientRect().height));
        const text = document.querySelector('[data-testid="home-main"]')?.innerText ?? '';
        return { iw, sw, out: out.slice(0, 3), tabs, cards: document.querySelectorAll('[data-testid="complex-card"]').length, excluded: document.querySelectorAll('[data-testid="excluded-row"]').length, bad: (text.match(/도보|걸어서|분 거리|점수|순위|\\d+위|추천|NaN|undefined/g) ?? []).slice(0, 3) };
      })()`;
      for (const [w, h, mobile] of WIDTHS)
        for (const sc of scenes) {
          if (sc.after === 'cart' && w !== 390) continue;
          await step(`A05 ${sc.name} ${w}`, async () => {
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
            await settleTab();
            const stored = sc.preset ? intakePersistedJson(sc.preset) : persistedJson('baseline');
            await evalJs(
              `(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(stored)});` +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1 }))}); return true; })()`,
            );
            await s('Page.navigate', { url: `${origin}${sc.path}` });
            const t1 = Date.now();
            while (!(await has('[data-testid="list-ready"]')) && Date.now() - t1 < 30_000) await sleep(250);
            const ready = await has('[data-testid="list-ready"]');
            await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
            if (sc.after === 'cart') {
              await evalJs(`(() => { const b = [...document.querySelectorAll('[data-testid="card-check"]')].slice(0, 3); for (const x of b) x.click(); return true; })()`);
              await sleep(300);
              await evalJs(`document.querySelector('[data-testid="cart-open"]')?.click(); true`);
            }
            await sleep(600);
            const m = await evalJs<{ iw: number; sw: number; out: string[]; tabs: number[]; cards: number; excluded: number; bad: string[] }>(MEASURE(mobile));
            const problems: string[] = [];
            if (!ready) problems.push('준비 표시 없음(list-ready)');
            if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px(${m.out.join(', ') || '요소 못 찾음'})`);
            if (m.tabs.some((t) => t < 44)) problems.push(`하단 탭 높이 44px 미만(${m.tabs.join('·')})`);
            if (m.bad.length) problems.push(`쓰면 안 되는 말·값(${m.bad.join(', ')})`);
            if (sc.after === 'cart' && !(await has('[role="dialog"][data-testid="cart-sheet"]'))) problems.push('담기 시트가 안 열림');
            const key = `${sc.name}-${w}`;
            let shot: string | null = null;
            if (SHOTS.has(key)) {
              shot = shotPathFor(ROOT, `a05/${key}.png`, capture);
              if (shot) {
                const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
                fs.mkdirSync(path.dirname(shot), { recursive: true });
                fs.writeFileSync(shot, Buffer.from(data, 'base64'));
              }
            }
            rows.push({ scene: sc.name, width: w, problems, info: `문서 폭 ${m.sw}/${m.iw}px · 카드 ${m.cards} · 빠진 줄 ${m.excluded}`, shot: shot ? path.relative(ROOT, shot).split(path.sep).join('/') : null });
          });
        }
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# A05 `/list` 리스트 화면 — 프리셋 장면',
        '',
        '`npm run build:review && REVIEW_ONLY=a05 npm run review:screens`(전체 검사에 포함). 프리셋 N1c~N4c는 모든 칸 확인됨 판(scripts/review/intakePreset — 앱 store 저장 함수로 만든 값), 빈 상태는 프로필 없음.',
        '360·390은 `mobile: true` 흉내(기준 기기 폭), 1280은 데스크톱. 검사: 준비 표시·가로 넘침·하단 탭 44px·쓰면 안 되는 말(도보·걸어서·점수·순위·추천·NaN·undefined).',
        '',
        '| 장면 | 폭 | 결과 | 잰 값 | 캡처 |',
        '|---|---|---|---|---|',
        ...rows.map((r) => `| ${r.scene} | ${r.width} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} | ${r.info} | ${r.shot ?? ''} |`),
        '',
        `장면 ${rows.length}개 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'LIST_A05.md'), md, mode);
      tally.add('LIST_A05.md', rows.length, bad.length);
      for (const r of rows) console.log(`[A05] ${r.scene} ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }

    // A07 `/complex` 단지 상세: 표본 4곳(COMPLEX_SAMPLE_ROUTES) × 프리셋 N1c~N4c × (맨 위·가격·살 수 있나·지도 섹션) × 360·390·1280 + 조건 0개.
    // 준비 표시(complex-page·그 섹션)·가로 넘침·하단 탭 44px·쓰면 안 되는 말(도보·걸어서·년 차·점수·순위·추천·NaN·undefined·대표자) + 요약이 보일 때까지 시간(기록만).
    // → docs/review/COMPLEX_A07.md · 대표 캡처 docs/screens/a07/
    // DS7(D435): 새 리스트가 켜져 있으면 옛 상세 주소는 새 상세(`/list?c=<url_id>&d=1`, replace)로 넘어간다 — 화면 검사 빌드는 `?ui=v1`을 보지 않아
    // 옛 상세를 그릴 수 없으므로 표본 4곳 × 360·390·1280의 넘김만 본다(주소·새 상세 준비·가로 넘침). 옛 상세 장면은 새 리스트가 꺼졌을 때만.
    if (runs('a07') && DASHBOARD && UI_V2_FLAGS['/list'] === true) {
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
            // DS14-A·B: 상세는 단지 사이드바 안 — 최근 3개월 거래가 없는 단지는 공시가격 탭이 먼저(D631)라 사이드바도 준비 표시
            const ready = '[data-testid="v2-detail"], [data-testid="v2-detail-missing"], [data-testid="v2-sidebar"]';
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
        '옛 상세 화면 장면(프리셋 × 섹션)은 새 리스트(ui.v2 `/list`)가 꺼졌을 때만 돈다(옛 코드는 DS8에서 정리).',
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
    if (runs('a07') && DASHBOARD && UI_V2_FLAGS['/list'] !== true) {
      type Row = { scene: string; width: number; problems: string[]; info: string; shot: string | null; ms: number };
      const rows: Row[] = [];
      const WIDTHS: [number, number, boolean][] = [
        [360, 780, true],
        [390, 844, true],
        [1280, 900, false],
      ];
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      const SECTIONS = ['top', 'price', 'afford', 'location'] as const;
      const nameOf = (r: string) => r.replace('/complex/', '');
      // 대표 캡처(지시 I-4): 은마 N2c(빠짐) 390·1280 · 강남자곡 N2c 가격·살 수 있나 390·1280 · 가격 없는 단지 N1c 390 · 오피스텔 N3c 390 · 지도 390 · 조건 0개 390
      const SHOTS = new Set([
        'N2c-kapt-A13583507-top-390',
        'N2c-kapt-A13583507-top-1280',
        'N2c-kapt-A10027985-price-390',
        'N2c-kapt-A10027985-price-1280',
        'N2c-kapt-A10027985-afford-390',
        'N2c-kapt-A10027985-afford-1280',
        'N1c-aptseq-11680-4795-top-390',
        'N3c-OF-1168010100-69ae6031-top-390',
        'N2c-kapt-A13583507-location-390',
        'none-kapt-A13583507-top-390',
      ]);
      type Scene = { name: string; preset: string | null; route: string; sec: (typeof SECTIONS)[number] };
      const scenes: Scene[] = [];
      for (const p of ['N1c', 'N2c', 'N3c', 'N4c'])
        for (const r of COMPLEX_SAMPLE_ROUTES) for (const sec of SECTIONS) scenes.push({ name: `${p}-${nameOf(r)}-${sec}`, preset: p, route: r, sec });
      scenes.push({ name: `none-${nameOf(COMPLEX_SAMPLE_ROUTES[0])}-top`, preset: null, route: COMPLEX_SAMPLE_ROUTES[0], sec: 'top' });
      const MEASURE = (mobile: boolean) => `(() => {
        const iw = ${mobile ? 'screen.width' : 'innerWidth'}, sw = Math.max(document.documentElement.scrollWidth, innerWidth);
        const out = [];
        for (const e of document.querySelectorAll('body *')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > iw + 1 || r.left < -1) out.push((e.getAttribute('data-testid') || e.tagName.toLowerCase()) + ' ' + Math.round(Math.max(r.right - iw, -r.left)) + 'px');
        }
        const tabs = [...document.querySelectorAll('[data-testid="home-tabs"] a')].map((a) => Math.round(a.getBoundingClientRect().height));
        const main = document.querySelector('[data-testid="complex-page"]');
        const c = main ? main.cloneNode(true) : null;
        if (c) for (const n of c.querySelectorAll('[data-role="name"]')) n.remove();
        // 글 조각을 띄어 이어 붙인다(textContent는 "…11-16" + 다음 제목 "위치"를 "16위치"로 붙여 '16위'로 잘못 잡았다)
        const parts = [];
        if (c) { const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); while (tw.nextNode()) parts.push(tw.currentNode.nodeValue); }
        const text = parts.join(' ');
        return { iw, sw, out: out.slice(0, 3), tabs, map: !!document.querySelector('[data-testid="mini-map"] canvas'), bad: (text.match(/도보|걸어서|년 차|분 거리|점수|순위|\\d+위|추천|NaN|undefined|대표 /g) ?? []).slice(0, 3) };
      })()`;
      for (const [w, h, mobile] of WIDTHS)
        for (const sc of scenes) {
          if (sc.preset === null && w !== 390) continue;
          await step(`A07 ${sc.name} ${w}`, async () => {
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
            await settleTab();
            const stored = sc.preset ? intakePersistedJson(sc.preset) : persistedJson('baseline');
            await evalJs(
              `(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(stored)});` +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1 }))}); return true; })()`,
            );
            const q = sc.sec === 'top' ? '' : `?section=${sc.sec}`;
            const t0 = Date.now();
            await s('Page.navigate', { url: `${origin}${sc.route}${q}` });
            while (!(await has('[data-testid="complex-sec-summary"]')) && Date.now() - t0 < 30_000) await sleep(100);
            const ms = Date.now() - t0;
            const secSel = sc.sec === 'top' ? '[data-testid="complex-sec-summary"]' : `[data-testid="complex-sec-${sc.sec}"]`;
            while (!(await has(secSel)) && Date.now() - t0 < 30_000) await sleep(250);
            const ready = await has(secSel);
            await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
            if (sc.sec !== 'top') await evalJs(`document.querySelector(${JSON.stringify(secSel)})?.scrollIntoView({ block: 'start' }); true`);
            if (sc.sec === 'location') {
              const t2 = Date.now();
              while (!(await has('[data-testid="mini-map"] canvas')) && Date.now() - t2 < 15_000) await sleep(250);
            }
            await sleep(600);
            const m = await evalJs<{ iw: number; sw: number; out: string[]; tabs: number[]; map: boolean; bad: string[] }>(MEASURE(mobile));
            const problems: string[] = [];
            if (!ready) problems.push(`준비 표시 없음(${secSel})`);
            if (m.sw > m.iw + 1) problems.push(`가로 넘침 ${m.sw - m.iw}px(${m.out.join(', ') || '요소 못 찾음'})`);
            if (m.tabs.some((t) => t < 44)) problems.push(`하단 탭 높이 44px 미만(${m.tabs.join('·')})`);
            if (m.bad.length) problems.push(`쓰면 안 되는 말·값(${m.bad.join(', ')})`);
            if (sc.sec === 'location' && sc.route.includes('kapt-A13583507') && !m.map) problems.push('미니 지도가 안 그려짐');
            const key = `${sc.name}-${w}`;
            let shot: string | null = null;
            if (SHOTS.has(key)) {
              shot = shotPathFor(ROOT, `a07/${key}.png`, capture);
              if (shot) {
                const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
                fs.mkdirSync(path.dirname(shot), { recursive: true });
                fs.writeFileSync(shot, Buffer.from(data, 'base64'));
              }
            }
            rows.push({ scene: sc.name, width: w, problems, ms, info: `문서 폭 ${m.sw}/${m.iw}px${sc.sec === 'location' ? ` · 지도 ${m.map ? '그려짐' : '없음'}` : ''}`, shot: shot ? path.relative(ROOT, shot).split(path.sep).join('/') : null });
          });
        }
      const bad = rows.filter((r) => r.problems.length);
      const perf = COMPLEX_SAMPLE_ROUTES.map((r) => {
        const xs = rows.filter((x) => x.scene.startsWith('N2c-') && x.scene.includes(nameOf(r)) && x.scene.endsWith('-top')).map((x) => x.ms);
        return `| ${nameOf(r)} | ${xs.join(' · ')} |`;
      });
      const md = [
        '# A07 `/complex` 단지 상세 — 표본 4곳 × 프리셋 장면',
        '',
        '`npm run build:review && REVIEW_ONLY=a07 npm run review:screens`(전체 검사에 포함). 표본 = scripts/review/quickRoutes COMPLEX_SAMPLE_ROUTES, 프리셋 N1c~N4c(모든 칸 확인됨 판) + 조건 0개(390).',
        '섹션 = 맨 위·가격(`?section=price`)·살 수 있나·지도(위치 섹션 — 은마는 지도 그림까지). 검사: 준비 표시·가로 넘침·하단 탭 44px·쓰면 안 되는 말(이름 제외).',
        '',
        '| 장면 | 폭 | 결과 | 잰 값 | 캡처 |',
        '|---|---|---|---|---|',
        ...rows.map((r) => `| ${r.scene} | ${r.width} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} | ${r.info} | ${r.shot ?? ''} |`),
        '',
        `장면 ${rows.length}개 · 문제 ${bad.length}건.`,
        '',
        '## 성능(기록만) — N2c, 주소를 연 뒤 요약 섹션이 보일 때까지 ms(360 · 390 · 1280)',
        '',
        '| 표본 | ms |',
        '|---|---|',
        ...perf,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'COMPLEX_A07.md'), md, mode);
      tally.add('COMPLEX_A07.md', rows.length, bad.length);
      for (const r of rows) console.log(`[A07] ${r.scene} ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info} · ${r.ms}ms`);
    }

    // A13-1 로그인이 필요한 화면 — 검사 전용 가짜 세션(localStorage propedia-review-session, src/features/auth/devSession.ts). 준비 표시는 화면마다 고유한 data-ready 값.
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
              // DS12-A(D588) 시작 팝업이 로그인 화면 검사를 가리지 않게 "이 탭에서 닫음"
              `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-start-popup-closed', '1'); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1 }))});` +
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

    if (runs('p632b') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[]; info: string };
      const rows: Row[] = [];
      const DAECHI = '1168010600';
      const EUNMA_ID = 'kapt:A13583507';
      const VIEWS: [number, number][] = [
        [390, 844],
        [844, 390],
        [430, 932],
        [932, 430],
        [768, 1024],
        [1024, 768],
      ];
      const has = (sel: string) => evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      const waitFor = async (sel: string, ms = 12_000) => {
        const t1 = Date.now();
        while (!(await has(sel)) && Date.now() - t1 < ms) await sleep(200);
        return has(sel);
      };
      const click = async (sel: string, wait = 700) => {
        const ok = await evalJs<boolean>(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e) { e.click(); } return !!e; })()`);
        await sleep(wait);
        return ok;
      };
      const open = async (url: string, w: number, h: number) => {
        await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
        await settleTab();
        const st = persistedJson('baseline');
        const p = { fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, fitLegendCollapsed: true };
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(P37_REAL_KEY)}, '1');` +
            ` localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(st)});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(p))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}${url}${url.includes('?') ? '&' : '?'}debug=1` });
        const t1 = Date.now();
        while ((await evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('data-map-ready') ?? ''`)) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(1200);
      };
      /** 문서 가로 넘침 + 창 오른쪽·왼쪽 밖으로 나간 보이는 요소(큰 순 3개) + 44px 미만 누름 칸(보이는 것만, 이름 5개) */
      // mobile: true 흉내에서는 내용이 기기보다 넓으면 창(innerWidth)이 내용 폭으로 넓어지고 화면은 축소돼 보인다 — 기준은 기기 폭(screen.width)
      const MEASURE = `(() => {
        const iw = screen.width, sw = Math.max(document.documentElement.scrollWidth, innerWidth);
        const out = [];
        for (const e of document.querySelectorAll('body *')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(e);
          if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          let clipped = false;
          for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
            const ps = getComputedStyle(p);
            if (ps.overflowX !== 'visible' && ps.overflowX !== '') { const pr = p.getBoundingClientRect(); if (pr.right <= iw + 1 && pr.left >= -1) { clipped = true; break; } }
          }
          if (clipped) continue;
          if (r.right > iw + 1 || r.left < -1) out.push({ id: (e.getAttribute('data-testid') || e.tagName.toLowerCase()), over: Math.round(Math.max(r.right - iw, -r.left)) });
        }
        out.sort((a, b) => b.over - a.over);
        const small = [];
        for (const e of document.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="radio"], [role="switch"], input, select, summary')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || r.right < 0 || r.left > iw || r.bottom < 0 || r.top > innerHeight) continue;
          if (getComputedStyle(e).visibility === 'hidden') continue;
          if (r.width < 44 || r.height < 44) small.push((e.getAttribute('data-testid') || e.getAttribute('aria-label') || (e.textContent || '').trim().slice(0, 12) || e.tagName.toLowerCase()) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
        }
        return { iw, sw, out: out.slice(0, 3), small };
      })()`;
      type M = { iw: number; sw: number; out: { id: string; over: number }[]; small: string[] };
      const snapM = async (file: string, note: string, extra: string[] = []) => {
        await sleep(300);
        const m = await evalJs<M>(MEASURE);
        await evalJs(`(() => { const e = document.scrollingElement; if (e) e.scrollLeft = 0; return true; })()`);
        // 저장소에는 390×844 전 장면 + 다른 폭은 첫 화면만 남긴다(42장 6.3MB → 12장). 나머지 장면은 재기만 한다.
        const keep = file.includes('-390x844-') || file.endsWith('-01-first.png');
        const out = keep ? shotPathFor(ROOT, file, capture) : null;
        if (out) {
          const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data, 'base64'));
        }
        const problems = [...extra];
        if (m.sw > m.iw + 1) problems.push(`가로 스크롤 ${m.sw - m.iw}px(${m.out.map((o) => `${o.id} ${o.over}px`).join(', ') || '요소 못 찾음'})`);
        rows.push({ file, note, problems, info: `문서 폭 ${m.sw}/${m.iw}px · 44px 미만 누름 칸 ${m.small.length}개${m.small.length ? `(${m.small.slice(0, 5).join(', ')}${m.small.length > 5 ? ' …' : ''})` : ''}` });
      };
      for (const [w, h] of VIEWS)
        await step(`P63-2b 모바일 ${w}×${h}`, async () => {
          const tag = `${w}x${h}`;
          await open(PRO_HOME,w, h);
          await snapM(`p63/mobile-${tag}-01-first.png`, `${tag} 첫 화면(구 전체)`);
          // 조건 고르기: 상단 바 내 조건 → 패널
          const cond = await click('[data-testid="my-conditions"]', 900);
          await snapM(`p63/mobile-${tag}-02-conditions.png`, `${tag} 내 조건 패널`, cond && (await waitFor('[data-testid="condition-panel"]', 4000)) ? [] : ['내 조건 패널을 열지 못함']);
          await evalJs(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
          await sleep(600);
          // 동 전환 + 단지 누름(focusComplex 길)
          await open(`/?d=${DAECHI}&sel=${encodeURIComponent(`cx:${EUNMA_ID}`)}`, w, h);
          const card = await waitFor('[data-testid="app-card-body"]', 8000);
          await snapM(`p63/mobile-${tag}-03-eunma.png`, `${tag} 대치동 · 은마 카드`, card ? [] : ['단지 카드를 찾지 못함']);
          // 3D
          const t3 = await click('[data-testid="view-3d"]', 2500);
          await snapM(`p63/mobile-${tag}-04-3d.png`, `${tag} 3D`, t3 ? [] : ['3D 버튼을 찾지 못함']);
          // 계획 보기
          const fv = await click('[data-testid="future-view-plan"]', 2000);
          await snapM(`p63/mobile-${tag}-05-plan.png`, `${tag} 계획대로 지어지면`, fv ? [] : ['계획 보기 버튼을 찾지 못함']);
          // 레이어 켬
          await open(`/?d=${DAECHI}`, w, h);
          const lt = (await click('[data-testid="sheet-tab-layers"]', 900)) || (await click('[data-testid="left-tab-layers"]', 900));
          await snapM(`p63/mobile-${tag}-06-layers.png`, `${tag} 레이어 탭`, lt ? [] : ['레이어 탭을 찾지 못함']);
          // 면책 펼침
          const dc = await click('[data-testid="disclaimer-more"] summary', 700);
          const dcOpen = await evalJs<boolean>(`!!document.querySelector('[data-testid="disclaimer-more"]')?.open`);
          await snapM(`p63/mobile-${tag}-07-disclaimer.png`, `${tag} 면책 더 알아보기`, dc && dcOpen ? [] : ['면책 더 알아보기를 펼치지 못함']);
        });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P63-2b 모바일(결정 B) — 가로 스크롤·핵심 동작',
        '',
        '`npm run build:review && REVIEW_ONLY=p632b npm run review:screens`. 시나리오 1(기준), 실제 미래 사업 자료(검사 키), `mobile: true` 흉내. 캡처 docs/screens/p63/mobile-*.png.',
        '가로 스크롤 = 문서 폭(`scrollWidth`·`innerWidth` 중 큰 값) > 기기 폭(`screen.width`) — `mobile: true`에서는 내용이 넓으면 창이 넓어지고 화면이 축소돼 보여서. 44px 미만 누름 칸은 정보(보이는 것만 셈, 바꾸지 않은 카드 안 칸·지도 위 배지 포함).',
        '캡처 파일은 390×844 전 장면과 다른 폭의 첫 화면만 남긴다(나머지 장면은 재기만).',
        '',
        '| 캡처 | 장면 | 결과 | 잰 값 |',
        '|---|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ').replaceAll('|', '/')}` : '통과'} | ${r.info.replaceAll('|', '/')} |`),
        '',
        `장면 ${rows.length}개 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'MOBILE_P63_2B.md'), md, mode);
      tally.add('MOBILE_P63_2B.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P63-2b] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }

    // P62 가까운 역 한 줄(은마 카드, 글자 예산) · 위치 없는 두 단지를 검색에서 골라 카드만 열기(D238) · 끌기 시간 줌 13·15. → docs/review/TRANSIT_P62.md · docs/screens/p62/
    if (runs('p62') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[] };
      const rows: Row[] = [];
      const DAECHI = '1168010600';
      const C: [number, number] = [127.063, 37.4985];
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const waitFor = async (sel: string, ms = 15_000) => {
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`)) && Date.now() - t1 < ms) await sleep(250);
        return evalJs<boolean>(`!!document.querySelector(${JSON.stringify(sel)})`);
      };
      /** withOfficetel: 매물 유형에 오피스텔도(오피스텔 카드는 오피스텔을 볼 때만 지도에 올라온다) */
      const stateFor = (withOfficetel: boolean) => {
        const st = JSON.parse(persistedJson('baseline')) as { state: Record<string, unknown>; version: number };
        if (!withOfficetel) return JSON.stringify(st);
        return JSON.stringify({ ...st, state: { ...st.state, listing: { ...((st.state.listing as Record<string, unknown> | undefined) ?? {}), assetTypes: ['apartment', 'officetel'] }, conditionProfile: null } });
      };
      const open = async (url: string, withOfficetel = false) => {
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        const prefs = { fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true, fitLegendCollapsed: true };
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(stateFor(withOfficetel))});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(prefs))}); return true; })()`,
        );
        await s('Page.navigate', { url: `${origin}${url}&debug=1` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        await sleep(1500);
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        await sleep(300);
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, `p62/${file}`, capture);
        if (out) {
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data, 'base64'));
        }
        rows.push({ file: `p62/${file}`, note, problems: [...(r.overflow ? ['가로 넘침'] : []), ...problems] });
      };
      /** Ctrl K → 이름 → (동 이름이 든) 결과 → "지도에서 보기" */
      const searchOpen = async (q: string, pick: RegExp) => {
        await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); true`);
        const input = await waitFor('input[role="combobox"]', 8000);
        await evalJs(`(() => { const i = document.querySelector('input[role="combobox"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ${JSON.stringify(q)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
        await waitFor('[role="option"]', 8000);
        const picked = await evalJs<boolean>(`(() => { const re = new RegExp(${JSON.stringify(pick.source)}); const o = [...document.querySelectorAll('[role="option"]')].find((e) => re.test(e.textContent || '')); o?.click(); return !!o; })()`);
        const link = await waitFor('[data-testid="summary-map"] [data-testid="map-link"]', 8000);
        await evalJs(`document.querySelector('[data-testid="summary-map"] [data-testid="map-link"]')?.click(); true`);
        await sleep(2000);
        return { input, picked, link };
      };
      const cardChars = () =>
        evalJs<number>(`(() => { const a = document.querySelector('[data-text-budget="inspector-complex"], [data-text-budget="interest-flow"]'); if (!a) return -1; let n = 0; const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
          for (let t = w.nextNode(); t; t = w.nextNode()) { const p = t.parentElement; if (!p || p.closest('[data-role="name"],.sr-only,[hidden],[aria-hidden="true"]')) continue; const cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden') continue; n += (t.textContent || '').replace(/\\s+/g, '').length; } return n; })()`);
      await step('P62 은마 카드 가까운 역 한 줄', async () => {
        await open(`/?d=${DAECHI}&c=${C[0]},${C[1]}&z=15`);
        const r = await searchOpen('은마', /^은마.*아파트|은마아파트/);
        await waitFor('[data-testid="transit-line"][data-transit="ok"]', 10_000);
        const line = await evalJs<string>(`document.querySelector('[data-testid="dash-sec-transit-summary"]')?.textContent ?? ''`);
        const n = await cardChars();
        await snap('p62-eunma-transit-1280.png', `은마 카드 가까운 역: "${line}" · 접힌 카드 ${n}자(이름 제외)`, [
          ...(r.picked && r.link ? [] : ['검색 결과·지도에서 보기를 찾지 못함']),
          ...(/^대치역 · (직선 362m · 걸어서 약 5분\(직선 기준\)|약 5분\(직선\))$/.test(line) ? [] : [`한 줄이 다름: "${line}"`]),
          ...(n >= 0 && n <= 200 ? [] : [`카드 글자 ${n}자 > 200`]),
        ]);
        await evalJs(`document.querySelector('[data-testid="dash-sec-transit-head"]')?.click(); true`);
        await sleep(500);
        const items = await evalJs<number>(`document.querySelectorAll('[data-testid="transit-station"]').length`);
        const note = await evalJs<string>(`document.querySelector('[data-testid="transit-note"]')?.textContent ?? ''`);
        await snap('p62-eunma-transit-open-1280.png', `펼침: 역 ${items}곳 · "${note}"`, [
          ...(items === 2 ? [] : [`역 ${items}곳(2곳이어야 함)`]),
          ...(note === '직선 거리로 어림한 시간이에요. 실제 걷는 길은 더 멀 수 있어요.' ? [] : ['고정 설명이 다름']),
        ]);
      });
      for (const [label, q, pick, file, off] of [
        ['디아크리온강남', '디아크리온', /디아크리온강남/, 'p62-noloc-diakrion-1280.png', false],
        ['강남블루지움(율현동, 매물 유형 아파트·오피스텔)', '강남블루지움', /블루지움.*율현|율현.*블루지움/, 'p62-noloc-bluezium-1280.png', true],
      ] as const)
        await step(`P62 위치 없는 단지 카드: ${label}`, async () => {
          await open(`/?d=${DAECHI}&c=${C[0]},${C[1]}&z=14`, off);
          const before = await evalJs<string>(`(() => { const m = window.__propediaMap; return m ? m.getCenter().toArray().map((v) => v.toFixed(5)).join(',') : ''; })()`);
          const r = await searchOpen(q, pick);
          const card = await waitFor('[data-testid="card-no-location"]', 10_000);
          const after = await evalJs<string>(`(() => { const m = window.__propediaMap; return m ? m.getCenter().toArray().map((v) => v.toFixed(5)).join(',') : ''; })()`);
          const tl = await evalJs<string>(`document.querySelector('[data-testid="transit-line"]')?.textContent ?? ''`);
          await snap(file, `검색 → 지도에서 보기 → 카드만 열림: ${card ? '"지도 위치를 아직 확인하지 못했어요"' : '안 열림'} · 가까운 역 "${tl}" · 지도 이동 ${before === after ? '없음' : '있음'}`, [
            ...(r.picked && r.link ? [] : ['검색 결과·지도에서 보기를 찾지 못함']),
            ...(card ? [] : ['카드가 열리지 않음(P59 문제 그대로)']),
            ...(tl === '가까운 역: 위치 확인 전' ? [] : [`가까운 역 줄이 다름: "${tl}"`]),
            ...(before === after ? [] : ['지도가 움직임']),
          ]);
        });
      const perf: { zoom: number; runs: number[]; medianMs: number }[] = [];
      await step('P62 끌기 시간 은마 줌 13·15(2D, 지금 보기)', async () => {
        await open(`/?d=${DAECHI}&c=${C[0]},${C[1]}&z=15`);
        const start = await evalJs<{ x: number; y: number }>(`(() => { const r = document.querySelector('[data-testid="map"]').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.8 }; })()`);
        for (const zoom of [13, 15]) {
          const ms: number[] = [];
          for (let i = 0; i < 3; i++) {
            await evalJs(`(() => { const m = window.__propediaMap; m.jumpTo({ center: ${JSON.stringify(C)}, zoom: ${zoom} }); return true; })()`);
            await sleep(900);
            await evalJs(`(() => { window.__p62 = { t: [], on: true }; const tick = (ts) => { if (!window.__p62.on) return; window.__p62.t.push(ts); requestAnimationFrame(tick); }; requestAnimationFrame(tick); return true; })()`);
            await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.x, y: start.y, button: 'left', buttons: 1, clickCount: 1 });
            const t0 = Date.now();
            for (let k = 1; k <= 24; k++) {
              await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + (400 * k) / 24, y: start.y, button: 'left', buttons: 1 });
              const wait = t0 + (800 * k) / 24 - Date.now();
              if (wait > 0) await sleep(wait);
            }
            await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start.x + 400, y: start.y, button: 'left', buttons: 0, clickCount: 1 });
            const t = await evalJs<number[]>(`(() => { window.__p62.on = false; return window.__p62.t; })()`);
            const d = t.slice(1).map((v, j) => v - t[j]!);
            ms.push(d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 100) / 100 : 0);
          }
          perf.push({ zoom, runs: ms, medianMs: [...ms].sort((a, b) => a - b)[1]! });
        }
      });
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P62 가까운 역·위치 없는 단지 카드',
        '',
        '`npm run build:review && REVIEW_ONLY=p62 npm run review:screens`. 시나리오 1, 1280×800, 대치동. 캡처 docs/screens/p62/. 화면 검사 빌드에는 배경 지도 키가 없어 바탕은 회색이다.',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `캡처 ${rows.length}장 · 문제 ${bad.length}건.`,
        '',
        '## 끌기 시간(은마, 2D, 프레임 간격 평균 ms — 참고 P61-1 3D 줌 15 16.68ms)',
        '',
        '| 줌 | 3번 · 가운데 |',
        '|---|---|',
        ...perf.map((p) => `| ${p.zoom} | ${p.runs.join(' · ')} → ${p.medianMs} |`),
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'TRANSIT_P62.md'), md, mode);
      tally.add('TRANSIT_P62.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P62] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
    }

    // P59F D224 배경 타일이 그림이 아닐 때(브이월드 점검 — 200 text/html): 안내 한 줄이 한 번만, 지도·동 배지·단지 카드는 그대로. → docs/review/BASEMAP_P59F.md
    if (runs('p59f') && DASHBOARD) {
      type Row = { file: string; note: string; problems: string[] };
      const rows: Row[] = [];
      const NOTICE = '배경 지도를 잠시 불러오지 못했어요. 단지 정보는 그대로 볼 수 있어요.';
      const NO_KEY = '지도 열쇠가 설정되지 않았어요';
      const attr = (name: string) => evalJs<string>(`document.querySelector('[data-testid="map"]')?.getAttribute('${name}') ?? ''`);
      const count = (t: string) => evalJs<number>(`document.body.innerText.split(${JSON.stringify(t)}).length - 1`);
      const open = async (w: number, h: number, mobile: boolean, url: string) => {
        await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
        await settleTab();
        const prefs = { fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true };
        await evalJs(
          `(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('propedia-budget-popup-closed', '1'); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))});` +
            ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify(prefs))}); return true; })()`,
        );
        basemapFake.tiles = 0;
        await s('Page.navigate', { url: `${origin}${url}` });
        const t1 = Date.now();
        while ((await attr('data-map-ready')) !== '1' && Date.now() - t1 < 30_000) await sleep(300);
        await evalJs(`document.querySelector('[data-testid="recovery-notice"] button')?.click(); true`);
        // 안내는 연속 실패 5번 뒤 — 타일이 다 실패할 시간을 준다
        const t2 = Date.now();
        while ((await count(NOTICE)) === 0 && Date.now() - t2 < 10_000) await sleep(300);
        await sleep(1500);
      };
      const snap = async (file: string, note: string, problems: string[]) => {
        const r = await evalJs<LayoutCheck>(LAYOUT_PROBE);
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        const out = shotPathFor(ROOT, `p59f/${file}`, capture);
        if (out) {
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data, 'base64'));
        }
        rows.push({ file: `p59f/${file}`, note, problems: [...(r.overflow ? ['가로 넘침'] : []), ...problems] });
      };
      basemapFake.on = true;
      try {
        for (const [w, h, mobile] of [
          [1280, 800, false],
          [390, 844, true],
        ] as const)
          await step(`P59F 배경 타일 HTML ${w}`, async () => {
            await open(w, h, mobile, PRO_HOME);
            const n = await count(NOTICE);
            const nk = await count(NO_KEY);
            const badges = Number(await attr('data-dong-badges')) || 0;
            await snap(`p59f-basemap-html-${w}.png`, `구 전체 · 배경 타일 ${basemapFake.tiles}장 모두 200 text/html: 안내 ${n}번 · 동 배지 ${badges}`, [
              ...(basemapFake.tiles > 0 ? [] : ['배경 타일 요청이 없음(가짜 키가 적용되지 않음)']),
              ...(n === 1 ? [] : [`안내가 ${n}번`]),
              ...(nk === 0 ? [] : ['키 없음 안내가 보임']),
              ...(badges > 0 ? [] : ['동 배지가 없음']),
            ]);
          });
        await step('P59F 배경 타일 HTML 단지 카드', async () => {
          await open(1280, 800, false, `/?d=1168010600&sel=${encodeURIComponent('cx:kapt:A13583507')}`);
          const t1 = Date.now();
          while (!(await evalJs<boolean>(`!!document.querySelector('[data-testid="app-card-body"]')`)) && Date.now() - t1 < 15_000) await sleep(300);
          const card = await evalJs<boolean>(`!!document.querySelector('[data-testid="app-card-body"]')`);
          const n = await count(NOTICE);
          await snap('p59f-basemap-html-card-1280.png', `대치동 · 은마 카드 · 안내 ${n}번`, [...(card ? [] : ['단지 카드가 안 열림']), ...(n === 1 ? [] : [`안내가 ${n}번`])]);
        });
      } finally {
        basemapFake.on = false;
      }
      const bad = rows.filter((r) => r.problems.length);
      const md = [
        '# P59F 배경 타일 실패 화면(D224)',
        '',
        '`npm run build:review && REVIEW_ONLY=p59f npm run review:screens`. 실행기가 `/api/map-config`에 검사용 자리표 키를 주고, 브이월드 배경 타일 요청은 보내지 않고 200 text/html로 답한다(2026-11-27 브이월드 점검 때 받은 응답과 같은 모양). 캡처 docs/screens/p59f/.',
        '',
        '| 캡처 | 장면 | 결과 |',
        '|---|---|---|',
        ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.problems.length ? `실패: ${r.problems.join(', ')}` : '통과'} |`),
        '',
        `캡처 ${rows.length}장 · 문제 ${bad.length}건.`,
        '',
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', 'BASEMAP_P59F.md'), md, mode);
      tally.add('BASEMAP_P59F.md', rows.length, bad.length);
      for (const r of rows) console.log(`[P59F] ${r.file} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'}`);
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
      type Row = { scene: string; width: number | string; problems: string[]; info: string; firstChars?: number };
      const rows: Row[] = [];
      const { BROWSER_ANNOTATE_JS, checkCopy } = await import('../../src/copy/check');
      const { JSDOM } = await import('jsdom');
      const secWidths: readonly number[] = 'widths' in sec && sec.widths ? sec.widths : DS3_WIDTHS;
      // DS15: 폭 × 높이 묶음이 있으면 그것으로(높이도 바꿔 봄), 없으면 폭만(높이는 874·900)
      const secSizes: readonly (readonly [number, number | null])[] = 'sizes' in sec && sec.sizes ? sec.sizes : secWidths.map((x) => [x, null] as const);
      const secTouch = 'touch' in sec ? sec.touch : undefined;
      const masterForScenes = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as Parameters<typeof cartItemsFor>[1];
      for (const sc of sec.scenes)
        for (const [w, hSize] of secSizes)
          await step(`DS3 ${sc.name} ${hSize ? `${w}x${hSize}` : w}`, async () => {
            const mobile = w < 900;
            const sizeTag = hSize ? `${w}x${hSize}` : String(w);
            await s('Emulation.setDeviceMetricsOverride', { width: w, height: hSize ?? (mobile ? 874 : 900), deviceScaleFactor: 1, mobile });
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
                // DS12-A(D588) 시작 팝업: 띄우는 장면만 로그인(가짜 테스터)·지난 방문 날짜, 그 밖은 "이 탭에서 닫음"
                (sc.startPopup
                  ? ` localStorage.setItem('propedia-review-session', 'tester');` +
                    (sc.startPopup === 'confirm' ? ` localStorage.setItem('propedia-last-visit', new Date(Date.now() + 9 * 3600000 - 8 * 86400000).toISOString().slice(0, 10));` : '')
                  : ` sessionStorage.setItem('propedia-start-popup-closed', '1');`) +
                ` localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, firstVisitDismissed: true }))}); return true; })()`,
            );
            // DS14-B(D631): 최근 거래가 없는 단지는 사이드바가 공시가격 탭으로 열림 — DS14 전 절의 상세 장면은 요약 탭(`t=sum`)으로 엶
            const scPath = !dsMode.startsWith('ds14') && /^\/list\?/.test(sc.path) && /[?&]c=/.test(sc.path) && !/[?&]t=/.test(sc.path) ? `${sc.path}&t=sum` : sc.path;
            await s('Page.navigate', { url: `${origin}${scPath}` });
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
            // DS12-A: 잰 값(body[data-ds12a…])이 있으면 실패 글에 붙임
            if (sc.expect && !(await has(sc.expect))) problems.push(`기대 요소 없음(${sc.expect})${await evalJs<string>(`(() => { const d = document.body.dataset; return d.ds12a ? ' · ' + d.ds12a : d.ds12aSeg ? ' · ' + d.ds12aSeg : ''; })()`).catch(() => '')}`);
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
            const shot = sc.noCopy || sc.noShot ? null : shotPathFor(ROOT, `${sec.dir ?? 'ds3'}/${sc.name}-${sizeTag}.png`, capture);
            if (shot) {
              const lm = (await s('Page.getLayoutMetrics', {})) as { cssContentSize?: { height: number }; contentSize: { height: number } };
              // DS15: 높이를 정한 장면은 그 창 그대로(배치를 보는 그림), 그 밖은 전체 높이
              const full = hSize ?? Math.min(12_000, Math.ceil((lm.cssContentSize ?? lm.contentSize).height));
              const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: full, scale: 1 } })) as { data: string };
              fs.mkdirSync(path.dirname(shot), { recursive: true });
              fs.writeFileSync(shot, Buffer.from(data, 'base64'));
            }
            // DS10 S11(D540) 처음 보이는 글자 수(창 맨 위로 올린 뒤 — 장면 동작이 내린 자리와 상관없이 첫 화면)
            const firstChars = await evalJs<number>(`(() => { window.scrollTo(0, 0); document.querySelectorAll('.v2d-scroll, .pb-sheet__body, .v2l-panel__scroll').forEach((e) => (e.scrollTop = 0)); return ${FIRST_TEXT_JS}; })()`);
            // 고칠 자리 찾기용(저장소 밖 경로만 — FIRST_TEXT_DUMP=<임시 파일>)
            if (process.env.FIRST_TEXT_DUMP) fs.appendFileSync(process.env.FIRST_TEXT_DUMP, `## ${sc.name} ${w} (${firstChars})\n${(await evalJs<string[]>('window.__ftDump || []')).join(' | ')}\n`);
            // DS12-C C3(D601) 줌 13 이동 프레임 간격 p95(장면이 잰 값이 있을 때만 잰 값 칸에)
            // C6 줌 13 첫 그림(줌 11 → 13으로 옮긴 뒤 idle까지)
            const [panP95, drawZ13] = await evalJs<string[]>('[document.body.dataset.dszPanP95 || "", document.body.dataset.dszDrawZ13 || ""]').catch(() => ['', '']);
            // DS13 H4 제목 14문장 줄 너비(넘친 줄 · 가장 넓은 줄 em · 글자 px)
            const heroFit = await evalJs<string>('document.body.dataset.ds13Over !== undefined ? ` · 제목 넘친 줄 ${document.body.dataset.ds13Over} · 가장 넓은 줄 ${document.body.dataset.ds13MaxEm}em · 글자 ${document.body.dataset.ds13Fs}px` : ""').catch(() => '');
            // DS15 배치 잰 값·기준 밖 항목
            const [ds15Info, ds15Probs] = await evalJs<string[]>('[document.body.dataset.ds15Info || "", document.body.dataset.ds15Problems || ""]').catch(() => ['', '']);
            if (ds15Probs) problems.push(`배치 ${ds15Probs}`);
            const measured = `${panP95 ? ` · 줌 13 이동 프레임 p95 ${panP95}ms` : ''}${drawZ13 ? ` · 줌 13 첫 그림 ${drawZ13}ms` : ''}${heroFit}${ds15Info ? ` · ${ds15Info}` : ''}`;
            rows.push({ scene: sc.name, width: sizeTag, problems, firstChars, info: `주소 ${pathNow} · 문서 폭 ${m.sw}/${m.iw}px · 그림 ${m.imgs - m.broken}/${m.imgs} · 처음 보이는 글 ${firstChars}자 · ${copyInfo}${measured}` });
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
        ...(dsMode === 'ds10-s11' ? firstTextTable(rows.map((x) => ({ ...x, width: Number(x.width) }))) : []),
      ].join('\n');
      writeReport(path.join(ROOT, 'docs', 'review', sec.report), md, mode);
      for (const r of rows) console.log(`[DS3] ${r.scene} ${r.width} — ${r.problems.length ? `문제 ${r.problems.join(', ')}` : '문제 없음'} · ${r.info}`);
    }

    // P42 p42map: 배경 지도가 있는 서버(REVIEW_ORIGIN)에서 은마 구역 점선을 배경 지도 위에 한 장(D71 확인용, 영현님이 보는 그림)
    if (mode === 'p42map') {
      await step('P42 은마 배경 지도 겹쳐 보기 1280', async () => {
        const DAECHI = '1168010600';
        const CENTER: [number, number] = [127.065379, 37.497435];
        await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await settleTab();
        await evalJs(
          `localStorage.clear(); localStorage.setItem(${JSON.stringify(ANALYSIS_STORAGE_KEY)}, ${JSON.stringify(persistedJson('baseline'))}); localStorage.setItem(${JSON.stringify(UI_PREFS_KEY)}, ${JSON.stringify(JSON.stringify({ fontScale: 1, mapColorMode: 'fit', firstVisitDismissed: true }))}); true`,
        );
        await s('Page.navigate', { url: `${origin}/analyze/map?bjd=${DAECHI}&fv=plan&c=${CENTER[0]},${CENTER[1]}&z=16.00&debug=1` });
        const t1 = Date.now();
        while (!(await evalJs<boolean>(`!!window.__propediaMap`)) && Date.now() - t1 < 60_000) await sleep(250);
        await waitMapReady({ view: '2d', futureView: 'plan', futureCount: 2 });
        await sleep(1500);
        await evalJs(`document.querySelector('[data-testid="left-collapse"]')?.click(); document.querySelector('[data-testid="inspector-collapse"]')?.click(); document.querySelector('[data-testid="fit-legend-toggle"][aria-expanded="true"]')?.click(); true`);
        await sleep(800);
        for (let i = 0; i < 2; i++) {
          await evalJs(`window.__propediaMap.jumpTo({ center: ${JSON.stringify(CENTER)}, zoom: 16, pitch: 0, bearing: 0 }); true`);
          await sleep(3000);
        }
        // 배경 지도 = 불러온 래스터 소스가 하나 이상(키 값은 읽지도 적지도 않는다)
        const raster = await evalJs<number>(
          `(() => { const m = window.__propediaMap; const src = m.getStyle().sources; return Object.keys(src).filter((id) => src[id].type === 'raster' && m.isSourceLoaded(id)).length; })()`,
        );
        const { data } = (await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })) as { data: string };
        fs.writeFileSync(path.join(OUT, 'p42-eunma-overlay-basemap-1280.png'), Buffer.from(data, 'base64'));
        console.log(`[P42] p42-eunma-overlay-basemap-1280.png — 불러온 배경 지도 래스터 소스 ${raster}개`);
        if (raster === 0) throw new Error('배경 지도를 불러오지 못했어요(키 없음?)');
      });
    }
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


// ── P30 지도 규제 칩 줄·인스펙터 규제 화면 ───────────────────────
export interface RegShot {
  width: number;
  scale: number;
  /** 누를 칩(규제 id). 없으면 칩 줄만 */
  open: string | null;
}
export const P30_REG_SHOTS: readonly RegShot[] = [
  { width: 1280, scale: 1, open: null },
  { width: 900, scale: 1.25, open: null },
  { width: 1440, scale: 1, open: 'land-permit-seoul-apt' },
  { width: 1440, scale: 1, open: 'adjusted-area' },
  { width: 1440, scale: 1, open: 'overheated-district' },
];
export const regShotFile = (x: RegShot) => (x.open ? `p30-inspector-${x.open}-${x.width}.png` : `p30-reg-chips-${x.width}-x${x.scale}.png`);
export interface RegShotRow extends RegShot {
  probe: {
    chips: { id: string; height: number; visible: boolean }[];
    row: { left: number; right: number; top: number; bottom: number } | null;
    overlap: string[];
    pageOverflow: number;
    fade: { left: boolean; right: boolean };
    info: string | null;
  } | null;
}
/** 칩 높이 32px 이하(한 줄), 칩 줄이 좌측 패널·인스펙터·동 칩 줄·접기 버튼·지도 버튼과 겹치지 않음, 문서 가로 넘침 없음, 연 칩의 규제 화면 */
export const REG_CHIPS_PROBE = `(() => {
  const row = document.querySelector('[data-testid="regulation-chips"]');
  if (!row) return null;
  const rr = row.getBoundingClientRect();
  const sc = row.firstElementChild;
  const sr = sc.getBoundingClientRect();
  const chips = [...row.querySelectorAll('[data-testid="regulation-chip"]')].map((c) => {
    const r = c.getBoundingClientRect();
    return { id: c.dataset.regulation, height: Math.round(r.height * 10) / 10, visible: r.left >= sr.left - 1 && r.right <= sr.right + 1 };
  });
  const hit = (sel, name) => {
    const e = document.querySelector(sel);
    if (!e) return null;
    const o = e.getBoundingClientRect();
    if (o.width === 0 || o.height === 0) return null;
    const x = Math.min(rr.right, o.right) - Math.max(rr.left, o.left);
    const y = Math.min(rr.bottom, o.bottom) - Math.max(rr.top, o.top);
    return x > 0.5 && y > 0.5 ? name : null;
  };
  const overlap = [hit('#map-left-panel', '좌측 패널'), hit('[data-testid="right-panel"]', '인스펙터'), hit('[data-testid="dong-chips"]', '동 칩 줄'),
    hit('[data-testid="inspector-collapse"]', '인스펙터 접기 버튼'), hit('[data-testid="map-controls"]', '지도 버튼')].filter(Boolean);
  return { chips, row: { left: Math.round(rr.left), right: Math.round(rr.right), top: Math.round(rr.top), bottom: Math.round(rr.bottom) }, overlap,
    pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    fade: { left: sc.dataset.fadeLeft === 'on', right: sc.dataset.fadeRight === 'on' },
    info: document.querySelector('[data-testid="regulation-info"]')?.getAttribute('data-regulation') ?? null };
})()`;
export function regRowProblems(r: RegShotRow): string[] {
  const p = r.probe;
  if (!p) return ['칩 줄 없음'];
  const out: string[] = [];
  if (p.chips.length !== 3) out.push(`칩 ${p.chips.length}개`);
  for (const c of p.chips) if (c.height > 32) out.push(`${c.id} 높이 ${c.height}px(두 줄?)`);
  if (p.overlap.length) out.push(`겹침: ${p.overlap.join(', ')}`);
  if (p.pageOverflow > 0) out.push(`문서 가로 넘침 ${p.pageOverflow}px`);
  const hidden = p.chips.filter((c) => !c.visible).map((c) => c.id);
  if (hidden.length && !p.fade.right && !p.fade.left) out.push(`가려진 칩(${hidden.join(', ')})인데 흐린 가장자리 없음`);
  if (r.open && p.info !== r.open) out.push(`인스펙터 규제 화면이 열리지 않음(${p.info ?? '없음'})`);
  return out;
}
function regMarkdown(rows: RegShotRow[]): string {
  return [
    '# P30 지도 규제 칩 줄·인스펙터 규제 화면',
    '',
    '`npm run review:screens`(또는 `REVIEW_ONLY=p30`)가 시나리오 1 지도(단지 하나 고름)에서 잰다. 캡처는 docs/screens/review/p30-*.png(git에 넣지 않음).',
    '검사: 칩 3개·칩 높이 32px 이하(한 줄), 칩 줄이 좌측 패널·인스펙터·동 칩 줄·인스펙터 접기 버튼·지도 버튼과 겹치지 않음, 문서 가로 넘침 없음,',
    '칩이 가려지면 흐린 가장자리, 칩을 누르면 그 규제의 인스펙터 화면.',
    '',
    '| 캡처 | 창 | 배율 | 칩 줄(좌·우) | 칩 높이 | 가려진 칩 | 흐린 가장자리 | 인스펙터 | 문제 |',
    '| --- | ---: | ---: | --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => {
      const p = r.probe;
      const fade = p ? [p.fade.left && '왼', p.fade.right && '오'].filter(Boolean).join('·') || '없음' : '-';
      return `| ${regShotFile(r)} | ${r.width} | ${r.scale} | ${p?.row ? `${p.row.left}–${p.row.right}` : '-'} | ${p?.chips.map((c) => c.height).join(' · ') ?? '-'} | ${p?.chips.filter((c) => !c.visible).map((c) => c.id).join(', ') || '없음'} | ${fade} | ${p?.info ?? '-'} | ${regRowProblems(r).join('; ') || '-'} |`;
    }),
    '',
  ].join('\n');
}

// ── P29 쉬운 설명 창(지도·S01·S06) ───────────────────────────────
export interface TermShot {
  screen: ScreenId;
  width: number;
  scale: number;
  panel: P28Panel;
}
/** 아주 크게(1.25)·좁은 패널(모두 최솟값)을 꼭 넣는다 */
export const P29_TERM_SHOTS: readonly TermShot[] = [
  { screen: 'S01', width: 1440, scale: 1, panel: 'default' },
  { screen: 'S01', width: 900, scale: 1.25, panel: 'narrow' },
  { screen: 'S06', width: 1280, scale: 1, panel: 'default' },
  { screen: 'S06', width: 900, scale: 1.25, panel: 'narrow' },
  { screen: 'S13', width: 1440, scale: 1, panel: 'default' },
  { screen: 'S13', width: 1280, scale: 1.25, panel: 'narrow' },
];
export const P29_GLOSSARY_SHOTS = [
  { file: 'p29-glossary-1280.png', width: 1280, scale: 1, hash: '' },
  { file: 'p29-glossary-900-x1.25-district-unit-plan.png', width: 900, scale: 1.25, hash: '#district-unit-plan' },
] as const;
export const termShotFile = (x: TermShot) => `p29-term-${x.screen}-${x.width}-x${x.scale}-${x.panel}.png`;
export interface TermShotRow extends TermShot {
  probe: { id: string | null; left: number; right: number; top: number; bottom: number; iw: number; ih: number } | null;
}
/**
 * P44R S13 대시보드 단지 카드: 접힌 "더 보기"(흐름 카드, flow-more)와 '추정 시세'(dash-sec-price)를 차례로 펼친다(이미 열린 것은 그대로).
 * Accordion 머리 = `${testId}-head`, 열림 = 섹션의 data-open="1".
 */
export const TERM_S13_EXPAND = `(async () => {
  for (const id of ['flow-more', 'dash-sec-price']) {
    const sec = document.querySelector('[data-testid="' + id + '"]');
    const head = document.querySelector('[data-testid="' + id + '-head"]');
    if (head && !(sec && sec.getAttribute('data-open') === '1')) {
      head.click();
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  return true;
})()`;
/**
 * 본문(지도는 왼쪽 패널·인스펙터 포함)에서 **화면 안에 보이고 누를 수 있는 첫 ? 버튼**을 눌러 설명 창을 연다(P44R: 접힌 곳·가려진 버튼은 건너뜀).
 * 누를 수 있음 = 가운데 점의 맨 위 요소가 그 버튼(또는 그 안)이다.
 */
export const TERM_DIALOG_PROBE = `(() => {
  const all = [...document.querySelectorAll('main [data-testid^="term-btn-"]')];
  const usable = (b) => {
    b.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = b.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
    const top = document.elementFromPoint(x, y);
    return !!top && (top === b || b.contains(top));
  };
  const b = all.find(usable);
  if (!b) return null;
  b.click();
  return { id: b.getAttribute('data-testid'), left: 0, right: 0, top: 0, bottom: 0, iw: innerWidth, ih: innerHeight };
})()`;
export const TERM_DIALOG_MEASURE = `(() => {
  const d = document.querySelector('[role="dialog"][data-testid^="term-dialog-"]');
  if (!d) return null;
  const r = d.getBoundingClientRect();
  return { id: d.getAttribute('data-testid'), left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), iw: innerWidth, ih: innerHeight };
})()`;
export function termRowProblem(r: TermShotRow): string | null {
  const p = r.probe;
  if (!p || !p.id) return '설명 창을 열지 못함';
  if (p.left < 0 || p.top < 0 || p.right > p.iw || p.bottom > p.ih) return `창이 화면 밖(${p.left},${p.top}~${p.right},${p.bottom} / ${p.iw}×${p.ih})`;
  return null;
}
export function termMarkdown(rows: readonly TermShotRow[]): string {
  return [
    '# P29 쉬운 설명 창 검사',
    '',
    '`npm run review:screens`(또는 `REVIEW_ONLY=p29`)가 시나리오 1에서 본문(지도는 왼쪽 패널·인스펙터)의 첫 ? 버튼을 눌러 설명 창을 열고,',
    '창이 화면 안에 다 들어오는지 잰다. 캡처는 docs/screens/review/p29-term-*.png(git에 넣지 않음), 용어 사전 화면은 p29-glossary-*.png.',
    '',
    '| 화면 | 폭 | 배율 | 패널 | 연 용어 | 창 위치(왼·위~오른·아래) | 결과 |',
    '| --- | ---: | ---: | --- | --- | --- | --- |',
    ...rows.map((r) => {
      const p = r.probe;
      return `| ${r.screen} | ${r.width} | ${r.scale} | ${r.panel} | ${p?.id?.replace('term-dialog-', '') ?? '-'} | ${p ? `${p.left},${p.top}~${p.right},${p.bottom}` : '-'} | ${termRowProblem(r) ?? '화면 안'} |`;
    }),
    '',
  ].join('\n');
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
/** P38 A-1 단계별 시간(라벨 → 페이지 열기·준비 기다림·검사 ms) */
const phaseByLabel = new Map<string, Record<string, number>>();

/**
 * P38 J-2 P28 검사 대상: 대시보드 모드 = 지도 대시보드 + 설정 4화면 + 그대로 둔 S14~S17, P37 구조 = S01~S17.
 * P39 I-2 대시보드는 두 범위: 동 범위(DASH — 즐겨찾기 단지의 동, 옛 bjd=가 d=로) + 강남구 전체(DASH-GU — 동 배지·'동별' 목록)
 */
export function p28Targets(dashboard: boolean, s13Query: string): { id: string; path: string; map: boolean }[] {
  if (!dashboard) return SCREENS.map((s) => ({ id: s.id, path: `${s.path}${s.id === 'S13' ? s13Query : ''}`, map: s.id === 'S13' }));
  return [
    // A01 D268: 지도 대시보드는 `/pro`
    { id: 'DASH', path: `${PRO_HOME}${s13Query}`, map: true },
    { id: 'DASH-GU', path: PRO_HOME, map: true },
    ...SETTINGS_MENUS.map((m) => ({ id: `SET-${m.key}`, path: settingsPath(m.key), map: false })),
    ...SCREENS.filter((s) => SCREEN_HANDLING[s.id] === 'keep').map((s) => ({ id: s.id, path: s.path, map: false })),
  ];
}

export interface P28Row {
  screen: string;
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

// ── P28.2 지도 좌측 패널 탭 줄: 패널 폭 220·320·480 × 글자 배율 3단계 ─────────────────
export const TAB_PANEL_WIDTHS = [220, 320, 480] as const;
/** 기본 폭·보통에서 남겨야 하는 여유(글꼴 렌더링 차이) */
export const TAB_FIT_SLACK = 2;
export interface TabFit {
  panelWidth: number;
  clientWidth: number;
  scrollWidth: number;
  /** 탭 내용 폭(첫 탭 왼쪽 ~ 마지막 탭 오른쪽). scrollWidth는 clientWidth보다 작아지지 않아 여유는 이 값으로 잰다 */
  content: number;
  /** 탭 사이 간격(column-gap) */
  gap: number;
  /** 탭 줄을 감싼 줄의 좌우 안쪽 여백, 줄 안 간격, 접기 버튼 폭 */
  rowPadL: number;
  rowPadR: number;
  rowGap: number;
  collapseWidth: number;
  /** <html> 글자 크기(rem 기준) */
  rootFont: number;
  /** 흐린 가장자리 폭(--tab-fade, 없으면 마스크 기본 20) */
  fadeWidth: number;
  fadeLeft: boolean;
  fadeRight: boolean;
  tabs: { label: string; width: number; height: number; padL: number; padR: number; text: number; fontSize: number; visible: boolean }[];
  /** 끝까지 스크롤한 뒤 */
  end: { fadeLeft: boolean; fadeRight: boolean; lastRight: number; listRight: number; lastHidden: boolean };
}
/** 브라우저 검사(문자열). 흐린 가장자리는 data-fade-left/right(P28.2), 없으면 옛 data-fade(on이면 넘친 쪽) */
export const TAB_FIT_PROBE = `(async () => {
  const list = document.querySelector('[data-testid="left-tablist"]');
  if (!list) return null;
  const px = (v) => parseFloat(v) || 0;
  const r1 = (v) => Math.round(v * 10) / 10;
  const edges = () => {
    if (list.dataset.fadeLeft !== undefined) return { left: list.dataset.fadeLeft === 'on', right: list.dataset.fadeRight === 'on' };
    const on = list.dataset.fade === 'on';
    return { left: on && list.scrollLeft > 1, right: on && list.scrollLeft + list.clientWidth < list.scrollWidth - 1 };
  };
  list.scrollLeft = 0;
  await new Promise((r) => setTimeout(r, 150));
  const ls = getComputedStyle(list);
  const row = list.parentElement;
  const rs = getComputedStyle(row);
  const lr = list.getBoundingClientRect();
  const fadeWidth = px(ls.getPropertyValue('--tab-fade')) || 20;
  const e0 = edges();
  const tabs = [...list.querySelectorAll('[role="tab"]')].map((t) => {
    const cs = getComputedStyle(t);
    const rg = document.createRange();
    rg.selectNodeContents(t);
    const b = t.getBoundingClientRect();
    return { label: (t.textContent || '').trim(), width: r1(b.width), height: r1(b.height), padL: px(cs.paddingLeft), padR: px(cs.paddingRight), text: r1(rg.getBoundingClientRect().width), fontSize: px(cs.fontSize),
      visible: b.left >= lr.left - 0.5 + (e0.left ? fadeWidth : 0) && b.right <= lr.right + 0.5 - (e0.right ? fadeWidth : 0) };
  });
  const all = [...list.querySelectorAll('[role="tab"]')].map((t) => t.getBoundingClientRect());
  const content = all.length ? r1(all[all.length - 1].right - all[0].left) : 0;
  const collapse = document.querySelector('[data-testid="left-collapse"]');
  const panel = document.querySelector('[data-testid="left-panel"]');
  const out = { panelWidth: r1(panel.getBoundingClientRect().width), clientWidth: list.clientWidth, scrollWidth: list.scrollWidth, content, gap: px(ls.columnGap), rowPadL: px(rs.paddingLeft), rowPadR: px(rs.paddingRight), rowGap: px(rs.columnGap),
    collapseWidth: collapse ? r1(collapse.getBoundingClientRect().width) : 0, rootFont: px(getComputedStyle(document.documentElement).fontSize), fadeWidth, fadeLeft: e0.left, fadeRight: e0.right, tabs };
  list.scrollLeft = list.scrollWidth;
  await new Promise((r) => setTimeout(r, 200));
  const e1 = edges();
  const last = list.querySelector('[role="tab"]:last-of-type').getBoundingClientRect();
  const lr2 = list.getBoundingClientRect();
  out.end = { fadeLeft: e1.left, fadeRight: e1.right, lastRight: r1(last.right), listRight: r1(lr2.right), lastHidden: last.right > lr2.right + 0.5 - (e1.right ? fadeWidth : 0) };
  list.scrollLeft = 0;
  return out;
})()`;
export interface TabFitRow extends TabFit {
  width: number;
  scale: number;
  panel: number;
  problems: string[];
}
/** P28.2 기대: 320·보통은 넘침 0(여유 2px)·흐린 가장자리 없음·5개 모두 보임 / 그 밖은 넘침 허용, 끝까지 스크롤하면 마지막 탭이 가리지 않음 */
export function tabFitProblems(panel: number, scale: number, f: TabFit, wrapped: string[]): string[] {
  const out: string[] = [];
  if (wrapped.length) out.push(`두 줄 탭: ${wrapped.join(', ')}`);
  if (panel === 320 && scale === 1) {
    if (f.content > f.clientWidth - TAB_FIT_SLACK) out.push(`넘침 또는 여유 부족(${f.content}/${f.clientWidth})`);
    if (f.fadeLeft || f.fadeRight) out.push('흐린 가장자리 보임');
    const hidden = f.tabs.filter((t) => !t.visible).map((t) => t.label);
    if (hidden.length) out.push(`가려진 탭: ${hidden.join(', ')}`);
  }
  if (f.content <= f.clientWidth && (f.fadeLeft || f.fadeRight)) out.push('넘침 없는데 흐린 가장자리');
  const low = f.tabs.filter((t) => t.height < 36).map((t) => `${t.label} ${t.height}`);
  if (low.length) out.push(`누르는 높이 36px 미만: ${low.join(', ')}`);
  if (f.end.lastHidden) out.push('끝까지 스크롤해도 마지막 탭이 가려짐');
  if (f.end.fadeRight) out.push('끝에서 오른쪽 가장자리가 남음');
  return out;
}
const r1 = (v: number) => Math.round(v * 10) / 10;
export function tabFitMarkdown(rows: readonly TabFitRow[]): string {
  const bad = rows.filter((r) => r.problems.length);
  return [
    '# P28.2 지도 좌측 패널 탭 줄',
    '',
    '`npm run review:screens`(또는 `REVIEW_ONLY=tabs`, 결과 파일 이름은 `TABS_OUT`)가 창 1440px, 시나리오 1 지도(단지 하나 고름)에서 좌측 패널 폭 220·320·480 × 글자 배율 1·1.125·1.25로 잰다.',
    '기대: 320·보통은 탭 내용 폭 ≤ clientWidth − 2(넘침 0, 여유 2px 이상), 흐린 가장자리 없음, 탭 5개 모두 보임. 모든 조합에서 탭 높이 36px 이상, 넘침이 없으면 흐린 가장자리 없음. 그 밖은 넘침 허용, 끝까지 스크롤하면 마지막 탭("고시")이 가장자리에 가리지 않고 오른쪽 가장자리가 사라짐.',
    '',
    `검사 ${rows.length}건 · 문제 ${bad.length}건`,
    '',
    '| 패널 | 배율 | html 글자 | 탭 글자 | client | 탭 내용 | 넘침(내용−client) | 가장자리(처음) | 가장자리(끝) | 탭 간격 | 줄 여백 L/R | 접기 버튼 | 문제 |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | --- | ---: | --- |',
    ...rows.map(
      (r) =>
        `| ${r.panel} | ${r.scale} | ${r.rootFont} | ${r.tabs[0]?.fontSize ?? '-'} | ${r.clientWidth} | ${r.content} | ${r1(r.content - r.clientWidth)} | ${[r.fadeLeft && '왼', r.fadeRight && '오'].filter(Boolean).join('·') || '없음'} | ${[r.end.fadeLeft && '왼', r.end.fadeRight && '오'].filter(Boolean).join('·') || '없음'} | ${r.gap} | ${r.rowPadL}/${r.rowPadR} | ${r.collapseWidth} | ${r.problems.join('; ') || '-'} |`,
    ),
    '',
    '## 탭별(폭 · 좌우 padding · 글자 폭 · 높이)',
    '',
    '| 패널 | 배율 | ' + (rows[0]?.tabs.map((t) => t.label).join(' | ') ?? '') + ' |',
    '| ---: | ---: |' + (rows[0]?.tabs.map(() => ' --- |').join('') ?? ''),
    ...rows.map((r) => `| ${r.panel} | ${r.scale} | ${r.tabs.map((t) => `${t.width} · ${t.padL}/${t.padR} · ${t.text} · h${t.height}`).join(' | ')} |`),
    '',
  ].join('\n');
}
export const tabShotFile = (panel: number, scale: number, end = false) => `p28-2-tabs-${panel}-x${scale}${end ? '-end' : ''}.png`;
const TAB_SHOTS: { panel: number; scale: number; end?: boolean }[] = [
  { panel: 320, scale: 1 },
  { panel: 320, scale: 1.125 },
  { panel: 320, scale: 1.25 },
  { panel: 220, scale: 1 },
  { panel: 320, scale: 1.25, end: true },
];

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

// ── P31 지도 위 줄 높이·배경 지도 버튼 겹침 ─────────────────────
export const P31_WIDTHS = [900, 1280, 1440] as const;
export const P31_SCALES = [1, 1.125, 1.25] as const;
export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** 두 사각형이 0.5px 넘게 겹치는지(순수 함수) */
export function rectsOverlap(a: Rect | null, b: Rect | null): boolean {
  if (!a || !b) return false;
  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return x > 0.5 && y > 0.5;
}
export interface P31StackRow {
  width: number;
  scale: number;
  inspector: 'open' | 'collapsed';
  probe: {
    bar: number;
    dong: number;
    reg: number;
    stack: number;
    sideTop: number;
    mapH: number;
    mapVisibleH: number;
    merged: boolean;
    basemap: Rect | null;
    inspector: Rect | null;
    collapseBtn: Rect | null;
    collapsedBar: Rect | null;
    /** P35 [2D | 3D] 버튼 묶음(3D 자료가 있는 화면 검사용 빌드에서만 보인다) */
    viewToggle?: Rect | null;
    /** P37 보기 시점 버튼([지금 | 계획대로 지어지면])·좌측 패널 */
    futureToggle?: Rect | null;
    leftPanel?: Rect | null;
    pageOverflow: number;
  } | null;
}
export const P31_STACK_PROBE = `(() => {
  const r = (sel) => {
    const e = document.querySelector(sel);
    if (!e) return null;
    const o = e.getBoundingClientRect();
    if (o.width === 0 || o.height === 0) return null;
    return { left: Math.round(o.left), right: Math.round(o.right), top: Math.round(o.top), bottom: Math.round(o.bottom) };
  };
  const h = (sel) => Math.round(document.querySelector(sel)?.getBoundingClientRect().height ?? 0);
  const screen = document.querySelector('[data-testid="map-screen"]');
  if (!screen) return null;
  const sr = screen.getBoundingClientRect();
  const stack = h('[data-testid="map-top-stack"]');
  // P40 A-2: 대시보드는 지도 위 줄이 비어 패널이 12px에서 시작(동 칩 줄 없음)
  const sideTop = stack ? 12 + stack + 12 : 12;
  return {
    bar: h('[data-testid="map-condition-bar"]'), dong: h('[data-testid="dong-chips"]'), reg: h('[data-testid="regulation-chips"]'),
    stack, sideTop, mapH: Math.round(sr.height), mapVisibleH: Math.round(sr.height - sideTop),
    merged: screen.dataset.topMerged === 'true',
    basemap: r('[data-testid="basemap-switch"]'), inspector: r('[data-testid="right-panel"]'), collapseBtn: r('[data-testid="inspector-collapse"]'),
    collapsedBar: r('[data-testid="inspector-collapsed"]'),
    viewToggle: r('[data-testid="view-toggle-wrap"]'),
    futureToggle: r('[data-testid="future-view-toggle"]'), leftPanel: r('[data-testid="left-panel"]'),
    pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
  };
})()`;
export function p31StackProblems(r: P31StackRow): string[] {
  const p = r.probe;
  if (!p) return ['지도 화면 없음'];
  const out: string[] = [];
  if (!p.basemap) out.push('배경 지도 버튼 없음');
  if (rectsOverlap(p.basemap, p.collapseBtn)) out.push('배경 지도 버튼 ↔ 인스펙터 접기 버튼 겹침');
  if (rectsOverlap(p.basemap, p.inspector)) out.push('배경 지도 버튼 ↔ 인스펙터 겹침');
  if (rectsOverlap(p.basemap, p.collapsedBar)) out.push('배경 지도 버튼 ↔ 접힌 인스펙터 막대 겹침');
  // P35: 3D 버튼까지 넣은 조합
  if (!p.viewToggle) out.push('3D 버튼 없음(화면 검사용 빌드 dist-review로 돌렸는지 확인)');
  if (rectsOverlap(p.viewToggle ?? null, p.collapseBtn)) out.push('3D 버튼 ↔ 인스펙터 접기 버튼 겹침');
  if (rectsOverlap(p.viewToggle ?? null, p.inspector)) out.push('3D 버튼 ↔ 인스펙터 겹침');
  if (rectsOverlap(p.viewToggle ?? null, p.collapsedBar)) out.push('3D 버튼 ↔ 접힌 인스펙터 막대 겹침');
  if (rectsOverlap(p.viewToggle ?? null, p.basemap)) out.push('3D 버튼 ↔ 배경 지도 버튼 겹침');
  // P37: 보기 시점 버튼(가상 예시 모드 빌드에서 늘 보임)
  if (p.futureToggle !== undefined) {
    if (!p.futureToggle) out.push('보기 시점 버튼 없음(가상 예시 모드 빌드 dist-review로 돌렸는지 확인)');
    for (const [k, label] of [['collapseBtn', '인스펙터 접기 버튼'], ['inspector', '인스펙터'], ['collapsedBar', '접힌 인스펙터 막대'], ['basemap', '배경 지도 버튼'], ['viewToggle', '3D 버튼'], ['leftPanel', '좌측 패널']] as const)
      if (rectsOverlap(p.futureToggle ?? null, (p[k] as Rect | null | undefined) ?? null)) out.push(`보기 시점 버튼 ↔ ${label} 겹침`);
  }
  if (p.pageOverflow > 0) out.push(`문서 가로 넘침 ${p.pageOverflow}px`);
  // P38 대시보드는 조건 칩 바를 상단 바 '내 조건'으로 옮겼다(지도 위에 없음이 맞음)
  if (p.bar === 0 && !DASHBOARD) out.push('조건 칩 바 없음');
  return out;
}
export function p31ShotFile(r: Pick<P31StackRow, 'width' | 'scale' | 'inspector'>): string | null {
  if (r.inspector === 'open' && r.width === 900 && r.scale === 1.25) return 'p31-chipbar-s13-900-x1.25.png';
  if (r.inspector === 'open' && r.width === 1280 && r.scale === 1) return 'p31-chipbar-s13-1280-x1.png';
  if (r.inspector === 'open' && r.width === 1440 && r.scale === 1) return 'p31-overlap-fixed-1440-inspector-open.png';
  if (r.inspector === 'collapsed' && r.width === 1440 && r.scale === 1) return 'p31-chipbar-s13-1440-x1.png';
  return null;
}
/** 0곳 캡처용 저장값: 시나리오 1 + 관심 동 대치동만(시나리오 1 최대 매입가로 대치동 30평대 0곳) */
/** P46 초록 예시용 저장값: 시나리오 1 + 보유 자산 30억(내 돈만으로 맞는 단지가 있게) */
function richSections() {
  const sec = presetById('baseline').build().sections;
  return { ...sec, funding: { ...sec.funding, totalAssetsMan: 300000 } };
}
function richPersistedJson(): string {
  const st = JSON.parse(persistedJson('baseline')) as { state: Record<string, unknown>; version: number };
  const funding = { ...(st.state.funding as Record<string, unknown>), totalAssetsMan: 300000 };
  return JSON.stringify({ ...st, state: { ...st.state, funding, conditionProfile: null } });
}
/** P46 "왜 이 색이에요?" 예시: 파랑 = 시나리오 1, 초록 = 시나리오 1 + 보유 자산 30억(위치가 있는 단지) */
function p46Examples(): { blue: { id: string; bjd: string } | null; green: { id: string; bjd: string } | null } {
  const located = new Set(
    (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { complex_id: string; lat: number | null }[] }).complexes
      .filter((c) => c.lat !== null)
      .map((c) => c.complex_id),
  );
  const pick = (sec: ReturnType<ReturnType<typeof presetById>['build']>['sections'], status: FitStatus) => {
    const all = classifyAll(profileFromSections(sec, { now: new Date().toISOString(), batchId: 'review' }), countDataOf(sec)).value;
    const id = Object.keys(all.byId).find((k) => all.byId[k]!.status === status && located.has(k));
    return id ? { id, bjd: all.meta[id]!.bjd } : null;
  };
  return { blue: pick(presetById('baseline').build().sections, 'blue'), green: pick(richSections(), 'green') };
}

/**
 * P51R C-3 다섯 무늬가 한 장면에 모이는 곳: 시나리오 1에서 보유 자산(합계)만 12억 → 15·20·25·30억 순서로 올려 보며, 영역이 그려지는 단지(pickAreaSources)
 * 대표점(complex-points.json)으로 줌 16 1280 화면(패널 접음, 가운데 80%) 안에 다섯 색이 모두 있는 첫 장면을 고른다(같으면 영역 단지 수가 많은 곳).
 */
function p51rFiveScene(): { budget: number; lng: number; lat: number; zoom: number; bjd: string; bjdName: string; tried: number[]; note: string } {
  const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', f), 'utf8')) as T;
  const pts = read<{ points: Record<string, { lng: number; lat: number }> }>('complex-points.json').points;
  const areas = pickAreaSources(read('complex-parcels.json'), read('complex-footprints.json'));
  const zoom = 16;
  // MapLibre 줌은 512 타일 기준: 줌 16, 위도 37.5에서 1화소 약 0.95m(지상) → 지도 약 1150×700 화소의 가운데 70%
  const mpp = (78271.51696 * Math.cos((37.5 * Math.PI) / 180)) / 2 ** zoom;
  const halfLng = (1150 * 0.7 * mpp) / 2 / (111320 * Math.cos((37.5 * Math.PI) / 180));
  const halfLat = (700 * 0.7 * mpp) / 2 / 111320;
  const tried: number[] = [];
  for (const budget of [120000, 150000, 200000, 250000, 300000]) {
    tried.push(budget / 10000);
    const b = presetById('baseline').build().sections;
    const sec = { ...b, funding: { ...b.funding, totalAssetsMan: budget } };
    const all = classifyAll(profileFromSections(sec, { now: new Date().toISOString(), batchId: 'review' }), countDataOf(sec)).value;
    const items = Object.entries(all.byId)
      .filter(([id]) => pts[id] && areas.has(id))
      .map(([id, r]) => ({ s: r.status, p: pts[id]!, bjd: all.meta[id]!.bjd }));
    let best: { n: number; c: (typeof items)[number] } | null = null;
    for (const c of items) {
      const inW = items.filter((x) => Math.abs(x.p.lng - c.p.lng) < halfLng && Math.abs(x.p.lat - c.p.lat) < halfLat);
      if (new Set(inW.map((x) => x.s)).size === 5 && (!best || inW.length > best.n)) best = { n: inW.length, c };
    }
    if (best)
      return { budget, lng: best.c.p.lng, lat: best.c.p.lat, zoom, bjd: best.c.bjd, bjdName: dongNameOf(best.c.bjd) ?? best.c.bjd, tried, note: `화면 안 영역 단지 ${best.n}곳` };
  }
  return { budget: 200000, lng: 127.033, lat: 37.5095, zoom, bjd: '1168010800', bjdName: '논현동', tried, note: '다섯 색이 모이는 장면을 찾지 못해 P50 논현동 장면' };
}

/** P47 캡처·검사용: 시나리오 + 역 가까움·신축·대단지('꼭') */
const P47_PREFS = ['station_near', 'new_5y', 'large_complex'];
function p47Sections(preset: PresetId) {
  const sec = presetById(preset).build().sections;
  return { ...sec, conditions: { ...sec.conditions, preferences: [...(sec.conditions.preferences ?? []), ...P47_PREFS] } };
}
function p47PersistedJson(preset: PresetId): string {
  const st = JSON.parse(persistedJson(preset)) as { state: Record<string, unknown>; version: number };
  const conditions = { ...(st.state.conditions as Record<string, unknown>), preferences: p47Sections(preset).conditions.preferences };
  return JSON.stringify({ ...st, state: { ...st.state, conditions, conditionProfile: null } });
}
/** P48 검사용: 시나리오 1 + 역 가까움·초품아('꼭') — 단지를 고르면 지하철역·학교가 자동으로 켜진다 */
function p48PersistedJson(): string {
  const st = JSON.parse(persistedJson('baseline')) as { state: Record<string, unknown>; version: number };
  const prev = ((st.state.conditions as { preferences?: string[] }).preferences ?? []).filter((x) => x !== 'station_near');
  const conditions = { ...(st.state.conditions as Record<string, unknown>), preferences: [...prev, 'station_near'] };
  // 초품아는 교육 항목이라 섹션 preferences.education({key, threshold})에 둔다(P17)
  const preferences = { ...((st.state.preferences as Record<string, unknown>) ?? {}), education: [{ key: 'elementary', threshold: 300 }] };
  return JSON.stringify({ ...st, state: { ...st.state, conditions, preferences, conditionProfile: null } });
}
/** P49 검사용: 시나리오 1 + 역 가까움('꼭') */
function p49PersistedJson(): string {
  const st = JSON.parse(persistedJson('baseline')) as { state: Record<string, unknown>; version: number };
  const prev = ((st.state.conditions as { preferences?: string[] }).preferences ?? []).filter((x) => x !== 'station_near');
  const conditions = { ...(st.state.conditions as Record<string, unknown>), preferences: [...prev, 'station_near'] };
  return JSON.stringify({ ...st, state: { ...st.state, conditions, conditionProfile: null } });
}
/** P48 섹션 올리기 예시: 관심 단지가 아닌(흐름 카드가 아닌) 위치 있는 아파트 단지 — 원본 지도와 이어진 단지면 섹션 9개 */
function p48Example(): { id: string; bjd: string } | null {
  const favs = new Set(presetById('baseline').build().favorites.map((f) => f.id));
  const located = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { complex_id: string; lat: number | null; bjd_code: string }[] }).complexes
    .filter((c) => c.lat !== null && !favs.has(c.complex_id));
  const c = located.find((x) => x.complex_id.startsWith('kapt:')) ?? located[0];
  return c ? { id: c.complex_id, bjd: c.bjd_code } : null;
}
/** P47 옛 역 조건 저장값(persist v13, '역세권(10분)' 꼭) — 열면 v14 옮기기 + 안내 한 번 */
function p47LegacyPersistedJson(): string {
  const st = JSON.parse(persistedJson('baseline')) as { state: Record<string, unknown>; version: number };
  const conditions = { ...(st.state.conditions as Record<string, unknown>), preferences: ['station_10min'] };
  return JSON.stringify({ ...st, version: 13, state: { ...st.state, conditions, conditionProfile: null } });
}
/** P47 "왜 이 색이에요?" 예시(위치가 있는 아파트 단지): 역 가까움 줄·신축 맞음·대단지 맞음 */
function p47Examples(): { station: { id: string; bjd: string } | null; newBuild: { id: string; bjd: string } | null; large: { id: string; bjd: string } | null } {
  const located = new Set(
    (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { complex_id: string; lat: number | null }[] }).complexes
      .filter((c) => c.lat !== null)
      .map((c) => c.complex_id),
  );
  const sec = p47Sections('baseline');
  const all = classifyAll(profileFromSections(sec, { now: new Date().toISOString(), batchId: 'review' }), countDataOf(sec)).value;
  const pick = (key: string) => {
    const id = Object.keys(all.byId).find((k) => located.has(k) && all.byId[k]!.items.some((i) => i.key === `pref.${key}` && i.verdict === 'pass'));
    return id ? { id, bjd: all.meta[id]!.bjd } : null;
  };
  return { station: pick('station_near'), newBuild: pick('new_5y'), large: pick('large_complex') };
}

/** P32 캡처용 예시 단지(색마다 하나, 위치가 있는 단지). 기준 시나리오에서 찾고, 빨강이 없으면 한양7 */
function p32Examples(): { byStatus: Partial<Record<FitStatus, { preset: PresetId; id: string; bjd: string }>>; clusterBjd: string } {
  const byStatus: Partial<Record<FitStatus, { preset: PresetId; id: string; bjd: string }>> = {};
  const located = new Set(
    (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { complex_id: string; lat: number | null }[] }).complexes
      .filter((c) => c.lat !== null)
      .map((c) => c.complex_id),
  );
  let clusterBjd = '1168010100';
  for (const preset of ['baseline', 'hanyang7_jeonse'] as const) {
    const sec = presetById(preset).build().sections;
    const all = classifyAll(profileFromSections(sec, { now: new Date().toISOString(), batchId: 'review' }), countDataOf(sec)).value;
    const n = new Map<string, number>();
    for (const [id, r] of Object.entries(all.byId)) {
      const m = all.meta[id]!;
      if (preset === 'baseline') n.set(m.bjd, (n.get(m.bjd) ?? 0) + 1);
      if (byStatus[r.status] || !located.has(id)) continue;
      byStatus[r.status] = { preset, id, bjd: m.bjd };
    }
    if (preset === 'baseline') clusterBjd = [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? clusterBjd;
  }
  return { byStatus, clusterBjd };
}

function p31ZeroJson(): string {
  const st = presetById('baseline').build();
  const sections = { ...st.sections, conditions: { ...st.sections.conditions, dongs: ['1168010600'] } };
  return JSON.stringify({ state: { ...sections, favorites: [], contactPlan: [], callPrep: {}, callLogs: [], recent: [], nav: {}, analysisId: 'review', updatedAt: null }, version: ANALYSIS_STORE_VERSION });
}
function p31Markdown(rows: readonly P31StackRow[]): string {
  const bad = rows.filter((r) => p31StackProblems(r).length).length;
  return [
    '# P31 지도 위 줄 높이·배경 지도 버튼 겹침',
    '',
    '`npm run review:screens`(또는 `REVIEW_ONLY=p31`)가 시나리오 1 지도(단지 하나 고름)에서 잰다. 줄 높이는 px, 지도 보이는 높이 = 지도 영역 높이 − (위 여백 12 + 위 줄 합 + 12).',
    `세 줄(조건 칩 바·동 칩·규제 칩) 높이 합이 150px를 넘으면 규제 칩을 동 칩 줄 오른쪽 끝으로 합친다. 검사 ${rows.length}건 · 문제 ${bad}건.`,
    '',
    '| 폭 | 글자 | 인스펙터 | 조건 칩 바 | 동 칩 | 규제 칩 | 위 줄 합(간격 포함) | 합침 | 지도 높이 | 지도 보이는 높이 | 문제 |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => {
      const p = r.probe;
      return p
        ? `| ${r.width} | ${r.scale} | ${r.inspector === 'open' ? '열림' : '접힘'} | ${p.bar} | ${p.dong} | ${p.reg} | ${p.stack} | ${p.merged ? '예' : '아니오'} | ${p.mapH} | ${p.mapVisibleH} | ${p31StackProblems(r).join('; ') || '없음'} |`
        : `| ${r.width} | ${r.scale} | ${r.inspector} | – | – | – | – | – | – | – | 지도 없음 |`;
    }),
    '',
  ].join('\n');
}

// ── P33 지도 표시 캡처 ───────────────────────
export interface P33ShotRow {
  file: string;
  note: string;
  overflow: boolean;
  offenders: string[];
  /** 화면에 있어야 하는데 없던 요소(선택자) */
  missing: string[];
}
export function p33RowProblems(r: P33ShotRow): string[] {
  const out: string[] = [];
  if (r.overflow || r.offenders.length) out.push(`가로 넘침(${r.offenders.join(', ') || '문서'})`);
  if (r.missing.length) out.push(`없음: ${r.missing.join(', ')}`);
  return out;
}
export function p33Markdown(rows: readonly P33ShotRow[]): string {
  const bad = rows.filter((r) => p33RowProblems(r).length).length;
  return [
    '# P33 지도 표시 캡처(범례·구역·용도지역·생활 인프라·버스 노선)',
    '',
    '`npm run review:screens`(또는 `REVIEW_ONLY=p33`)가 시나리오 1 지도에서 찍는다. 캡처는 docs/screens/review/p33-*.png(git에 넣지 않음).',
    `검사 ${rows.length}건 · 문제 ${bad}건(가로 넘침, 있어야 할 요소).`,
    '',
    '| 캡처 | 무엇 | 가로 넘침 | 없던 요소 | 문제 |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.overflow || r.offenders.length ? '있음' : '없음'} | ${r.missing.join(', ') || '–'} | ${p33RowProblems(r).join('; ') || '없음'} |`),
    '',
  ].join('\n');
}

// ── P37 미래 건물(가상 예시 모드) 캡처·성능 ───────────────────────
/** 화면 검사에서 "실제 자료" 모양을 찍을 때 넣는 키(가상 예시 모드 빌드 안에서만 읽음, src/features/map/future/ids.ts와 같은 값) */
export const P37_REAL_KEY = 'propedia-review-real-future';
/** P60 D229 은마 계획 모형 동이 화면에 몇 개 보이는가(모형이 있으면 철거 건물은 흐리게가 아니라 숨긴다 — P42·P42d·P43 은마 캡처가 같이 씀) */
export const EUNMA_MASSING_PROBE = `(() => { const m = window.__propediaMap; if (!m || !m.getLayer('future-massing-fill')) return 0;
  return new Set(m.queryRenderedFeatures({ layers: ['future-massing-fill'] }).filter((f) => f.properties.project_id === 'daechi-eunma').map((f) => f.properties.fid)).size; })()`;
export interface P37PerfRow {
  name: string;
  view: 'now' | 'plan';
  ms: number;
  dongs: number;
  /** 3D를 켜기 전(2D) 미래 도형 파일 요청 수 — 지금 보기면 0이어야 함 */
  futureGeoBefore3d: number;
}
export interface P37Drawn {
  fillA: number;
  fillB: number;
  /** 화면에 그려진 철거 흐리게 건물 수(같은 건물이 타일 경계로 둘로 나뉠 수 있어 id로 셈) */
  demolish: number;
  labels: number;
}
/** 지금 화면에 그려진 미래 덩어리(A·B)·철거 흐리게 건물·라벨 수(?debug=1의 window.__propediaMap) */
export const P37_DRAWN_PROBE = `(() => {
  const m = window.__propediaMap;
  const ids = (layer, key) => m && m.getLayer(layer) ? new Set(m.queryRenderedFeatures({ layers: [layer] }).map((f) => f.properties[key])) : new Set();
  const fill = m && m.getLayer('future-fill') ? m.queryRenderedFeatures({ layers: ['future-fill'] }) : [];
  return {
    fillA: new Set(fill.filter((f) => f.properties.precision === 'A').map((f) => f.properties.fid)).size,
    fillB: new Set(fill.filter((f) => f.properties.precision === 'B').map((f) => f.properties.fid)).size,
    demolish: ids('bld-demolish', 'id').size,
    labels: document.querySelectorAll('[data-testid="future-label"]').length,
  };
})()`;
export function p37Markdown(rows: readonly P33ShotRow[], perf: readonly P37PerfRow[], drawn: P37Drawn | null): string {
  const bad = rows.filter((r) => p33RowProblems(r).length).length;
  const byName = [...new Set(perf.map((p) => p.name))];
  const ms = (n: string, v: 'now' | 'plan') => perf.find((p) => p.name === n && p.view === v)?.ms;
  return [
    '# P37 미래 건물 캡처·3D 첫 그림 시간',
    '',
    '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p37`)가 화면 검사용 빌드(가상 예시 모드, tests/fixtures/future-view)로 찍는다.',
    '자료 대기·자료 0건 모양은 같은 빌드에서 실제 자료로 바꿔(검사 키) 찍는다. 캡처는 docs/screens/review/p37-*.png(git에 넣지 않음).',
    `검사 ${rows.length}건 · 문제 ${bad}건.`,
    '',
    '| 캡처 | 무엇 | 가로 넘침 | 문제 요소 | 문제 |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.overflow || r.offenders.length ? '있음' : '없음'} | ${r.missing.join(', ') || '–'} | ${p33RowProblems(r).join('; ') || '없음'} |`),
    '',
    '## 가상 예시에서 그린 수(역삼동, 3D 계획 보기)',
    '',
    drawn ? `덩어리 A ${drawn.fillA} · B ${drawn.fillB}(동) · 철거 흐리게 건물 ${drawn.demolish} · 라벨 ${drawn.labels}` : '측정 못 함',
    '',
    '## 3D 첫 그림 시간(클릭 → 첫 idle, ms)',
    '',
    '| 동 | 지금 | 계획 | 차이 |',
    '|---|---:|---:|---:|',
    ...byName.map((n) => {
      const a = ms(n, 'now');
      const b = ms(n, 'plan');
      return `| ${n} | ${a ?? '–'} | ${b ?? '–'} | ${a !== undefined && b !== undefined ? b - a : '–'} |`;
    }),
    '',
    `3D를 켜기 전 미래 도형 요청: 지금 보기 ${perf.filter((p) => p.view === 'now').map((p) => p.futureGeoBefore3d).join('·') || '–'}(0이어야 함), 계획 보기 ${perf.filter((p) => p.view === 'plan').map((p) => p.futureGeoBefore3d).join('·') || '–'}.`,
    '',
  ].join('\n');
}

// ── P35 3D 건물 캡처·성능 ───────────────────────
export interface P35PerfRow {
  bjd: string;
  name: string;
  /** 2D에서 이미 받은 동별 건물 파일 수(0이어야 함) */
  before2dRequests: number;
  /** 받은 건물 파일 전송 크기(KB, 미리보기 서버는 압축하지 않아 원본 크기) */
  transferKb: number;
  result: {
    ms: number;
    dongs: string[];
    kb: number;
    drawn: number;
    counts: { total: number; stale: number; byDong: Record<string, number> } | null;
    layers: Record<'flat' | 'existing' | 'context' | 'complex' | 'stale', number> | null;
  } | null;
  slow: string | null;
}

/**
 * 화면에서 눌러 볼 건물 하나(높이 근거 basis): 3D 건물 레이어에 그려져 있고, 그 점의 맨 위 요소가 지도 캔버스이며(패널에 가리지 않음),
 * 그 점에 단지 핀·도형이 없는 건물의 바닥 중심. 지도 객체는 ?debug=1일 때만 window.__propediaMap.
 */
export const P35_BUILDING_TARGET = (basis: 'floors' | 'none') => `(() => {
  const map = window.__propediaMap;
  if (!map) return null;
  const layer = ${JSON.stringify(basis === 'none' ? 'bld-flat' : 'bld-existing')};
  const hits = ['app-cx-hit', 'propedia-project-fill', 'propedia-regulation-fill', 'propedia-parcel-hit', 'apartments-fill'].filter((l) => map.getLayer(l));
  const feats = map.queryRenderedFeatures({ layers: [layer] }).filter((f) => f.properties.height_basis === ${JSON.stringify(basis)});
  for (const f of feats) {
    const ring = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0];
    let x = 0, y = 0;
    for (const c of ring) { x += c[0]; y += c[1]; }
    const p = map.project([x / ring.length, y / ring.length]);
    const rect = map.getCanvas().getBoundingClientRect();
    const sx = rect.left + p.x, sy = rect.top + p.y;
    if (sx < rect.left + 40 || sy < rect.top + 40 || sx > rect.right - 40 || sy > rect.bottom - 40) continue;
    const top = document.elementFromPoint(sx, sy);
    if (!top || !top.classList.contains('maplibregl-canvas')) continue;
    if (hits.length && map.queryRenderedFeatures([p.x, p.y], { layers: hits }).length) continue;
    const under = map.queryRenderedFeatures([p.x, p.y], { layers: ['bld-complex', 'bld-existing', 'bld-flat'].filter((l) => map.getLayer(l)) })[0];
    if (!under || under.properties.id !== f.properties.id) continue;
    return { x: Math.round(sx), y: Math.round(sy) };
  }
  return null;
})()`;

export function p35Markdown(rows: readonly P33ShotRow[], perf: readonly P35PerfRow[]): string {
  const bad = rows.filter((r) => p33RowProblems(r).length).length;
  const L = (p: P35PerfRow) => p.result?.layers;
  return [
    '# P35 3D 건물 캡처·성능',
    '',
    '`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p35`)가 화면 검사용 빌드(dist-review, 동별 건물 파일 포함)로 찍는다.',
    '캡처 전에 지도 준비 표시(data-map-ready·data-color-mode·data-view·data-buildings-loaded)가 기대값과 같을 때까지 기다린다(최대 30초).',
    `캡처는 docs/screens/review/p35-*.png(git에 넣지 않음). 검사 ${rows.length}건 · 문제 ${bad}건(가로 넘침, 있어야 할·없어야 할 요소).`,
    '',
    '| 캡처 | 무엇 | 가로 넘침 | 문제 요소 | 문제 |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.file} | ${r.note} | ${r.overflow || r.offenders.length ? '있음' : '없음'} | ${r.missing.join(', ') || '–'} | ${p33RowProblems(r).join('; ') || '없음'} |`),
    '',
    '## 성능(F-1): 2D에서 3D 버튼 클릭 → 첫 idle(헤드리스 Chrome, 1280×900)',
    '',
    '| 동 | 클릭 → 첫 idle(ms) | 받은 동(고른 동 + 인접 동) | gzip 합(KB, 목록 파일 값) | 전송(KB) | 그린 건물 | stale로 뺀 건물 | 2D 때 건물 요청 | 느린 기기 안내 |',
    '|---|---:|---|---:|---:|---:|---:|---:|---|',
    ...perf.map(
      (p) =>
        `| ${p.name}(${p.bjd}) | ${p.result?.ms ?? '–'} | ${p.result?.dongs.length ?? 0}곳 | ${p.result?.kb.toFixed(1) ?? '–'} | ${p.transferKb} | ${p.result?.drawn ?? '–'} | ${p.result?.counts?.stale ?? '–'} | ${p.before2dRequests} | ${p.slow ?? '없음'} |`,
    ),
    '',
    '## 레이어별 건물 수(고른 동 기준)',
    '',
    '| 고른 동 | bld-existing(고른 동 일반) | bld-complex(고른 동 단지) | bld-context(인접 동) | bld-flat(높이 자료 없음) | stale(그리지 않음) |',
    '|---|---:|---:|---:|---:|---:|',
    ...perf.map((p) => (L(p) ? `| ${p.name} | ${L(p)!.existing} | ${L(p)!.complex} | ${L(p)!.context} | ${L(p)!.flat} | ${L(p)!.stale} |` : `| ${p.name} | – | – | – | – | – |`)),
    '',
  ].join('\n');
}
