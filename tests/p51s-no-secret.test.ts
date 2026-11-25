/**
 * P51S D162 진단 헤더·로그에 비밀·위치가 새지 않는다: 가짜 키·도메인·좌표를 넣고 /api/wms 200·400·502와 /api/parcel-at 실패의
 * 모든 헤더·본문·로그 한 줄을 본다. 브이월드 본문이 키를 되돌려 보내도(에코) 그대로 나가지 않는다.
 */
import { describe, expect, it } from 'vitest';
import { createParcelAtHandler } from '../api/_lib/parcelAt';
import { LiveError, type Fetcher } from '../api/_lib/vworld';
import { createWmsHandler, type WmsFetch, type WmsResult } from '../api/_lib/wmsRelay';
import { WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

const KEY = 'TESTKEY-ABCDEF-123456';
const DOMAIN = 'https://secret-domain.test';
const BBOX_PARTS = WMS_PROBE_BBOX.split(',');
const LON = '127.065444';
const LAT = '37.49754';
const ENV = { VERCEL_REGION: 'icn1', VERCEL_GIT_COMMIT_SHA: 'abcdef0123' };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9]);
const good = new URLSearchParams({ layer: 'lt_c_uq111', bbox: WMS_PROBE_BBOX, width: '256', height: '256' });

const forbidden = [KEY, 'TESTKEY', DOMAIN, 'secret-domain', ...BBOX_PARTS, LON, LAT];
function expectClean(label: string, s: string) {
  for (const f of forbidden) expect(s, `${label}: ${f}`).not.toContain(f);
}
const dump = (r: WmsResult) => JSON.stringify(r.headers) + (typeof r.body === 'string' ? r.body : new TextDecoder().decode(r.body));

function wms(reply: WmsFetch) {
  const logs: string[] = [];
  const h = createWmsHandler({ fetch: reply, key: () => KEY, domain: () => DOMAIN, log: (l) => logs.push(l), env: () => ENV });
  return { h, logs };
}

describe('P51S /api/wms — 키·도메인·좌표 없음', () => {
  it('200', async () => {
    const { h, logs } = wms(async () => ({ status: 200, headers: new Headers({ 'content-type': 'image/png' }), arrayBuffer: async () => PNG.slice().buffer }));
    const r = await h.handle(good);
    expect(r.status).toBe(200);
    expectClean('200', dump(r) + logs.join('\n'));
  });
  it('400', async () => {
    const p = new URLSearchParams(good);
    p.set('width', '2048');
    p.set('height', '2048');
    const { h, logs } = wms(async () => {
      throw new Error('안 부름');
    });
    const r = await h.handle(p);
    expect(r.status).toBe(400);
    expectClean('400', dump(r) + logs.join('\n'));
  });
  it.each([
    ['국외 본문이 키·도메인을 되돌림', 403, 'text/html', `<html>국외 접속 차단 KEY=${KEY} DOMAIN=${DOMAIN} BBOX=${WMS_PROBE_BBOX}</html>`],
    ['XML 오류가 키를 되돌림', 200, 'application/xml', `<ServiceExceptionReport><ServiceException code="INCORRECT_KEY">${KEY} ${DOMAIN}</ServiceException></ServiceExceptionReport>`],
    ['content-type에 키', 500, `text/plain; k=${KEY}`, 'oops'],
  ])('502 %s', async (_n, status, ct, body) => {
    const { h, logs } = wms(async () => ({ status, headers: new Headers({ 'content-type': ct }), arrayBuffer: async () => new TextEncoder().encode(body).buffer as ArrayBuffer }));
    const r = await h.handle(good);
    expect(r.status).toBe(502);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatch(/^wms layer=lt_c_uq111 status=\d+ hint=[a-z_]+ region=icn1$/);
    expectClean('502', dump(r) + logs.join('\n'));
  });
});

describe('P51S /api/parcel-at 실패 — 키·도메인·좌표 없음', () => {
  it.each([
    ['네트워크', (async () => {
      throw new LiveError('NetworkError');
    }) as Fetcher],
    ['JSON 오류가 키를 되돌림', (async () => ({ response: { status: 'ERROR', error: { code: 'INCORRECT_KEY', text: `${KEY} ${DOMAIN}` } } })) as Fetcher],
  ])('%s', async (_n, fetch) => {
    const logs: string[] = [];
    const h = createParcelAtHandler({ fetch, key: () => KEY, domain: () => DOMAIN, env: () => ENV, log: (l) => logs.push(l) });
    const r = await h.handle(new URLSearchParams({ lon: LON, lat: LAT }), '10.9.9.9');
    expect(r.body.status).toBe('unavailable');
    expect(r.headers['x-propedia-upstream-hint']).toBeDefined();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatch(/^parcel-at status=\S+ hint=[a-z_]+ region=icn1$/);
    expectClean('parcel-at', JSON.stringify(r.headers) + JSON.stringify(r.body) + logs.join('\n'));
    expect(logs.join('')).not.toContain('10.9.9.9');
  });
});
