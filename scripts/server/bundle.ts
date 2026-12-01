/**
 * A08-2 npm run build:server — 서버 함수 묶음(api/_lib/serverBundle.js). build:mcp와 같은 방식(D341): src/server/entry.ts와 그 import를 esbuild로 한 파일에.
 * Supabase SDK·zod는 묶지 않는다(dependencies). 브라우저 전용 코드(store·React·화면)가 들어가면 실패. `-- --check`는 쓰지 않고 같은지만(verify 단계).
 * 묶음 머리에 원본 목록·해시(build:mcp와 같은 형식 — scripts/mcp/bundle.ts의 함수 재사용).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { BROWSER_ONLY, HASH_PREFIX, INPUTS_PREFIX, inputsHash, readRepoFile } from '../mcp/bundle';

export const SERVER_BUNDLE_OUT = path.join('api', '_lib', 'serverBundle.js');
export const SERVER_BUNDLE_ENTRY = path.join('src', 'server', 'entry.ts');
export const SERVER_EXTERNAL = ['@supabase/supabase-js', 'zod'];
export const SERVER_STALE_MESSAGE = '서버 묶음이 오래됐어요. npm run build:server를 먼저 돌려 주세요.';
const BANNER_HEAD = '// 생성 파일: npm run build:server(scripts/server/bundle.ts)가 src/server/entry.ts를 묶은 결과다. 손으로 고치지 않는다.';

export async function bundleServer(root: string): Promise<{ code: string; inputs: string[] }> {
  const r = await build({
    absWorkingDir: root,
    entryPoints: [SERVER_BUNDLE_ENTRY],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    external: SERVER_EXTERNAL.flatMap((x) => [x, `${x}/*`]),
    write: false,
    metafile: true,
    legalComments: 'none',
    charset: 'utf8',
    logLevel: 'silent',
  });
  const inputs = Object.keys(r.metafile.inputs)
    .map((p) => p.split(path.sep).join('/'))
    .sort();
  const bad = inputs.filter((p) => BROWSER_ONLY.some((re) => re.test(p)));
  if (bad.length) throw new Error(`서버 묶음에 브라우저 전용 코드가 들어갔어요: ${bad.join(', ')}`);
  const hash = inputsHash(inputs, readRepoFile(root));
  const banner = `${BANNER_HEAD}\n// eslint-disable\n${HASH_PREFIX}${hash}\n${INPUTS_PREFIX}${inputs.join(',')}\n`;
  return { code: banner + r.outputFiles[0]!.text.replace(/\r\n/g, '\n'), inputs };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const root = process.cwd();
  const check = process.argv.includes('--check');
  bundleServer(root)
    .then(({ code, inputs }) => {
      const out = path.join(root, SERVER_BUNDLE_OUT);
      const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
      const kb = (Buffer.byteLength(code) / 1024).toFixed(1);
      if (check) {
        if (cur !== code) {
          console.error(`${SERVER_STALE_MESSAGE} (${SERVER_BUNDLE_OUT}가 지금 코드로 묶은 결과와 달라요)`);
          process.exit(1);
        }
        console.log(`build:server --check 통과: ${SERVER_BUNDLE_OUT} ${kb}KB, 묶은 파일 ${inputs.length}개`);
        return;
      }
      if (cur !== code) fs.writeFileSync(out, code);
      console.log(`build:server: ${SERVER_BUNDLE_OUT} ${cur === code ? '같음' : '씀'} · ${kb}KB · 묶은 파일 ${inputs.length}개(Supabase SDK·zod 제외)`);
    })
    .catch((e) => {
      console.error(e instanceof Error ? e.message : String(e));
      process.exit(1);
    });
}
