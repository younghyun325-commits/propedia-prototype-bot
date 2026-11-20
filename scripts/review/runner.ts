/**
 * P33 A-2 `review:screens` 실행 도구(순수 함수 + 프로세스 정리). tests/p33-review-runner.test.ts가 검사한다.
 * - 화면 하나당 시간 제한(`SCREEN_TIMEOUT_MS`): 넘으면 그 화면을 실패로 적고 다음 화면으로 간다(전체를 멈추지 않음).
 * - DevTools 명령 하나당 시간 제한(`CDP_TIMEOUT_MS`): 응답이 오지 않는 명령이 화면 전체를 붙잡지 않게.
 * - 끝날 때(성공·실패 모두) 미리보기 서버·헤드리스 Chrome을 프로세스 트리째 끈다(Windows `taskkill /T /F`).
 * - 시작할 때 이전 실행이 남긴 미리보기 서버(4180~4189)·Chrome(임시 프로필 'propedia-review-chrome-')을 찾아 끄고 알린다.
 * - 부분 실행(REVIEW_ONLY)은 자기 보고서만 쓴다(`reportAllowed`). 전체 실행만 INDEX·LAYOUT을 쓴다.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const SCREEN_TIMEOUT_MS = 60_000;
export const CDP_TIMEOUT_MS = 30_000;
export const CHROME_PROFILE_PREFIX = 'propedia-review-chrome-';
export const PREVIEW_PORTS = [4180, 4189] as const;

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
export const REVIEW_MODES = ['p28', 'tabs', 'p29', 'p30', 'p31', 'p32', 'p33', 'p34', 'p35'] as const;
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
  'LAYOUT.md': [],
  'LAYOUT_P28.md': ['p28'],
  'TABS_P28_2.md': ['p28', 'tabs'],
  'TERM_P29.md': ['p29'],
  'REG_P30.md': ['p30'],
  // P35: 3D 버튼이 생겨 지도 오른쪽 위 버튼 겹침을 3D 버튼까지 다시 잰다(p35 실행도 이 보고서를 쓴다)
  'STACK_P31.md': ['p31', 'p35'],
  'MAP_P33.md': ['p33'],
  'AGE_P34.md': ['p34'],
  'VIEW3D_P35.md': ['p35'],
};

export function reportAllowed(file: string, mode: ReviewMode): boolean {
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

export type StepFailure = { label: string; reason: string };
export function failuresMarkdown(fails: readonly StepFailure[]): string {
  return fails.length ? fails.map((f) => `- ${f.label}: ${f.reason}`).join('\n') : '- 없음';
}
