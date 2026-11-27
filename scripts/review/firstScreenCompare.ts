/**
 * P59 1-1(D218) `npm run size:compare -- <기준 dist> [<새 dist, 기본 dist>]` — 첫 화면 JS(엔트리 + 정적 import, check:dist `firstScreenJs`와 같은 파일)를
 * **내용으로** 비교한다. 묶음 파일 이름의 해시(`이름-XXXXXXXX.js`)와 그 이름을 가리키는 글을 `이름-HASH.js`로 바꾼 뒤 파일마다 같은지 본다.
 *  - 정규화한 내용이 모두 같으면 gzip 크기가 달라도 통과("내용 같음" — 해시 글자 압축 차이일 뿐)
 *  - 하나라도 다르면 지금처럼 gzip 증가 0이 기준(새 gzip ≤ 기준 gzip)
 * 네트워크 없음. 결과는 표로 출력, 실패면 exit 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { firstScreenJs } from '../check-dist';

/** Vite 묶음 이름 해시(파일 이름 끝 `-` + 8글자) */
export const HASH_RE = /-[A-Za-z0-9_-]{8}(\.(?:js|css|woff2?|png|svg|webp|json))/g;
export const normalizeHashes = (s: string): string => s.replace(HASH_RE, '-HASH$1');

export interface FirstScreenFile {
  /** 해시를 지운 이름 */
  name: string;
  file: string;
  gzip: number;
  text: string;
}

export function firstScreenFiles(dist: string): FirstScreenFile[] {
  return firstScreenJs(dist)
    .files.map((f) => ({ name: normalizeHashes(f.file), file: f.file, gzip: f.gzip, text: normalizeHashes(fs.readFileSync(path.join(dist, f.file), 'utf8')) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface CompareResult {
  same: boolean;
  ok: boolean;
  baseGzip: number;
  nextGzip: number;
  /** 정규화한 뒤에도 내용이 다른 파일(새로 생기거나 없어진 파일 포함) */
  changed: string[];
}

export function compareFirstScreen(base: readonly FirstScreenFile[], next: readonly FirstScreenFile[]): CompareResult {
  const a = new Map(base.map((f) => [f.name, f.text]));
  const b = new Map(next.map((f) => [f.name, f.text]));
  const changed = [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k)).sort();
  const baseGzip = base.reduce((s, f) => s + f.gzip, 0);
  const nextGzip = next.reduce((s, f) => s + f.gzip, 0);
  const same = changed.length === 0;
  return { same, ok: same || nextGzip <= baseGzip, baseGzip, nextGzip, changed };
}

export function compareText(r: CompareResult): string {
  const kb = (n: number) => (n / 1000).toFixed(2);
  return [
    `첫 화면 JS 내용 비교(해시 정규화): ${r.same ? '내용 같음' : `내용 다름 ${r.changed.length}개 파일`}`,
    `gzip 기준 ${kb(r.baseGzip)}KB → 새 ${kb(r.nextGzip)}KB (${r.nextGzip - r.baseGzip >= 0 ? '+' : ''}${r.nextGzip - r.baseGzip}바이트)`,
    ...r.changed.map((c) => `- 다름: ${c}`),
    `판정: ${r.ok ? '통과' : '실패'}(${r.same ? '내용이 같으면 크기 차이는 해시 글자 압축 차이' : '내용이 다르면 gzip 증가 0이 기준'})`,
  ].join('\n');
}

function main(): void {
  const [baseArg, nextArg] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!baseArg) {
    console.error('size:compare: 기준 dist 경로가 필요해요 — npm run size:compare -- <기준 dist> [<새 dist>]');
    process.exit(1);
  }
  const base = path.resolve(baseArg);
  const next = path.resolve(nextArg ?? 'dist');
  for (const d of [base, next])
    if (!fs.existsSync(path.join(d, 'index.html'))) {
      console.error(`size:compare: ${d}에 빌드가 없어요`);
      process.exit(1);
    }
  const r = compareFirstScreen(firstScreenFiles(base), firstScreenFiles(next));
  console.log(compareText(r));
  if (!r.ok) process.exit(1);
}

// gzip 함수는 check-dist와 같은 -9(테스트에서 바로 쓰려고 다시 내보냄)
export const gzip9 = (s: string | Buffer): number => zlib.gzipSync(s, { level: 9 }).length;

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
