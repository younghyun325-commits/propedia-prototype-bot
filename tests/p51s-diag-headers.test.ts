/**
 * P51S D162 /api/wms 진단 헤더: 200·400·502 모두 x-propedia-region·build, 502에만 upstream 헤더 3개.
 * upstream-type 정리 규칙(세미콜론 앞·40자·허용 문자), upstream-status 값(숫자·0·timeout·skipped).
 */
import { describe, expect, it } from 'vitest';
import { cleanUpstreamType, serverHeaders } from '../api/_lib/upstreamDiag';
import { createWmsHandler, type WmsFetch } from '../api/_lib/wmsRelay';
import { WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const good = new URLSearchParams({ layer: 'lt_c_uq111', bbox: WMS_PROBE_BBOX, width: '256', height: '256' });
const ENV = { VERCEL_REGION: 'icn1', VERCEL_GIT_COMMIT_SHA: 'abcdef0123456789' };
const UP = ['x-propedia-upstream-status', 'x-propedia-upstream-type', 'x-propedia-upstream-hint'];

function make(reply: WmsFetch, key = 'k', env: Record<string, string | undefined> = ENV) {
  return createWmsHandler({ fetch: reply, key: () => key, domain: () => 'https://site.test', log: () => {}, env: () => env });
}
const resp = (status: number, ct: string | null, body: Uint8Array): WmsFetch => async () => ({
  status,
  headers: new Headers(ct ? { 'content-type': ct } : {}),
  arrayBuffer: async () => body.slice().buffer,
});
const text = (s: string) => new TextEncoder().encode(s);

describe('P51S 모든 응답에 지역·빌드', () => {
  it('200', async () => {
    const r = await make(resp(200, 'image/png', PNG)).handle(good);
    expect(r.status).toBe(200);
    expect(r.headers['x-propedia-region']).toBe('icn1');
    expect(r.headers['x-propedia-build']).toBe('abcdef0');
    for (const k of UP) expect(r.headers[k], k).toBeUndefined();
  });
  it('400(브이월드 안 부름)', async () => {
    const p = new URLSearchParams(good);
    p.set('layer', 'nope');
    const r = await make(resp(200, 'image/png', PNG)).handle(p);
    expect(r.status).toBe(400);
    expect(r.headers['x-propedia-region']).toBe('icn1');
    expect(r.headers['x-propedia-build']).toBe('abcdef0');
    for (const k of UP) expect(r.headers[k], k).toBeUndefined();
  });
  it('환경 값이 없으면 local', () => {
    expect(serverHeaders({})).toEqual({ 'x-propedia-region': 'local', 'x-propedia-build': 'local' });
  });
});

describe('P51S 502에만 upstream 헤더 3개', () => {
  it('브이월드 HTTP 403 html → 상태 403 · text/html · hint', async () => {
    const r = await make(resp(403, 'text/html; charset=UTF-8', text('<html>국외 접속 차단</html>'))).handle(good);
    expect(r.status).toBe(502);
    expect(JSON.parse(r.body as string)).toEqual({ reason: 'foreign_blocked' });
    expect(r.headers).toMatchObject({
      'x-propedia-region': 'icn1',
      'x-propedia-build': 'abcdef0',
      'x-propedia-upstream-status': '403',
      'x-propedia-upstream-type': 'text/html',
      'x-propedia-upstream-hint': 'foreign_blocked',
    });
  });
  it('HTTP 200 XML 오류(INCORRECT_KEY) → 사유는 P51R 그대로 domain_not_registered, hint는 표대로', async () => {
    const xml = text('<?xml version="1.0"?><ServiceExceptionReport><ServiceException code="INCORRECT_KEY">x</ServiceException></ServiceExceptionReport>');
    const r = await make(resp(200, 'application/vnd.ogc.se_xml;charset=UTF-8', xml)).handle(good);
    expect(JSON.parse(r.body as string)).toEqual({ reason: 'domain_not_registered' });
    expect(r.headers['x-propedia-upstream-status']).toBe('200');
    expect(r.headers['x-propedia-upstream-type']).toBe('application/vnd.ogc.sexml');
    expect(r.headers['x-propedia-upstream-hint']).toBe('incorrect_key');
  });
  it('연결 실패 → 0 · none · unknown', async () => {
    const r = await make(async () => {
      throw new TypeError('fetch failed');
    }).handle(good);
    expect(r.status).toBe(502);
    expect(r.headers['x-propedia-upstream-status']).toBe('0');
    expect(r.headers['x-propedia-upstream-type']).toBe('none');
    expect(r.headers['x-propedia-upstream-hint']).toBe('unknown');
  });
  it('시간 초과 → timeout', async () => {
    const h = createWmsHandler({
      fetch: (_u, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(init.signal.reason))),
      key: () => 'k',
      domain: () => 'd',
      log: () => {},
      timeoutMs: 20,
      env: () => ENV,
    });
    const r = await h.handle(good);
    expect(JSON.parse(r.body as string)).toEqual({ reason: 'timeout' });
    expect(r.headers['x-propedia-upstream-status']).toBe('timeout');
  });
  it('키 없음 → 부르지 않음(skipped)', async () => {
    let called = 0;
    const r = await make(async () => {
      called++;
      throw new Error('x');
    }, '').handle(good);
    expect(called).toBe(0);
    expect(r.status).toBe(502);
    expect(r.headers['x-propedia-upstream-status']).toBe('skipped');
  });
  it('content-type 없음 → none', async () => {
    const r = await make(resp(500, null, text('oops'))).handle(good);
    expect(r.headers['x-propedia-upstream-type']).toBe('none');
    expect(r.headers['x-propedia-upstream-status']).toBe('500');
  });
});

describe('P51S cleanUpstreamType', () => {
  it('세미콜론 앞 · 허용 문자만 · 40자', () => {
    expect(cleanUpstreamType('text/html; charset=utf-8')).toBe('text/html');
    expect(cleanUpstreamType('  Application/JSON ')).toBe('Application/JSON');
    expect(cleanUpstreamType('image/svg+xml')).toBe('image/svg+xml');
    expect(cleanUpstreamType('a/b"<script>')).toBe('a/bscript');
    expect(cleanUpstreamType(`x/${'y'.repeat(100)}`)).toHaveLength(40);
    expect(cleanUpstreamType('')).toBe('none');
    expect(cleanUpstreamType(null)).toBe('none');
    expect(cleanUpstreamType('한글/타입')).toBe('/');
  });
});
