/**
 * P35 D-2 3D 건물 레이어 4개 + 고른 단지 테두리: filter·paint(stale 제외, none은 높이 0, 옆 동 투명도), 색 = colors.ts 상수,
 * 색 기준 두 가지 × 상태별 3D 색 = 핀 색(모든 단지).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { LayerSpecification } from 'maplibre-gl';
import { building3d, highlight } from '../src/config/colors';
import { SELECT_STYLE, BUILDING_LIGHT } from '../src/config/mapStyles';
import { BLD_LAYERS, BLD_MIN_ZOOM, BLD_SOURCE } from '../src/features/map/three/ids';
import {
  buildingCat, buildingFill, buildingLayers, complexColorExpr, CONTEXT_OPACITY, dongFilters, NOT_STALE, LEGEND_SWATCH,
} from '../src/features/map/three/layers';
import { appCxFeatures, catColorExpr, catFill, fitColorExpr } from '../src/features/map/map/fitPins';
import { FIT_STATUSES, type FitStatus } from '../src/engine/fit';
import { AGE_CLASSES, type AgeClass } from '../src/engine/age';
import type { AppPoint } from '../src/features/map/state/appLayer';

type L = LayerSpecification & { filter: unknown[]; paint: Record<string, unknown>; minzoom?: number; source?: string };
const layers = buildingLayers('1168010100', 'kapt:A1') as L[];
const byId = Object.fromEntries(layers.map((l) => [l.id, l])) as Record<string, L>;

describe('P35 D-2 레이어 정의', () => {
  it('레이어 5개(4개 + 테두리), 소스 하나, 줌 14.5 이상', () => {
    expect(layers.map((l) => l.id)).toEqual([BLD_LAYERS.flat, BLD_LAYERS.context, BLD_LAYERS.existing, BLD_LAYERS.complex, BLD_LAYERS.selected]);
    for (const l of layers) {
      expect(l.source).toBe(BLD_SOURCE);
      expect(l.minzoom).toBe(BLD_MIN_ZOOM);
    }
  });
  it('stale 건물은 모든 레이어에서 빠진다', () => {
    for (const l of layers) expect(JSON.stringify(l.filter)).toContain(JSON.stringify(NOT_STALE));
    for (const f of Object.values(dongFilters('1168010500'))) expect(JSON.stringify(f)).toContain(JSON.stringify(NOT_STALE));
  });
  it('높이 자료 없음(none)은 높이 0 바닥 면, 나머지는 높이 h·바닥 0', () => {
    expect(byId[BLD_LAYERS.flat]!.paint['fill-extrusion-height']).toBe(0);
    expect(JSON.stringify(byId[BLD_LAYERS.flat]!.filter)).toContain('"none"');
    for (const id of [BLD_LAYERS.context, BLD_LAYERS.existing, BLD_LAYERS.complex]) {
      expect(byId[id]!.paint['fill-extrusion-height']).toEqual(['coalesce', ['get', 'h'], 0]);
      expect(byId[id]!.paint['fill-extrusion-base']).toBe(0);
      expect(JSON.stringify(byId[id]!.filter)).toContain('["!=",["get","height_basis"],"none"]');
    }
  });
  it('대상: 고른 동 일반 / 옆 동 전부 / 고른 동 단지', () => {
    expect(byId[BLD_LAYERS.existing]!.filter).toContainEqual(['==', ['get', 'bjd'], '1168010100']);
    expect(byId[BLD_LAYERS.existing]!.filter).toContainEqual(['!', ['has', 'complex_id']]);
    expect(byId[BLD_LAYERS.context]!.filter).toContainEqual(['!=', ['get', 'bjd'], '1168010100']);
    expect(byId[BLD_LAYERS.complex]!.filter).toContainEqual(['has', 'complex_id']);
    expect(byId[BLD_LAYERS.complex]!.filter).toContainEqual(['==', ['get', 'bjd'], '1168010100']);
  });
  it('색·투명도 = colors.ts 상수(옆 동 0.4), 단지 = feature-state cat 식, 테두리 = 선택 색·굵기', () => {
    for (const id of [BLD_LAYERS.flat, BLD_LAYERS.context, BLD_LAYERS.existing]) expect(byId[id]!.paint['fill-extrusion-color']).toBe(building3d.base.fill);
    expect(byId[BLD_LAYERS.existing]!.paint['fill-extrusion-opacity']).toBe(building3d.base.alpha);
    expect(byId[BLD_LAYERS.context]!.paint['fill-extrusion-opacity']).toBe(CONTEXT_OPACITY);
    expect(CONTEXT_OPACITY).toBe(0.4);
    expect(byId[BLD_LAYERS.complex]!.paint['fill-extrusion-color']).toEqual(complexColorExpr());
    expect(complexColorExpr()).toEqual(catColorExpr(['feature-state', 'cat']));
    // 핀 식과 같은 표(값 읽는 곳만 다름)
    expect(complexColorExpr().slice(2)).toEqual(fitColorExpr().slice(2));
    expect(byId[BLD_LAYERS.selected]!.paint).toEqual({ 'line-color': highlight.selected, 'line-width': SELECT_STYLE.width });
    expect(JSON.stringify(byId[BLD_LAYERS.selected]!.filter)).toContain('kapt:A1');
    expect(LEGEND_SWATCH.existing).toBe(building3d.base.fill);
    expect(LEGEND_SWATCH.flat).toBe(building3d.base.fill);
  });
  it('3D 코드에 색 값(hex)을 직접 쓰지 않는다(colors.ts 상수만)', () => {
    const dir = path.resolve(__dirname, '../src/features/map/three');
    for (const f of fs.readdirSync(dir)) expect(fs.readFileSync(path.join(dir, f), 'utf8'), f).not.toMatch(/#[0-9a-f]{6}\b/i);
  });
  it('조명은 상수 하나(D-4)', () => {
    expect(BUILDING_LIGHT.anchor).toBe('viewport');
    expect(BUILDING_LIGHT.position).toHaveLength(3);
    const mv = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(mv).toMatch(/light: \{ \.\.\.BUILDING_LIGHT/);
  });
});

describe('P35 D-2 색 기준 두 가지 × 상태별: 3D 단지 건물 색 = 핀 색(모든 단지)', () => {
  // 신호등 4 × 나이 4 = 16 조합 + 상태 없는 단지(기본값)
  const combos: { id: string; status: FitStatus | undefined; age: AgeClass | undefined }[] = [];
  let i = 0;
  for (const s of FIT_STATUSES) for (const a of AGE_CLASSES) combos.push({ id: `kapt:T${i++}`, status: s, age: a });
  combos.push({ id: 'kapt:NONE', status: undefined, age: undefined });
  const fitMap = Object.fromEntries(combos.filter((c) => c.status).map((c) => [c.id, { status: c.status! }]));
  const ageMap = Object.fromEntries(combos.filter((c) => c.age).map((c) => [c.id, c.age!]));
  // S13이 핀을 만드는 방식과 같은 기본값(신호등 없으면 gray, 나이 없으면 unknown)
  const points: AppPoint[] = combos.map((c, k) => ({
    complexId: c.id,
    assetType: 'apartment',
    name: c.id,
    bjd: '1168010100',
    lon: 127 + k * 0.001,
    lat: 37.5,
    coord: 'gis_building',
    originId: null,
    status: fitMap[c.id]?.status ?? 'gray',
    age: ageMap[c.id] ?? 'unknown',
  }));
  for (const mode of ['fit', 'age'] as const) {
    it(`색 기준 ${mode}`, () => {
      const pins = appCxFeatures(points, '1168010100', [], mode);
      for (const f of pins.features) {
        const cid = String(f.properties!.id).replace(/^cx:/, '');
        const pinColor = catFill(f.properties!.cat as FitStatus | AgeClass);
        expect(buildingFill(buildingCat(mode, cid, fitMap, ageMap)), `${mode} ${cid}`).toBe(pinColor);
      }
      expect(pins.features).toHaveLength(combos.length);
    });
  }
});
