/**
 * P51S D162 /api/parcel-at 진단 헤더: 실패(unavailable·timeout)면 지역·빌드 + upstream 3개, 성공 응답은 본문 모양이 P14 그대로이고
 * 지역·빌드 두 헤더만 더해진다. httpFetcher가 HTTP 상태·content-type·hint를 진단 값(meta)에 채운다(본문은 담지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createParcelAtHandler } from '../api/_lib/parcelAt';
import { DATA_URL, httpFetcher, LiveError, type FetchMeta, type Fetcher } from '../api/_lib/vworld';

const FIX = path.resolve(__dirname, 'fixtures', 'vworld');
const load = (name: string) => JSON.parse(fs.readFileSync(path.join(FIX, name), 'utf8')) as unknown;
const ENV = { VERCEL_REGION: 'icn1', VERCEL_GIT_COMMIT_SHA: '1234567890' };
const UP = ['x-propedia-upstream-status', 'x-propedia-upstream-type', 'x-propedia-upstream-hint'];
const POINT = new URLSearchParams({ lon: '127.031577', lat: '37.498701' }); // 역삼동 823(P14 고정 자료)

const fixtureFetch: Fetcher = async (url) => {
  if (url === DATA_URL) return load('parcel_at_1168010100108230000.json');
  const op = url.split('/').at(-1)!;
  const nodata = path.join(FIX, `${op}_nodata.json`);
  return load(fs.existsSync(nodata) ? `${op}_nodata.json` : 'getLandUseAttr_nodata.json');
};
let ipN = 0;
const make = (fetch: Fetcher, env = ENV) => {
  const logs: string[] = [];
  const h = createParcelAtHandler({ fetch, key: () => 'k', domain: () => 'd', env: () => env, log: (l) => logs.push(l), now: () => Date.parse('2026-11-16T03:00:00Z') });
  return { h, logs, ip: `10.1.1.${++ipN}` };
};

afterEach(() => vi.unstubAllGlobals());

describe('P51S parcel-at 성공', () => {
  it('본문 모양은 P14 그대로, 헤더는 지역·빌드만 더함', async () => {
    const { h, logs, ip } = make(fixtureFetch);
    const r = await h.handle(POINT, ip);
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ok');
    expect(Object.keys(r.body).sort()).toEqual(['as_of', 'boundary', 'centroid', 'jibun_address', 'land', 'message', 'pnu', 'source', 'status']);
    expect(r.headers).toEqual({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'x-propedia-region': 'icn1',
      'x-propedia-build': '1234567',
      // P52 D175: domain 출처만(값 없음)
      'x-propedia-domain-source': 'env',
      // P56 D193: 브이월드를 부른 횟수(재시도 포함, tests/p56-relay-retry)
      'x-propedia-upstream-attempts': '1',
    });
    for (const k of UP) expect(r.headers[k]).toBeUndefined();
    expect(logs).toEqual([]);
  });
  it('400·outside에도 지역·빌드', async () => {
    const { h, ip } = make(fixtureFetch);
    const bad = await h.handle(new URLSearchParams({ x: '1' }), ip);
    expect(bad.status).toBe(400);
    expect(bad.headers['x-propedia-region']).toBe('icn1');
    const out = await make(fixtureFetch).h.handle(new URLSearchParams({ lon: '126.5', lat: '37.0' }), '10.2.2.2');
    expect(out.body.status).toBe('outside');
    expect(out.headers['x-propedia-build']).toBe('1234567');
    for (const k of UP) expect(out.headers[k]).toBeUndefined();
  });
});

describe('P51S parcel-at 실패', () => {
  it('브이월드 JSON 오류(HTTP 200) → 진단 헤더 3개 + 로그 한 줄', async () => {
    const { h, logs, ip } = make(async () => ({ response: { status: 'ERROR', error: { code: 'INCORRECT_KEY', text: '인증키 정보가 올바르지 않습니다' } } }));
    const r = await h.handle(POINT, ip);
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('unavailable');
    expect(r.headers['x-propedia-upstream-status']).toBe('200');
    expect(r.headers['x-propedia-upstream-hint']).toBe('incorrect_key');
    expect(logs).toEqual(['parcel-at status=200 hint=incorrect_key region=icn1']);
  });
  it('fetcher가 채운 진단 값(HTTP 403 국외) 그대로', async () => {
    const f: Fetcher = async (_u, _p, _s, meta) => {
      Object.assign(meta ?? {}, { status: 403, type: 'text/html; charset=utf-8', hint: 'foreign_blocked' } satisfies FetchMeta);
      throw new LiveError('HTTP 403');
    };
    const { h, logs, ip } = make(f);
    const r = await h.handle(POINT, ip);
    expect(r.headers).toMatchObject({ 'x-propedia-upstream-status': '403', 'x-propedia-upstream-type': 'text/html', 'x-propedia-upstream-hint': 'foreign_blocked' });
    expect(logs).toEqual(['parcel-at status=403 hint=foreign_blocked region=icn1']);
  });
  it('연결 실패(진단 값 없음) → 0 · none · unknown', async () => {
    const { h, ip } = make(async () => {
      throw new LiveError('NetworkError');
    });
    const r = await h.handle(POINT, ip);
    expect(r.headers).toMatchObject({ 'x-propedia-upstream-status': '0', 'x-propedia-upstream-type': 'none', 'x-propedia-upstream-hint': 'unknown' });
  });
  it('시간 초과 → timeout', async () => {
    const { h, ip } = make(async () => {
      throw new LiveError('TimeoutError');
    });
    const r = await h.handle(POINT, ip);
    expect(r.body.status).toBe('timeout');
    expect(r.headers['x-propedia-upstream-status']).toBe('timeout');
  });
});

describe('P51S httpFetcher 진단 값', () => {
  it('HTTP 403 html → status 403 · type · hint(본문은 담지 않음)', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>국외 접속이 제한됩니다</html>', { status: 403, headers: { 'content-type': 'text/html' } }));
    const meta: FetchMeta = {};
    await expect(httpFetcher('https://x.test/req/data', { a: 1 }, undefined, meta)).rejects.toThrow('HTTP 403');
    expect(meta).toEqual({ status: 403, type: 'text/html', hint: 'foreign_blocked' });
  });
  it('정상 JSON → 값 그대로 돌려줌', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"response":{"status":"OK"}}', { status: 200, headers: { 'content-type': 'application/json' } }));
    const meta: FetchMeta = {};
    expect(await httpFetcher('https://x.test/req/data', {}, undefined, meta)).toEqual({ response: { status: 'OK' } });
    expect(meta.status).toBe(200);
  });
  it('네트워크 오류 → status 0', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    const meta: FetchMeta = {};
    await expect(httpFetcher('https://x.test/req/data', {}, undefined, meta)).rejects.toThrow('NetworkError');
    expect(meta).toEqual({ status: 0, type: 'none', hint: 'unknown' });
  });
});
