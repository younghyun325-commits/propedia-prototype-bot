/**
 * P22 `npm run import:logos` — 사용자가 내려받은 은행 로고 폴더(읽기만)에서 은행마다 파일 하나를 골라 public/logos/banks/로 가공한다.
 *
 *   npm run import:logos -- --select   원본 폴더를 훑어 data-src/logos/inventory.md·selection.yaml을 다시 쓴다(가공 안 함)
 *   npm run import:logos               selection.yaml대로 public/logos/banks/<bank_key>.webp(또는 .svg)·manifest.json을 만든다
 *   --src=<폴더>                       원본 폴더(기본: ~/Downloads/bank logo → 없으면 ~/OneDrive/Downloads/bank logo)
 *
 * 원본 폴더의 파일은 수정·이동·삭제하지 않는다(읽기만). 원본 파일은 저장소에 넣지 않고 가공본만 public/logos/banks/에 둔다.
 * 기록에는 사용자 이름이 든 경로 대신 `~/Downloads/bank logo/...`로 적는다.
 *
 * 파일 고르기 규칙(pickFile, 순서대로):
 *  1. 원 안에 들어가므로 심볼(마크)형을 먼저 고른다: 파일명에 symbol·mark·icon·심볼·CI·로고마크가 있거나 가로세로 비율이 0.8~1.25.
 *  2. 심볼형이 없으면 가로형(워드마크)을 쓰되, 비율이 2.5를 넘으면 원 안에서 너무 작아져 쓰지 않는다(글자 원 유지).
 *  3. 형식은 SVG > 투명 PNG > 불투명 PNG/JPG. 같은 형식이면 해상도가 큰 것.
 *  4. 흰색·반전 버전(파일명 white·reverse·화이트·반전)은 흰 원 위에서 안 보여 고르지 않는다.
 *  5. 두 은행이 한 폴더에 든 경우: 파일명에 은행 이름(한글·영문)이 있으면 그것으로 나눈다. 그룹 공통 로고만 있으면 두 은행에 같은 로고를 쓴다
 *     (GROUP_SHARED — 사람이 이미지를 보고 그룹 로고인지 확인한 폴더만). 파일명으로 구분이 안 되고 그룹 로고로 확인되지 않으면 고르지 않는다(글자 원).
 *
 * 가공:
 *  - SVG: svgo로 줄인다. <script>·<foreignObject>·외부 href(http)가 있으면 쓰지 않고 보고한다.
 *  - PNG/JPG: sharp로 테두리 여백을 잘라 내고(trim) 128×128 안에 비율 유지로 맞춰 투명 WebP로 저장한다(불투명 흰 배경은 그대로).
 *  - 파일 하나 20KB 이하, 전체 300KB 이하. 넘으면 보고한다(실패 코드 1).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';
import { BANK_KEYS, BANK_LOGO_FILE, type BankKey } from '../../src/config/bankLogos';

const ROOT = process.cwd();
export const SELECTION_PATH = path.join(ROOT, 'data-src', 'logos', 'selection.yaml');
export const INVENTORY_PATH = path.join(ROOT, 'data-src', 'logos', 'inventory.md');
export const OUT_DIR = path.join(ROOT, 'public', 'logos', 'banks');
export const SRC_LABEL = '~/Downloads/bank logo';
export const LIMIT_FILE = 20_000;
export const LIMIT_TOTAL = 300_000;
const OUT_PX = 128;

/** bank_key → 원본 폴더 이름 */
export const FOLDER_OF: Record<BankKey, string> = {
  kb: 'KB국민은행',
  shinhan: '신한, 제주은행',
  jeju: '신한, 제주은행',
  hana: 'KEB하나은행',
  woori: '우리은행',
  nh: 'NH농협은행',
  ibk: 'IBK기업은행',
  kdb: 'KDB산업은행',
  sc: 'SC제일은행',
  citi: '시티은행',
  im: 'iM뱅크',
  busan: '경남, 부산은행',
  kyongnam: '경남, 부산은행',
  kwangju: '광주, 전북은행',
  jeonbuk: '광주, 전북은행',
  suhyup: '수협은행',
  kakao: '카카오뱅크',
  kbank: '케이뱅크',
  toss: '토스뱅크',
  sbi: 'SBI저축은행',
  post: '우체국',
  shinhyup: '신협',
  mg: '새마을 금고',
};

/** 두 은행 폴더에서 파일명으로 은행을 가르는 말(규칙 5) */
export const NAME_HINTS: Partial<Record<BankKey, RegExp>> = {
  busan: /부산|busan/i,
  kyongnam: /경남|kyongnam|kyeongnam/i,
  kwangju: /광주|kwangju|gwangju/i,
  jeonbuk: /전북|jeonbuk|\bjb\b/i,
  shinhan: /신한|shinhan/i,
  jeju: /제주|jeju/i,
};

/**
 * 그룹 공통 로고만 든 폴더(규칙 5). 2026-11-16 P22에서 이미지를 직접 보고 확인:
 * '경남, 부산은행' = BNK 글자 로고, '광주, 전북은행' = JB금융 심볼, '신한, 제주은행' = 신한금융 심볼(제주은행은 신한금융 계열).
 */
export const GROUP_SHARED: Record<string, string> = {
  '경남, 부산은행': 'BNK금융그룹 공통 로고(BNK 글자)',
  '광주, 전북은행': 'JB금융그룹 공통 심볼',
  '신한, 제주은행': '신한금융그룹 공통 심볼',
};

export interface SourceFile {
  file: string;
  bytes: number;
  w: number;
  h: number;
  /** svg | png | jpg | webp … */
  format: string;
  /** PNG 알파 채널(투명 화소가 실제로 있음) */
  transparent: boolean;
}

export interface Pick {
  file: string | null;
  reason: string;
}

const SYMBOL_RE = /symbol|mark|icon|심볼|\bCI\b|로고마크/i;
const WHITE_RE = /white|reverse|화이트|반전/i;

function formatRank(f: SourceFile): number {
  if (f.format === 'svg') return 0;
  if (f.format === 'png' && f.transparent) return 1;
  return 2;
}

/** 규칙 1~5로 파일 하나를 고른다(순수 함수) */
export function pickFile(key: BankKey, folder: string, files: readonly SourceFile[]): Pick {
  let cands = files.filter((f) => !WHITE_RE.test(f.file));
  const hint = NAME_HINTS[key];
  let shared = '';
  if (hint) {
    const named = cands.filter((f) => hint.test(f.file));
    if (named.length) cands = named;
    else if (GROUP_SHARED[folder]) shared = ` · 규칙 5(${GROUP_SHARED[folder]}, 두 은행 같은 로고)`;
    else return { file: null, reason: '규칙 5: 파일명으로 은행을 구분할 수 없어 고르지 않음(글자 원)' };
  }
  if (cands.length === 0) return { file: null, reason: '규칙 4: 흰색·반전 버전만 있어 고르지 않음(글자 원)' };
  const ratio = (f: SourceFile) => f.w / f.h;
  const symbol = cands.filter((f) => SYMBOL_RE.test(f.file) || (ratio(f) >= 0.8 && ratio(f) <= 1.25));
  let pool = symbol;
  let rule = '규칙 1';
  if (pool.length === 0) {
    pool = cands.filter((f) => ratio(f) <= 2.5);
    rule = '규칙 2(가로형)';
    if (pool.length === 0) return { file: null, reason: '규칙 2: 가로형뿐이고 비율 2.5 초과라 고르지 않음(글자 원)' };
  }
  const best = [...pool].sort((a, b) => formatRank(a) - formatRank(b) || b.w * b.h - a.w * a.h)[0]!;
  const fmt = best.format === 'svg' ? 'SVG' : best.format === 'png' && best.transparent ? '투명 PNG' : `불투명 ${best.format.toUpperCase()}`;
  return {
    file: best.file,
    reason: `${rule}(비율 ${ratio(best).toFixed(2)}) · 규칙 3(${fmt}) · 규칙 4(흰색·반전 아님)${shared}`,
  };
}

export const SelectionSchema = z.strictObject({
  source_root: z.string(),
  banks: z.array(
    z.strictObject({
      bank_key: z.enum(BANK_KEYS),
      /** 원본 폴더 기준 상대 경로, null이면 글자 원 */
      source: z.string().nullable(),
      reason: z.string(),
      format: z.string().nullable(),
      source_size: z.strictObject({ w: z.number(), h: z.number(), bytes: z.number() }).nullable(),
    }),
  ),
});
export type Selection = z.infer<typeof SelectionSchema>;

export const ManifestSchema = z.record(
  z.enum(BANK_KEYS),
  z.strictObject({ file: z.string(), w: z.number(), h: z.number(), bytes: z.number(), source_folder: z.string(), picked_by: z.string() }),
);

/** SVG 안전 검사: 스크립트·외부 참조가 있으면 사유 */
export function unsafeSvg(svg: string): string | null {
  if (/<script/i.test(svg)) return '<script>';
  if (/<foreignObject/i.test(svg)) return '<foreignObject>';
  if (/(xlink:)?href\s*=\s*["']\s*https?:/i.test(svg)) return '외부 href';
  return null;
}

export function defaultSrc(): string | null {
  const home = os.homedir();
  for (const p of [path.join(home, 'Downloads', 'bank logo'), path.join(home, 'OneDrive', 'Downloads', 'bank logo')])
    if (fs.existsSync(p)) return p;
  return null;
}

async function describe(abs: string, rel: string): Promise<SourceFile> {
  const sharp = (await import('sharp')).default;
  const ext = path.extname(rel).slice(1).toLowerCase();
  const bytes = fs.statSync(abs).size;
  if (ext === 'svg') {
    const t = fs.readFileSync(abs, 'utf8');
    const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(t);
    return { file: rel, bytes, w: vb ? Number(vb[1]) : 0, h: vb ? Number(vb[2]) : 0, format: 'svg', transparent: true };
  }
  const img = sharp(abs);
  const m = await img.metadata();
  const st = await img.stats();
  return {
    file: rel,
    bytes,
    w: m.width ?? 0,
    h: m.height ?? 0,
    format: ext === 'jpeg' ? 'jpg' : ext,
    transparent: Boolean(m.hasAlpha) && !st.isOpaque,
  };
}

async function scan(src: string): Promise<Map<string, SourceFile[]>> {
  const out = new Map<string, SourceFile[]>();
  for (const d of fs.readdirSync(src, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    const files: SourceFile[] = [];
    for (const f of fs.readdirSync(path.join(src, d)).sort()) {
      if (!/\.(svg|png|jpe?g|webp)$/i.test(f)) continue;
      files.push(await describe(path.join(src, d, f), f));
    }
    out.set(d, files);
  }
  return out;
}

async function select(src: string): Promise<void> {
  const inv = await scan(src);
  const L: string[] = [
    '# 은행 로고 원본 목록 (P22, 읽기만)',
    '',
    `원본 폴더: \`${SRC_LABEL}/\`(사용자 다운로드 폴더, 저장소에 넣지 않음). \`npm run import:logos -- --select\`가 쓴다.`,
    '투명 = PNG 알파 채널에 투명 화소가 실제로 있음. SVG는 viewBox 크기.',
    '',
    '| 폴더 | 파일 | 확장자 | 크기(B) | 가로×세로 | 투명 배경 |',
    '|---|---|---|---:|---|---|',
  ];
  for (const [d, files] of inv) {
    if (files.length === 0) L.push(`| ${d} | (이미지 없음) | | | | |`);
    for (const f of files) L.push(`| ${d} | \`${SRC_LABEL}/${d}/${f.file}\` | ${f.format} | ${f.bytes} | ${f.w}×${f.h} | ${f.transparent ? '예' : '아니요'} |`);
  }
  L.push('', `폴더 ${inv.size}개, 파일 ${[...inv.values()].reduce((a, f) => a + f.length, 0)}개.`, '');
  fs.mkdirSync(path.dirname(INVENTORY_PATH), { recursive: true });
  fs.writeFileSync(INVENTORY_PATH, L.join('\n'));

  const sel: Selection = { source_root: SRC_LABEL, banks: [] };
  for (const key of BANK_KEYS) {
    const folder = FOLDER_OF[key];
    const files = inv.get(folder);
    if (!files) {
      sel.banks.push({ bank_key: key, source: null, reason: `폴더 '${folder}' 없음(글자 원)`, format: null, source_size: null });
      continue;
    }
    const p = pickFile(key, folder, files);
    const f = files.find((x) => x.file === p.file);
    sel.banks.push({
      bank_key: key,
      source: f ? `${folder}/${f.file}` : null,
      reason: p.reason,
      format: f ? f.format : null,
      source_size: f ? { w: f.w, h: f.h, bytes: f.bytes } : null,
    });
  }
  const head =
    '# P22 은행 로고 선택(scripts/logos/import.ts 규칙 1~5, `npm run import:logos -- --select`가 씀).\n' +
    '# source는 원본 폴더 기준 상대 경로. 사람이 source를 null로 바꾸면 그 은행은 글자 원으로 남는다(다시 import:logos).\n';
  fs.writeFileSync(SELECTION_PATH, head + YAML.stringify(sel, { lineWidth: 0 }));
  console.log(`inventory.md·selection.yaml을 썼어요: 고른 은행 ${sel.banks.filter((b) => b.source).length}/${sel.banks.length}`);
}

async function build(src: string): Promise<void> {
  const sharp = (await import('sharp')).default;
  const { optimize } = await import('svgo');
  const sel = SelectionSchema.parse(YAML.parse(fs.readFileSync(SELECTION_PATH, 'utf8')));
  const tmp = `${OUT_DIR}.tmp`;
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const manifest: Record<string, z.infer<typeof ManifestSchema>[BankKey]> = {};
  const problems: string[] = [];
  let total = 0;
  for (const b of sel.banks) {
    if (!b.source) {
      console.log(`  ${b.bank_key.padEnd(9)} 글자 원 — ${b.reason}`);
      continue;
    }
    const abs = path.join(src, ...b.source.split('/'));
    const ext = path.extname(abs).slice(1).toLowerCase();
    let out: Buffer;
    let file: string;
    let w: number;
    let h: number;
    if (ext === 'svg') {
      const text = optimize(fs.readFileSync(abs, 'utf8'), { multipass: true }).data;
      const bad = unsafeSvg(text);
      if (bad) {
        problems.push(`${b.bank_key}: SVG에 ${bad}가 있어 쓰지 않음`);
        continue;
      }
      out = Buffer.from(text);
      file = `${b.bank_key}.svg`;
      w = b.source_size?.w ?? 0;
      h = b.source_size?.h ?? 0;
    } else {
      const res = await sharp(abs)
        .trim()
        .resize(OUT_PX, OUT_PX, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 90, alphaQuality: 100, effort: 6 })
        .toBuffer({ resolveWithObject: true });
      out = res.data;
      w = res.info.width;
      h = res.info.height;
      file = `${b.bank_key}.webp`;
    }
    if (BANK_LOGO_FILE[b.bank_key] !== file) problems.push(`${b.bank_key}: src/config/bankLogos.ts BANK_LOGO_FILE(${BANK_LOGO_FILE[b.bank_key]})와 파일 이름(${file})이 달라요`);
    if (out.length > LIMIT_FILE) problems.push(`${b.bank_key}: ${out.length}B > ${LIMIT_FILE}B`);
    total += out.length;
    fs.writeFileSync(path.join(tmp, file), out);
    manifest[b.bank_key] = { file, w, h, bytes: out.length, source_folder: path.posix.dirname(b.source), picked_by: b.reason };
    console.log(`  ${b.bank_key.padEnd(9)} ${file.padEnd(14)} ${String(out.length).padStart(6)}B  ← ${b.source}`);
  }
  if (total > LIMIT_TOTAL) problems.push(`전체 ${total}B > ${LIMIT_TOTAL}B`);
  ManifestSchema.parse(manifest);
  fs.writeFileSync(path.join(tmp, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  if (problems.length) {
    console.error(`import:logos 실패(기존 public/logos/banks 유지):\n  ${problems.join('\n  ')}`);
    fs.rmSync(tmp, { recursive: true, force: true });
    process.exit(1);
  }
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.renameSync(tmp, OUT_DIR);
  console.log(`import:logos: ${Object.keys(manifest).length}개, 전체 ${total}B (${(total / 1000).toFixed(1)}KB)`);
}

async function main(): Promise<void> {
  const arg = process.argv.find((a) => a.startsWith('--src='));
  const src = arg ? arg.slice('--src='.length) : defaultSrc();
  if (!src || !fs.existsSync(src)) {
    console.error(`원본 로고 폴더를 찾지 못했어요(${SRC_LABEL} 또는 ~/OneDrive/Downloads/bank logo). --src=로 지정하세요.`);
    process.exit(1);
  }
  if (process.argv.includes('--select')) await select(src);
  else await build(src);
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) void main();
