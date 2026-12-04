/**
 * DS10 S7(D535) 새 지도 3D: 층은 줌 15부터 · 높이 없는 건물은 평면 · 철거 전 건물 뺌 · 단지 건물 = 지도 점 색, 밖 = 연한 회색, 고른 단지 = 불투명 ·
 * 3D 묶음은 누를 때만 받음(정적 import 없음) · 2D·3D 단추와 3D 범례(3D일 때만) · WebGL2 없으면 단추 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BLD3, BLD3_MIN_ZOOM, CTX_HEX, OPACITY, bld3Layers, colorBuildings } from '../../src/app/v2/list/map3d';
import FitLegend from '../../src/app/v2/list/FitLegend';
import { plainList as L } from '../../src/copy/plainList';
import { building3d } from '../../src/config/colors';

const far = { farRed: false, farGray: false };

describe('DS10 S7 3D 층', () => {
  const layers = bld3Layers('cx-a') as unknown as { id: string; type: string; minzoom: number; filter: unknown; paint: Record<string, unknown> }[];
  it('모든 층 줌 15부터, 평면은 fill · 나머지는 fill-extrusion', () => {
    expect(BLD3_MIN_ZOOM).toBe(15);
    for (const l of layers) expect(l.minzoom).toBe(15);
    expect(layers.find((l) => l.id === BLD3.flat)!.type).toBe('fill');
    for (const id of [BLD3.ctx, BLD3.cx, BLD3.sel]) expect(layers.find((l) => l.id === id)!.type).toBe('fill-extrusion');
    expect(JSON.stringify(layers.find((l) => l.id === BLD3.flat)!.filter)).toContain('"none"');
  });
  it('철거 전 건물(stale)은 모든 층에서 뺌', () => {
    for (const l of layers) expect(JSON.stringify(l.filter)).toContain('stale');
  });
  it('단지 밖 = 연한 회색(/pro 일반 건물 색), 고른 단지가 가장 진함', () => {
    expect(CTX_HEX).toBe(building3d.base.fill);
    expect(layers.find((l) => l.id === BLD3.ctx)!.paint['fill-extrusion-color']).toBe(CTX_HEX);
    expect(OPACITY.sel).toBeGreaterThan(OPACITY.cx);
    expect(OPACITY.cx).toBeGreaterThan(OPACITY.ctx);
    expect(JSON.stringify(layers.find((l) => l.id === BLD3.sel)!.filter)).toContain('cx-a');
  });
  it('단지 건물에 지도 점 색을 입힘(점이 없는 단지는 색 없음 → 회색 층)', () => {
    const fc = {
      type: 'FeatureCollection' as const,
      features: [
        { type: 'Feature' as const, properties: { id: 'b1', height_basis: 'gis' as const, pnu: '1', complex_id: 'cx-a', bjd: '1' }, geometry: { type: 'Point' as const, coordinates: [0, 0] } },
        { type: 'Feature' as const, properties: { id: 'b2', height_basis: 'gis' as const, pnu: '2', complex_id: 'cx-z', bjd: '1' }, geometry: { type: 'Point' as const, coordinates: [0, 0] } },
        { type: 'Feature' as const, properties: { id: 'b3', height_basis: 'none' as const, pnu: '3', bjd: '1' }, geometry: { type: 'Point' as const, coordinates: [0, 0] } },
      ],
    };
    const out = colorBuildings(fc, new Map([['cx-a', '#111111']]));
    expect(out.features.map((f) => f.properties.c)).toEqual(['#111111', undefined, undefined]);
  });
});

describe('DS10 S7 지도 묶음', () => {
  const read = (p: string) => fs.readFileSync(path.resolve(__dirname, '../..', p), 'utf8');
  it('3D 코드는 누를 때만 받음(ListMap에 map3d 정적 import 없음) · 건물 자료는 /pro 3D와 같은 로더', () => {
    const map = read('src/app/v2/list/ListMap.tsx');
    expect(map).toContain("import('./map3d')");
    expect(map).not.toMatch(/from '\.\/map3d'/);
    expect(read('src/app/v2/list/map3d.ts')).toContain("features/map/three/loader'");
  });
  it('글에 금지어 없음', () => {
    const s = JSON.stringify(L.map3d);
    for (const w of ['추천', '점수', '순위', '도보', '걸어서']) expect(s).not.toContain(w);
  });
});

describe('DS10 S7 2D·3D 단추·3D 범례', () => {
  it('view를 넘기지 않으면(WebGL2 없음) 단추 없음', () => {
    render(<FitLegend far={far} blueOn={false} />);
    expect(screen.queryByTestId('v2l-view3d')).toBeNull();
  });
  it('2D일 때: 단추 둘 · 북쪽 위로·3D 범례 없음 / 3D를 누르면 onView(true)', () => {
    const onView = vi.fn();
    render(<FitLegend far={far} blueOn={false} view={{ is3d: false, onView, onNorth: () => undefined }} />);
    expect(screen.getByTestId('v2l-view-2d').getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByTestId('v2l-north')).toBeNull();
    expect(screen.queryByTestId('v2l-legend-3d')).toBeNull();
    fireEvent.click(screen.getByTestId('v2l-view-3d'));
    expect(onView).toHaveBeenCalledWith(true);
  });
  it('3D일 때: 북쪽 위로(누르면 onNorth) · 접힌 범례 안 3D 건물 세 줄 + 출처', () => {
    const onNorth = vi.fn();
    render(<FitLegend far={far} blueOn={false} view={{ is3d: true, onView: () => undefined, onNorth }} />);
    fireEvent.click(screen.getByTestId('v2l-north'));
    expect(onNorth).toHaveBeenCalled();
    const lg = screen.getByTestId('v2l-legend-3d');
    expect(lg.querySelectorAll('li')).toHaveLength(3);
    expect(lg.textContent).toContain(L.map3d.source);
  });
});
