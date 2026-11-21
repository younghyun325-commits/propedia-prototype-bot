/**
 * P24·P35 커밋 전 검사: npm run verify
 * 단계를 차례로 돌리고(하나라도 실패하면 거기서 멈춤) 끝에 단계별 시간 표를 출력한다(P35 A-1 시간 기록용).
 * 단계: check:eol → lint → test → build → check:dist --strict → check:secrets → review:expected --check → future:check
 * 각 단계는 npm 스크립트를 그대로 부른다(OS 상관없이 npm 실행 파일을 shell로 찾음).
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const VERIFY_STEPS: readonly { name: string; args: string[] }[] = [
  { name: 'check:eol', args: ['run', 'check:eol'] },
  { name: 'lint', args: ['run', 'lint'] },
  { name: 'test', args: ['test'] },
  { name: 'build', args: ['run', 'build'] },
  { name: 'check:dist --strict', args: ['run', 'check:dist', '--', '--strict'] },
  { name: 'check:secrets', args: ['run', 'check:secrets'] },
  { name: 'review:expected --check', args: ['run', 'review:expected', '--', '--check'] },
  // P36 C-3 미래 사업·고시 등록함 검사(사업 0개면 바로 통과)
  { name: 'future:check', args: ['run', 'future:check'] },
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

function main(): void {
  const rows: { name: string; sec: number; ok: boolean }[] = [];
  for (const s of VERIFY_STEPS) {
    console.log(`\n[verify] ${s.name}`);
    const t0 = Date.now();
    // 단계 인자는 위 고정 목록뿐이라 한 줄 명령으로 넘긴다(shell + 인자 배열은 Node가 경고함)
    const r = spawnSync(`npm ${s.args.join(' ')}`, { stdio: 'inherit', shell: true });
    const ok = r.status === 0;
    rows.push({ name: s.name, sec: (Date.now() - t0) / 1000, ok });
    if (!ok) {
      console.log(`\n${timingTable(rows)}`);
      console.error(`\n[verify] ${s.name} 실패 — 여기서 멈춰요`);
      process.exit(r.status ?? 1);
    }
  }
  console.log(`\n[verify] 모두 통과\n${timingTable(rows)}`);
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
