/**
 * P63-2d §3 "배경 지도 실패 안내" 간헐 실패의 원인: 배경 타일 실패를 onLoad 안의 map.on('error')로 세어, load 전에 실패한 타일을 놓쳤다.
 * 이제 <Map onError·onSourceData>가 지도를 만들 때부터 센다(WMS와 같은 자리, P51 D153). 두 번 세지 않게 map.on('error')·map.on('sourcedata')는 없다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASEMAP_FAIL_THRESHOLD, createBasemapTracker } from '../src/features/map/map/basemapStatus';

const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');

describe('P63-2d 배경 타일 실패 세기', () => {
  it('onError가 배경 소스 실패를 세고, onSourceData가 성공을 센다', () => {
    const onError = src.slice(src.indexOf('onError={(e) => {'), src.indexOf('onSourceData={(ev) => {'));
    expect(onError).toContain('isBasemapSource(sid)) setBasemapNotice(basemapTracker.current!.failure())');
    const onSource = src.slice(src.indexOf('onSourceData={(ev) => {'), src.indexOf('onMoveStart'));
    expect(onSource).toContain('basemapTracker.current!.success()');
    expect(onSource).toContain("useWmsStatus.getState().tile(e.sourceId, true)");
  });
  it("onLoad 안에서 map.on('error')·map.on('sourcedata')로 다시 세지 않는다(두 번 세기 없음)", () => {
    expect(src).not.toMatch(/map\?\.on\('error'/);
    expect(src).not.toMatch(/map\?\.on\('sourcedata'/);
  });
  it('load 전부터 센 실패도 연속 5번이면 안내(추적기 규칙 그대로)', () => {
    const t = createBasemapTracker({ session: null, log: () => undefined });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD - 1; i++) expect(t.failure()).toBeNull();
    expect(t.failure()).toBe('tile_failed');
  });
});
