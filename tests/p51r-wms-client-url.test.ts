/**
 * P51R D155 브라우저 쪽: 그림 주소는 같은 출처 /api/wms, 키는 번들·/api/map-config 응답에 WMS용으로 없음, 사용자 입력은 주소에 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { mapConfigBody } from '../api/_lib/mapConfig';
import { WMS_IDS, WMS_RELAY_PATH, wmsProbeUrl, wmsTileUrl } from '../src/features/map/map/wmsLayers';

const ROOT = path.resolve(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('P51R 브라우저 그림 주소', () => {
  it('타일·시험 그림 모두 같은 출처 /api/wms, 칸은 layer·width·height·bbox뿐', () => {
    for (const id of WMS_IDS) {
      const u = new URL(wmsTileUrl(id, 'https://site.test').replace('{bbox-epsg-3857}', '1,2,3,4'));
      expect(u.origin).toBe('https://site.test');
      expect(u.pathname).toBe(WMS_RELAY_PATH);
      expect([...u.searchParams.keys()].sort()).toEqual(['bbox', 'height', 'layer', 'width']);
    }
    const p = new URL(wmsProbeUrl(), 'https://site.test');
    expect(p.origin + p.pathname).toBe('https://site.test/api/wms');
    expect([...p.searchParams.keys()].sort()).toEqual(['bbox', 'height', 'layer', 'width']);
    expect(wmsProbeUrl().startsWith('/api/wms?')).toBe(true);
  });
  it('브라우저 코드는 브이월드 WMS 주소·키·도메인을 쓰지 않는다', () => {
    for (const f of ['src/features/map/map/wmsLayers.ts', 'src/features/map/map/wmsProbe.ts']) {
      const src = read(f);
      expect(src, f).not.toMatch(/api\.vworld\.kr|KEY=|DOMAIN=|VWORLD_/);
    }
    const mv = read('src/features/map/map/MapView.tsx');
    expect(mv).not.toMatch(/wmsEffectiveKey|req\/wms/);
    // WMS 주소 계산에 배경 지도 키가 들어가지 않는다
    const block = mv.slice(mv.indexOf('const wmsTiles = useMemo'), mv.indexOf('const wmsTiles = useMemo') + 500);
    expect(block).not.toContain('basemapKey');
  });
  it('/api/map-config 응답에는 배경 지도 칸만(WMS 키 칸 없음), manifest는 map-config를 받지 않는다', () => {
    expect(Object.keys(mapConfigBody('K'))).toEqual(['basemap']);
    expect(Object.keys(mapConfigBody('K').basemap).sort()).toEqual(['configured', 'key']);
    const api = read('src/features/map/api/map.ts');
    const um = api.slice(api.indexOf('export const useManifest'), api.indexOf('export const useManifest') + 600);
    expect(um).not.toContain('MAP_CONFIG_URL');
  });
  it('주소를 만드는 함수는 사용자 입력을 받지 않는다(레이어·origin만)', () => {
    expect(wmsTileUrl.length).toBe(2);
    expect(wmsProbeUrl.length).toBe(0);
  });
  it('빌드한 번들(있으면)에 브이월드 WMS 주소·키 값이 없다', () => {
    const env = fs.existsSync(path.join(ROOT, '.env.local')) ? read('.env.local') : '';
    const key = /^VWORLD_WMTS_KEY=(.+)$/m.exec(env)?.[1]?.trim();
    const dist = path.join(ROOT, 'dist', 'assets');
    if (!fs.existsSync(dist)) return;
    for (const f of fs.readdirSync(dist).filter((x) => x.endsWith('.js'))) {
      const s = fs.readFileSync(path.join(dist, f), 'utf8');
      expect(s.includes('api.vworld.kr/req/wms'), f).toBe(false);
      if (key) expect(s.includes(key), f).toBe(false);
    }
  });
});
