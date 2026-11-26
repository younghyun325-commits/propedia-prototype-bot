/**
 * P52 D175 브이월드 domain 값 한 곳: VWORLD_DOMAIN이 있으면 그 값, 없으면 운영 주소(getPublicOrigin('link')).
 * WMS 중계·필지 조회가 같은 함수(api/_lib/vworldDomain.ts resolveVworldDomain)를 쓰고, 응답 헤더에는 출처(env | origin)만 — 도메인 값은 없다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanEnv as cleanEnvFromParcel, createParcelAtHandler } from '../api/_lib/parcelAt';
import { cleanEnv, DOMAIN_SOURCE_HEADER, resolveVworldDomain } from '../api/_lib/vworldDomain';
import { getPublicOrigin } from '../api/_lib/origin';
import { createWmsHandler, type WmsResult } from '../api/_lib/wmsRelay';
import type { Fetcher } from '../api/_lib/vworld';
import { WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

const ROOT = path.resolve(__dirname, '..');
const ENV_DOMAIN = 'https://env-domain.test';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9]);
const good = new URLSearchParams({ layer: 'lt_c_uq111', bbox: WMS_PROBE_BBOX, width: '256', height: '256' });

function wms(domain: string | undefined) {
  const urls: string[] = [];
  const h = createWmsHandler({
    fetch: async (url) => {
      urls.push(url);
      return { status: 200, headers: new Headers({ 'content-type': 'image/png' }), arrayBuffer: async () => PNG.slice().buffer };
    },
    key: () => 'k',
    domain: () => domain,
    log: () => {},
    env: () => ({}),
  });
  return { h, urls };
}
const sentDomain = (url: string) => new URL(url).searchParams.get('DOMAIN');
const headerText = (r: { headers: Record<string, string> }) => JSON.stringify(r.headers);

describe('P52 resolveVworldDomain', () => {
  it('VWORLD_DOMAIN이 있으면 그 값(출처 env), 없거나 빈 값이면 운영 주소(출처 origin)', () => {
    expect(resolveVworldDomain(ENV_DOMAIN)).toEqual({ domain: ENV_DOMAIN, source: 'env' });
    expect(resolveVworldDomain(' "propedia-prototype-mcp.vercel.app" ')).toEqual({ domain: 'propedia-prototype-mcp.vercel.app', source: 'env' });
    for (const raw of [undefined, null, '', '   ', '""']) expect(resolveVworldDomain(raw)).toEqual({ domain: getPublicOrigin('link'), source: 'origin' });
  });
  it('cleanEnv는 한 곳(필지 조회는 같은 함수를 다시 내보냄)', () => {
    expect(cleanEnvFromParcel).toBe(cleanEnv);
    expect(cleanEnv('VWORLD_DOMAIN=abc')).toBe('abc');
  });
});

describe('P52 두 함수가 같은 규칙', () => {
  it('WMS 중계: 값이 있으면 그 값을 보내고 헤더는 env, 없으면 운영 주소·origin', async () => {
    const a = wms(ENV_DOMAIN);
    const ra = (await a.h.handle(good)) as WmsResult;
    expect(ra.status).toBe(200);
    expect(sentDomain(a.urls[0]!)).toBe(ENV_DOMAIN);
    expect(ra.headers[DOMAIN_SOURCE_HEADER]).toBe('env');
    const b = wms(undefined);
    const rb = await b.h.handle(good);
    expect(sentDomain(b.urls[0]!)).toBe(getPublicOrigin('link'));
    expect(rb.headers[DOMAIN_SOURCE_HEADER]).toBe('origin');
  });
  it('필지 조회: 같은 값·같은 헤더', async () => {
    for (const [raw, want, src] of [
      [ENV_DOMAIN, ENV_DOMAIN, 'env'],
      [undefined, getPublicOrigin('link'), 'origin'],
    ] as const) {
      const seen: string[] = [];
      const fetch: Fetcher = async (_url, params) => {
        seen.push(String(params.domain));
        return { response: { status: 'NOT_FOUND' } };
      };
      const h = createParcelAtHandler({ fetch, key: () => 'k', domain: () => raw, env: () => ({}), log: () => {} });
      const r = await h.handle(new URLSearchParams({ lon: '127.0654', lat: '37.4975' }), `10.5.5.${src.length}`);
      expect(seen[0]).toBe(want);
      expect(r.headers[DOMAIN_SOURCE_HEADER]).toBe(src);
    }
  });
  it('400 거절·502 실패에도 출처 헤더만, 도메인 값은 헤더에 없다', async () => {
    const p = new URLSearchParams(good);
    p.set('layer', 'lt_c_nope');
    const rej = await wms(ENV_DOMAIN).h.handle(p);
    expect(rej.status).toBe(400);
    expect(rej.headers[DOMAIN_SOURCE_HEADER]).toBe('env');
    const failH = createWmsHandler({
      fetch: async () => ({ status: 200, headers: new Headers({ 'content-type': 'application/xml' }), arrayBuffer: async () => new TextEncoder().encode('<ServiceException code="INCORRECT_KEY"/>').buffer as ArrayBuffer }),
      key: () => 'k',
      domain: () => ENV_DOMAIN,
      log: () => {},
      env: () => ({}),
    });
    const fail = await failH.handle(good);
    expect(fail.status).toBe(502);
    expect(fail.headers[DOMAIN_SOURCE_HEADER]).toBe('env');
    for (const r of [rej, fail]) {
      expect(headerText(r)).not.toContain('env-domain');
      expect(Object.keys(r.headers).filter((k) => k.includes('domain'))).toEqual([DOMAIN_SOURCE_HEADER]);
    }
  });
  it('함수 파일: 둘 다 VWORLD_DOMAIN 원래 값을 넘기고, 정하는 곳은 resolveVworldDomain 하나', () => {
    const wmsTs = fs.readFileSync(path.join(ROOT, 'api/wms.ts'), 'utf8');
    const parcelTs = fs.readFileSync(path.join(ROOT, 'api/parcel-at.ts'), 'utf8');
    expect(wmsTs).toContain('domain: () => process.env.VWORLD_DOMAIN');
    expect(parcelTs).toContain('domain: () => process.env.VWORLD_DOMAIN');
    expect(wmsTs).not.toContain("getPublicOrigin('link')");
    for (const f of ['api/_lib/wmsRelay.ts', 'api/_lib/parcelAt.ts']) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      expect(src, f).toContain('resolveVworldDomain(deps.domain())');
      expect(src, f).not.toContain("getPublicOrigin('link')");
    }
  });
});
