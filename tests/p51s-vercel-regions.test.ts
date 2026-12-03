/**
 * P51S D161 vercel.json 지역: 브이월드를 부르는 함수(api/wms.ts·api/parcel-at.ts)를 서울 icn1에서.
 * 1안 = 함수별 functions[…].regions, 2안 = 맨 위 regions(둘 중 하나만). regions·functions 말고 다른 항목은 P51R(f68caec) 때와 같다.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

type V = { regions?: string[]; functions?: Record<string, Record<string, unknown>>; [k: string]: unknown };
const ROOT = process.cwd();
const now = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as V;
const before = JSON.parse(execFileSync('git', ['show', 'f68caec:vercel.json'], { cwd: ROOT, encoding: 'utf8' })) as V;
const VWORLD_FUNCS = ['api/wms.ts', 'api/parcel-at.ts'];

describe('P51S vercel.json 지역', () => {
  it('JSON으로 읽히고 icn1이 들어 있다(1안 함수별 또는 2안 프로젝트 전체)', () => {
    const plan1 = VWORLD_FUNCS.every((f) => JSON.stringify(now.functions?.[f]?.regions) === '["icn1"]');
    const plan2 = JSON.stringify(now.regions) === '["icn1"]';
    expect(plan1 !== plan2, '1안과 2안 중 하나만').toBe(true);
    if (plan2) for (const f of VWORLD_FUNCS) expect(now.functions?.[f]?.regions, f).toBeUndefined();
  });

  it('브이월드를 부르는 함수 목록 = api/wms.ts·api/parcel-at.ts(파일에서 다시 셈)', () => {
    const files = ['api/wms.ts', 'api/parcel-at.ts', 'api/map-config.ts', 'api/mcp.ts', 'api/connect/index.ts', 'api/connect/status.ts', 'api/connect/take.ts'];
    const callers = files.filter((f) => /createWmsHandler|createParcelAtHandler|httpFetcher/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
    expect(callers).toEqual(VWORLD_FUNCS);
  });

  it('regions·functions 지역 말고는 P51R 그대로', () => {
    const strip = (v: V) => {
      const { functions, ...withRegions } = v;
      const rest = Object.fromEntries(Object.entries(withRegions).filter(([k]) => k !== 'regions'));
      const fn = Object.fromEntries(
        Object.entries(functions ?? {})
          .map(([k, o]) => [k, Object.fromEntries(Object.entries(o).filter(([kk]) => kk !== 'regions'))] as const)
          .filter(([, o]) => Object.keys(o).length > 0),
      );
      return { ...rest, functions: fn };
    };
    // P60-2 D233: api/mcp.ts includeFiles에 massing/index.json을 더한 것만 예외(그 밖 그대로)
    const fixMcp = (v: V): V => {
      const f = (v.functions ?? {}) as Record<string, Record<string, unknown>>;
      const mcp = f['api/mcp.ts'];
      return mcp ? ({ ...v, functions: { ...f, 'api/mcp.ts': { ...mcp, includeFiles: String(mcp.includeFiles).replace(',gangnam/complex-facts/*.json', '').replace(',massing/index.json}', '}') } } } as V) : v; // DS10 S4: 사실 파일 패턴도 예외
    };
    // P63-1 결정 J: 모든 경로 헤더에 Content-Security-Policy-Report-Only 하나를 더한 것만 예외
    const noCspRo = (v: V): V => ({
      ...v,
      headers: ((v as { headers?: { source: string; headers: { key: string }[] }[] }).headers ?? []).map((h) => ({ ...h, headers: h.headers.filter((x) => x.key !== 'Content-Security-Policy-Report-Only') })),
    }) as V;
    // DS0~DS2 P1 D392: SPA 다시 쓰기 제외 목록에 민감 경로(.env·supabase/·docs/)를 더한 것만 예외
    const oldRewrite = (v: V): V => ({
      ...v,
      rewrites: ((v as { rewrites?: { source: string; destination: string }[] }).rewrites ?? []).map((r) => ({ ...r, source: r.source.replace('|\\.env|supabase/|docs/)', ')') })),
    }) as V;
    // HF1 D415: 서버 API 12개를 api/gateway로 보내는 rewrite 한 줄을 더한 것만 예외
    const noGateway = (v: V): V => ({
      ...v,
      rewrites: ((v as { rewrites?: { source: string; destination: string }[] }).rewrites ?? []).filter((r) => !r.destination.startsWith('/api/gateway')),
    }) as V;
    expect(strip(noGateway(oldRewrite(fixMcp(noCspRo(now)))))).toEqual(strip(before));
  });
});
