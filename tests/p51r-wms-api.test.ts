/**
 * P51R D155·D156·D158 /api/wms 처리(api/_lib/wmsRelay.ts, 가짜 브이월드 응답 — 네트워크 없음):
 * 성공 200·png·캐시 헤더·바이트 그대로, 400 사유 4가지·짧은 캐시(브이월드 안 부름), 502 사유 4가지·no-store, 키 값이 응답·로그에 없음, 8초 시간 제한.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createWmsHandler, WMS_CACHE_ERROR, WMS_CACHE_OK, WMS_CACHE_REJECT, WMS_TIMEOUT_MS, type WmsFetch } from '../api/_lib/wmsRelay';
import { WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

const KEY = 'SECRET-KEY-0123456789';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7, 7, 1, 2, 3]);
const xml = (code: string) => new TextEncoder().encode(`<?xml version="1.0"?><ServiceExceptionReport><ServiceException code="${code}">x</ServiceException></ServiceExceptionReport>`);
const good = new URLSearchParams({ layer: 'lt_c_uq111', bbox: WMS_PROBE_BBOX, width: '256', height: '256' });

function setup(reply: (url: string, signal: AbortSignal) => Promise<{ status: number; ct: string; body: Uint8Array }>, key: string | undefined = KEY) {
  const calls: string[] = [];
  const logs: string[] = [];
  const fetch: WmsFetch = async (url, init) => {
    calls.push(url);
    const r = await reply(url, init.signal);
    return { status: r.status, headers: new Headers({ 'content-type': r.ct }), arrayBuffer: async () => r.body.slice().buffer };
  };
  const h = createWmsHandler({ fetch, key: () => key, domain: () => 'https://site.test', log: (l) => logs.push(l) });
  return { h, calls, logs };
}
const bodyText = (b: Uint8Array | string) => (typeof b === 'string' ? b : new TextDecoder().decode(b));

describe('P51R /api/wms 성공', () => {
  it('200 · image/png · CDN 캐시 헤더 · 바이트 그대로', async () => {
    const { h, calls } = setup(async () => ({ status: 200, ct: 'image/png', body: PNG }));
    const r = await h.handle(good);
    expect(r.status).toBe(200);
    // P51S D162: 지역·빌드 진단 헤더가 더해짐(값은 tests/p51s-diag-headers)
    expect(r.headers).toEqual({
      'Content-Type': 'image/png',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      'x-propedia-region': expect.any(String),
      'x-propedia-build': expect.any(String),
      // P52 D175: domain 출처(env | origin)만 — 값은 없음(tests/p52-vworld-domain)
      'x-propedia-domain-source': expect.any(String),
      // P56 D193: 브이월드를 부른 횟수(재시도 포함, tests/p56-relay-retry)
      'x-propedia-upstream-attempts': '1',
    });
    expect(WMS_CACHE_OK).toBe(r.headers['Cache-Control']);
    expect(Array.from(r.body as Uint8Array)).toEqual(Array.from(PNG));
    expect(calls).toHaveLength(1);
    const u = new URL(calls[0]!);
    expect(u.searchParams.get('KEY')).toBe(KEY);
    expect(u.searchParams.get('DOMAIN')).toBe('https://site.test');
  });
});

describe('P51R /api/wms 거절(400)', () => {
  it.each([
    ['bad_layer', { layer: 'nope' }],
    ['bad_bbox', { bbox: '0,0,600,600' }],
    ['bad_size', { width: '1024', height: '1024' }],
    ['too_far_out', { layer: 'lp_pa_cbnd_bubun', bbox: '14140000,4505000,14150000,4515000' }],
  ])('%s — 짧은 캐시, 브이월드 안 부름', async (reason, over) => {
    const { h, calls } = setup(async () => {
      throw new Error('부르면 안 됨');
    });
    const p = new URLSearchParams(good);
    for (const [k, v] of Object.entries(over)) p.set(k, v);
    const r = await h.handle(p);
    expect(r.status).toBe(400);
    expect(JSON.parse(bodyText(r.body))).toEqual({ reason });
    expect(r.headers['Cache-Control']).toBe(WMS_CACHE_REJECT);
    expect(WMS_CACHE_REJECT).toBe('public, s-maxage=60');
    expect(calls).toHaveLength(0);
  });
});

describe('P51R /api/wms 오류(502)', () => {
  const cases: [string, Parameters<typeof setup>[0], string | undefined][] = [
    ['domain_not_registered', async () => ({ status: 200, ct: 'application/xml', body: xml('INCORRECT_KEY') }), KEY],
    ['incorrect_key', async () => ({ status: 200, ct: 'application/xml', body: xml('INVALID_KEY') }), KEY],
    ['upstream_error', async () => ({ status: 500, ct: 'text/html', body: new TextEncoder().encode('<html>') }), KEY],
    ['upstream_error', async () => ({ status: 200, ct: 'image/png', body: new TextEncoder().encode('not a png at all') }), KEY],
    ['incorrect_key', async () => ({ status: 200, ct: 'image/png', body: PNG }), ''],
  ];
  it.each(cases)('%s — no-store, 키 값 없음', async (reason, reply, key) => {
    const { h, logs } = setup(reply, key);
    const r = await h.handle(good);
    expect(r.status).toBe(502);
    expect(JSON.parse(bodyText(r.body))).toEqual({ reason });
    expect(r.headers['Cache-Control']).toBe(WMS_CACHE_ERROR);
    expect(WMS_CACHE_ERROR).toBe('no-store');
    expect(logs).toHaveLength(1);
    // P51S: 로그는 `wms layer=… status=… hint=… region=…` 한 줄(사유는 본문에만)
    expect(logs[0]).toMatch(/^wms layer=\S+ status=\S+ hint=\S+ region=\S+$/);
    expect(JSON.stringify(r) + logs.join(' ')).not.toContain(KEY);
  });
  it('timeout — 시간 제한 8초(AbortSignal)로 끊긴 요청', async () => {
    expect(WMS_TIMEOUT_MS).toBe(8000);
    const logs: string[] = [];
    const h = createWmsHandler({
      fetch: (_u, init) =>
        new Promise((_, rej) => {
          init.signal.addEventListener('abort', () => rej(init.signal.reason));
        }),
      key: () => KEY,
      domain: () => 'd',
      log: (l) => logs.push(l),
      timeoutMs: 20,
    });
    const r = await h.handle(good);
    expect(r.status).toBe(502);
    expect(JSON.parse(bodyText(r.body))).toEqual({ reason: 'timeout' });
    expect(logs.join(' ')).not.toContain(KEY);
  });
  it('네트워크 오류 — upstream_error', async () => {
    const { h } = setup(async () => {
      throw new TypeError('fetch failed');
    });
    expect(JSON.parse(bodyText((await h.handle(good)).body))).toEqual({ reason: 'upstream_error' });
  });
});

describe('P51R 함수 파일', () => {
  it('api/wms.ts: VWORLD_WMTS_KEY(새 환경 변수 없음)·운영 주소 도메인·저장 없음', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../api/wms.ts'), 'utf8');
    expect(src).toContain('process.env.VWORLD_WMTS_KEY');
    // P52 D175: 도메인은 필지 조회와 같은 규칙(VWORLD_DOMAIN → 없으면 운영 주소, api/_lib/vworldDomain.ts). 새 환경 변수는 없다(VWORLD_DOMAIN은 P14부터)
    expect(src).toContain('resolveVworldDomain');
    expect([...new Set([...src.matchAll(/process\.env\.(\w+)/g)].map((m) => m[1]))]).toEqual(['VWORLD_WMTS_KEY', 'VWORLD_DOMAIN']);
    const relay = fs.readFileSync(path.resolve(__dirname, '../api/_lib/wmsRelay.ts'), 'utf8');
    expect(relay).not.toMatch(/writeFile|new Map\(|Redis|upstash|caches\./i);
  });
});
