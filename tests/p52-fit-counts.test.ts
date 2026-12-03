/**
 * P52 D166·D168 멀리 보기 묶음 수: 묶는 자료는 초록·파랑·노랑만(빨강·회색은 묶음 계산 밖), 모두 0이면 상자 없음,
 * 파랑 칸은 파랑 판정이 가능할 때만, 파랑 수 = 신호등 판정(classifyAll) 결과의 파랑 수.
 */
import { describe, expect, it } from 'vitest';
import type { FeatureCollection } from 'geojson';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus, type FitStatus } from '../src/engine/fit';
import { fitClusterProperties, splitFarPins } from '../src/features/map/map/fitPins';
import { FAR_BELOW_ZOOM, pillFilter, pillIconExpr, pillSlots } from '../src/features/map/map/fitPills';
import { blueSlotOn } from '../src/lib/fitStore';
import { countDataOf } from './helpers/p31Data';

const NOW = '2026-11-26T00:00:00.000Z';

const fc = (rows: [string, FitStatus][]): FeatureCollection => ({
  type: 'FeatureCollection',
  features: rows.map(([id, status]) => ({ type: 'Feature', properties: { id, status }, geometry: { type: 'Point', coordinates: [127, 37.5] } })),
});
const ids = (f: FeatureCollection) => f.features.map((x) => String(x.properties?.id)).sort();
const ROWS: [string, FitStatus][] = [['a', 'green'], ['b', 'blue'], ['c', 'yellow'], ['d', 'red'], ['e', 'gray'], ['f', 'red']];

function fitOf(presetId: string) {
  const st = PRESETS.find((p) => p.id === presetId)!.build();
  const profile = applyDerive(profileFromSections(st.sections, { now: NOW, batchId: 'p52' }), { now: NOW }).profile;
  return classifyAll(profile, countDataOf(st.sections)).value;
}

describe('P52 묶음 자료 나누기(splitFarPins)', () => {
  it('멀리(조건 비교): 묶는 자료는 초록·파랑·노랑만, 빨강·회색은 빠진다(스위치 끔)', () => {
    const { clustered, extra } = splitFarPins(fc(ROWS), { far: true, mode: 'fit', showRed: false, showGray: false, keepId: null });
    expect(ids(clustered)).toEqual(['a', 'b', 'c']);
    expect(extra.features).toHaveLength(0);
  });
  it('스위치를 켜면 빨강·회색은 묶지 않는 자료로(묶음 수에는 여전히 안 들어감)', () => {
    const r = splitFarPins(fc(ROWS), { far: true, mode: 'fit', showRed: true, showGray: false, keepId: null });
    expect(ids(r.clustered)).toEqual(['a', 'b', 'c']);
    expect(ids(r.extra)).toEqual(['d', 'f']);
    const g = splitFarPins(fc(ROWS), { far: true, mode: 'fit', showRed: false, showGray: true, keepId: null });
    expect(ids(g.extra)).toEqual(['e']);
  });
  it('고른 단지는 색과 상관없이 묶지 않는 자료로(묶음 안으로 사라지지 않게)', () => {
    const r = splitFarPins(fc(ROWS), { far: true, mode: 'fit', showRed: false, showGray: false, keepId: 'f' });
    expect(ids(r.extra)).toEqual(['f']);
    const g = splitFarPins(fc(ROWS), { far: true, mode: 'fit', showRed: false, showGray: false, keepId: 'a' });
    expect(ids(g.clustered)).toEqual(['b', 'c']);
    expect(ids(g.extra)).toEqual(['a']);
  });
  it('가까이(줌 15 이상)·건물 나이 기준은 그대로(모두 묶는 자료)', () => {
    const all = fc(ROWS);
    expect(splitFarPins(all, { far: false, mode: 'fit', showRed: false, showGray: false, keepId: 'f' }).clustered).toBe(all);
    expect(splitFarPins(all, { far: true, mode: 'age', showRed: false, showGray: false, keepId: null }).clustered).toBe(all);
    expect(FAR_BELOW_ZOOM).toBe(15);
  });
  it('묶음 합계 속성에 초록·파랑·노랑이 있다(신호등 상태별 합계)', () => {
    const p = fitClusterProperties();
    for (const s of ['green', 'blue', 'yellow']) expect(p[s]).toEqual(['+', ['case', ['==', ['get', 'status'], s], 1, 0]]);
  });
});

describe('P52 상자 칸', () => {
  it('세 칸이 모두 0이면 상자 없음(칸 []·층 필터도 합 > 0)', () => {
    expect(pillSlots({ green: 0, blue: 0, yellow: 0 }, true)).toEqual([]);
    expect(pillSlots({ green: 0, yellow: 0 }, false)).toEqual([]);
    // 파랑 칸이 없으면 파랑 수는 합에 넣지 않는다
    expect(pillSlots({ green: 0, blue: 3, yellow: 0 }, false)).toEqual([]);
    expect(pillFilter(true)).toEqual(['all', ['has', 'point_count'], ['>', ['+', ['get', 'green'], ['get', 'blue'], ['get', 'yellow']], 0]]);
    expect(pillFilter(false)).toEqual(['all', ['has', 'point_count'], ['>', ['+', ['get', 'green'], 0, ['get', 'yellow']], 0]]);
  });
  it('대출 끔(파랑 판정 불가)이면 파랑 칸 자체가 없다(0이 아님)', () => {
    expect(pillSlots({ green: 2, blue: 0, yellow: 5 }, false).map((s) => s.cat)).toEqual(['green', 'yellow']);
    expect(pillSlots({ green: 2, blue: 0, yellow: 5 }, true).map((s) => s.cat)).toEqual(['green', 'blue', 'yellow']);
    expect(JSON.stringify(pillIconExpr(false, 'normal', 1))).not.toContain('"blue"');
    expect(JSON.stringify(pillIconExpr(true, 'normal', 1))).toContain('"blue"');
  });
});

describe('P52 파랑 칸 = 신호등 판정의 파랑(실제 자료)', () => {
  it('기준 시나리오: 파랑 판정이 가능하고(blueSlotOn), 묶는 자료의 파랑 수 = classifyAll 파랑 수, 빨강·회색 0', () => {
    const all = fitOf('baseline');
    expect(blueSlotOn(all)).toBe(true);
    const counts = countByStatus(all, null);
    const { clustered } = splitFarPins(fc(Object.entries(all.byId).map(([id, r]) => [id, r.status])), { far: true, mode: 'fit', showRed: false, showGray: false, keepId: null });
    const n = (s: string) => clustered.features.filter((f) => f.properties?.status === s).length;
    expect(n('blue')).toBe(counts.blue);
    expect(n('green')).toBe(counts.green);
    expect(n('yellow')).toBe(counts.yellow);
    expect(n('red') + n('gray')).toBe(0);
  });
  it('전세 놓기(한양7)는 파랑 판정을 하지 않는다 → 파랑 칸 없음', () => {
    expect(blueSlotOn(fitOf('hanyang7_jeonse'))).toBe(false);
    expect(blueSlotOn(null)).toBe(false);
  });
});
