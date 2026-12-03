/**
 * P42 A-7 npm run size:report — 크기를 한 방법(gzip -9, 1KB = 1,000바이트)으로 재서 표로 찍는다. 이후 보고서의 크기는 모두 이 명령 값을 쓴다.
 * 재는 것: dist의 엔트리 묶음 · 첫 화면 JS(엔트리 + 정적 import, check:dist와 같은 함수) · 지도 묶음(ListMap) · 지연 묶음(DS8: 새 셸·지도·목록·상세·요청·결제·운영 콘솔)
 * · api/_lib/mcpBundle.js(원본 크기·gzip -9). 묶음은 빌드가 남긴 .vite/chunk-report.json의 facade(입구 파일)로 찾는다.
 * `npm run build` 뒤에 돌린다. `-- --dir <폴더>`로 다른 빌드 폴더, `-- --json`이면 JSON 한 줄.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { firstScreenJs } from '../check-dist';

export interface SizeRow {
  name: string;
  /** 묶음 파일(dist 기준) 또는 저장소 경로. 못 찾으면 null */
  file: string | null;
  raw: number | null;
  gzip: number | null;
}

/** 지연 묶음 이름 → 입구 파일(facade) */
// DS8: 옛 화면(시트·미리보기·설정·상단 바·패널 등)을 지워 새 화면 묶음을 잰다
export const LAZY_TARGETS: readonly [string, string][] = [
  ['새 셸(V2Pages)', 'src/app/v2/V2Pages.tsx'],
  ['지도·목록(ListV2)', 'src/app/v2/list/ListV2.tsx'],
  ['상세(ListDetail)', 'src/app/v2/list/ListDetail.tsx'],
  ['상세 아래쪽(DetailLower)', 'src/app/v2/list/DetailLower.tsx'],
  ['요청 만들기(CheckNewV2)', 'src/app/v2/req/CheckNewV2.tsx'],
  ['결제(PayV2)', 'src/app/v2/req/PayV2.tsx'],
  ['운영 콘솔(OpsPage)', 'src/features/auth/OpsPage.tsx'],
];
export const MAP_TARGET = 'src/app/v2/list/ListMap.tsx';
export const MCP_BUNDLE = path.join('api', '_lib', 'mcpBundle.js');

const gz = (buf: Buffer) => zlib.gzipSync(buf, { level: 9 }).length;
interface Chunk {
  file: string;
  isEntry: boolean;
  facade: string | null;
}

export function sizeReport(root: string, distDir: string): SizeRow[] {
  const rows: SizeRow[] = [];
  const reportPath = path.join(root, '.vite', 'chunk-report.json');
  const chunks: Chunk[] = fs.existsSync(reportPath) ? (JSON.parse(fs.readFileSync(reportPath, 'utf8')) as { chunks: Chunk[] }).chunks : [];
  const one = (name: string, c: Chunk | undefined): SizeRow => {
    const abs = c ? path.join(distDir, c.file) : null;
    if (!c || !abs || !fs.existsSync(abs)) return { name, file: null, raw: null, gzip: null };
    const b = fs.readFileSync(abs);
    return { name, file: c.file, raw: b.length, gzip: gz(b) };
  };
  rows.push(one('엔트리 묶음', chunks.find((c) => c.isEntry)));
  const fs1 = firstScreenJs(distDir);
  rows.push({ name: `첫 화면 JS(엔트리 + 정적 import ${fs1.files.length}개)`, file: null, raw: null, gzip: fs1.gzipTotal });
  rows.push(one('지도 묶음(ListMap)', chunks.find((c) => c.facade === MAP_TARGET)));
  for (const [name, facade] of LAZY_TARGETS) rows.push(one(name, chunks.find((c) => c.facade === facade)));
  const mcp = path.join(root, MCP_BUNDLE);
  if (fs.existsSync(mcp)) {
    const b = fs.readFileSync(mcp);
    rows.push({ name: 'api/_lib/mcpBundle.js', file: MCP_BUNDLE.split(path.sep).join('/'), raw: b.length, gzip: gz(b) });
  }
  return rows;
}

const kb = (n: number | null) => (n === null ? '—' : (n / 1000).toFixed(2));
export function sizeTable(rows: readonly SizeRow[]): string {
  const lines = ['| 무엇 | 원본(KB) | gzip -9(KB) | 파일 |', '|---|---:|---:|---|'];
  for (const r of rows) lines.push(`| ${r.name} | ${kb(r.raw)} | ${kb(r.gzip)} | ${r.file ?? (r.gzip === null ? '없음' : '')} |`);
  return lines.join('\n');
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const root = process.cwd();
  const i = process.argv.indexOf('--dir');
  const dist = path.resolve(root, i > 0 ? process.argv[i + 1]! : 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.error(`size:report: ${dist}에 빌드가 없어요. npm run build를 먼저 돌려 주세요.`);
    process.exit(1);
  }
  const rows = sizeReport(root, dist);
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else console.log(`size:report (gzip -9, 1KB = 1,000바이트, ${path.relative(root, dist) || '.'})\n\n${sizeTable(rows)}`);
}
