/**
 * P63-0 §6 `npm run release:rehearse [-- --base <기준 dist> --verify-log <verify 출력 파일>]` → docs/review/RELEASE_REHEARSAL.md(한 장).
 * **배포하거나 설정을 바꾸지 않는다** — 읽기·확인 명령만 차례로 돌려 결과를 적는다. verify에는 넣지 않는다(D243 — 네트워크·시간).
 *  1. check:release --preview · check:release(운영 기준) — 막는 관문 목록
 *  2. basemap:check · mcp:check-remote(운영 주소)
 *  3. size:compare(--base로 준 직전 운영 커밋 dist ↔ 지금 dist, 없으면 건너뜀)
 *  4. 공개 문구·보안 점검 요약(docs/review/PUBLIC_TEXT_P63.md·EXTERNAL_REQUESTS.md 첫 표에서)
 *  5. 운영 커밋(응답 헤더 x-propedia-build) · bundleVersion(mcp:check-remote initialize 줄) · 테스트 수(vitest list)
 *  6. verify 단계별 시간·기기 부하(--verify-log로 준 출력에서)
 *  + 되돌리는 방법(실행하지 않음 — 이전 운영 커밋 해시와 확인 방법).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { getPublicOrigin } from '../../api/_lib/origin';

/** A01 D269: 확인할 사이트 주소 = PUBLIC_SITE_URL(→ Vercel 주소 → 로컬). 원본 운영 주소를 코드에 두지 않는다. 배포 자체는 H-63 전 금지(scripts/guard/deployGate.ts) */
export const PROD = getPublicOrigin('link');
/** 안내 문장의 Vercel 프로젝트 이름(환경 변수 VERCEL_PROJECT_NAME, 없으면 자리 글 — 새 프로젝트는 H-63) */
const VERCEL_PROJECT = process.env.VERCEL_PROJECT_NAME?.trim() || '<이 사이트의 Vercel 프로젝트>';
const run = (cmd: string) => {
  const r = spawnSync(cmd, { shell: true, encoding: 'utf8', maxBuffer: 64 << 20 });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const ESC = String.fromCharCode(27);
/** 터미널 색 글자(ESC[…m)를 지운다 */
const strip = (s: string) => s.split(ESC).map((part, i) => (i === 0 ? part : part.replace(/^\[[0-9;]*m/, ''))).join('');
const tableLines = (s: string) => strip(s).split(/\r?\n/).filter((l) => /^\s*\|/.test(l));

/** check:release 출력 → 막는 관문 줄·요약 줄(판정 칸이 "막음"인 관문만 — 조건부 통과는 빼기) */
export function blockingOf(out: string): { summary: string; blocking: string[] } {
  const lines = strip(out).split(/\r?\n/);
  return {
    summary: lines.find((l) => /막는 관문 \d+\/\d+|열린 관문 \d+\/\d+/.test(l))?.trim() ?? '(요약 줄 없음)',
    // 미리보기 표 = 번호|상태|보류|판정|제목(판정 "막음"), 운영(정식) 표 = 번호|상태|제목|영향 파일(상태 "열림")
    blocking: lines
      .map((l) => l.split('|').map((c) => c.trim()))
      .filter((c) => /^H-\d+$/.test(c[0] ?? '') && (c[3] === '막음' || (c.length === 4 && !c[1]!.startsWith('확인'))))
      .map((c) => c[0]!),
  };
}

/** 보고서에 키 글자를 남기지 않는다(basemap:check의 "키 있음(XXXX…, n자)" 앞 글자 가리기) */
export const maskKeyText = (s: string): string => s.replace(/키 있음\([^,)…]+…/g, '키 있음(가림…');

/** verify 출력 → 단계 표와 부하 줄 */
export function verifyOf(out: string): { load: string | null; table: string[] } {
  const s = strip(out);
  const load = s.split(/\r?\n/).find((l) => l.startsWith('기기 부하:')) ?? null;
  const i = s.lastIndexOf('| 단계 | 시간(초) | 결과 |');
  return { load, table: i < 0 ? [] : s.slice(i).split(/\r?\n/).filter((l) => l.startsWith('|')) };
}

function main(): void {
  const argv = process.argv.slice(2);
  const arg = (k: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  const md: string[] = ['# 공개 리허설(release:rehearse)', '', `> \`npm run release:rehearse\`가 만든 글이다. 배포·설정 변경은 하지 않았다. 운영 주소 ${PROD}.`, ''];

  const pre = run('npm run check:release -- --preview');
  const full = run('npm run check:release');
  const p = blockingOf(pre.out);
  const f = blockingOf(full.out);
  md.push('## 1. 배포 관문', '', `- 미리보기: ${p.summary} — 막음 ${p.blocking.join(' · ') || '없음'}`, `- 운영(정식): ${f.summary} — 막음 ${f.blocking.join(' · ') || '없음'}`, '');

  const bm = run(`npm run basemap:check -- ${PROD}`);
  const mcp = run(`npm run mcp:check-remote -- ${PROD}`);
  md.push('## 2. 운영 점검', '', '### basemap:check', '', ...tableLines(maskKeyText(bm.out)), '', '### mcp:check-remote', '', ...tableLines(maskKeyText(mcp.out)), '');

  const base = arg('--base');
  md.push('## 3. 첫 화면(size:compare)', '');
  if (base && fs.existsSync(base)) {
    const sc = run(`npm run size:compare -- "${base}" dist`);
    md.push(...strip(sc.out).split(/\r?\n/).filter((l) => /첫 화면|gzip|판정/.test(l)).map((l) => `- ${l.trim()}`), '');
  } else if (fs.existsSync(path.join('docs', 'review', 'first-screen-baseline.json'))) {
    // P63-2c §5(D262) 기준 dist가 없으면 기준선 파일과 비교
    const sc = run('npm run size:compare -- --baseline dist');
    md.push(...strip(sc.out).split(/\r?\n/).filter((l) => /기준선|첫 화면|gzip|판정/.test(l)).map((l) => `- ${l.trim()}`), '');
  } else md.push('- 기준 dist를 주지 않아 건너뜀(`-- --base <직전 운영 커밋을 빌드한 dist>`).', '');

  md.push('## 4. 공개 문구·보안 요약', '');
  for (const f2 of ['docs/review/PUBLIC_TEXT_P63.md', 'docs/review/EXTERNAL_REQUESTS.md']) {
    const t = fs.existsSync(f2) ? fs.readFileSync(f2, 'utf8') : '';
    md.push(`- [${f2}](${path.basename(f2)}): ${t.split('\n').find((l) => l.startsWith('# '))?.slice(2) ?? '(없음)'}`);
  }
  md.push('');

  const head = run(`curl -sS -D - -o ${process.platform === 'win32' ? 'NUL' : '/dev/null'} "${PROD}/api/wms?layer=x"`);
  const build = /x-propedia-build:\s*(\S+)/i.exec(head.out)?.[1] ?? '(못 읽음)';
  const bv = /bundleVersion (\w+)/.exec(strip(mcp.out))?.[1] ?? '(못 읽음)';
  // 테스트 수는 verify 출력의 vitest 요약 줄에서(목록 명령은 같은 값을 주지 않아 쓰지 않음)
  const vlog0 = arg('--verify-log');
  const vt = vlog0 && fs.existsSync(vlog0) ? /Tests\s+(\d+) passed(?:\s*\|\s*(\d+) skipped)?/.exec(strip(fs.readFileSync(vlog0, 'utf8'))) : null;
  const tests = vt ? `${vt[1]}개 통과${vt[2] ? ` · ${vt[2]}개 건너뜀` : ''}(verify 출력)` : '(verify 출력을 주지 않아 못 셈)';
  md.push('## 5. 운영 커밋·묶음·테스트', '', `- 운영 커밋(x-propedia-build): ${build}`, `- bundleVersion: ${bv}`, `- 테스트: ${tests}`, '');

  const vlog = arg('--verify-log');
  md.push('## 6. verify 단계별 시간', '');
  if (vlog && fs.existsSync(vlog)) {
    const v = verifyOf(fs.readFileSync(vlog, 'utf8'));
    md.push(v.load ? `- ${v.load}` : '- 부하 줄 없음', '', ...v.table, '');
  } else md.push('- verify 출력을 주지 않아 건너뜀(`-- --verify-log <npm run verify 출력 파일>`).', '');

  md.push(
    '## 되돌리는 방법(실행하지 않음)',
    '',
    `1. 지금 운영 커밋 ${build}. 되돌릴 커밋은 바로 앞 운영 커밋(아래 "이전 운영 커밋") — \`git log --oneline origin/main\`으로 확인.`,
    `2. **영현이 직접**: Vercel 프로젝트 \`${VERCEL_PROJECT}\` → Deployments → 이전 운영 커밋의 배포 → "Promote to Production"(또는 "Instant Rollback"). 저장소는 고치지 않아도 된다.`,
    '3. 확인: `curl -s -D - -o /dev/null "' + PROD + '/api/wms?layer=x"`(GET — HEAD는 405라 이 헤더가 없음)의 `x-propedia-build`가 그 커밋인지, `npm run mcp:check-remote -- ' + PROD + '`·`npm run basemap:check -- ' + PROD + '` 통과, bundleVersion이 그 커밋의 묶음(`git show <커밋>:api/_lib/mcpBundle.js`의 `inputs-sha256` 앞 12자리)과 같은지.',
    '4. 저장소까지 되돌릴 때(영현 지시가 있을 때만): 되돌릴 커밋을 `git revert`로 새 커밋을 만들어 `v3-mcp` → `main` fast-forward push(force push 금지).',
    '5. 되돌린 뒤에는 같은 커밋이 다시 운영으로 가지 않게, 고친 커밋을 push하기 전까지 `main`에 새 push를 하지 않는다(push마다 운영 배포).',
    '',
    '**P63-2 §4-2 점검(문서·기록으로만 — 운영·Vercel 설정은 건드리지 않음)**: Vercel CLI·로그인이 없어 미리보기 배포를 승격해 보는 시험은 하지 않았다. 대신 GitHub 커밋 상태 기록(`gh api repos/<저장소>/commits/<커밋>/statuses`)으로',
    `"되돌릴 배포가 실제로 있는지"를 확인했다 — 이전 운영 커밋에 \`Vercel – ${VERCEL_PROJECT}\` 상태 success와 그 배포 화면 주소가 있으면 2의 Promote 대상이 있다는 뜻이다.`,
    '',
  );
  if (arg('--previous')) md.push(`이전 운영 커밋: ${arg('--previous')}`, '');
  if (arg('--previous-deploy')) md.push(`이전 운영 커밋의 ${VERCEL_PROJECT} 배포(성공, GitHub 상태 기록): ${arg('--previous-deploy')}`, '');
  // P63-2c §2-1 Vercel CLI(`vercel ls`·`vercel inspect`, 읽기만)로 확인한 실제 배포 주소 — 실행은 영현이 직접
  if (arg('--rollback-target')) {
    md.push(
      '**P63-2c §2-1 Vercel CLI 확인(읽기만 — `vercel ls -m githubCommitSha=…`·`vercel inspect`)**',
      '',
      `- 지금 운영 배포: ${arg('--current-deploy') ?? '(주지 않음)'}`,
      `- 되돌릴 대상(이전 운영 커밋의 Production 배포, 상태 Ready): ${arg('--rollback-target')}`,
      `- Vercel 화면: \`${VERCEL_PROJECT}\` → Deployments → 위 주소의 배포 → ⋯ → "Promote to Production"(Instant Rollback). **영현이 직접.**`,
      `- CLI로 할 경우(영현이 직접 — Claude는 이 명령을 돌리지 않는다): \`npx vercel rollback ${arg('--rollback-target')}\``,
      '- 되돌린 뒤 확인: 위 3의 명령 그대로(`x-propedia-build`가 이전 운영 커밋인지 · mcp:check-remote · basemap:check).',
      '',
    );
  }
  const out = path.join(process.cwd(), 'docs', 'review', 'RELEASE_REHEARSAL.md');
  fs.writeFileSync(out, md.join('\n'));
  console.log(`release:rehearse: ${path.relative(process.cwd(), out)} (미리보기 ${p.summary})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
