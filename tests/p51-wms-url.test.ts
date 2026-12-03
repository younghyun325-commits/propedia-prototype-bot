/**
 * P51 D149 WMS 주소 → P51R D155: 브라우저 주소는 같은 출처 /api/wms(레이어 이름·크기·bbox 자리표만). 레이어 이름은 원본 manifest wms_layer와 같음.
 * 브이월드 직접 주소·키·도메인은 브라우저 코드에 없다(자세한 검사는 tests/p51r-wms-client-url).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { WMS_DEFS, WMS_IDS, wmsTileUrl } from '../src/features/map/map/wmsLayers';

const ROOT = path.resolve(__dirname, '..');

describe('P51 WMS 주소', () => {
  it('레이어 이름(원본 manifest wms_layer와 같음)·256·bbox 자리표, 같은 출처 /api/wms', () => {
    const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/map/manifest.json'), 'utf8')) as { layers: { id: string; wms_layer?: string }[] };
    for (const id of WMS_IDS) {
      expect(man.layers.find((l) => l.id === id)?.wms_layer).toBe(WMS_DEFS[id].layer);
      const u = new URL(wmsTileUrl(id, 'https://site.test').replace('{bbox-epsg-3857}', 'BB'));
      expect(u.origin + u.pathname).toBe('https://site.test/api/wms');
      expect(Object.fromEntries(u.searchParams)).toEqual({ layer: WMS_DEFS[id].layer, width: '256', height: '256', bbox: 'BB' });
      expect(wmsTileUrl(id, 'x')).toContain('bbox={bbox-epsg-3857}');
    }
  });
  it('주소를 만드는 함수는 레이어·origin만 받는다(조건·돈·관심 단지·키 없음)', () => {
    expect(wmsTileUrl.length).toBe(2);
    const mv = fs.readFileSync(path.join(ROOT, 'src/features/map/map/MapView.tsx'), 'utf8');
    expect(/wmsTileUrl\(([^)]*)\)/.exec(mv)?.[1] ?? '').toBe('id, origin');
  });
  it('키는 번들·소스에 박지 않는다', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/features/map/map/wmsLayers.ts'), 'utf8');
    expect(src).not.toMatch(/VWORLD_|[A-F0-9]{8}-[A-F0-9]{4}-|api\.vworld\.kr/);
  });
});
