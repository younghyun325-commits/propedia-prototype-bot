// @vitest-environment node
/**
 * P27 B-0 서버 함수(api/)가 Vercel에서 함수로 실행될 수 있는지.
 * - package.json "type": "module"이라 Vercel은 api/*.ts를 파일마다 ESM .js로 바꾼다. 상대 import에 `.js`가 없으면 실행 중 ERR_MODULE_NOT_FOUND.
 * - Vercel Node 런타임의 웹 표준 형식은 HTTP 메서드 이름 내보내기(GET). 기본 내보내기 함수는 (req, res)로 불려 Response가 나가지 않는다.
 * - api/ 밖(scripts·src)을 import하지 않는다(함수 묶음에 vite·fs 코드가 따라 들어가지 않게).
 * - 실제 확인: esbuild로 파일마다 바꿔(Vercel과 같은 방식) 임시 폴더에 두고, 별도 node 프로세스가 가져와 GET을 부른다(네트워크 없음).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const API = path.join(ROOT, 'api');

function apiFiles(dir = API): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return apiFiles(p);
    return e.name.endsWith('.ts') ? [p] : [];
  });
}
const rel = (p: string) => path.relative(ROOT, p).split(path.sep).join('/');
/** P41 생성 파일(api/ 밖을 import하지 않는 한 파일 묶음) */
const GENERATED_JS = ['api/_lib/mcpBundle.js', 'api/_lib/serverBundle.js'];
const topLevel = () => apiFiles().filter((p) => path.dirname(p) === API);
const importSpecs = (src: string) => [...src.matchAll(/^\s*(?:import|export)\b[^'"]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]!);

describe('P27 서버 함수 형식', () => {
  it('함수 파일은 api/ 바로 아래 네 개(P41 api/mcp.ts·P51R api/wms.ts 더함), 도움 파일은 밑줄 폴더(api/_lib)에만', () => {
    // A08-2 api/me.ts(서버 묶음 serverBundle.js)
    // A13p-2 api/health.ts
    // A13-2a api/feedback.ts
    // A13d-3a api/test-event.ts
    expect(topLevel().map(rel).sort()).toEqual(['api/feedback.ts', 'api/health.ts', 'api/map-config.ts', 'api/mcp.ts', 'api/me.ts', 'api/parcel-at.ts', 'api/test-event.ts', 'api/wms.ts']);
    // P42 C-2: 연결 코드 함수는 api/connect/(index = /api/connect, status, take — Vercel 폴더 경로 규칙). A08-3 api/check/create.ts · A08-4 api/ops/call-result.ts
    for (const p of apiFiles()) if (path.dirname(p) !== API) expect(rel(p)).toMatch(/^api\/(_lib\/|connect\/(index|status|take)\.ts$|check\/create\.ts$|ops\/(call-result|brokers|refund|feedback)\.ts$|pay\/(create-order|confirm)\.ts$|invite\/redeem\.ts$)/);
  });

  it('상대 import는 모두 .js 확장자, api/ 밖은 가져오지 않는다', () => {
    for (const p of apiFiles()) {
      const src = fs.readFileSync(p, 'utf8');
      for (const spec of importSpecs(src)) {
        if (!spec.startsWith('.')) continue;
        expect(spec, `${rel(p)}: ${spec}`).toMatch(/\.js$/);
        // P41: api/_lib/mcpBundle.js는 npm run build:mcp가 만든 생성 파일(.js 그대로, 타입은 .d.ts) — 그 밖은 같은 이름의 .ts가 있어야 한다
        const asJs = path.resolve(path.dirname(p), spec);
        const target = GENERATED_JS.includes(rel(asJs)) ? asJs : path.resolve(path.dirname(p), spec.replace(/\.js$/, '.ts'));
        expect(fs.existsSync(target), `${rel(p)}: ${spec}`).toBe(true);
        expect(target.startsWith(API + path.sep), `${rel(p)}: ${spec}`).toBe(true);
      }
    }
  });

  it('함수 파일은 GET을 내보내고 기본 내보내기가 없다', () => {
    for (const p of topLevel()) {
      const src = fs.readFileSync(p, 'utf8');
      // A13-2a api/feedback.ts는 POST만(이름 있는 내보내기 규칙은 같음)
      expect(src, rel(p)).toMatch(/^export (async )?function (GET|POST)\(/m);
      expect(src, rel(p)).not.toMatch(/^export default/m);
    }
  });

  it('파일마다 ESM으로 바꾼 결과를 node가 가져와 GET이 응답한다', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'propedia-api-'));
    try {
      fs.writeFileSync(path.join(out, 'package.json'), '{"type":"module"}');
      for (const p of apiFiles()) {
        if (p.endsWith('.d.ts')) continue;
        const js = transformSync(fs.readFileSync(p, 'utf8'), { loader: 'ts', format: 'esm', target: 'node20' }).code;
        const dest = path.join(out, path.relative(API, p).replace(/\.ts$/, '.js'));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, js);
      }
      const script = `
        const mc = await import('./map-config.js');
        const pa = await import('./parcel-at.js');
        const r1 = await mc.GET(new Request('http://x/api/map-config'));
        const r2 = await pa.GET(new Request('http://x/api/parcel-at?foo=1'));
        console.log(JSON.stringify({
          defaults: [typeof mc.default, typeof pa.default],
          mc: [r1.status, r1.headers.get('content-type'), await r1.json()],
          pa: [r2.status, r2.headers.get('content-type')],
        }));`;
      const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: out,
        encoding: 'utf8',
        env: { PATH: process.env.PATH ?? '', VWORLD_WMTS_KEY: '' },
      });
      expect(res.stderr).toBe('');
      const r = JSON.parse(res.stdout.trim()) as {
        defaults: string[];
        mc: [number, string, unknown];
        pa: [number, string];
      };
      expect(r.defaults).toEqual(['undefined', 'undefined']);
      // P63-1 §1-2: vworld_status(참·거짓 + 링크 기준 주소, 값 없음)를 더했다
      expect(r.mc).toEqual([
        200,
        'application/json; charset=utf-8',
        {
          basemap: { key: null, configured: false },
          vworld_status: {
            vworld_domain_set: false,
            vworld_domain_matches_origin: false,
            vworld_domain_has_scheme: false,
            vworld_keys_same: false,
            public_origin_set: false,
            request_mode: 'a',
            // A01 D269: 설정이 없으면 원본 운영 주소가 아니라 로컬 개발 주소(D270 포트)
            public_origin: 'http://localhost:5183',
            public_origin_source: 'default',
          },
        },
      ]);
      expect(r.pa).toEqual([400, 'application/json; charset=utf-8']);
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});
