/**
 * P35 C 2D↔3D 전환: [2D | 3D] aria-pressed·키보드, URL v=3d가 화면 설정보다 우선, uiPrefs 복원, 줄인 움직임, 3D 카메라,
 * 자료(목록 파일)가 없으면 버튼을 비활성(P42h — 전에는 숨김)으로 두고 레이어 패널에 "3D 건물 자료 준비 중".
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { ViewToggle } from '../src/features/map/map/MapControls';
import { Buildings3dRow } from '../src/features/map/panel/LayersTab';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { mergeAppSearch, parseAppUrl, toAppSearch, defaultUrlState } from '../src/features/map/state/url';
import { UI_PREFS_KEY, parseUiPrefs, useUiPrefs } from '../src/store/uiPrefs';
import { camera3d, resolveInitialView } from '../src/features/map/three/viewState';
import { BUILDINGS_PREPARING, MAX_PITCH_3D, VIEW_3D_CAMERA } from '../src/features/map/three/ids';
import { motionMs } from '../src/features/map/ui/motion';

const BJD = '1168010100';
beforeEach(() => {
  localStorage.clear();
  useUiPrefs.getState().reload();
  useAppLayer.setState({ bjd: BJD });
  useMapStore.setState({ view: null, buildings: { status: 'ready', dongs: [BJD, '1168010500'] }, webgl2: true, slow3d: null, force3d: false });
});
afterEach(() => cleanup());

describe('P35 C-1 버튼', () => {
  it('두 칸, 기본 2D, aria-pressed', async () => {
    const { container } = render(<ViewToggle />);
    expect(screen.getByTestId('view-2d')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('view-3d')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('group', { name: '지도 보기' })).toBeInTheDocument();
    expect(screen.queryByTestId('north-up')).toBeNull();
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });
  it('누르면 3D, 북쪽 버튼이 생기고 화면 설정에 남는다', () => {
    const north = vi.fn();
    render(<ViewToggle onNorthUp={north} />);
    fireEvent.click(screen.getByTestId('view-3d'));
    expect(useMapStore.getState().view).toBe('3d');
    expect(screen.getByTestId('view-3d')).toHaveAttribute('aria-pressed', 'true');
    expect(useUiPrefs.getState().mapView).toBe('3d');
    expect(JSON.parse(localStorage.getItem(UI_PREFS_KEY)!).mapView).toBe('3d');
    fireEvent.click(screen.getByTestId('north-up'));
    expect(north).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('north-up')).toHaveAccessibleName('북쪽이 위로');
  });
  it('키보드: →·End = 3D, ←·Home = 2D, 고른 칸으로 포커스', () => {
    render(<ViewToggle />);
    const b2 = screen.getByTestId('view-2d');
    b2.focus();
    fireEvent.keyDown(b2, { key: 'ArrowRight' });
    expect(useMapStore.getState().view).toBe('3d');
    expect(document.activeElement).toBe(screen.getByTestId('view-3d'));
    fireEvent.keyDown(screen.getByTestId('view-3d'), { key: 'Home' });
    expect(useMapStore.getState().view).toBeNull();
    fireEvent.keyDown(screen.getByTestId('view-2d'), { key: 'End' });
    expect(useMapStore.getState().view).toBe('3d');
    fireEvent.keyDown(screen.getByTestId('view-3d'), { key: 'ArrowLeft' });
    expect(useMapStore.getState().view).toBeNull();
  });
  it('목록 파일이 없으면(배포 빌드 모양) 버튼은 비활성(P42h)이고 레이어 패널에 "3D 건물 자료 준비 중"', () => {
    useMapStore.setState({ buildings: { status: 'none' } });
    render(
      <>
        <ViewToggle />
        <Buildings3dRow />
      </>,
    );
    expect(screen.getByTestId('view-3d')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('buildings-3d-preparing')).toHaveTextContent(BUILDINGS_PREPARING);
  });
  it('고른 동 파일이 목록에 없으면 비활성(P42h). 자료가 있으면 준비 중 줄은 없다', () => {
    useAppLayer.setState({ bjd: '1168011300' });
    render(<ViewToggle />);
    expect(screen.getByTestId('view-3d')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(screen.getByTestId('view-3d'));
    expect(useMapStore.getState().view).toBeNull();
    cleanup();
    useAppLayer.setState({ bjd: BJD });
    render(<Buildings3dRow />);
    expect(screen.queryByTestId('buildings-3d-preparing')).toBeNull();
  });
  it('확인 중(checking)에는 둘 다 그리지 않는다', () => {
    useMapStore.setState({ buildings: { status: 'checking' } });
    render(
      <>
        <ViewToggle />
        <Buildings3dRow />
      </>,
    );
    expect(screen.queryByTestId('view-toggle')).toBeNull();
    expect(screen.queryByTestId('buildings-3d-preparing')).toBeNull();
  });
});

describe('P35 C-3 저장·URL', () => {
  it('URL v=3d만 읽고 쓴다(3d일 때만), bjd는 그대로', () => {
    expect(parseAppUrl('?v=3d').view).toBe('3d');
    expect(parseAppUrl('?v=2d').view).toBeNull();
    expect(parseAppUrl('?v=xyz').view).toBeNull();
    expect(toAppSearch({ ...defaultUrlState(), view: '3d' })).toBe('v=3d');
    expect(toAppSearch(defaultUrlState())).toBe('');
    expect(mergeAppSearch('?bjd=1168010100&cash=1', 'v=3d')).toBe('?bjd=1168010100&v=3d');
  });
  it('URL이 화면 설정보다 우선한다', () => {
    expect(resolveInitialView('3d', { mapView: '2d', map3dSlow: false })).toEqual({ view: '3d', askSlow: false });
    expect(resolveInitialView(null, { mapView: '3d', map3dSlow: false })).toEqual({ view: '3d', askSlow: false });
    expect(resolveInitialView(null, { mapView: '2d', map3dSlow: false })).toEqual({ view: '2d', askSlow: false });
  });
  it('새로고침·뒤로 가기: S13에 들어올 때 주소 → 화면 설정 순서로 복원(resetFromUrl)', () => {
    useUiPrefs.getState().setMapView('3d');
    useMapStore.getState().resetFromUrl('?bjd=1168010100');
    expect(useMapStore.getState().view).toBe('3d');
    useUiPrefs.getState().setMapView('2d');
    useMapStore.getState().resetFromUrl('?bjd=1168010100&v=3d');
    expect(useMapStore.getState().view).toBe('3d');
    useMapStore.getState().resetFromUrl('?bjd=1168010100');
    expect(useMapStore.getState().view).toBeNull();
  });
  it('uiPrefs: mapView·map3dSlow 저장값을 읽고, 틀리면 그 칸만 기본값', () => {
    expect(parseUiPrefs({ mapView: '3d', map3dSlow: true })).toMatchObject({ mapView: '3d', map3dSlow: true });
    expect(parseUiPrefs({ mapView: 'xyz', map3dSlow: 'yes' })).toMatchObject({ mapView: '2d', map3dSlow: false });
  });
});

describe('P35 C-2 카메라·움직임', () => {
  it('3D: 기울기 60·방위 −20, 줌 15 미만이면 15. 최대 기울기 70', () => {
    expect(camera3d(13, VIEW_3D_CAMERA)).toEqual({ pitch: 60, bearing: -20, zoom: 15 });
    expect(camera3d(16.5, VIEW_3D_CAMERA)).toEqual({ pitch: 60, bearing: -20 });
    expect(MAX_PITCH_3D).toBe(70);
  });
  it('줄인 움직임(prefers-reduced-motion)이면 바로 바꾼다(0ms)', () => {
    const mm = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as never;
    expect(motionMs(VIEW_3D_CAMERA.duration)).toBe(0);
    window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
    expect(motionMs(VIEW_3D_CAMERA.duration)).toBe(600);
    window.matchMedia = mm;
  });
  it('MapView: 3D에서만 회전(dragRotate)·2D로 오면 기울기·방위 0, 시간은 motionMs', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(src).toMatch(/dragRotate=\{active3d\}/);
    expect(src).toMatch(/maxPitch=\{MAX_PITCH_3D\}/);
    expect(src).toMatch(/map\.easeTo\(\{ pitch: 0, bearing: 0, duration: motionMs\(VIEW_3D_CAMERA\.duration\) \}\)/);
    expect(src).toMatch(/camera3d\(z, VIEW_3D_CAMERA\), duration: motionMs\(VIEW_3D_CAMERA\.duration\)/);
  });
});
