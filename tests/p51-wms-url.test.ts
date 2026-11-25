/**
 * P51 D149 WMS 주소: 레이어 이름·좌표계·형식·bbox 자리표, 실리는 값은 그림 범위·크기·이름·키·도메인뿐(사용자 조건·돈·관심 단지 없음), 키는 번들 문자열에 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { WMS_DEFS, WMS_IDS, wmsTileUrl } from '../src/features/map/map/wmsLayers';

const ROOT = path.resolve(__dirname, '..');

describe('P51 WMS 주소', () => {
  it('레이어 이름(원본 manifest wms_layer와 같음)·EPSG:3857·투명 PNG 256·bbox 자리표', () => {
    const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/map/manifest.json'), 'utf8')) as { layers: { id: string; wms_layer?: string }[] };
    for (const id of WMS_IDS) {
      expect(man.layers.find((l) => l.id === id)?.wms_layer).toBe(WMS_DEFS[id].layer);
      const u = new URL(wmsTileUrl(id, 'K', 'https://example.test').replace('{bbox-epsg-3857}', 'BB'));
      expect(u.origin + u.pathname).toBe('https://api.vworld.kr/req/wms');
      const q = Object.fromEntries(u.searchParams);
      expect(q).toMatchObject({ SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.3.0', LAYERS: WMS_DEFS[id].layer, STYLES: WMS_DEFS[id].layer, CRS: 'EPSG:3857', FORMAT: 'image/png', TRANSPARENT: 'TRUE', WIDTH: '256', HEIGHT: '256', KEY: 'K', DOMAIN: 'https://example.test', BBOX: 'BB' });
      expect(wmsTileUrl(id, 'K', 'x')).toContain('BBOX={bbox-epsg-3857}');
    }
  });
  it('실리는 칸은 정해진 12개뿐(사용자 입력 칸 없음)', () => {
    const u = new URL(wmsTileUrl('ref-zoning', 'K', 'd').replace('{bbox-epsg-3857}', '0'));
    expect([...u.searchParams.keys()].sort()).toEqual(['BBOX', 'CRS', 'DOMAIN', 'FORMAT', 'HEIGHT', 'KEY', 'LAYERS', 'REQUEST', 'SERVICE', 'STYLES', 'TRANSPARENT', 'VERSION', 'WIDTH']);
    // 주소를 만드는 함수는 조건·돈·관심 단지를 받지 않는다(인자 3개: 레이어·키·도메인)
    expect(wmsTileUrl.length).toBe(3);
    const mv = fs.readFileSync(path.join(ROOT, 'src/features/map/map/MapView.tsx'), 'utf8');
    const call = /wmsTileUrl\(([^)]*)\)/.exec(mv)?.[1] ?? '';
    expect(call).toBe('id, key, origin');
  });
  it('키는 번들·소스에 박지 않는다(실행 중 /api/map-config에서)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/features/map/map/wmsLayers.ts'), 'utf8');
    expect(src).not.toMatch(/VWORLD_|[A-F0-9]{8}-[A-F0-9]{4}-/);
    const env = fs.existsSync(path.join(ROOT, '.env.local')) ? fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8') : '';
    const key = /^VWORLD_WMTS_KEY=(.+)$/m.exec(env)?.[1]?.trim();
    const dist = path.join(ROOT, 'dist', 'assets');
    if (key && fs.existsSync(dist)) for (const f of fs.readdirSync(dist).filter((x) => x.endsWith('.js'))) expect(fs.readFileSync(path.join(dist, f), 'utf8').includes(key), f).toBe(false);
  });
});
