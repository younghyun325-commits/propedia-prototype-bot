// @vitest-environment jsdom
/**
 * P48 D132 자동 레이어 되돌리기: 해제 다섯 경로(✕·Esc·빈 곳 누르기·다른 동으로 나가기·뒤로 가기)가 모두 되돌림, 선택 중 사용자 조작은 남음,
 * 단지 바꾸기는 처음 기억 유지 + 자동만 다시, 주소 layers=에 자동 레이어 없음, 새로 고침(sel=이 있는 채 열림)이면 다시 켬, 스위치 끄면 바로 되돌림.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutoLayerSession, autoLayerSession, useAutoLayerState } from '../src/lib/autoLayerSession';
import { connectAutoLayers, resetAutoLayers, setAutoTarget, snapOf } from '../src/features/map/state/useAutoLayers';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { defaultLayers, toAppSearch } from '../src/features/map/state/url';
import { pick } from '../src/features/map/state/useUrlSync';
import { useUiPrefs } from '../src/store/uiPrefs';
import { setMapScope } from '../src/features/map/state/mapScope';

const D1 = '1168010100';
const D2 = '1168010300';
const pt = (id: string, bjd: string): AppPoint =>
  ({ complexId: id, assetType: 'apartment', name: id, bjd, lon: 127.03, lat: 37.5, coord: 'gis_building', originId: null, status: 'green', pnu: null }) as AppPoint;
const A = { kind: 'cx' as const, id: 'kapt:A' };
const B = { kind: 'cx' as const, id: 'kapt:B' };
const vis = () => snapOf(useMapStore.getState()).layers;

let off: (() => void) | null = null;
beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  resetAutoLayers();
  useMapStore.setState({ selected: null, layers: defaultLayers(), poi: {} });
  useAppLayer.setState({ points: [pt('kapt:A', D1), pt('kapt:B', D1), pt('kapt:C', D2)], bjd: D1 });
  // 조건: 역 가까움(지하철역 — 기본 켜짐) + 광역버스(버스정류장) + 학원가(편의시설 학원)
  setAutoTarget({ layers: ['stations', 'bus_stops'], poi: ['academy'] });
  off = connectAutoLayers();
});
afterEach(() => {
  off?.();
  off = null;
});

describe('P48 켜기', () => {
  it('단지를 고르면 꺼진 대상만 켠다(이미 켠 지하철역은 그대로, 자동 목록에 없음)', () => {
    useMapStore.getState().select(A);
    expect(vis().bus_stops).toBe(true);
    expect(vis().stations).toBe(true);
    expect(useMapStore.getState().poi.academy).toEqual(['subject', 'language', 'arts']);
    expect(useMapStore.getState().layers.pois.visible).toBe(true);
    expect(useAutoLayerState.getState().autoLayers).toEqual(['bus_stops']);
    expect(useAutoLayerState.getState().autoPoi).toEqual(['academy']);
  });
  it('주소 layers=에 자동 레이어가 없다(사용자가 직접 켠 것만)', () => {
    useMapStore.getState().select(A);
    const q = new URLSearchParams(toAppSearch(pick(useMapStore.getState())));
    expect(q.get('layers') ?? '').not.toContain('bus_stops');
    useMapStore.getState().setLayerVisible('apartments', true);
    const q2 = new URLSearchParams(toAppSearch(pick(useMapStore.getState())));
    expect(q2.get('layers')).toContain('apartments');
    expect(q2.get('layers')).not.toContain('bus_stops');
  });
});

describe('P48 해제 다섯 경로', () => {
  const before = () => ({ ...vis() });
  it('✕(clearSelection)', () => {
    const b = before();
    useMapStore.getState().select(A);
    useMapStore.getState().clearSelection();
    expect(vis()).toEqual(b);
    expect(useMapStore.getState().poi).toEqual({});
    expect(autoLayerSession.active).toBe(false);
  });
  it('Esc', () => {
    const b = before();
    useMapStore.getState().select(A);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(useMapStore.getState().selected).toBeNull();
    expect(vis()).toEqual(b);
  });
  it('Esc는 창이 열려 있으면 선택을 풀지 않는다', () => {
    useMapStore.getState().select(A);
    const d = document.createElement('div');
    d.setAttribute('role', 'dialog');
    document.body.appendChild(d);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(useMapStore.getState().selected).toEqual(A);
    d.remove();
  });
  it('빈 곳 누르기(필지 조회 선택)', () => {
    const b = before();
    useMapStore.getState().select(A);
    useMapStore.getState().select({ kind: 'parcel', id: '1168010100100010000' });
    expect(vis()).toEqual(b);
    expect(autoLayerSession.active).toBe(false);
  });
  it('다른 동으로 나가기(구 전체로)', () => {
    const b = before();
    useMapStore.getState().select(A);
    setMapScope({ kind: 'gu' }, 'none');
    expect(vis()).toEqual(b);
    expect(autoLayerSession.active).toBe(false);
  });
  it('뒤로 가기(범위가 다른 동으로 돌아감)', () => {
    const b = before();
    useMapStore.getState().select(A);
    // 뒤로 가기는 popstate → setMapScope(…, 'none')
    setMapScope({ kind: 'dong', code: D2 }, 'none');
    expect(vis()).toEqual(b);
    expect(autoLayerSession.active).toBe(false);
  });
  it('학교·역 같은 다른 대상을 고르는 것은 해제가 아니다(자동 레이어 위 점을 누를 수 있게)', () => {
    useMapStore.getState().select(A);
    useMapStore.getState().select({ kind: 'bus', id: '22001' });
    expect(vis().bus_stops).toBe(true);
    expect(autoLayerSession.active).toBe(true);
  });
});

describe('P48 사용자 조작·단지 바꾸기', () => {
  it('선택 중 사용자가 켠 레이어·끈 자동 레이어는 해제 뒤에도 사용자 뜻대로', () => {
    const b = { ...vis() };
    useMapStore.getState().select(A);
    useMapStore.getState().setLayerVisible('apartments', true); // 사용자가 켬
    useMapStore.getState().setLayerVisible('bus_stops', false); // 자동으로 켠 것을 사용자가 끔
    useMapStore.getState().setLayerVisible('parcels', false); // 원래 켜져 있던 것을 끔
    useMapStore.getState().clearSelection();
    expect(vis()).toEqual({ ...b, apartments: true, bus_stops: false, parcels: false });
  });
  it('다른 단지로 바로 옮기면 기억은 처음 것, 자동 레이어만 새 단지 기준', () => {
    const b = { ...vis() };
    useMapStore.getState().select(A);
    // 조건이 바뀌어 대상이 달라진 상태에서 다른 단지로
    setAutoTarget({ layers: ['stations'], poi: [] });
    useMapStore.getState().select(B);
    expect(vis().bus_stops).toBe(b.bus_stops);
    expect(useMapStore.getState().poi.academy).toBeUndefined();
    useMapStore.getState().clearSelection();
    expect(vis()).toEqual(b);
  });
  it('스위치를 끄면 바로 되돌리고, 다시 켜도 다음 선택부터', () => {
    const b = { ...vis() };
    useMapStore.getState().select(A);
    expect(vis().bus_stops).toBe(true);
    useUiPrefs.getState().setAutoLayers(false);
    expect(vis()).toEqual(b);
    useUiPrefs.getState().setAutoLayers(true);
    expect(vis().bus_stops).toBe(false);
    useMapStore.getState().select(B);
    expect(vis().bus_stops).toBe(true);
  });
  it('스위치가 꺼져 있으면 고를 때 켜지 않는다', () => {
    useUiPrefs.getState().setAutoLayers(false);
    useMapStore.getState().select(A);
    expect(vis().bus_stops).toBe(false);
  });
});

describe('P48 새로 고침(sel=이 있는 채 열림)', () => {
  it('주소에 있던 레이어 상태를 기억으로, 자동 레이어를 다시 켠다', () => {
    off?.();
    resetAutoLayers();
    // 주소에서 온 상태: parcels 끔, apartments 켬, 단지 선택
    const layers = defaultLayers();
    layers.parcels = { ...layers.parcels, visible: false };
    layers.apartments = { ...layers.apartments, visible: true };
    useMapStore.setState({ layers, poi: {}, selected: A });
    const fromUrl = { ...vis() };
    setAutoTarget({ layers: ['bus_stops'], poi: [] });
    off = connectAutoLayers();
    expect(vis().bus_stops).toBe(true);
    useMapStore.getState().clearSelection();
    expect(vis()).toEqual(fromUrl);
  });
});

describe('P48 AutoLayerSession(순수)', () => {
  it('begin → applyAuto → end: 기억대로, 사용자 값 우선', () => {
    const s = new AutoLayerSession();
    const cur = { layers: { a: false, b: true, c: false }, poi: {} };
    s.begin(cur, 'x');
    const n = s.applyAuto('x', { layers: ['a', 'b'] as never, poi: ['academy'] }, cur, () => ['s1']);
    expect(n.layers).toEqual({ a: true, b: true, c: false });
    expect(n.poi).toEqual({ academy: ['s1'] });
    expect(s.autoLayers).toEqual(['a']);
    s.markUserToggle('c', true);
    expect(s.urlLayerVisible('a', true)).toBe(false);
    expect(s.urlLayerVisible('c', true)).toBe(true);
    const e = s.end({ layers: { ...n.layers, c: true }, poi: n.poi })!;
    expect(e.layers).toEqual({ a: false, b: true, c: true });
    expect(e.poi).toEqual({});
    expect(s.end(e)).toBeNull();
  });
});
