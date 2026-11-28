// @vitest-environment jsdom
/**
 * P63-1 결정 E(동 따라가기)·F(3D 보이는 동)·G(연차 배지 스위치) 순수 규칙.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CARD_KINDS, DONG_FOLLOW, dongSwitchedText, followTarget, showMapNotice, useDongNotice } from '../src/features/map/state/dongFollow';
import { consumeSkipFit, enterDong, exitToGu, setScopeUrlSync, switchDongTo } from '../src/features/map/state/mapScope';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { dongsToForget, viewportDongs } from '../src/features/map/three/loader';
import { VIEW_DONGS } from '../src/features/map/three/ids';
import { defaultUiPrefs, parseUiPrefs } from '../src/store/uiPrefs';

const YEOKSAM = '1168010100';
const DAECHI = '1168010600';

describe('결정 E 지도 따라가기', () => {
  it('줌 14 이상 · 카드 닫힘 · 가운데가 다른 동일 때만', () => {
    expect(DONG_FOLLOW).toEqual({ minZoom: 14, settleMs: 800, noticeMs: 2000 });
    const base = { zoom: 15, centerBjd: DAECHI, scopeBjd: YEOKSAM, cardOpen: false };
    expect(followTarget(base)).toBe(DAECHI);
    expect(followTarget({ ...base, zoom: 13.9 })).toBeNull();
    expect(followTarget({ ...base, cardOpen: true })).toBeNull();
    expect(followTarget({ ...base, centerBjd: YEOKSAM })).toBeNull();
    expect(followTarget({ ...base, centerBjd: null })).toBeNull(); // 구 밖·경계 자료 없음
    expect(followTarget({ ...base, scopeBjd: null })).toBe(DAECHI); // 구 전체여도 줌 14 이상이면
    // P63-2 결정 B: 계획 보기 중에도 따라간다(막음 풂) — 계획 보기 여부는 판단에 들어가지 않는다
    expect(followTarget.length).toBe(1);
    expect(CARD_KINDS).toEqual(['cx', 'apt']);
  });
  it('알림 문구·2초', async () => {
    expect(dongSwitchedText('대치동')).toBe('대치동으로 바꿨어요');
    expect(dongSwitchedText('일원동')).toBe('일원동으로 바꿨어요');
    showMapNotice('x');
    expect(useDongNotice.getState().text).toBe('x');
  });
});

describe('결정 E 동 바꾸기(지도 그 자리)', () => {
  beforeEach(() => {
    setScopeUrlSync(false);
    useAppLayer.setState({ bjd: YEOKSAM });
  });
  afterEach(() => setScopeUrlSync(false));
  it('fit:false로 바꾼 동은 한 번만 "다시 맞추지 않음"', () => {
    enterDong(DAECHI, 'none', { fit: false });
    expect(useAppLayer.getState().bjd).toBe(DAECHI);
    expect(consumeSkipFit(DAECHI)).toBe(true);
    expect(consumeSkipFit(DAECHI)).toBe(false);
    enterDong(YEOKSAM, 'none');
    expect(consumeSkipFit(YEOKSAM)).toBe(false); // 목록·배지로 들어가기는 그 동에 맞춘다
  });
  it('대시보드(주소 동기화)는 범위만, 옛 흐름은 appLayer.setBjd', () => {
    setScopeUrlSync(true);
    switchDongTo(DAECHI, 'none');
    expect(useAppLayer.getState().bjd).toBe(DAECHI);
    expect(consumeSkipFit(DAECHI)).toBe(true);
    setScopeUrlSync(false);
    const got: string[] = [];
    useAppLayer.setState({ setBjd: (c: string) => got.push(c) });
    switchDongTo(YEOKSAM);
    expect(got).toEqual([YEOKSAM]);
    exitToGu('none');
  });
});

describe('결정 F 화면에 보이는 동', () => {
  const boxes = [
    { code: 'A', box: [0, 0, 1, 1] as [number, number, number, number] },
    { code: 'B', box: [1, 0, 2, 1] as [number, number, number, number] },
    { code: 'C', box: [2, 0, 3, 1] as [number, number, number, number] },
    { code: 'D', box: [3, 0, 4, 1] as [number, number, number, number] },
    { code: 'E', box: [4, 0, 5, 1] as [number, number, number, number] },
    { code: 'X', box: [10, 10, 11, 11] as [number, number, number, number] },
  ];
  it('겹치는 동만, 자료 있는 동만, 고른 동 먼저 · 가운데 가까운 순 · 최대 4개', () => {
    const all = ['A', 'B', 'C', 'D', 'E', 'X'];
    expect(VIEW_DONGS).toEqual({ maxLoad: 4, keep: 8, minZoom: 14 });
    expect(viewportDongs([0, 0, 5, 1], [2.5, 0.5], boxes, all, null, 4)).toEqual(['C', 'B', 'D', 'A']);
    expect(viewportDongs([0, 0, 5, 1], [2.5, 0.5], boxes, all, 'E', 4)).toEqual(['E', 'C', 'B', 'D']);
    expect(viewportDongs([0, 0, 5, 1], [2.5, 0.5], boxes, ['A', 'E'], null, 4)).toEqual(['A', 'E']);
    expect(viewportDongs([0, 0, 1.5, 1], [0.5, 0.5], boxes, all, null, 4)).toEqual(['A', 'B']);
  });
  it('최근 8개를 넘으면 지금 원하지 않는 오래된 동부터 뺀다', () => {
    const recent = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    expect(dongsToForget(recent, ['i', 'j'], 8)).toEqual(['a', 'b']);
    expect(dongsToForget(recent, ['a', 'j'], 8)).toEqual(['b', 'c']);
    expect(dongsToForget(['a', 'b'], ['a'], 8)).toEqual([]);
  });
});

describe('결정 G 준공 연차 모두 보기', () => {
  it('기본 끔, 저장값은 불린만', () => {
    expect(defaultUiPrefs().ageBadgesAll).toBe(false);
    expect(parseUiPrefs({ ageBadgesAll: true }).ageBadgesAll).toBe(true);
    expect(parseUiPrefs({ ageBadgesAll: 'yes' }).ageBadgesAll).toBe(false);
    expect(parseUiPrefs({}).ageBadgesAll).toBe(false);
  });
});
