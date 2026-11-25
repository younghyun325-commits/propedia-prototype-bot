/**
 * P51 basemap:check WMS 단계 → P51R: 브이월드 직접 대신 이 사이트 /api/wms를 부른다(판정·거절 시험은 tests/p51r-basemap-check).
 * 여기서는 레이어 이름이 화면 정의와 같은지, 스크립트가 키를 다루지 않는지만 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { checkWms, WMS_CHECK_LAYERS } from '../scripts/check-basemap.mjs';
import { WMS_DEFS, WMS_IDS, WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

describe('P51 basemap:check WMS 단계(P51R 그림 전달 함수)', () => {
  it('레이어 이름 = wmsLayers.ts, 시험 범위 = 실행 때 시험 그림과 같음', () => {
    expect((WMS_CHECK_LAYERS as [string, string][]).map(([, l]) => l)).toEqual(WMS_IDS.map((id) => WMS_DEFS[id].layer));
    const src = fs.readFileSync(path.resolve(__dirname, '../scripts/check-basemap.mjs'), 'utf8');
    expect(src).toContain(`WMS_CHECK_BBOX = '${WMS_PROBE_BBOX}'`);
  });
  it('브이월드 WMS를 직접 부르지 않는다(모든 요청이 사이트 /api/wms)', async () => {
    const urls: string[] = [];
    await checkWms('https://site.test', async (u: string) => {
      urls.push(u);
      return { status: 400, headers: new Headers({ 'content-type': 'application/json' }), arrayBuffer: async () => new TextEncoder().encode('{}').buffer };
    });
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u.startsWith('https://site.test/api/wms?')).toBe(true);
    expect(urls.join(' ')).not.toMatch(/vworld|KEY=/);
  });
});
