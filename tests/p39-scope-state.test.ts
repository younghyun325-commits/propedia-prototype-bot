// @vitest-environment jsdom
/**
 * P39 C-1 지도 범위 상태 하나(state/mapScope.ts): 기본 강남구 전체(gu), d= 있으면 동, 단지·사업을 골라도 범위는 그대로(3D 예외),
 * 흩어져 있던 '고른 동'(appLayer.bjd · store map.bjd · 주소 bjd)이 하나로 — 대시보드 범위는 appLayer.bjd 하나이고 store map.bjd를 바꾸지 않는다.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GU_SCOPE,
  currentScope,
  enterDong,
  exitToGu,
  followSelectionIn3d,
  parseScope,
  scopeOf,
  scopeSearch,
  setMapScope,
  setScopeUrlSync,
} from '../src/features/map/state/mapScope';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore } from '../src/store/analysis';

const YEOKSAM = '1168010100';
const DAECHI = '1168010600';

beforeEach(() => {
  useAppLayer.setState({ bjd: null });
  useMapStore.setState({ view: null, selected: null });
  setScopeUrlSync(false);
  window.history.replaceState(null, '', '/');
});
afterEach(() => setScopeUrlSync(false));

describe('P39 C-1 범위 상태', () => {
  it('기본 = 강남구 전체', () => {
    expect(currentScope()).toEqual(GU_SCOPE);
    expect(parseScope('')).toEqual(GU_SCOPE);
    expect(parseScope('?sel=cx:abc&z=14')).toEqual(GU_SCOPE);
  });
  it('d= 있으면 동, 옛 bjd=도 동(d가 먼저), 형식이 틀리거나 강남구 밖이면 구 전체', () => {
    expect(parseScope(`?d=${YEOKSAM}`)).toEqual({ kind: 'dong', code: YEOKSAM });
    expect(parseScope(`?bjd=${DAECHI}`)).toEqual({ kind: 'dong', code: DAECHI });
    expect(parseScope(`?d=${YEOKSAM}&bjd=${DAECHI}`)).toEqual({ kind: 'dong', code: YEOKSAM });
    expect(parseScope('?d=1111010100')).toEqual(GU_SCOPE);
    expect(parseScope('?d=abc')).toEqual(GU_SCOPE);
    expect(parseScope(`?d=${YEOKSAM}`, [DAECHI])).toEqual(GU_SCOPE);
  });
  it('주소 쓰기: d만 남기고 옛 bjd는 지움, 다른 키는 그대로', () => {
    expect(scopeSearch(`?bjd=${DAECHI}&sel=cx:a&v=3d`, { kind: 'dong', code: DAECHI })).toBe(`?sel=cx:a&v=3d&d=${DAECHI}`);
    expect(scopeSearch(`?d=${DAECHI}&z=13`, GU_SCOPE)).toBe('?z=13');
  });
  it('흩어진 동 상태가 하나: 범위 = appLayer.bjd, store map.bjd는 그대로', () => {
    useAnalysisStore.getState().setSection('map', { bjd: DAECHI });
    enterDong(YEOKSAM);
    expect(useAppLayer.getState().bjd).toBe(YEOKSAM);
    expect(currentScope()).toEqual(scopeOf(YEOKSAM));
    expect(useAnalysisStore.getState().map.bjd).toBe(DAECHI);
    exitToGu();
    expect(useAppLayer.getState().bjd).toBeNull();
    expect(useAnalysisStore.getState().map.bjd).toBe(DAECHI);
  });
  it('단지를 골라도 범위는 그대로(2D) — 3D에서 다른 동 단지를 고르면 그 동으로', () => {
    enterDong(YEOKSAM);
    useMapStore.setState({ view: null });
    expect(followSelectionIn3d(DAECHI)).toBe(false);
    expect(currentScope()).toEqual(scopeOf(YEOKSAM));
    useMapStore.setState({ view: '3d' });
    expect(followSelectionIn3d(YEOKSAM)).toBe(false); // 같은 동
    expect(followSelectionIn3d(DAECHI)).toBe(true);
    expect(currentScope()).toEqual(scopeOf(DAECHI));
  });
  // P63-1 결정 F: 구 전체로 나가도 3D를 끄지 않는다(옛 P39 C-3 규칙을 없앰)
  it('구 전체로 나가도 3D 그대로', () => {
    enterDong(YEOKSAM);
    useMapStore.setState({ view: '3d' });
    exitToGu();
    expect(useMapStore.getState().view).toBe('3d');
  });
  it('주소 쓰기는 대시보드가 켤 때만: 동 들어가기 push, 들어올 때 맞추기 replace, 뒤로 가기 처리 none', () => {
    const before = window.history.length;
    enterDong(YEOKSAM);
    expect(window.location.search).toBe('');
    setScopeUrlSync(true);
    enterDong(DAECHI);
    expect(window.location.search).toBe(`?d=${DAECHI}`);
    expect(window.history.length).toBe(before + 1);
    setMapScope(scopeOf(YEOKSAM), 'replace');
    expect(window.location.search).toBe(`?d=${YEOKSAM}`);
    expect(window.history.length).toBe(before + 1);
    setMapScope(GU_SCOPE, 'none');
    expect(window.location.search).toBe(`?d=${YEOKSAM}`);
    expect(useAppLayer.getState().bjd).toBeNull();
  });
});
