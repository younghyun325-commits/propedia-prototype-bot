/**
 * P41 D-1 npm run build:mcp — 서버 함수 묶음(api/_lib/mcpBundle.js) 만들기.
 * Vercel은 api/*.ts를 파일마다 바꿔 실행해(묶지 않음) src/의 확장자 없는 import를 찾지 못한다(P27). 그래서 src/mcp/entry.ts와 그 import(domain·engine·lib)를
 * esbuild로 한 파일에 묶어 저장소에 넣는다. MCP SDK·zod는 묶지 않는다(node_modules). 같은 코드면 같은 결과(테스트 p41-mcp-bundle가 다시 묶어 비교).
 * `-- --check`: 파일을 쓰지 않고 저장소의 묶음과 같은지만 본다(다르면 exit 1).
 * 묶음에 브라우저 전용 코드(store/analysis·zustand·react·react-dom)가 들어가면 실패한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export const MCP_BUNDLE_OUT = path.join('api', '_lib', 'mcpBundle.js');
export const MCP_BUNDLE_ENTRY = path.join('src', 'mcp', 'entry.ts');
export const MCP_EXTERNAL = ['@modelcontextprotocol/sdk', 'zod'];
/** 묶음에 들어가면 안 되는 것(브라우저 전용) */
export const BROWSER_ONLY = [/src[\\/]store[\\/]analysis\.ts$/, /node_modules[\\/]zustand[\\/]/, /node_modules[\\/]react(-dom)?[\\/]/, /src[\\/]components[\\/]/, /src[\\/]pages[\\/]/];

const BANNER = '// 생성 파일: npm run build:mcp(scripts/mcp/bundle.ts)가 src/mcp/entry.ts를 묶은 결과다. 손으로 고치지 않는다.\n// eslint-disable\n';

export async function bundleMcp(root: string): Promise<{ code: string; inputs: string[] }> {
  const r = await build({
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
    banner: { js: BANNER },
    logLevel: 'silent',
  });
  const inputs = Object.keys(r.metafile!.inputs).sort();
  const bad = inputs.filter((p) => BROWSER_ONLY.some((re) => re.test(p)));
  if (bad.length) throw new Error(`서버 함수 묶음에 브라우저 전용 코드가 들어갔어요: ${bad.join(', ')}`);
  return { code: r.outputFiles[0]!.text.replace(/\r\n/g, '\n'), inputs };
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
          console.error(`build:mcp --check: ${MCP_BUNDLE_OUT}가 지금 코드로 묶은 결과와 달라요. npm run build:mcp를 돌려 주세요.`);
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
