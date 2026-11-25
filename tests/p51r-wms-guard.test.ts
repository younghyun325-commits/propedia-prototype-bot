/**
 * P51R D156 /api/wms 입력 검사(api/_lib/wmsGuard.ts): 허용 레이어·강남 상자(+2km) 안팎·크기·줌·모르는 칸 무시, 브이월드 주소는 서버가 조립.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildVworldWmsUrl,
  checkWmsRequest,
  GANGNAM_LONLAT,
  WMS_ALLOWED_LAYERS,
  wmsAllowedBox3857,
  wmsBoundsLonLat,
  zoomOf,
  type WmsRequestOk,
} from '../api/_lib/wmsGuard';
import { WMS_BOUNDS_LONLAT, WMS_DEFS, WMS_IDS, WMS_LAYER_STYLE, WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

const ROOT = path.resolve(__dirname, '..');
const q = (o: Record<string, string>) => new URLSearchParams(o);
const ok = (o: Record<string, string>) => checkWmsRequest(q(o));
const base = { layer: 'lt_c_uq111', bbox: WMS_PROBE_BBOX, width: '256', height: '256' };
/** 웹 지도 타일 z의 한 변(m) */
const tileW = (z: number) => (2 * Math.PI * 6378137) / 2 ** z;

describe('P51R 허용 목록·상자', () => {
  it('허용 레이어 = 화면 정의(wmsLayers.ts)와 같은 이름·최소 줌', () => {
    expect(Object.keys(WMS_ALLOWED_LAYERS).sort()).toEqual(WMS_IDS.map((id) => WMS_DEFS[id].layer).sort());
    for (const id of WMS_IDS) expect(WMS_ALLOWED_LAYERS[WMS_DEFS[id].layer]).toBe(WMS_LAYER_STYLE[id].minZoom);
  });
  it('강남구 경계 상자는 gangnam.geojson에서 계산한 값, 브라우저 bounds = 서버 상자', () => {
    const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/map/base/gangnam.geojson'), 'utf8'));
    let a = [Infinity, Infinity, -Infinity, -Infinity];
    const walk = (c: unknown): void => {
      if (Array.isArray(c) && typeof c[0] === 'number') a = [Math.min(a[0]!, c[0]), Math.min(a[1]!, c[1] as number), Math.max(a[2]!, c[0]), Math.max(a[3]!, c[1] as number)];
      else if (Array.isArray(c)) c.forEach(walk);
    };
    for (const f of g.features) walk(f.geometry.coordinates);
    expect(a.map((v) => v.toFixed(6))).toEqual(GANGNAM_LONLAT.map((v) => v.toFixed(6)));
    const b = wmsBoundsLonLat();
    WMS_BOUNDS_LONLAT.forEach((v, i) => expect(Math.abs(v - b[i]!)).toBeLessThan(2e-6));
    // 여유 2km: 위도 방향 약 0.018°
    expect(GANGNAM_LONLAT[1] - b[1]).toBeCloseTo(2000 / 111320, 6);
  });
});

describe('P51R checkWmsRequest', () => {
  it('정상 요청(은마 시험 그림)은 통과, 줌 약 16', () => {
    const r = ok(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.zoom).toBeCloseTo(16.03, 1);
  });
  it('모르는 레이어 → bad_layer', () => {
    expect(ok({ ...base, layer: 'lt_c_other' })).toEqual({ ok: false, reason: 'bad_layer' });
    expect(ok({ ...base, layer: '' })).toEqual({ ok: false, reason: 'bad_layer' });
    expect(ok({ ...base, layer: 'toString' })).toEqual({ ok: false, reason: 'bad_layer' });
  });
  it('크기: 256·512 정사각만', () => {
    expect(ok({ ...base, width: '512', height: '512', bbox: '14144770,4509096,14145970,4510296' }).ok).toBe(true);
    for (const [w, h] of [['1024', '1024'], ['256', '512'], ['', ''], ['128', '128'], ['abc', 'abc']])
      expect(ok({ ...base, width: w!, height: h! })).toEqual({ ok: false, reason: 'bad_size' });
  });
  it('bbox 모양이 틀리면 bad_bbox', () => {
    for (const bbox of ['', '1,2,3', '1,2,3,4,5', 'a,b,c,d', '14145370,4509096,14144770,4509696', 'NaN,1,2,3', '1e3,1,2,3'])
      expect(ok({ ...base, bbox })).toEqual({ ok: false, reason: 'bad_bbox' });
  });
  it('강남 상자(+2km)와 겹치면 통과, 안 겹치면 bad_bbox(경계 안팎)', () => {
    const [minx, miny, maxx, maxy] = wmsAllowedBox3857();
    const w = tileW(16);
    const at = (x: number, y: number) => ok({ ...base, bbox: `${x},${y},${x + w},${y + w}` });
    expect(at(minx - w + 1, miny).ok).toBe(true); // 왼쪽 가장자리에 1m 걸침
    expect(at(minx - w - 1, miny)).toEqual({ ok: false, reason: 'bad_bbox' }); // 1m 밖
    expect(at(maxx - 1, maxy - 1).ok).toBe(true);
    expect(at(maxx + 1, miny)).toEqual({ ok: false, reason: 'bad_bbox' });
    expect(at(minx, maxy + 1)).toEqual({ ok: false, reason: 'bad_bbox' });
    expect(ok({ ...base, bbox: '0,0,600,600' })).toEqual({ ok: false, reason: 'bad_bbox' });
  });
  it('줌 계산: 레이어 최소 줌보다 작으면 too_far_out(타일 z가 최소 줌이면 통과)', () => {
    expect(zoomOf(tileW(13), 256)).toBeCloseTo(13, 9);
    const [minx, miny] = wmsAllowedBox3857();
    const tile = (z: number) => `${minx + 100},${miny + 100},${minx + 100 + tileW(z)},${miny + 100 + tileW(z)}`;
    for (const [layer, z] of Object.entries(WMS_ALLOWED_LAYERS)) {
      expect(ok({ ...base, layer, bbox: tile(z) }).ok, layer).toBe(true);
      expect(ok({ ...base, layer, bbox: tile(z - 1) }), layer).toEqual({ ok: false, reason: 'too_far_out' });
    }
  });
  it('모르는 칸(format·KEY·DOMAIN·url 등)은 무시', () => {
    const r = ok({ ...base, format: 'image/jpeg', KEY: 'evil', DOMAIN: 'evil.test', url: 'https://evil.test/x', SERVICE: 'WFS' });
    expect(r.ok).toBe(true);
  });
});

describe('P51R 브이월드 주소는 서버가 조립', () => {
  it('검사를 통과한 값 + 서버 키·도메인만, 받은 칸은 싣지 않음', () => {
    const r = ok({ ...base, format: 'image/jpeg', KEY: 'evil', url: 'https://evil.test' }) as WmsRequestOk;
    const u = new URL(buildVworldWmsUrl(r, 'SERVERKEY', 'https://site.test'));
    expect(u.origin + u.pathname).toBe('https://api.vworld.kr/req/wms');
    expect(Object.fromEntries(u.searchParams)).toEqual({
      SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.3.0', LAYERS: 'lt_c_uq111', STYLES: 'lt_c_uq111', CRS: 'EPSG:3857',
      BBOX: WMS_PROBE_BBOX, WIDTH: '256', HEIGHT: '256', FORMAT: 'image/png', TRANSPARENT: 'TRUE', KEY: 'SERVERKEY', DOMAIN: 'https://site.test',
    });
  });
  it('wmsGuard·wmsRelay는 src/를 가져오지 않고 큰 자료를 읽지 않는다', () => {
    for (const f of ['api/_lib/wmsGuard.ts', 'api/_lib/wmsRelay.ts', 'api/wms.ts']) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      expect(src, f).not.toMatch(/from ['"][^'"]*src\//);
      expect(src, f).not.toMatch(/readFileSync|node:fs|\.geojson['"]/);
    }
  });
});
