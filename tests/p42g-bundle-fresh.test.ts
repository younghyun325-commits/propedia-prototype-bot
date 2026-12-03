/**
 * P42g 링크 주소·묶음 버전·3D 조건 진단.
 * - 커밋된 묶음(api/_lib/mcpBundle.js)에 옛 운영 주소가 없고, 묶음 버전 = 머리의 원본 해시 앞 12자리, 원본 해시 = 지금 원본(옛 묶음이면 실패).
 * - 소스(src·api·scripts, 테스트·문서 제외)에 옛 주소 문자열이 없다.
 * - getPublicOriginInfo 환경 변수 조합별 결과와 출처.
 * - 원격 MCP get_condition_form 결과 _meta.propedia(origin·originSource·bundleVersion), check-remote initialize 줄 문구.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PUBLIC_ORIGIN, getPublicOriginInfo } from '../api/_lib/origin';
import { bundleVersionOf, inputsHash, readBundleStamp, readRepoFile, MCP_BUNDLE_OUT } from '../scripts/mcp/bundle';
import { initDetail } from '../scripts/mcp/checkRemote';
// @ts-expect-error — .mjs 스크립트(타입 선언 없음)
import { check3d, formatTable } from '../scripts/check-basemap.mjs';
import { handleMcpRequest, MCP_BUNDLE_VERSION } from '../src/mcp/server';

const ROOT = process.cwd();
const OLD = ['propedia-prototype', 'vercel', 'app'].join('.');
const NEW = 'https://propedia-prototype-mcp.vercel.app';

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|mjs|cjs|json|html)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('P42g 묶음이 최신 원본', () => {
  const code = fs.readFileSync(path.join(ROOT, MCP_BUNDLE_OUT), 'utf8');
  const stamp = readBundleStamp(code)!;

  it('묶음에 옛 운영 주소가 없다', () => {
    expect(code).not.toContain(OLD);
  });

  it('묶음 버전 = 원본 해시 앞 12자리, 원본 해시 = 지금 원본', () => {
    expect(stamp).not.toBeNull();
    expect(inputsHash(stamp.inputs, readRepoFile(ROOT))).toBe(stamp.hash);
    // DS10 S4(D531): 버전 = 원본 해시 + 사실 자료 해시
    expect(code).toContain(`var MCP_BUNDLE_VERSION = true ? "${bundleVersionOf(stamp.hash, stamp.dataHash)}" : "dev";`);
  });

  it('소스(src·api·scripts, 테스트·문서 제외)에 옛 운영 주소가 없다', () => {
    const hits = ['src', 'api', 'scripts'].flatMap((d) => walk(path.join(ROOT, d))).filter((f) => fs.readFileSync(f, 'utf8').includes(OLD));
    expect(hits.map((f) => path.relative(ROOT, f))).toEqual([]);
  });
});

describe('P42g getPublicOriginInfo 조합', () => {
  const cases: [Record<string, string>, string, string][] = [
    // A01 D269: 기본값은 원본 운영 주소가 아니라 로컬 개발 주소
    [{}, DEFAULT_PUBLIC_ORIGIN, 'default'],
    [{ VERCEL_URL: 'propedia-prototype-mcp-a1b2c3d4e-team.vercel.app' }, 'https://propedia-prototype-mcp-a1b2c3d4e-team.vercel.app', 'VERCEL_URL'],
    [{ VERCEL_URL: 'x-a1b2c3d4e.vercel.app', VERCEL_PROJECT_PRODUCTION_URL: 'propedia-prototype-mcp.vercel.app' }, NEW, 'VERCEL_PROJECT_PRODUCTION_URL'],
    [{ PUBLIC_SITE_URL: 'https://a.example/', VERCEL_PROJECT_PRODUCTION_URL: 'b.example' }, 'https://a.example', 'PUBLIC_SITE_URL'],
  ];
  for (const [env, origin, source] of cases) {
    it(`${JSON.stringify(env)} → ${source}`, () => {
      expect(getPublicOriginInfo('link', env)).toEqual({ origin, source });
    });
  }
  it("data는 VERCEL_URL이 운영 도메인보다 먼저", () => {
    expect(getPublicOriginInfo('data', { VERCEL_URL: 'x.vercel.app', VERCEL_PROJECT_PRODUCTION_URL: 'y.vercel.app' })).toEqual({ origin: 'https://x.vercel.app', source: 'VERCEL_URL' });
  });
});

async function formMeta(env: { productionUrl?: string | null; publicOrigin?: string | null; host: string }) {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_condition_form', arguments: {} } });
  const scheme = env.host.startsWith('localhost') ? 'http' : 'https';
  const req = new Request(`${scheme}://${env.host}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: env.host },
    body,
  });
  const res = await handleMcpRequest(req, {
    loadData: () => Promise.reject(new Error('안 씀')),
    allowedOrigins: [],
    publicOrigin: env.publicOrigin ?? null,
    vercelUrl: null,
    productionUrl: env.productionUrl ?? null,
    log: () => undefined,
  });
  const j = (await res.json()) as { result: { _meta?: { propedia?: Record<string, string> } } };
  return j.result._meta?.propedia;
}

describe('P42g 서버 진단(_meta.propedia)', () => {
  it('운영 도메인 환경 변수 → 그 주소·출처, 묶지 않은 코드는 dev', async () => {
    expect(MCP_BUNDLE_VERSION).toBe('dev');
    expect(await formMeta({ productionUrl: 'propedia-prototype-mcp.vercel.app', host: 'propedia-prototype-mcp.vercel.app' })).toEqual({
      origin: NEW,
      originSource: 'VERCEL_PROJECT_PRODUCTION_URL',
      bundleVersion: 'dev',
    });
  });
  it('환경 변수 없음 → 기본값', async () => {
    expect(await formMeta({ host: 'propedia-prototype-mcp.vercel.app' })).toMatchObject({ origin: DEFAULT_PUBLIC_ORIGIN, originSource: 'default' });
  });
  it('허용된 localhost 요청 → request_host', async () => {
    const m = await formMeta({ host: 'localhost:4180' });
    expect(m).toMatchObject({ originSource: 'request_host' });
  });
});

describe('P42g check-remote initialize 줄', () => {
  it('진단 없음 = 옛 코드 경고', () => {
    expect(initDetail('propedia-conditions 0.42.0', null, 'abc')).toContain('번들이 옛 코드');
  });
  it('버전이 다르면 경고, 같으면 경고 없음', () => {
    const d = { origin: NEW, originSource: 'VERCEL_PROJECT_PRODUCTION_URL', bundleVersion: 'aaa' };
    expect(initDetail('x', d, 'bbb')).toContain('번들이 옛 코드(배포 aaa / 이 저장소 bbb)');
    const ok = initDetail('x', d, 'aaa');
    expect(ok).toContain(`origin ${NEW} · originSource VERCEL_PROJECT_PRODUCTION_URL · bundleVersion aaa`);
    expect(ok).not.toContain('옛 코드');
  });
});

describe('P42g basemap:check 3D 조건', () => {
  const res = (status: number, body: unknown) => async () => new Response(body === null ? 'nf' : JSON.stringify(body), { status });
  it('목록 파일 404 + buildingFiles false → 보류 + H-54(P42h)', async () => {
    const r = await check3d(NEW, res(404, null), false);
    expect(r.ok).toBe(false);
    expect(r.hold).toBe(true);
    expect(r.why).toContain('H-54');
    // P63-1 결정 F: 3D는 늘 켜지고 건물만 없음
    expect(r.detail).toContain('3D는 켜지지만 건물 없이(3D 건물 자료 준비 중)');
    expect(formatTable([{ step: '3D 조건', ...r }])).toContain('| 3D 조건 | 보류 |');
  });
  it('목록 파일 404 + buildingFiles true → 실패(P42h)', async () => {
    const r = await check3d(NEW, res(404, null), true);
    expect(r.ok).toBe(false);
    expect(r.hold).toBe(false);
    expect(formatTable([{ step: '3D 조건', ...r }])).toContain('| 3D 조건 | 실패 |');
  });
  it('목록 파일 있음 → 동 수', async () => {
    const r = await check3d(NEW, res(200, { dongs: { '1168010100': {}, '1168010300': {} } }));
    expect(r.ok).toBe(true);
    expect(r.detail).toContain('동 2개');
  });
});
