/**
 * P35 A-2 지도 준비 표시: 값이 실제 레이어 상태(probe)와 일치하는지, review:screens가 이 표시를 기다리는지(직접 누르기 우회 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { READY_ATTR, readyMarkers, type MapProbe } from '../src/features/map/three/ready';

const base: MapProbe = {
  styleLoaded: true,
  moving: false,
  pitch: 0,
  buildingsVisible: false,
  renderedCats: ['green', 'red', 'gray'],
  appliedMode: 'fit',
  loadedDongs: [],
};

describe('P35 A-2 준비 표시 = 레이어 상태', () => {
  it('스타일을 다 읽고 멈춰 있으면 ready 1, 움직이거나 읽는 중이면 0', () => {
    expect(readyMarkers(base)[READY_ATTR.ready]).toBe('1');
    expect(readyMarkers({ ...base, moving: true })[READY_ATTR.ready]).toBe('0');
    expect(readyMarkers({ ...base, styleLoaded: false })[READY_ATTR.ready]).toBe('0');
  });
  it('색 기준은 그려진 핀의 cat에서 읽는다(저장값이 아니라 지도)', () => {
    expect(readyMarkers({ ...base, appliedMode: 'age' })[READY_ATTR.colorMode]).toBe('fit');
    expect(readyMarkers({ ...base, renderedCats: ['young', 'rebuild', 'unknown'] })[READY_ATTR.colorMode]).toBe('age');
    // 화면에 핀이 없으면 마지막으로 넣은 핀 자료의 색 기준
    expect(readyMarkers({ ...base, renderedCats: [], appliedMode: 'age' })[READY_ATTR.colorMode]).toBe('age');
  });
  it('보기: 기울기 + 건물 레이어가 보여야 3d. 건물 목록은 3d일 때만(정렬)', () => {
    expect(readyMarkers({ ...base, pitch: 60, buildingsVisible: false })[READY_ATTR.view]).toBe('2d');
    expect(readyMarkers({ ...base, pitch: 0, buildingsVisible: true })[READY_ATTR.view]).toBe('2d');
    const m = readyMarkers({ ...base, pitch: 60, buildingsVisible: true, loadedDongs: ['1168010500', '1168010100'] });
    expect(m[READY_ATTR.view]).toBe('3d');
    expect(m[READY_ATTR.buildings]).toBe('1168010100,1168010500');
    expect(readyMarkers({ ...base, loadedDongs: ['1168010100'] })[READY_ATTR.buildings]).toBe('');
  });
  it('속성 이름(review:screens가 기다리는 표시)', () => {
    expect(READY_ATTR).toEqual({
      ready: 'data-map-ready',
      colorMode: 'data-color-mode',
      view: 'data-view',
      buildings: 'data-buildings-loaded',
      // P37 C-4 보기 시점·그려진 미래 사업 수
      futureView: 'data-future-view',
      futureCount: 'data-future-count',
    });
  });
  it('MapView: idle 뒤에 표시를 읽고, 움직이기 시작하면 ready 0', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(src).toMatch(/map\?\.on\('idle', \(\) => \{[\s\S]{0,200}updateMarkersRef\.current\(\)/);
    expect(src).toMatch(/onMoveStart=\{\(\) => \{[\s\S]{0,200}setAttribute\(READY_ATTR\.ready, '0'\)/);
  });
  it('review:screens: 캡처 전에 표시를 기다리고(최대 30초), P34 "버튼 직접 누르기" 우회는 없다', () => {
    const s = fs.readFileSync(path.resolve(__dirname, '../scripts/review/screens.ts'), 'utf8');
    expect(s).toMatch(/waitMapReady/);
    expect(s).toMatch(/MAP_READY_TIMEOUT_MS = 30_000/);
    // 원인: 창 크기를 바꾼 뒤 이전 화면이 화면 설정을 다시 저장해 덮어씀 → 크기를 바꾸면 /sources로 옮긴 뒤 저장값을 넣는다
    expect(s).toMatch(/setDeviceMetricsOverride[^\n]*\n\s*await settleTab\(\);/);
    expect(s).not.toMatch(/저장된 색 기준이 늦게 읽히거나/);
  });
});
