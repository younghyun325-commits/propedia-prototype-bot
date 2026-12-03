/**
 * P41 D-1 npm run build:mcp — 서버 함수 묶음(api/_lib/mcpBundle.js) 만들기.
 * Vercel은 api/*.ts를 파일마다 바꿔 실행해(묶지 않음) src/의 확장자 없는 import를 찾지 못한다(P27). 그래서 src/mcp/entry.ts와 그 import(domain·engine·lib)를
 * esbuild로 한 파일에 묶어 저장소에 넣는다. MCP SDK·zod는 묶지 않는다 — P42 A-1: 묶으면 1.68MB(1MB 넘음)라 둘 다 package.json dependencies에 둔다.
 * `-- --check`: 파일을 쓰지 않고 저장소의 묶음과 같은지만 본다(다르면 exit 1). verify의 별도 단계(build:mcp --check).
 * 묶음에 브라우저 전용 코드(store/analysis·zustand·react·react-dom)가 들어가면 실패한다.
 *
 * P42 A-6: 묶음 머리에 묶은 원본 파일 목록과 그 내용의 해시(sha256, 줄바꿈 LF로 맞춤)를 적는다. 테스트(p42-mcp-bundle-hash)는 묶음을 다시 만들지 않고
 * 해시만 다시 계산해 비교한다(원본을 고치고 build:mcp를 잊으면 실패). 실제로 다시 묶어 같은지는 verify의 build:mcp --check가 본다.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export const MCP_BUNDLE_OUT = path.join('api', '_lib', 'mcpBundle.js');
export const MCP_BUNDLE_ENTRY = path.join('src', 'mcp', 'entry.ts');
export const MCP_EXTERNAL = ['@modelcontextprotocol/sdk', 'zod'];
/** 묶음에 들어가면 안 되는 것(브라우저 전용) */
export const BROWSER_ONLY = [/src[\\/]store[\\/]analysis\.ts$/, /node_modules[\\/]zustand[\\/]/, /node_modules[\\/]react(-dom)?[\\/]/, /src[\\/]components[\\/]/, /src[\\/]pages[\\/]/];

const BANNER_HEAD = '// 생성 파일: npm run build:mcp(scripts/mcp/bundle.ts)가 src/mcp/entry.ts를 묶은 결과다. 손으로 고치지 않는다.';
export const HASH_PREFIX = '// inputs-sha256: ';
export const INPUTS_PREFIX = '// inputs: ';

/** 원본 파일들(저장소 기준 경로, '/'로) 내용의 해시 — 경로 순서대로 "경로\0내용\0"을 이어 sha256 */
export function inputsHash(files: readonly string[], read: (rel: string) => string): string {
  const h = crypto.createHash('sha256');
  for (const f of [...files].sort()) h.update(`${f}\0${read(f).replace(/\r\n/g, '\n')}\0`);
  return h.digest('hex');
}
export const readRepoFile = (root: string) => (rel: string) => fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8');

/** 묶음 머리에서 해시·원본 목록 읽기 */
export function readBundleStamp(code: string): { hash: string; inputs: string[]; dataHash: string | null } | null {
  const lines = code.split('\n', 8);
  const h = lines.find((l) => l.startsWith(HASH_PREFIX));
  const i = lines.find((l) => l.startsWith(INPUTS_PREFIX));
  if (!h || !i) return null;
  // DS10 S4: 사실 자료 해시 줄(없으면 옛 묶음)
  const d = lines.find((l) => l.startsWith(DATA_HASH_PREFIX));
  return { hash: h.slice(HASH_PREFIX.length).trim(), inputs: i.slice(INPUTS_PREFIX.length).split(',').filter(Boolean), dataHash: d ? d.slice(DATA_HASH_PREFIX.length).trim() : null };
}

/** P63-0 §6 묶음이 오래됐을 때 알림(verify 맨 앞 단계가 이 글로 멈춘다 — 자동으로 다시 묶지 않음) */
export const MCP_STALE_MESSAGE = 'MCP 묶음이 오래됐어요. npm run build:mcp를 먼저 돌려 주세요.';

/**
 * 묶음 버전 = 원본 해시(+ DS10 S4 사실 자료 해시) → 앞 12자리. 커밋 해시는 묶음을 커밋할 때마다 바뀌어 --check가 늘 달라지므로 쓰지 않음(P42g).
 * DS10 S4(D531): MCP가 사이트와 같은 사실 자료(단지 마스터 — buildComplexFacts 결과에서 만듦, D283)를 쓰므로 자료가 바뀌면 버전도 바뀐다.
 */
export const bundleVersionOf = (hash: string, dataHash?: string | null): string =>
  (dataHash ? crypto.createHash('sha256').update(`${hash}\0${dataHash}`).digest('hex') : hash).slice(0, 12);
export const BUNDLE_VERSION_DEFINE = '__MCP_BUNDLE_VERSION__';
export const DATA_HASH_PREFIX = '// data-sha256: ';
/** 묶음 버전에 넣는 사실 자료(사이트 목록·MCP가 같이 읽는 단지 마스터) */
export const MCP_VERSION_DATA_FILES = ['public/data/gangnam/complex-master.json'] as const;
/** 사실 자료 해시(줄바꿈은 LF로) */
export const dataHashOf = (read: (rel: string) => string): string => inputsHash(MCP_VERSION_DATA_FILES, read);
/** 묶음 머리로 버전 다시 계산(시험·진단이 고정값 대신 쓴다) */
export function bundleVersionFromCode(code: string): string | null {
  const s = readBundleStamp(code);
  return s ? bundleVersionOf(s.hash, s.dataHash) : null;
}

export async function bundleMcp(root: string): Promise<{ code: string; inputs: string[] }> {
  // 1차: 원본 목록만 얻어 해시 → 2차: 그 해시를 묶음 버전으로 넣어 다시 묶는다(define은 원본 파일을 바꾸지 않아 목록·해시가 같다)
  const first = await esbuildOnce(root, 'dev');
  const inputs0 = Object.keys(first.metafile!.inputs).map((p) => p.split(path.sep).join('/'));
  const dataHash = dataHashOf(readRepoFile(root));
  const version = bundleVersionOf(inputsHash(inputs0, readRepoFile(root)), dataHash);
  const r = await esbuildOnce(root, version);
  return finish(root, r, dataHash);
}

function esbuildOnce(root: string, version: string) {
  return build({
    absWorkingDir: root,
    entryPoints: [MCP_BUNDLE_ENTRY],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    external: MCP_EXTERNAL.flatMap((x) => [x, `${x}/*`]),
    write: false,
    metafile: true,
    legalComments: 'none',
    charset: 'utf8',
    logLevel: 'silent',
    define: { [BUNDLE_VERSION_DEFINE]: JSON.stringify(version) },
  });
}

function finish(root: string, r: Awaited<ReturnType<typeof esbuildOnce>>, dataHash: string): { code: string; inputs: string[] } {
  const inputs = Object.keys(r.metafile!.inputs)
    .map((p) => p.split(path.sep).join('/'))
    .sort();
  const bad = inputs.filter((p) => BROWSER_ONLY.some((re) => re.test(p)));
  if (bad.length) throw new Error(`서버 함수 묶음에 브라우저 전용 코드가 들어갔어요: ${bad.join(', ')}`);
  const hash = inputsHash(inputs, readRepoFile(root));
  const banner = `${BANNER_HEAD}\n// eslint-disable\n${HASH_PREFIX}${hash}\n${INPUTS_PREFIX}${inputs.join(',')}\n${DATA_HASH_PREFIX}${dataHash}\n`;
  return { code: banner + r.outputFiles[0]!.text.replace(/\r\n/g, '\n'), inputs };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const root = process.cwd();
  const check = process.argv.includes('--check');
  bundleMcp(root)
    .then(({ code, inputs }) => {
      const out = path.join(root, MCP_BUNDLE_OUT);
      const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
      const kb = (Buffer.byteLength(code) / 1024).toFixed(1);
      if (check) {
        if (cur !== code) {
          console.error(`${MCP_STALE_MESSAGE} (${MCP_BUNDLE_OUT}가 지금 코드로 묶은 결과와 달라요)`);
          process.exit(1);
        }
        console.log(`build:mcp --check 통과: ${MCP_BUNDLE_OUT} ${kb}KB, 묶은 파일 ${inputs.length}개`);
        return;
      }
      if (cur !== code) fs.writeFileSync(out, code);
      console.log(`build:mcp: ${MCP_BUNDLE_OUT} ${cur === code ? '같음' : '씀'} · ${kb}KB · 묶은 파일 ${inputs.length}개(SDK·zod 제외)`);
    })
    .catch((e) => {
      console.error(e instanceof Error ? e.message : String(e));
      process.exit(1);
    });
}
