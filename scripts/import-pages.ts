/**
 * P45 C-1 `npm run import:pages`: 원본 프로토타입(propedia-pretotype-main, 읽기만)의 원문 쪽 이미지 중
 * 이 앱이 가리키는 고시·공고 쪽만 public/data/pages/<doc_id>/p###.jpg로 바이트 그대로 복사하고 manifest.json을 쓴다(D106·D107).
 *   PRETOTYPE_DIR → ../propedia-pretotype-main → ../propedia-pretotype 순서로 찾는다(import:gosi와 같음).
 * - 크기 줄이기·형식 바꾸기·자르기 없음. 복사 뒤 sha256을 원본과 다시 대조한다.
 * - 실행 시각을 쓰지 않는다(두 번 돌려 같은 결과). 목록 밖 옛 파일은 지운다(이 폴더는 이 스크립트만 쓴다).
 * - 원본 저장소에는 아무것도 쓰지 않는다(git은 rev-parse·status만).
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_PAGE_BYTES,
  MAX_TOTAL_BYTES,
  pageFileName,
  pagePublicPath,
  planPages,
  referencedPages,
  type PageEntry,
  type PagesManifest,
} from './pages/plan';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function findOrigin(root: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const cands = [
    env.PRETOTYPE_DIR ? path.resolve(root, env.PRETOTYPE_DIR) : null,
    path.resolve(root, '..', 'propedia-pretotype-main'),
    path.resolve(root, '..', 'propedia-pretotype'),
  ].filter((x): x is string => !!x);
  return cands.find((d) => fs.existsSync(path.join(d, 'public', 'pages'))) ?? null;
}

const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

function readJson(f: string): unknown {
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

function jsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...jsonFiles(p));
    else if (/\.(json|geojson)$/.test(e.name)) out.push(p);
  }
  return out.sort();
}

export interface ImportOptions {
  /** 원본 저장소(그 안 public/pages/<doc>/p###.jpg) */
  originDir: string;
  /** 원본 커밋 이름표(manifest source) */
  sourceLabel: string;
  gosiFile: string;
  /** {doc_id, pdf_page}를 찾을 다른 자료 파일·폴더 */
  refFiles: readonly string[];
  /** 결과 폴더(public/data/pages) */
  outDir: string;
  maxFileBytes?: number;
  maxTotalBytes?: number;
}

/** 계획 → (합계 상한 확인) → 복사·대조 → manifest. 합계가 넘으면 아무것도 쓰지 않고 오류 */
export function importPages(o: ImportOptions): PagesManifest {
  const gosi = readJson(o.gosiFile) as Parameters<typeof referencedPages>[0];
  const others = o.refFiles.flatMap((f) => (fs.existsSync(f) && fs.statSync(f).isDirectory() ? jsonFiles(f) : fs.existsSync(f) ? [f] : [])).map(readJson);
  const refs = referencedPages(gosi, others);
  const src = (doc: string, page: number) => path.join(o.originDir, 'public', 'pages', doc, pageFileName(page));
  const plan = planPages(
    gosi,
    refs,
    (r) => {
      const f = src(r.doc_id, r.page);
      return fs.existsSync(f) ? { bytes: fs.statSync(f).size } : null;
    },
    o.maxFileBytes ?? MAX_PAGE_BYTES,
  );
  const total = plan.copy.reduce((s, x) => s + x.bytes, 0);
  if (total > (o.maxTotalBytes ?? MAX_TOTAL_BYTES))
    throw new Error(`복사 예상 합계 ${total}바이트가 상한 ${o.maxTotalBytes ?? MAX_TOTAL_BYTES}을 넘어요. 아무것도 쓰지 않았어요.`);

  const pages: PageEntry[] = [];
  const keep = new Set<string>(['manifest.json']);
  for (const c of plan.copy) {
    const from = src(c.doc_id, c.page);
    const buf = fs.readFileSync(from);
    const rel = path.join(c.doc_id, pageFileName(c.page));
    const to = path.join(o.outDir, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    const before = fs.existsSync(to) ? sha256(fs.readFileSync(to)) : null;
    const h = sha256(buf);
    if (before !== h) fs.copyFileSync(from, to);
    const after = sha256(fs.readFileSync(to));
    if (after !== h) throw new Error(`복사한 파일이 원본과 달라요: ${rel}`);
    keep.add(rel.split(path.sep).join('/'));
    pages.push({ doc_id: c.doc_id, page: c.page, path: pagePublicPath(c.doc_id, c.page), bytes: buf.length, sha256: h });
  }
  // 목록 밖 옛 파일 지우기(이 폴더 안만)
  if (fs.existsSync(o.outDir)) {
    for (const f of jsonFilesAndAll(o.outDir)) {
      const rel = path.relative(o.outDir, f).split(path.sep).join('/');
      if (!keep.has(rel)) fs.rmSync(f);
    }
    for (const d of fs.readdirSync(o.outDir, { withFileTypes: true }))
      if (d.isDirectory() && fs.readdirSync(path.join(o.outDir, d.name)).length === 0) fs.rmdirSync(path.join(o.outDir, d.name));
  }
  const manifest: PagesManifest = { source: o.sourceLabel, rule: 'D106', pages, skipped: plan.skipped, excluded_docs: plan.excluded_docs };
  fs.mkdirSync(o.outDir, { recursive: true });
  fs.writeFileSync(path.join(o.outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return manifest;
}

function jsonFilesAndAll(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...jsonFilesAndAll(p));
    else out.push(p);
  }
  return out;
}

function main(): void {
  const origin = findOrigin(ROOT);
  if (!origin) {
    console.error('원본 프로토타입 저장소(public/pages)를 찾지 못했어요. PRETOTYPE_DIR로 경로를 지정하세요. 아무것도 쓰지 않았어요.');
    process.exit(1);
  }
  const head = spawnSync('git', ['-C', origin, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const dirty = spawnSync('git', ['-C', origin, 'status', '--porcelain', '--', 'public/pages'], { encoding: 'utf8' }).stdout.trim();
  if (dirty) {
    console.error(`원본 public/pages에 커밋되지 않은 변경이 있어요:\n${dirty}\n아무것도 쓰지 않았어요.`);
    process.exit(1);
  }
  const m = importPages({
    originDir: origin,
    sourceLabel: `${path.basename(origin)} ${head}`,
    gosiFile: path.join(ROOT, 'public', 'data', 'gangnam', 'gosi.json'),
    refFiles: [
      path.join(ROOT, 'public', 'data', 'map'),
      path.join(ROOT, 'public', 'data', 'gangnam', 'gosi-feed-inbox.json'),
      path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json'),
    ],
    outDir: path.join(ROOT, 'public', 'data', 'pages'),
  });
  const byDoc = new Map<string, { n: number; bytes: number }>();
  for (const p of m.pages) {
    const r = byDoc.get(p.doc_id) ?? { n: 0, bytes: 0 };
    r.n++;
    r.bytes += p.bytes;
    byDoc.set(p.doc_id, r);
  }
  console.log('| 문서 | 쪽 수 | 바이트 |\n|---|---:|---:|');
  for (const [d, r] of byDoc) console.log(`| ${d} | ${r.n} | ${r.bytes.toLocaleString('en-US')} |`);
  const total = m.pages.reduce((s, x) => s + x.bytes, 0);
  console.log(`합계 ${m.pages.length}쪽 · ${total.toLocaleString('en-US')}바이트 · 건너뜀 ${m.skipped.length}`);
  const why = new Map<string, number>();
  for (const s of m.skipped) why.set(s.reason, (why.get(s.reason) ?? 0) + 1);
  console.log(`건너뜀 사유: ${[...why].map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}`);
  console.log(`→ public/data/pages/manifest.json (원본 ${m.source})`);
}

if (process.argv[1] && /import-pages\.ts$/.test(process.argv[1])) main();
