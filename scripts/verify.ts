/**
 * P24·P35 커밋 전 검사: npm run verify
 * 단계를 차례로 돌리고(하나라도 실패하면 거기서 멈춤) 끝에 단계별 시간 표를 출력한다(P35 A-1 시간 기록용).
 * 단계: check:eol → lint → test → build:mcp --check(P42) → build → check:dist --strict → check:secrets → review:expected --check → future:check → check:persona-rules(P53) → check:media(P57)
 * 각 단계는 npm 스크립트를 그대로 부른다(OS 상관없이 npm 실행 파일을 shell로 찾음).
 *
 * P40 A-1 기기 부하 한 줄: 단계를 시작하기 직전 LOAD_WINDOW_SEC(10초) 동안 이 verify는 기다리기만 하고, 그동안 기기 전체가 쓴 CPU(코어·초)를
 * os.cpus() 시간 차이로 잰다(= verify와 상관없는 프로세스가 쓴 CPU). 논리 코어 수와 node 프로세스 수(그중 명령줄에 vite가 든 것)를 함께 적고,
 * 코어 1개분(10코어·초)을 넘으면 "부하 있음". 목표 시간 판정은 "부하 없음" 측정으로만 한다(부하 있음이면 "판정 보류").
 */
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** 부하를 재는 시간(초) */
export const LOAD_WINDOW_SEC = 10;
/** 부하 있음 기준: 재는 동안 평균 코어 1개분 넘게 쓰면 */
export const LOAD_BUSY_CORES = 1;

export interface CpuTimes {
  idle: number;
  total: number;
}
export interface LoadSample {
  /** 재는 동안 기기 전체가 쓴 CPU(코어·초) */
  busyCoreSec: number;
  windowSec: number;
  cores: number;
  /** node 프로세스 수(이 verify 실행 포함). 못 세면 null */
  nodeCount: number | null;
  /** 그중 명령줄에 vite가 든 프로세스 수. 못 세면 null */
  viteCount: number | null;
}

export function cpuSnapshot(cpus: readonly { times: Record<string, number> }[] = os.cpus()): CpuTimes[] {
  return cpus.map((c) => {
    const t = c.times;
    const total = Object.values(t).reduce((a, x) => a + x, 0);
    return { idle: t.idle ?? 0, total };
  });
}

/** 두 스냅샷 사이에 쓴 CPU(코어·초, ms → 초) */
export function busyCoreSec(before: readonly CpuTimes[], after: readonly CpuTimes[]): number {
  let busy = 0;
  for (let i = 0; i < Math.min(before.length, after.length); i++) {
    const dt = after[i]!.total - before[i]!.total;
    const di = after[i]!.idle - before[i]!.idle;
    busy += Math.max(0, dt - di);
  }
  return busy / 1000;
}

export const isLoaded = (s: Pick<LoadSample, 'busyCoreSec' | 'windowSec'>): boolean =>
  s.busyCoreSec > s.windowSec * LOAD_BUSY_CORES;

/** 시간표 맨 위 한 줄 */
export function loadLine(s: LoadSample): string {
  const avg = s.windowSec > 0 ? s.busyCoreSec / s.windowSec : 0;
  const pct = s.cores > 0 ? (avg / s.cores) * 100 : 0;
  const procs =
    s.nodeCount === null ? 'node 프로세스 수 모름' : `node 프로세스 ${s.nodeCount}개(이 verify 포함, 그중 vite ${s.viteCount ?? '?'}개)`;
  return `기기 부하: 시작 전 ${s.windowSec}초 동안 CPU ${s.busyCoreSec.toFixed(1)}코어·초(평균 ${avg.toFixed(2)}코어, 전체의 ${pct.toFixed(1)}%) · 논리 코어 ${s.cores}개 · ${procs} · ${isLoaded(s) ? '부하 있음' : '부하 없음'}`;
}

/** node 프로세스 수와 그중 vite(명령줄) 수. Windows는 PowerShell CIM, 그 밖은 ps */
export function countNodeProcs(): { node: number; vite: number } | null {
  try {
    if (process.platform === 'win32') {
      const r = spawnSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          "$p = @(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\"); \"$($p.Count) $(@($p | Where-Object { $_.CommandLine -match 'vite' }).Count)\"",
        ],
        { encoding: 'utf8' },
      );
      const m = /(\d+)\s+(\d+)/.exec(r.stdout ?? '');
      return m ? { node: Number(m[1]), vite: Number(m[2]) } : null;
    }
    const r = spawnSync('ps', ['-eo', 'comm=,args='], { encoding: 'utf8' });
    const lines = (r.stdout ?? '').split('\n').filter((l) => /^node\b/.test(l.trim()));
    return { node: lines.length, vite: lines.filter((l) => l.includes('vite')).length };
  } catch {
    return null;
  }
}

/**
 * P63-2 §5-1 남은 화면 검사 프로세스: 헤드리스 Chrome(--headless + --remote-debugging-port)과 미리보기 서버(vite preview).
 * review:screens가 끝난 뒤에도 남아 있으면 verify 시간이 늘어난다 — 알리기만 하고 끄지 않는다. 못 세면 null.
 */
export function countLeftovers(): { headlessChrome: number; previews: number } | null {
  try {
    if (process.platform === 'win32') {
      const r = spawnSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          "$c = @(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match '--headless' -and $_.CommandLine -match '--remote-debugging-port' }); $v = @(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -match 'vite' -and $_.CommandLine -match 'preview' }); \"$($c.Count) $($v.Count)\"",
        ],
        { encoding: 'utf8' },
      );
      const m = /(\d+)\s+(\d+)/.exec(r.stdout ?? '');
      return m ? { headlessChrome: Number(m[1]), previews: Number(m[2]) } : null;
    }
    const r = spawnSync('ps', ['-eo', 'args='], { encoding: 'utf8' });
    const lines = (r.stdout ?? '').split('\n');
    return {
      headlessChrome: lines.filter((l) => /chrom/i.test(l) && l.includes('--headless') && l.includes('--remote-debugging-port')).length,
      previews: lines.filter((l) => l.includes('vite') && l.includes('preview')).length,
    };
  } catch {
    return null;
  }
}

/** 남은 프로세스 경고 한 줄(없으면 null) */
export function leftoverLine(c: { headlessChrome: number; previews: number } | null): string | null {
  if (!c || (c.headlessChrome === 0 && c.previews === 0)) return null;
  return `[verify] 경고: 남은 화면 검사 프로세스가 있어요 — 헤드리스 Chrome ${c.headlessChrome}개 · 미리보기 서버 ${c.previews}개. 시간이 늘 수 있어요(자동으로 끄지 않음 — 다 쓴 것이면 직접 끄세요).`;
}

async function sampleLoad(windowSec = LOAD_WINDOW_SEC): Promise<LoadSample> {
  const procs = countNodeProcs();
  const a = cpuSnapshot();
  await new Promise((r) => setTimeout(r, windowSec * 1000));
  const b = cpuSnapshot();
  return { busyCoreSec: busyCoreSec(a, b), windowSec, cores: a.length, nodeCount: procs?.node ?? null, viteCount: procs?.vite ?? null };
}

export const VERIFY_STEPS: readonly { name: string; args: string[] }[] = [
  // P42 A-6 서버 함수 묶음을 실제로 다시 묶어 저장소의 것과 같은지(테스트는 머리의 해시만 본다).
  // P63-0 §6 맨 앞으로 — 묶음이 오래됐으면 테스트(약 2분)를 기다리지 않고 바로 멈추고 "npm run build:mcp를 먼저"라고 알린다(자동으로 다시 묶지 않음)
  { name: 'build:mcp --check', args: ['run', 'build:mcp', '--', '--check'] },
  // A08-2 서버 함수 묶음(api/_lib/serverBundle.js)도 같은 방식
  { name: 'build:server --check', args: ['run', 'build:server', '--', '--check'] },
  { name: 'check:eol', args: ['run', 'check:eol'] },
  { name: 'lint', args: ['run', 'lint'] },
  { name: 'test', args: ['test'] },
  { name: 'build', args: ['run', 'build'] },
  { name: 'check:dist --strict', args: ['run', 'check:dist', '--', '--strict'] },
  { name: 'check:secrets', args: ['run', 'check:secrets'] },
  { name: 'review:expected --check', args: ['run', 'review:expected', '--', '--check'] },
  // P36 C-3 미래 사업·고시 등록함 검사(사업 0개면 바로 통과)
  { name: 'future:check', args: ['run', 'future:check'] },
  // P53 4-3 목적별 규칙 틀(data/rules/persona-rules.yaml) 검사
  { name: 'check:persona-rules', args: ['run', 'check:persona-rules'] },
  // P57 조감도·평면도 기록 검사(renderings.yaml·floorplans.yaml)
  { name: 'check:media', args: ['run', 'check:media'] },
  // P58 공시지가 자료 검사(커밋된 data-src/land-price·결과 파일만 읽음 — 네트워크 없음, fetch:land-price는 verify에 넣지 않음)
  { name: 'check:land-price', args: ['run', 'check:land-price'] },
  // P60 계획 모형 검사(기록 규칙 + 결과 파일이 기록과 같은지, 가상 예시 포함 — 네트워크 없음)
  { name: 'check:massing', args: ['run', 'check:massing'] },
  // A03 단지 마스터·매칭 보고서(+ A03-2 사실 파일)가 지금 입력으로 다시 만든 것과 같은지(네트워크 없음, fetch:kapt는 넣지 않음)
  { name: 'check:complexes', args: ['run', 'check:complexes'] },
  // A04 리스트업 프리셋 8개 결과가 기대 결과 파일(tests/listup/expected)·검토 문서와 같은지(네트워크 없음)
  { name: 'review:listup --check', args: ['run', 'review:listup', '--', '--check'] },
  // DS14-C 추정가 결과·되돌려 맞추기 표가 지금 자료로 다시 만든 것과 같은지 + 아파트 오차율 중위값 10% 이하(D639, 네트워크 없음)
  { name: 'build:estimates-recent --check', args: ['run', 'build:estimates-recent', '--', '--check'] },
  // DS2-2 새 디자인 화면(ui.v2가 켜진 화면 — 지금은 /dev/ui 예시)의 쉬운 말·글 양 검사(jsdom으로 그림, 네트워크 없음)
  { name: 'copy:plain', args: ['run', 'copy:plain'] },
  { name: 'copy:budget', args: ['run', 'copy:budget'] },
  // DS5-1 G(D462) 문장 자리가 이름꼴(필요·가능·예정·에서·하면·중)로 끝나지 않는지
  { name: 'copy:sentence', args: ['run', 'copy:sentence'] },
];

export function timingTable(rows: readonly { name: string; sec: number; ok: boolean }[]): string {
  const total = rows.reduce((s, r) => s + r.sec, 0);
  return [
    '| 단계 | 시간(초) | 결과 |',
    '|---|---:|---|',
    ...rows.map((r) => `| ${r.name} | ${r.sec.toFixed(1)} | ${r.ok ? '통과' : '실패'} |`),
    `| 합계 | ${total.toFixed(1)} | |`,
  ].join('\n');
}

async function main(): Promise<void> {
  const left = leftoverLine(countLeftovers());
  if (left) console.log(left);
  console.log(`[verify] 기기 부하를 ${LOAD_WINDOW_SEC}초 동안 재요(이 동안은 아무것도 돌리지 않음)`);
  const load = loadLine(await sampleLoad());
  console.log(`[verify] ${load}`);
  const rows: { name: string; sec: number; ok: boolean }[] = [];
  for (const s of VERIFY_STEPS) {
    console.log(`\n[verify] ${s.name}`);
    const t0 = Date.now();
    // 단계 인자는 위 고정 목록뿐이라 한 줄 명령으로 넘긴다(shell + 인자 배열은 Node가 경고함)
    const r = spawnSync(`npm ${s.args.join(' ')}`, { stdio: 'inherit', shell: true });
    const ok = r.status === 0;
    rows.push({ name: s.name, sec: (Date.now() - t0) / 1000, ok });
    if (!ok) {
      console.log(`\n${load}\n${timingTable(rows)}`);
      console.error(`\n[verify] ${s.name} 실패 — 여기서 멈춰요`);
      process.exit(r.status ?? 1);
    }
  }
  console.log(`\n[verify] 모두 통과\n${load}\n${timingTable(rows)}`);
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) void main();
