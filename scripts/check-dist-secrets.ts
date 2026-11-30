/**
 * dist/ 전체에서 .env.local(또는 환경 변수)의 키 값 문자열을 찾는다. 있으면 exit 1.
 * 실행: npm run check:secrets (postbuild에서 자동 실행). 키가 하나도 없으면 통과.
 * 키 값은 출력하지 않는다(키 이름과 파일 경로만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, SECRET_KEYS, readEnvFile } from './lib/env';

export interface SecretHit {
  file: string;
  key: string;
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** secrets: 키 이름 → 값. 값이 빈 것은 건너뛴다. */
export function findSecretsInDir(dir: string, secrets: Record<string, string>): SecretHit[] {
  const needles = Object.entries(secrets)
    .filter(([, v]) => v.trim() !== '')
    .map(([k, v]) => [k, Buffer.from(v.trim(), 'utf8')] as const);
  if (needles.length === 0) return [];
  const hits: SecretHit[] = [];
  for (const file of walk(dir)) {
    const buf = fs.readFileSync(file);
    for (const [key, needle] of needles) {
      if (buf.indexOf(needle) >= 0) hits.push({ file: path.relative(dir, file), key });
    }
  }
  return hits;
}

export function collectSecrets(envFile?: string): Record<string, string> {
  const fromFile = readEnvFile(envFile);
  const out: Record<string, string> = {};
  for (const k of SECRET_KEYS) {
    const v = (process.env[k] ?? fromFile[k] ?? '').trim();
    if (v) out[k] = v;
  }
  return out;
}

/**
 * A01 F-3 값이 .env.local에 없어도 찾는 "값 모양"(키 값이 빌드에 박히면 잡는다). 이름은 모양 이름만 출력한다.
 * Upstash REST 토큰·VOICE_*·CRON_SECRET은 정해진 모양이 없어 값 비교(SECRET_KEYS)만 한다.
 */
export const SECRET_VALUE_PATTERNS: readonly { name: string; re: RegExp }[] = [
  { name: 'ANTHROPIC_API_KEY 모양(sk-ant-…)', re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'SUPABASE_SERVICE_ROLE_KEY 모양(service_role JWT)', re: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*c2VydmljZV9yb2xl[A-Za-z0-9_-]*\.[A-Za-z0-9_-]{10,}/ },
  { name: 'SUPABASE 비밀 키 모양(sb_secret_…)', re: /sb_secret_[A-Za-z0-9_-]{16,}/ },
  { name: 'TOSS_SECRET_KEY 모양(test_sk_·live_sk_·test_gsk_·live_gsk_…)', re: /\b(?:test|live)_g?sk_[A-Za-z0-9]{10,}/ },
];
/** A01 F-3 서버 전용 키 이름이 브라우저 묶음에 들어가면 안 된다(이름만 — 값은 위에서) */
export const SERVER_ONLY_SECRET_NAMES: readonly string[] = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'ANTHROPIC_API_KEY',
  'TOSS_SECRET_KEY',
  'VOICE_API_KEY',
  'VOICE_WEBHOOK_SECRET',
  'CRON_SECRET',
  'UPSTASH_REDIS_REST_TOKEN',
];

/** 순수에 가까움: 폴더의 텍스트 파일에서 값 모양·서버 키 이름을 찾는다(이미지·글꼴 등 이진 파일은 건너뜀) */
export function findSecretShapesInDir(dir: string): SecretHit[] {
  const hits: SecretHit[] = [];
  for (const file of walk(dir)) {
    if (!/\.(js|mjs|cjs|html|css|json|map|txt|geojson)$/i.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(dir, file);
    for (const p of SECRET_VALUE_PATTERNS) if (p.re.test(text)) hits.push({ file: rel, key: p.name });
    if (/\.(js|mjs|cjs|html)$/i.test(file)) for (const n of SERVER_ONLY_SECRET_NAMES) if (text.includes(n)) hits.push({ file: rel, key: `${n}(이름)` });
  }
  return hits;
}

/** P35 B-2 검사할 빌드 폴더: 배포용 dist/ + 화면 검사용 dist-review/(npm run build:review). `--dir x`면 그 폴더만 */
export const SECRET_SCAN_DIRS = ['dist', 'dist-review'] as const;

/** P36 빌드 폴더 안 PDF(고시 원본이 섞였는지). 상대 경로 목록 */
export function findPdfsInDir(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  const walkDir = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walkDir(f);
      else if (/\.pdf$/i.test(e.name)) out.push(path.relative(dir, f).split(path.sep).join('/'));
    }
  };
  walkDir(dir);
  return out;
}

function main(): void {
  const i = process.argv.indexOf('--dir');
  const dirs = i > 0 && process.argv[i + 1] ? [process.argv[i + 1]!] : [...SECRET_SCAN_DIRS];
  let failed = false;
  // P36 고시 PDF 원본이 배포·화면 검사용 빌드에 섞이지 않았는지(키가 없어도 늘 검사)
  for (const d of dirs) {
    const pdfs = findPdfsInDir(path.join(ROOT, d));
    if (pdfs.length) {
      failed = true;
      console.error(`check:secrets 실패: ${d}/에 PDF가 있어요(고시 원본은 data-src/raw/gosi에만): ${pdfs.join(', ')}`);
    }
  }
  // A01 F-3 값 모양·서버 키 이름(키가 .env.local에 없어도 늘 검사)
  for (const d of dirs) {
    const dist = path.join(ROOT, d);
    if (!fs.existsSync(dist)) continue;
    const shapes = findSecretShapesInDir(dist);
    if (shapes.length) {
      failed = true;
      console.error(`check:secrets 실패: ${d}/에 비밀 키 모양·서버 키 이름이 있어요 (${shapes.length}건)`);
      for (const h of shapes) console.error(`  - ${h.key} → ${d}/${h.file.split(path.sep).join('/')}`);
    }
  }
  const secrets = collectSecrets();
  if (Object.keys(secrets).length === 0) {
    console.log('check:secrets 통과: 확인할 키가 없어요(.env.local에 값 없음)');
    if (failed) process.exit(1);
    return;
  }
  for (const d of dirs) {
    const dist = path.join(ROOT, d);
    if (!fs.existsSync(dist)) {
      console.log(`check:secrets 통과: ${d}/가 없어요`);
      continue;
    }
    const hits = findSecretsInDir(dist, secrets);
    if (hits.length) {
      failed = true;
      console.error(`check:secrets 실패: ${d}/에 인증키가 들어 있어요 (${hits.length}건)`);
      for (const h of hits) console.error(`  - ${h.key} → ${d}/${h.file.split(path.sep).join('/')}`);
      console.error('  키를 src/에서 읽지 않았는지, VITE_ 접두사를 쓰지 않았는지 확인하세요.');
    } else console.log(`check:secrets 통과: 키 ${Object.keys(secrets).length}개, ${d}/에서 발견 안 됨`);
  }
  if (failed) process.exit(1);
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
