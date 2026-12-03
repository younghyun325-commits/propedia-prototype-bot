/**
 * P33 A-2 `review:screens` 실행 도구(순수 함수 + 프로세스 정리). tests/p33-review-runner.test.ts가 검사한다.
 * - 화면 하나당 시간 제한(`SCREEN_TIMEOUT_MS`): 넘으면 그 화면을 실패로 적고 다음 화면으로 간다(전체를 멈추지 않음).
 * - DevTools 명령 하나당 시간 제한(`CDP_TIMEOUT_MS`): 응답이 오지 않는 명령이 화면 전체를 붙잡지 않게.
 * - 끝날 때(성공·실패 모두) 미리보기 서버·헤드리스 Chrome을 프로세스 트리째 끈다(Windows `taskkill /T /F`).
 * - 시작할 때 이전 실행이 남긴 미리보기 서버(PREVIEW_PORTS — A01부터 4200~4209)·Chrome(임시 프로필 'propedia-review-chrome-')을 찾아 끄고 알린다.
 * - 부분 실행(REVIEW_ONLY)은 자기 보고서만 쓴다(`reportAllowed`). 전체 실행만 INDEX·LAYOUT을 쓴다.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { REVIEW_PORT_RANGE } from '../../api/_lib/ports';

export const SCREEN_TIMEOUT_MS = 60_000;
export const CDP_TIMEOUT_MS = 30_000;
export const CHROME_PROFILE_PREFIX = 'propedia-review-chrome-';
/** A01 D270: 원본(4180~4189)과 겹치지 않게 api/_lib/ports.ts REVIEW_PORT_RANGE(4200~4209 — 4190은 브라우저가 막는 포트) */
export const PREVIEW_PORTS = REVIEW_PORT_RANGE;

export class StepTimeout extends Error {
  constructor(label: string, ms: number) {
    super(`시간 제한 ${Math.round(ms / 1000)}초를 넘었어요: ${label}`);
    this.name = 'StepTimeout';
  }
}

/** 약속이 ms 안에 끝나지 않으면 StepTimeout으로 거절한다(타이머는 늘 정리한다) */
export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const t = new Promise<never>((_, rej) => {
    timer = setTimeout(() => rej(new StepTimeout(label, ms)), ms);
  });
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/** REVIEW_ONLY 값 → 모드. 빈 값·없음 = 전체 실행 */
/** DS8(D511): `/pro`(옛 지도·설정·S01~S17) 절(p28~p632b)과 옛 리스트(a05)는 화면과 함께 지움 — 남은 절은 docs/review/DS8_SCREEN_SECTIONS.md */
export const REVIEW_MODES = ['a01', 'a07', 'a13', 'ds1-ui', 'ds3-home', 'ds3-login', 'ds3-start', 'ds3-import', 'ds3-profile', 'ds4-list', 'ds6-detail', 'ds7-request', 'ds5-1', 'ds5-2', 'ds5-3', 'ds5-4', 'ds5-5', 'quick'] as const;
export type ReviewMode = (typeof REVIEW_MODES)[number] | 'all';
export function reviewMode(env: string | undefined): ReviewMode {
  if (!env) return 'all';
  if ((REVIEW_MODES as readonly string[]).includes(env)) return env as ReviewMode;
  throw new Error(`REVIEW_ONLY 값을 모르겠어요: ${env} (${REVIEW_MODES.join('·')})`);
}

/**
 * 보고서 파일 → 그 파일을 쓸 수 있는 부분 실행 모드. 전체 실행은 모두 쓴다. 표에 없는 모드는 쓰지 않는다.
 * INDEX.md(docs/screens/review)·LAYOUT.md는 전체 실행만(83장 기준 보고서라 부분 실행이 덮으면 내용이 사라진다).
 */
export const REPORT_OWNERS: Readonly<Record<string, readonly ReviewMode[]>> = {
  'INDEX.md': [],
  // P63-1 결정 J: CSP(보고만) 위반 모음 — DS8: 그 절(p631·p632)을 지워 전체 실행만 쓴다
  'CSP_P63_1.md': [],
  // A01 F-2 새 셸 주소·시작 화면 + DS8 옛 주소 넘기기 장면(360·390·1280 가로 넘침)
  'SHELL_A01.md': ['a01'],
  // A07 단지 상세 표본 4곳 × 프리셋 × 섹션(docs/screens/a07/)
  'COMPLEX_A07.md': ['a07'],
  // A13-1 로그인이 필요한 화면(검사 전용 가짜 세션) — a13-auth 절(docs/screens/a13/)
  'AUTH_A13.md': ['a13'],
  // A02 0-6 빠른 모드(--routes·--widths·--changed)
  'QUICK_SCREENS.md': ['quick'],
  // DS1-2 /dev/ui 부품 전시(개발 서버 --dev-url, docs/screens/ds1/)
  'UI_DS1.md': ['ds1-ui'],
  // DS3 새 디자인 화면(홈·로그인·질문·가져오기·직접 고르기) 402·1440 — 가로 넘침·글 검사(브라우저 렌더)·캡처 docs/screens/ds3/
  'DS3_HOME.md': ['ds3-home'],
  'DS3_LOGIN.md': ['ds3-login'],
  'DS3_START.md': ['ds3-start'],
  'DS3_IMPORT.md': ['ds3-import'],
  'DS3_PROFILE.md': ['ds3-profile'],
  // DS4 새 리스트(지도 + 목록) 402·1440 — docs/screens/ds4/
  'DS4_LIST.md': ['ds4-list'],
  'DS6_DETAIL.md': ['ds6-detail'],
  'DS7_REQUEST.md': ['ds7-request'],
  'DS5_1.md': ['ds5-1'],
  'DS5_2.md': ['ds5-2'],
  'DS5_3.md': ['ds5-3'],
  'DS5_4.md': ['ds5-4'],
  'DS5_5.md': ['ds5-5'],
};

// ── P56 1-5 운영 화면 캡처(capture:prod) ─────────────────────────

/** 운영 캡처 저장 폴더(git 제외 — .gitignore docs/screens/prod/) */
export const PROD_SHOT_DIR = ['docs', 'screens', 'prod'] as const;

export interface CaptureTarget {
  /** 이 주소의 서버를 찍는다(없으면 화면 검사 빌드 미리보기 = 로컬) */
  baseUrl: string | null;
  /** 이 장면(캡처 파일 이름에서 .png를 뺀 것)만 저장 */
  scene: string | null;
}

/** `--base-url <주소>`·`--scene <이름>`(또는 REVIEW_BASE_URL·REVIEW_SCENE). 주소는 끝 / 를 뗀다 */
export function captureTargetOf(argv: readonly string[], env: Record<string, string | undefined>): CaptureTarget {
  const arg = (name: string): string | null => {
    const i = argv.indexOf(name);
    if (i >= 0 && argv[i + 1] && !argv[i + 1]!.startsWith('--')) return argv[i + 1]!;
    const eq = argv.find((a) => a.startsWith(`${name}=`));
    return eq ? eq.slice(name.length + 1) : null;
  };
  const base = (arg('--base-url') ?? env.REVIEW_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (base && !/^https?:\/\//.test(base)) throw new Error(`--base-url은 http(s) 주소여야 해요: ${base}`);
  const scene = (arg('--scene') ?? env.REVIEW_SCENE ?? '').trim().replace(/\.png$/, '');
  return { baseUrl: base || null, scene: scene || null };
}

/** 캡처 파일을 쓸 경로. 운영 캡처면 prod 폴더이고 고른 장면이 아니면 null(쓰지 않음) */
export function shotPathFor(root: string, file: string, t: CaptureTarget): string | null {
  if (!t.baseUrl) return path.join(root, 'docs', 'screens', file);
  if (t.scene && file.replace(/\.png$/, '') !== t.scene) return null;
  return path.join(root, ...PROD_SHOT_DIR, file);
}

/** 운영 캡처일 때는 보고서를 쓰지 않는다(저장소 보고서를 운영 결과로 덮지 않게) */
let reportsOff = false;
export function setReportsOff(v: boolean): void {
  reportsOff = v;
}

export function reportAllowed(file: string, mode: ReviewMode): boolean {
  if (reportsOff) return false;
  if (mode === 'all') return true;
  return (REPORT_OWNERS[path.basename(file)] ?? []).includes(mode);
}

/** 허용된 보고서만 쓴다. 쓰지 않았으면 false(부분 실행에서 남의 보고서를 덮지 않음) */
export function writeReport(
  file: string,
  content: string,
  mode: ReviewMode,
  write: (f: string, c: string) => void = (f, c) => fs.writeFileSync(f, c, 'utf8'),
): boolean {
  if (!reportAllowed(file, mode)) return false;
  write(file, content);
  return true;
}

// ── 프로세스 정리 ─────────────────────────────────────────────

export type ProcRow = { pid: number; cmd: string };

/**
 * 이전 실행이 남긴 프로세스를 고른다(순수 함수): 임시 프로필 접두사가 든 Chrome, 이 저장소의 vite preview(4180~4189 포트).
 * 다른 사용자의 Chrome·다른 포트의 미리보기 서버는 고르지 않는다.
 */
export function pickLeftovers(
  rows: readonly ProcRow[],
  root: string,
  self = process.pid,
): ProcRow[] {
  const rootNorm = root.replaceAll('\\', '/').toLowerCase();
  return rows.filter((r) => {
    if (r.pid === self || !r.cmd) return false;
    const c = r.cmd.replaceAll('\\', '/').toLowerCase();
    if (c.includes(CHROME_PROFILE_PREFIX)) return true;
    const port = /--port[ =](\d{4})/.exec(c);
    const p = port ? Number(port[1]) : NaN;
    return (
      c.includes('vite') &&
      c.includes(' preview') &&
      c.includes(rootNorm) &&
      p >= PREVIEW_PORTS[0] &&
      p <= PREVIEW_PORTS[1]
    );
  });
}

/** 지금 도는 프로세스 목록(명령줄 포함). 못 읽으면 빈 목록 */
export function listProcesses(): ProcRow[] {
  try {
    if (process.platform === 'win32') {
      const r = spawnSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId)`t$($_.CommandLine)" }',
        ],
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 30_000 },
      );
      return parseProcLines(r.stdout ?? '');
    }
    const r = spawnSync('ps', ['-eo', 'pid=,args='], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return (r.stdout ?? '')
      .split('\n')
      .map((l) => /^\s*(\d+)\s+(.*)$/.exec(l))
      .filter((m): m is RegExpExecArray => !!m)
      .map((m) => ({ pid: Number(m[1]), cmd: m[2]! }));
  } catch {
    return [];
  }
}

export function parseProcLines(out: string): ProcRow[] {
  return out
    .split(/\r?\n/)
    .map((l) => {
      const i = l.indexOf('\t');
      if (i < 0) return null;
      const pid = Number(l.slice(0, i).trim());
      return Number.isInteger(pid) && pid > 0 ? { pid, cmd: l.slice(i + 1) } : null;
    })
    .filter((x): x is ProcRow => x !== null);
}

/** 프로세스 트리째 끈다(Windows는 taskkill /T /F — 자식 Chrome 렌더러·vite 자식까지) */
export function killTree(pid: number | undefined): void {
  if (!pid) return;
  try {
    if (process.platform === 'win32')
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore',
        timeout: 15_000,
      });
    else {
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {
        process.kill(pid, 'SIGKILL');
      }
    }
  } catch {
    /* 이미 꺼짐 */
  }
}

/** 시작 전 정리: 남은 프로세스를 끄고, 끈 목록을 돌려준다(보고용) */
export function cleanupLeftovers(root: string): ProcRow[] {
  const found = pickLeftovers(listProcesses(), root);
  for (const p of found) killTree(p.pid);
  return found;
}

/** 남은 임시 프로필 폴더(os.tmpdir 아래 접두사) 지우기. 지운 개수 */
export function cleanupTempProfiles(tmpdir: string): number {
  let n = 0;
  try {
    for (const name of fs.readdirSync(tmpdir)) {
      if (!name.startsWith(CHROME_PROFILE_PREFIX)) continue;
      try {
        fs.rmSync(path.join(tmpdir, name), { recursive: true, force: true });
        n++;
      } catch {
        /* 아직 쓰는 중이면 둔다 */
      }
    }
  } catch {
    /* 읽지 못하면 건너뜀 */
  }
  return n;
}

// ── P37 A-2 화면별 시간 ─────────────────────────────────────────

/** 캡처·검사 하나의 시간 기록(docs/review/screens-timing.json, git 제외) */
export interface StepTiming {
  label: string;
  group: string;
  /** 시작 시각(ISO) */
  start: string;
  ms: number;
  ok: boolean;
  /** P38 A-1 한 조합 안 단계별 시간(ms): open(페이지 열기) · wait(준비 기다림) · check(검사·캡처) */
  phases?: Record<string, number>;
}
export const TIMING_FILE = path.join('docs', 'review', 'screens-timing.json');

/** 단계 이름 → 묶음(P28·P29… / 기본 캡처). 단계 이름 규칙은 screens.ts의 step() 호출 */
export function timingGroup(label: string): string {
  const m = /^(P\d+(?:\.\d+)?)\b/.exec(label);
  if (m) return m[1]!;
  if (label.startsWith('탭 ')) return 'P28.2 탭';
  if (label.startsWith('용어 사전')) return 'P29';
  return '기본 캡처(S01~S17)';
}

/** 오래 걸린 n개 + 묶음별 합계(콘솔 표) */
export function timingSummary(rows: readonly StepTiming[], n = 10): string {
  const top = [...rows].sort((a, b) => b.ms - a.ms).slice(0, n);
  const groups = new Map<string, { ms: number; count: number }>();
  for (const r of rows) {
    const g = groups.get(r.group) ?? { ms: 0, count: 0 };
    g.ms += r.ms;
    g.count++;
    groups.set(r.group, g);
  }
  const sec = (ms: number) => (ms / 1000).toFixed(1);
  return [
    `오래 걸린 ${top.length}개`,
    '| 단계 | 초 | 결과 |',
    '|---|---:|---|',
    ...top.map((r) => `| ${r.label} | ${sec(r.ms)} | ${r.ok ? '통과' : '실패'} |`),
    '',
    '묶음별 합계',
    '| 묶음 | 단계 수 | 초 |',
    '|---|---:|---:|',
    ...[...groups].sort((a, b) => b[1].ms - a[1].ms).map(([g, v]) => `| ${g} | ${v.count} | ${sec(v.ms)} |`),
    `| 합계 | ${rows.length} | ${sec(rows.reduce((s, r) => s + r.ms, 0))} |`,
  ].join('\n');
}

/** P28 묶음 안 내역: 화면별·폭별·패널 상태별 합계(라벨 'P28 {화면} {폭} {패널}') */
export function p28Breakdown(rows: readonly StepTiming[]): Record<'screen' | 'width' | 'panel', { key: string; count: number; ms: number }[]> {
  const out = { screen: new Map<string, number[]>(), width: new Map<string, number[]>(), panel: new Map<string, number[]>() };
  for (const r of rows) {
    const m = /^P28 (\S+) (\d+) (\S+)$/.exec(r.label);
    if (!m) continue;
    for (const [k, v] of [['screen', m[1]!], ['width', m[2]!], ['panel', m[3]!]] as const) out[k].set(v, [...(out[k].get(v) ?? []), r.ms]);
  }
  const rowsOf = (mp: Map<string, number[]>) =>
    [...mp].map(([key, ms]) => ({ key, count: ms.length, ms: ms.reduce((s, x) => s + x, 0) })).sort((a, b) => b.ms - a.ms);
  return { screen: rowsOf(out.screen), width: rowsOf(out.width), panel: rowsOf(out.panel) };
}

export type StepFailure = { label: string; reason: string };
export function failuresMarkdown(fails: readonly StepFailure[]): string {
  return fails.length ? fails.map((f) => `- ${f.label}: ${f.reason}`).join('\n') : '- 없음';
}
