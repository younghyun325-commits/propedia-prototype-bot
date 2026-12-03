/**
 * P50 D-4 누르기: 단지 영역이 사업·규제 구역보다 먼저(겹쳐도 목록 없이 그 단지), 영역·배지 → focusComplex('map-area'), 마우스 올림 강조.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { decideClick, PICK_ORDER } from '../src/features/map/map/pick';
import { FOCUS_FROMS, focusComplex, lastFocusFrom } from '../src/features/map/state/focusComplex';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { areaFilterPlan, areaGroups, areaHoverLayer } from '../src/features/map/areas/model';

const P: AppPoint = { complexId: 'kapt:A', assetType: 'apartment', name: 'A', bjd: '1168010100', lon: 127.03, lat: 37.5, coord: 'gis_building', originId: null, status: 'red' } as AppPoint;

describe('P50 누르기 우선순위', () => {
  it('단지 영역이 사업·규제·필지보다 먼저', () => {
    expect(PICK_ORDER.area!).toBeLessThan(PICK_ORDER.project!);
    expect(PICK_ORDER.area!).toBeLessThan(PICK_ORDER.regulation!);
  });
  it('영역 + 사업 + 규제가 겹쳐도 선택 목록 없이 그 단지', () => {
    expect(decideClick([{ id: 'project:1', kind: 'project' }, { id: 'regulation:D6', kind: 'regulation' }, { id: 'cx:kapt:A', kind: 'area' }])).toEqual({ type: 'select', id: 'cx:kapt:A' });
  });
  it('영역이 없으면 지금 규칙 그대로(사업·규제 겹침은 목록)', () => {
    expect(decideClick([{ id: 'project:1', kind: 'project' }, { id: 'regulation:D6', kind: 'regulation' }]).type).toBe('choose');
  });
});

describe('P50 영역·배지 → focusComplex', () => {
  beforeEach(() => {
    useAppLayer.setState({ points: [P], bjd: null });
    useMapStore.getState().select(null);
  });
  it("'map-area' 길이 있고, 부르면 선택 + 줌 17 이동", () => {
    expect(FOCUS_FROMS).toContain('map-area');
    expect(focusComplex('kapt:A', { from: 'map-area' })).toBe(true);
    expect(lastFocusFrom()).toBe('map-area');
    expect(useMapStore.getState().viewRequest).toMatchObject({ type: 'point', minZoom: 17 });
  });
  it('MapView: 영역 누르기·배지 누르기가 같은 함수를 부른다(소스)', () => {
    const mv = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(mv.match(/focusComplex\([^)]*\{ from: 'map-area' \}\)/g)?.length).toBeGreaterThanOrEqual(2);
    expect(mv).toContain("targets.push({ id: ar.id, kind: 'area' })");
  });
  it('마우스 올린 단지만 강조 선(굵은 선 +1px)', () => {
    const { groups } = areaGroups([{ fid: 'cx:kapt:A', cid: 'kapt:A', status: 'red' }], new Map([['kapt:A', { source: 'building', n: 1 }]]));
    const f = new Map(areaFilterPlan(groups, null, 'cx:kapt:A').filters);
    expect(f.get(areaHoverLayer('building'))).toEqual(['in', ['get', 'id'], ['literal', ['cx:kapt:A']]]);
    expect(f.get(areaHoverLayer('parcel'))).toEqual(['in', ['get', 'id'], ['literal', []]]);
  });
});
