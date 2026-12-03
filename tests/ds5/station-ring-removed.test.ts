/**
 * DS5-0(D445): `/list` 지도에서 역 반경 원(500m·1km) 레이어를 뺐다 — 숨김 스위치가 아니라 아예 넣지 않음.
 * 역까지 직선거리 판정(엔진 station_near)은 그대로 — 프리셋 기대 결과 대조는 `review:listup --check`(verify)·tests/listup/fit-agreement가 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYERS, LIST_LAYERS, parseLayers } from '../../src/app/v2/list/listV2Model';
import { plainList as L } from '../../src/copy/plainList';
import { softJudge } from '../../src/engine/listup/softJudge';

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, '../..', p), 'utf8');

describe('DS5-0 역 반경 원 제거', () => {
  it('지도 코드에 원 소스·레이어·역 점 파일 받기가 없다', () => {
    const map = read('src/app/v2/list/ListMap.tsx');
    for (const id of ['st-ring', 'st-lbl', 'st-pt', 'stations.geojson', 'circlePolygon', 'STATION_RADII', 'stationName']) expect(map).not.toContain(id);
    // 지도에 들어가는 레이어는 핀·묶음·고른 단지 둘레뿐
    const ids = [...map.matchAll(/addLayer\(\{\s*id: '([^']+)'/g)].map((m) => m[1]);
    expect(ids.sort()).toEqual(['area-fill', 'area-hatch', 'area-line', 'clusters', 'good-dot', 'good-pins', 'pins', 'sel-ring']);
  });
  it('레이어 목록은 단지·규제 2개, 범례에 역 반경 없음', () => {
    expect(LIST_LAYERS.map((l) => l.id)).toEqual(['complex', 'reg']);
    expect(Object.keys(DEFAULT_LAYERS)).toEqual(['complex', 'reg']);
    expect(Object.keys(L.layers)).toEqual(['complex', 'reg']);
    expect(JSON.stringify(L)).not.toContain('역 반경');
    expect(read('src/app/v2/list/ListV2.tsx')).not.toMatch(/legendStation|layers\.station|v2l-legend__st/);
  });
  it('옛 저장값(station 칸)은 오류 없이 버린다', () => {
    expect(() => parseLayers('{"complex":true,"reg":false,"station":true}')).not.toThrow();
    expect(parseLayers('{"complex":true,"reg":false,"station":true}')).toEqual({ complex: true, reg: false });
  });
  it('역 거리 판정은 그대로(엔진 station_near)', () => {
    expect(typeof softJudge).toBe('function');
    expect(read('src/engine/listup/softJudge.ts')).toContain('station_near');
  });
});
