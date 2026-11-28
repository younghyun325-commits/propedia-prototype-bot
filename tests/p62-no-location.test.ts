// @vitest-environment jsdom
/**
 * P62 §3 D238 위치 없는 단지(디아크리온강남 kapt:A10023132 · 강남블루지움 율현동 OF-1168011300-3c9535e8):
 * 저장소 자료로는 위치를 얻을 수 없다(PNU 없음 / 연속지적도 not_found, GIS 건물 없음) → 검색에서 고르면 범위·지도 이동 없이 카드만.
 * appPointFor는 noLocation을 주면 카드용 점(lon·lat NaN, noLocation true)을 돌려주고, 지도 쪽(noLocation을 주지 않는 곳)은 그대로 null.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { appPointFor, noLocationPoint, useAppLayer, type NoLocation } from '../src/features/map/state/appLayer';
import { focusComplex, lastFocusFrom } from '../src/features/map/state/focusComplex';
import { useMapStore } from '../src/features/map/state/useMapStore';

const ROOT = path.resolve(__dirname, '..');
const DIAKRION: NoLocation = { complexId: 'kapt:A10023132', name: '디아크리온강남 아파트', assetType: 'apartment', bjd: '1168011200' };
const BLUEZIUM: NoLocation = { complexId: 'OF-1168011300-3c9535e8', name: '강남블루지움', assetType: 'officetel', bjd: '1168011300' };

afterEach(() => {
  useAppLayer.setState({ points: [], noLocation: [], bjd: null });
  useMapStore.setState({ selected: null });
});

describe('P62 위치 없는 두 단지', () => {
  it('저장소 자료: 두 단지 모두 대표점이 없고(complex-points no_location), 블루지움 필지는 연속지적도 not_found, 디아크리온은 PNU 없음', () => {
    const pts = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-points.json'), 'utf8')) as { no_location: string[]; points: Record<string, unknown> };
    for (const id of [DIAKRION.complexId, BLUEZIUM.complexId]) {
      expect(pts.no_location).toContain(id);
      expect(pts.points[id]).toBeUndefined();
    }
    const apt = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { complex_id: string; pnu: string | null }[] };
    expect(apt.complexes.find((c) => c.complex_id === DIAKRION.complexId)!.pnu).toBeNull();
  });
  it('appPointFor: noLocation을 주면 카드용 점, 안 주면(지도 쪽) null', () => {
    const sel = { kind: 'cx', id: DIAKRION.complexId };
    expect(appPointFor([], sel)).toBeNull();
    const p = appPointFor([], sel, [DIAKRION])!;
    expect(p).toMatchObject({ complexId: DIAKRION.complexId, noLocation: true, originId: null, bjd: '1168011200' });
    expect(Number.isNaN(p.lon) && Number.isNaN(p.lat)).toBe(true);
    expect(noLocationPoint(BLUEZIUM).assetType).toBe('officetel');
  });
  it('focusComplex(검색): 위치 없는 단지는 선택만(범위·지도 이동 요청 없음), 목록에 없으면 false', () => {
    useAppLayer.setState({ points: [], noLocation: [DIAKRION, BLUEZIUM], bjd: '1168010600' });
    const reqs: unknown[] = [];
    const orig = useMapStore.getState().requestView;
    useMapStore.setState({ requestView: (v: never) => void reqs.push(v) } as never);
    expect(focusComplex(BLUEZIUM.complexId, { from: 'search' })).toBe(true);
    expect(useMapStore.getState().selected).toEqual({ kind: 'cx', id: BLUEZIUM.complexId });
    expect(useAppLayer.getState().bjd).toBe('1168010600');
    expect(reqs).toEqual([]);
    expect(lastFocusFrom()).toBe('search');
    expect(focusComplex('kapt:없음', { from: 'search' })).toBe(false);
    useMapStore.setState({ requestView: orig } as never);
  });
});
