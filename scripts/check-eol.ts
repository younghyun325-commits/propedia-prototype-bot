/**
 * P35 A-3 줄바꿈 지키기: npm run check:eol (verify·pre-commit 훅이 돈다)
 * 저장소 텍스트 파일(.gitattributes에서 -text가 아닌 파일) 중 CRLF가 하나라도 있으면 실패한다.
 *  - 추적 중인 파일: `git ls-files --eol`의 i/(색인)·w/(작업 트리) 칸
 *  - 아직 추적하지 않은 새 파일(git ls-files --others --exclude-standard): 내용을 직접 읽어 \r\n을 찾는다
 * `-- --fix`: 찾은 파일의 줄바꿈만 LF로 바꾼다(내용은 그대로). 이 환경(Windows, core.autocrlf=true)의 편집 도구는 파일을 CRLF로 저장한다 —
 *   P34 CRLF 사고와 같은 일이 다시 나지 않게, 편집 뒤 이 검사가 커밋 전에 막는다.
 * public/data/map/**·vendor/map-origin/**은 바이트 그대로 두는 파일(-text, sha256 대조)이라 검사하지 않는다.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface EolRow {
  index: string;
  worktree: string;
  attr: string;
  file: string;
}

/** `git ls-files --eol` 한 줄 → 칸(경로에 공백이 있어도 탭 뒤 전부가 경로) */
export function parseEolLine(line: string): EolRow | null {
  const tab = line.indexOf('\t');
  if (tab < 0) return null;
  const [index = '', worktree = '', attr = ''] = line.slice(0, tab).trim().split(/\s+/);
  return { index, worktree, attr, file: line.slice(tab + 1) };
}

const isCrlf = (eol: string) => /crlf|mixed/.test(eol);

/** 순수: 줄바꿈 문제가 있는 텍스트 파일(-text는 빼고) */
export function crlfOffenders(rows: readonly EolRow[]): { file: string; where: ('색인' | '작업 트리')[] }[] {
  const out: { file: string; where: ('색인' | '작업 트리')[] }[] = [];
  for (const r of rows) {
    if (r.attr.includes('-text')) continue;
    const where: ('색인' | '작업 트리')[] = [];
    if (isCrlf(r.index)) where.push('색인');
    if (isCrlf(r.worktree)) where.push('작업 트리');
    if (where.length) out.push({ file: r.file, where });
  }
  return out;
}

/** 내용에 CRLF가 있는가(새 파일용). NUL이 있으면 이진 파일로 보고 건너뜀 */
export function hasCrlf(buf: Buffer): boolean {
  if (buf.includes(0)) return false;
  return buf.includes('\r\n');
}

function git(args: string[], cwd: string): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

const TEXT_EXT = /\.(ts|tsx|js|mjs|cjs|json|geojson|ya?ml|md|css|html|txt|csv|svg)$/i;

export function findCrlf(root: string): { file: string; where: string[] }[] {
  const rows = git(['ls-files', '--eol'], root)
    .split('\n')
    .map(parseEolLine)
    .filter((r): r is EolRow => r !== null);
  const out: { file: string; where: string[] }[] = crlfOffenders(rows);
  const untracked = git(['ls-files', '--others', '--exclude-standard'], root).split('\n').filter((f) => f && TEXT_EXT.test(f));
  for (const f of untracked) {
    const p = path.join(root, f);
    if (fs.existsSync(p) && hasCrlf(fs.readFileSync(p))) out.push({ file: f, where: ['새 파일'] });
  }
  return out;
}

/**
 * P38 A-3 package.json 형식(sed·스크립트 수정의 흔한 흔적을 막는다): 2칸 들여쓰기, 탭 없음, 끝 줄바꿈 정확히 1개,
 * JSON.stringify(값, null, 2) + '\n'과 글자 그대로 같아야 한다(npm이 쓰는 형식). 문제 목록을 돌려준다(빈 배열 = 통과).
 */
export function packageJsonFormatProblems(text: string): string[] {
  const out: string[] = [];
  if (text.includes('\r')) out.push('CR(\\r) 줄바꿈이 있어요');
  if (text.includes('\t')) out.push('탭 들여쓰기가 있어요(2칸 공백만)');
  if (!text.endsWith('\n')) out.push('끝 줄바꿈이 없어요');
  else if (text.endsWith('\n\n')) out.push('끝 줄바꿈이 2개 이상이에요');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    out.push('JSON으로 읽을 수 없어요');
    return out;
  }
  if (!out.length && text !== `${JSON.stringify(parsed, null, 2)}\n`) out.push('2칸 들여쓰기 형식(JSON.stringify(값, null, 2))과 달라요');
  return out;
}

function main(): void {
  const root = process.cwd();
  const fix = process.argv.includes('--fix');
  const pkgProblems = packageJsonFormatProblems(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (pkgProblems.length) {
    console.error(`package.json 형식 문제(편집 도구로 고쳐 주세요 — 스크립트 치환 금지):\n${pkgProblems.map((p) => `  ${p}`).join('\n')}`);
    process.exit(1);
  }
  const bad = findCrlf(root);
  if (!bad.length) {
    console.log('줄바꿈 검사: CRLF 텍스트 파일 없음 · package.json 형식 통과');
    return;
  }
  if (fix) {
    let n = 0;
    for (const b of bad) {
      const p = path.join(root, b.file);
      if (!fs.existsSync(p)) continue;
      const buf = fs.readFileSync(p);
      if (buf.includes(0)) continue;
      fs.writeFileSync(p, buf.toString('utf8').replace(/\r\n/g, '\n'));
      n++;
    }
    console.log(`줄바꿈을 LF로 바꿨어요: ${n}개 파일(작업 트리)`);
    const left = findCrlf(root).filter((b) => b.where.includes('색인'));
    if (left.length) {
      console.error(`색인(커밋될 내용)에 CRLF가 남은 파일 ${left.length}개 — git add로 다시 올려 주세요:`);
      for (const b of left) console.error(`  ${b.file}`);
      process.exit(1);
    }
    return;
  }
  console.error(`CRLF 줄바꿈이 있는 텍스트 파일 ${bad.length}개(npm run check:eol -- --fix로 LF로 바꿀 수 있어요):`);
  for (const b of bad.slice(0, 50)) console.error(`  ${b.file} (${b.where.join('·')})`);
  if (bad.length > 50) console.error(`  … 외 ${bad.length - 50}개`);
  process.exit(1);
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
