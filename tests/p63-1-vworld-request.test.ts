/**
 * P63-1 결정 B: 브이월드에 등록 주소를 알리는 방식 한 곳(api/_lib/vworldRequest.ts) — WMS·필지가 같이 쓴다.
 * §1-2 환경 변수 상태는 참·거짓만(값·길이·해시 없음).
 */
import { describe, expect, it } from 'vitest';
import { ACTIVE_VWORLD_MODE, originOf, VWORLD_MODES, vworldAuth } from '../api/_lib/vworldRequest';
import { buildVworldWmsUrl, checkWmsRequest, type WmsRequestOk } from '../api/_lib/wmsGuard';
import { createWmsHandler, type WmsFetch } from '../api/_lib/wmsRelay';
import { vworldEnvStatus } from '../api/_lib/vworldDomain';
import { createParcelAtHandler } from '../api/_lib/parcelAt';
import type { Fetcher } from '../api/_lib/vworld';

const D = 'https://site.test';
const g = checkWmsRequest(
  new URLSearchParams({ layer: 'lt_c_uq111', width: '256', height: '256', bbox: '14144500,4509000,14145111.5,4509611.5' }),
) as WmsRequestOk;

describe('방식 a~f', () => {
  it('a = 지금 그대로(DOMAIN 대문자, 머리글 없음)', () => {
    const a = vworldAuth(D, 'a');
    expect(a).toEqual({ domain: D, wmsLowerAll: false, wmsDomainParam: 'DOMAIN', headers: {} });
    const u = new URL(buildVworldWmsUrl(g, 'K', a.domain, a));
    expect(u.searchParams.get('DOMAIN')).toBe(D);
    expect(u.searchParams.get('domain')).toBeNull();
  });
  it('b 소문자 domain · c Referer · d Origin · e 스킴 없음 · f 칸 이름 모두 소문자', () => {
    expect(vworldAuth(D, 'b').wmsDomainParam).toBe('domain');
    expect(vworldAuth(D, 'b').headers).toEqual({});
    expect(vworldAuth(D, 'c').headers).toEqual({ Referer: `${D}/` });
    expect(vworldAuth(D, 'd').headers).toEqual({ Referer: `${D}/`, Origin: D });
    expect(vworldAuth(D, 'e').domain).toBe('site.test');
    const f = vworldAuth(D, 'f');
    const u = new URL(buildVworldWmsUrl(g, 'K', f.domain, f));
    expect([...u.searchParams.keys()].every((k) => k === k.toLowerCase())).toBe(true);
    expect(u.searchParams.get('key')).toBe('K');
  });
  it('주소 모양: 경로·끝 / 제거, 스킴 없으면 https', () => {
    expect(originOf('https://a.test/x/')).toBe('https://a.test');
    expect(originOf('a.test')).toBe('https://a.test');
    expect(originOf('')).toBeNull();
    expect(VWORLD_MODES).toHaveLength(6);
    expect(VWORLD_MODES).toContain(ACTIVE_VWORLD_MODE);
  });
});

describe('WMS·필지가 같은 방식을 쓴다', () => {
  it('WMS 중계는 공용 함수의 머리글을 보낸다', async () => {
    const seen: (Record<string, string> | undefined)[] = [];
    const fetch: WmsFetch = async (_u, init) => {
      seen.push(init.headers);
      return { status: 200, headers: { get: () => 'image/png' }, arrayBuffer: async () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6]).buffer };
    };
    const h = createWmsHandler({ fetch, key: () => 'k', domain: () => D, log: () => {} });
    const r = await h.handle(new URLSearchParams({ layer: 'lt_c_uq111', width: '256', height: '256', bbox: g.bbox.join(',') }));
    expect(r.status).toBe(200);
    expect(seen[0] ?? {}).toEqual(vworldAuth(D).headers);
  });
  it('필지 조회도 같은 domain 값·머리글', async () => {
    const seen: { domain: unknown; headers: unknown }[] = [];
    const fetch: Fetcher = async (_u, p, _s, _m, headers) => {
      seen.push({ domain: p.domain, headers });
      return { response: { status: 'NOT_FOUND' } };
    };
    const h = createParcelAtHandler({ fetch, key: () => 'k', domain: () => D, log: () => {} });
    await h.handle(new URLSearchParams({ lon: '127.0637', lat: '37.4992' }), '1.1.1.1');
    expect(seen[0]?.domain).toBe(vworldAuth(D).domain);
    expect(seen[0]?.headers ?? {}).toEqual(vworldAuth(D).headers);
  });
});

describe('§1-2 환경 변수 상태(참·거짓만)', () => {
  it('값을 담지 않는다', () => {
    const s = vworldEnvStatus({ VWORLD_DOMAIN: ' https://site.test/ ', PUBLIC_SITE_URL: 'https://site.test', VWORLD_WMTS_KEY: 'SECRET1', VWORLD_API_KEY: 'SECRET1' });
    expect(s).toEqual({ vworld_domain_set: true, vworld_domain_matches_origin: true, vworld_domain_has_scheme: true, vworld_keys_same: true, public_origin_set: true });
    expect(JSON.stringify(s)).not.toContain('SECRET');
    expect(Object.values(s).every((v) => typeof v === 'boolean')).toBe(true);
  });
  it('다른 값·빈 값', () => {
    expect(vworldEnvStatus({ VWORLD_DOMAIN: 'site.test', VWORLD_WMTS_KEY: 'a', VWORLD_API_KEY: 'b' })).toEqual({
      vworld_domain_set: true,
      vworld_domain_matches_origin: false,
      vworld_domain_has_scheme: false,
      vworld_keys_same: false,
      public_origin_set: false,
    });
    expect(vworldEnvStatus({}).vworld_keys_same).toBe(false);
  });
});
