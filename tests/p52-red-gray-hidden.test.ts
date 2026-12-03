// @vitest-environment jsdom
/**
 * P52 D168 줌 15 미만 빨강·회색 핀 숨김: 14.9 없음 · 15.0 있음, 고른 단지(검색·'동별' 목록·조건 맞춤순 — 모두 focusComplex)는 줌 12에서도,
 * 범례 스위치를 켜면 보임. 판정·자료는 그대로(화면에서만).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { appCxFeatures, splitFarPins } from '../src/features/map/map/fitPins';
import { FAR_BELOW_ZOOM } from '../src/features/map/map/fitPills';
import { focusComplex, type FocusFrom } from '../src/features/map/state/focusComplex';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { featureId } from '../src/features/map/state/url';

const pt = (complexId: string, status: AppPoint['status'], originId: string | null = null): AppPoint => ({
  complexId, assetType: 'apartment', name: complexId, bjd: '1168010600', lon: 127.06, lat: 37.5, coord: 'gis_building', originId, status,
});
const POINTS: AppPoint[] = [pt('kapt:G', 'green'), pt('kapt:Y', 'yellow'), pt('kapt:R', 'red', 'apt:11680-9'), pt('kapt:Q', 'gray'), pt('kapt:B', 'blue')];
const fc = appCxFeatures(POINTS, null, []);

/** MapView와 같은 규칙: far = 줌 < 15 */
function shown(zoom: number, o: { showRed?: boolean; showGray?: boolean; keepId?: string | null } = {}) {
  const r = splitFarPins(fc, { far: zoom < FAR_BELOW_ZOOM, mode: 'fit', showRed: !!o.showRed, showGray: !!o.showGray, keepId: o.keepId ?? null });
  return {
    clustered: r.clustered.features.map((f) => String(f.properties?.status)).sort(),
    extra: r.extra.features.map((f) => String(f.properties?.id)).sort(),
    all: [...r.clustered.features, ...r.extra.features].map((f) => String(f.properties?.status)).sort(),
  };
}

beforeEach(() => {
  useAppLayer.setState({ points: POINTS, bjd: '1168010600' });
  useMapStore.getState().select(null);
});

describe('P52 줌 15 경계', () => {
  it('줌 14.9: 빨강·회색 핀 없음', () => {
    expect(shown(14.9).all).toEqual(['blue', 'green', 'yellow']);
  });
  it('줌 15.0: 빨강·회색 다시(지금과 같음)', () => {
    expect(shown(15).all).toEqual(['blue', 'gray', 'green', 'red', 'yellow']);
    expect(shown(15).extra).toEqual([]);
  });
  it('범례 스위치를 켜면 줌 12에서도 보인다(빨강·회색 따로)', () => {
    // 원본 지도 단지와 이어진 단지는 지도 id가 apt:…
    expect(shown(12, { showRed: true }).extra).toEqual(['apt:11680-9']);
    expect(shown(12, { showGray: true }).extra).toEqual(['cx:kapt:Q']);
    expect(shown(12, { showRed: true, showGray: true }).all).toEqual(['blue', 'gray', 'green', 'red', 'yellow']);
  });
});

describe('P52 예외: 고른 단지는 줌 12에서도', () => {
  for (const from of ['search', 'dong-list', 'coverage'] as FocusFrom[])
    it(`${from}로 고른 빨강 단지`, () => {
      expect(focusComplex('kapt:R', { from })).toBe(true);
      const sel = useMapStore.getState().selected;
      expect(sel).not.toBeNull();
      const keepId = featureId(sel!);
      expect(keepId).toBe('apt:11680-9');
      expect(shown(12, { keepId }).extra).toEqual(['apt:11680-9']);
      // 선택을 풀면 사라진다
      useMapStore.getState().select(null);
      expect(shown(12, { keepId: null }).extra).toEqual([]);
    });
  it('회색 단지도 같다', () => {
    focusComplex('kapt:Q', { from: 'dong-list' });
    expect(shown(12, { keepId: featureId(useMapStore.getState().selected!) }).extra).toEqual(['cx:kapt:Q']);
  });
});
