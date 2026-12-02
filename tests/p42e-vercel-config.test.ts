/**
 * P42e vercel.json: api/mcp.ts 함수에 서버가 읽는 16개 파일(MCP_DATA_FILES)이 들어가게 한다(includeFiles). 그 밖 설정(rewrites·headers)은 P26 그대로.
 * P42e-fix: Vercel이 256자 넘는 패턴을 막아 파일 목록 대신 짧은 패턴 `public/data/{*.json,products/*.json,gangnam/*.json}`(한 단계 아래 .json만 —
 * gangnam/buildings/·map/ 하위 폴더는 들어가지 않음). 패턴 맞추기는 minimatch(Vercel glob과 같은 규칙).
 * 넣는 파일은 모두 git에 들어 있어야 배포에 있다(H-54 건물 파일처럼 git·배포에서 뺀 파일은 넣지 않음).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { minimatch } from 'minimatch';
import { describe, expect, it } from 'vitest';
import { MCP_DATA_FILES } from '../src/mcp/data';

const ROOT = process.cwd();
const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
  functions?: Record<string, { includeFiles?: string }>;
  rewrites: unknown;
  headers: unknown;
};
const rels = Object.values(MCP_DATA_FILES) as string[];

const glob = () => v.functions!['api/mcp.ts']!.includeFiles!;
const tracked = (): string[] =>
  execFileSync('git', ['ls-files', '--', 'public/data'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);

describe('P42e vercel.json includeFiles', () => {
  // P51S D161: 브이월드를 부르는 함수(api/wms.ts·api/parcel-at.ts)에 지역(regions)만 더할 수 있다(tests/p51s-vercel-regions)
  it('functions의 api/mcp.ts에는 includeFiles만, 그 밖 함수는 regions만', () => {
    expect(Object.keys(v.functions ?? {})).toContain('api/mcp.ts');
    for (const k of Object.keys(v.functions ?? {})) expect(['api/mcp.ts', 'api/wms.ts', 'api/parcel-at.ts'], k).toContain(k);
    expect(typeof v.functions!['api/mcp.ts']!.includeFiles).toBe('string');
    expect(Object.keys(v.functions!['api/mcp.ts']!)).toEqual(['includeFiles']);
    for (const k of ['api/wms.ts', 'api/parcel-at.ts']) if (v.functions![k]) expect(Object.keys(v.functions![k]!), k).toEqual(['regions']);
  });
  // P42e-fix: Vercel 스키마 검사가 256자를 넘는 includeFiles를 막는다(8077154 배포가 이것으로 빌드 실패)
  it('includeFiles는 256자 이하', () => {
    expect(glob().length).toBeLessThanOrEqual(256);
  });
  it('서버가 읽는 파일(P47부터 17개 — complex-station.json)을 모두 덮는다', () => {
    for (const r of rels) expect(minimatch(`public/data/${r}`, glob()), r).toBe(true);
  });
  it('H-54 건물 파일(gangnam/buildings/)·원본 지도 스냅샷(map/)은 넣지 않는다', () => {
    for (const p of ['public/data/gangnam/buildings/1168010100.geojson', 'public/data/gangnam/buildings/manifest.json', 'public/data/map/manifest.json', 'public/data/map/SNAPSHOT.json']) {
      expect(minimatch(p, glob()), p).toBe(false);
    }
  });
  it('함수에 들어가는 자료는 50MB 이하(Vercel 한도 압축 전 250MB)', () => {
    const files = tracked().filter((p) => minimatch(p, glob()));
    const bytes = files.reduce((s, p) => s + fs.statSync(path.join(ROOT, p)).size, 0);
    expect(bytes).toBeLessThan(50 * 1024 * 1024);
  });
  it('서버가 읽는 파일은 모두 git에 있다(배포에 올라감)', () => {
    const all = new Set(tracked());
    for (const r of rels) expect(all.has(`public/data/${r}`), r).toBe(true);
    for (const r of rels) expect(r.startsWith('gangnam/buildings/'), r).toBe(false);
  });
  it('기존 설정(rewrites·headers)은 그대로', () => {
    // P1(D392): 민감 경로(.env·supabase/·docs/)는 SPA 다시 쓰기에서 빼 파일 없음 → 404
    // HF1(D415): 서버 API 12개를 함수 하나 api/gateway로(Hobby 12개 한도)
    expect(v.rewrites).toEqual([
      { source: '/((?!data/|assets/|api/|\\.env|supabase/|docs/).*)', destination: '/index.html' },
      {
        source: '/api/:r(me|health|check/create|ops/brokers|ops/call-result|ops/refund|pay/confirm|pay/create-order|feedback|ops/feedback|invite/redeem|test-event)',
        destination: '/api/gateway?__r=:r',
      },
    ]);
    expect(v.headers).toEqual([
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // P63-1 결정 J 보고만 하는 CSP(값은 p26 테스트가 본다)
          { key: 'Content-Security-Policy-Report-Only', value: expect.stringContaining("default-src 'self'") },
        ],
      },
      { source: '/data/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }] },
    ]);
    // P51S D161: 프로젝트 전체 지역(regions)은 2안일 때만 있다
    expect(Object.keys(v).filter((k) => k !== 'regions').sort()).toEqual(['$schema', 'functions', 'headers', 'rewrites']);
  });
});
