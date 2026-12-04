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
  it('지도 코드에 원 소스·레이어가 없다(DS5-1 D458: 역은 점만 다시 — 원·이름 없음)', () => {
    const map = read('src/app/v2/list/ListMap.tsx');
    for (const id of ['st-ring', 'st-lbl', 'st-pt', 'circlePolygon', 'STATION_RADII', 'stationName']) expect(map).not.toContain(id);
    // 지도에 들어가는 레이어는 핀·묶음·고른 단지 둘레·경계 + 역·학교 점(`pt-${id}` 한 줄)
    const ids = [...map.matchAll(/addLayer\(\s*\{\s*id: '([^']+)'/g)].map((m) => m[1]);
    // DS5-4 C: 개발 계획(구역 채움·점선·대표 점·단계 이름)
    // DS9 R1: 핀·묶음 → 경계(회색 점선 한 겹 더) + 같은 색 가격 글씨(band-lbl·band-sel) + 멀리 점(far-dot) + 동 유리 상자(dong-box), clusters는 층 기준 빈 레이어
    // DS10 S6(D534): 고시·사업 구역 gosi-fill·gosi-line·gosi-lbl
    // DS12-C C3(D601) 가운데 줌 가격 글씨 band-lbl-mid
    expect(ids.sort()).toEqual(['area-fill', 'area-hatch', 'area-line', 'area-line-gray', 'band-lbl', 'band-lbl-mid', 'band-sel', 'clusters', 'dong-box', 'far-dot', 'gosi-fill', 'gosi-lbl', 'gosi-line', 'redev-fill', 'redev-lbl', 'redev-line', 'redev-pt', 'sel-ring']);
    // DS12-C C4(D602) 생활 시설 점은 원 대신 글자 아이콘(기호 층) — 이름 글씨는 여전히 없음
    expect(map).toMatch(/id: `pt-\$\{id\}`,\s*type: 'symbol'/);
  });
  it('레이어 목록에 역 반경 없음(DS5-1: 단지·규제·단지 경계·지하철역 점·학교 점 + DS5-3 버스·마트·병원·공원 점)', () => {
    const ids = ['complex', 'reg', 'area', 'subway', 'school', 'bus', 'mart', 'hospital', 'park', 'redev'];
    // DS10 S5 공식 지도 3종 · S12(D553) 통학구역·중개사무소·고시 필지(역 반경 원은 계속 없음)
    const wms = ['zoning', 'district', 'cadastral', 'schoolZone', 'brokers', 'gosiParcel'];
    expect(LIST_LAYERS.map((l) => l.id)).toEqual([...ids, ...wms]);
    // DS9 R1(D527): 저장값·문구에는 멀리 보기 스위치 두 칸이 더 있다(버튼 목록 밖 — 범례 안)
    expect(Object.keys(DEFAULT_LAYERS)).toEqual([...ids, 'farRed', 'farGray', ...wms]);
    expect(Object.keys(L.layers)).toEqual([...ids, 'farRed', 'farGray', ...wms]);
    expect(JSON.stringify(L)).not.toContain('역 반경');
    expect(read('src/app/v2/list/ListV2.tsx')).not.toMatch(/legendStation|layers\.station|v2l-legend__st/);
  });
  it('옛 저장값(station 칸)은 오류 없이 버린다', () => {
    expect(() => parseLayers('{"complex":true,"reg":false,"station":true}')).not.toThrow();
    expect(parseLayers('{"complex":true,"reg":false,"station":true}')).toEqual({ complex: true, reg: false, area: true, subway: false, school: false, bus: false, mart: false, hospital: false, park: false, redev: false, farRed: false, farGray: false, zoning: false, district: false, cadastral: false, schoolZone: false, brokers: false, gosiParcel: false });
  });
  it('역 거리 판정은 그대로(엔진 station_near)', () => {
    expect(typeof softJudge).toBe('function');
    expect(read('src/engine/listup/softJudge.ts')).toContain('station_near');
  });
});
