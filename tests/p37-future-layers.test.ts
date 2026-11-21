/**
 * P37 B-2 미래 건물 레이어(순수): 레이어 2개 + HTML 라벨, 높이 = 빌드 결과 height_m, 색 = 상수, 권리 보류 제외, 라벨 문구, 레이어 순서, 보이기 표.
 * 가상 예시 자료(tests/fixtures/future-view/out)로 실제 빌드 결과 모양을 쓴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { LayerSpecification } from 'maplibre-gl';
import { building3d, futurePlan } from '../src/config/colors';
import { FUTURE_STYLE, dashPaint } from '../src/config/mapStyles';
import type { FutureProjectsFile } from '../src/data/future';
import { FUTURE_LAYERS, FUTURE_SOURCE } from '../src/features/map/future/ids';
import {
  FUTURE_FILL_BEFORE, FUTURE_OUTLINE_BEFORE, drawableFeatures, drawableProjects, futureLayers, futureVisibility, labelText, projectLabels, topFloors, zoneCenter,
} from '../src/features/map/future/model';
import type { FutureFC } from '../src/features/map/future/loader';
import { BLD_BEFORE } from '../src/features/map/three/ids';

const OUT = path.join(process.cwd(), 'tests', 'fixtures', 'future-view', 'out');
const file = JSON.parse(fs.readFileSync(path.join(OUT, 'future-projects.fixture.json'), 'utf8')) as FutureProjectsFile;
const fc = JSON.parse(fs.readFileSync(path.join(OUT, 'future-buildings.fixture.geojson'), 'utf8')) as FutureFC;
type L = LayerSpecification & { paint: Record<string, unknown>; source: string; filter?: unknown };
const layers = futureLayers() as L[];
const byId = Object.fromEntries(layers.map((l) => [l.id, l])) as Record<string, L>;

describe('P37 B-2 레이어 정의', () => {
  it('레이어 2개(덩어리·점선) + 라벨은 HTML 마커, 소스 하나, 필터 없음(권리 보류는 자료에서 뺌)', () => {
    expect(layers.map((l) => l.id)).toEqual([FUTURE_LAYERS.fill, FUTURE_LAYERS.outline]);
    expect(FUTURE_LAYERS.label).toBe('future-label');
    for (const l of layers) {
      expect(l.source).toBe(FUTURE_SOURCE);
      expect(l.filter).toBeUndefined();
    }
  });
  it('덩어리: fill-extrusion, 색 building3d.futureA(하늘색), 투명도 0.45, 높이 = 빌드 결과 height_m(다시 계산하지 않음)', () => {
    const f = byId[FUTURE_LAYERS.fill]!;
    expect(f.type).toBe('fill-extrusion');
    expect(f.paint['fill-extrusion-color']).toBe(building3d.futureA.fill);
    expect(f.paint['fill-extrusion-color']).toBe(FUTURE_STYLE.fill);
    expect(f.paint['fill-extrusion-opacity']).toBe(0.45);
    expect(f.paint['fill-extrusion-height']).toEqual(['get', 'height_m']);
    expect(f.paint['fill-extrusion-base']).toBe(0);
  });
  it('점선: 같은 색의 진한 단계, 대시는 상수', () => {
    const o = byId[FUTURE_LAYERS.outline]!;
    expect(o.type).toBe('line');
    expect(o.paint['line-color']).toBe(futurePlan.line);
    expect(o.paint['line-dasharray']).toEqual(dashPaint(FUTURE_STYLE.shape));
    expect(o.paint['line-width']).toBe(FUTURE_STYLE.lineWidth);
  });
  it('코드에 hex 색을 쓰지 않는다(future 폴더)', () => {
    const dir = path.join(process.cwd(), 'src', 'features', 'map', 'future');
    for (const f of fs.readdirSync(dir)) expect(fs.readFileSync(path.join(dir, f), 'utf8'), f).not.toMatch(/#[0-9a-fA-F]{6}\b/);
  });
  it('높이: 도형 height_m = 빌드 결과(A = 층수 × 규칙, B d101 = 고시 높이 78m)', () => {
    const a = fc.features.find((x) => x.properties.precision === 'A')!.properties;
    expect([a.floors, a.height_m, a.height_basis]).toEqual([35, 105, 'floors_x_rule']);
    const d101 = fc.features.find((x) => x.properties.building_id === 'd101')!.properties;
    expect([d101.height_m, d101.height_basis]).toEqual([78, 'gosi_m']);
    for (const p of file.projects) for (const h of p.heights) {
      const g = fc.features.find((x) => x.properties.project_id === p.id && (x.properties.building_id ?? null) === h.building_id)!;
      expect(g.properties.height_m).toBe(h.height_m);
    }
    expect(new Set(fc.features.map((x) => x.properties.fid)).size).toBe(fc.features.length);
    for (const x of fc.features) expect(x.properties.fid).toMatch(/^[a-z]/); // 숫자만 있는 id 아님
  });
  it('권리 보류(rights_hold) 사업은 그리지 않는다', () => {
    const held = { ...file, projects: file.projects.map((p, i) => (i === 0 ? { ...p, rights_hold: true } : p)) };
    expect(drawableProjects(held).map((p) => p.id)).toEqual([file.projects[1]!.id]);
    const fcHeld = { ...fc, features: fc.features.map((f) => (f.properties.project_id === file.projects[0]!.id ? { ...f, properties: { ...f.properties, rights_hold: true } } : f)) };
    expect(drawableFeatures(fcHeld).features.every((f) => f.properties.project_id !== file.projects[0]!.id)).toBe(true);
  });
});

describe('P37 B-2 라벨', () => {
  const [a, b] = [file.projects.find((p) => p.precision === 'A')!, file.projects.find((p) => p.precision === 'B')!];
  it('A "계획 최고 n층", B "계획 n층"(최고 동 층수), 검토 전이면 " · 검토 전"', () => {
    expect(labelText(a)).toBe('계획 최고 35층 · 검토 전');
    expect(labelText(b)).toBe('계획 25층');
    expect(topFloors(b)!.value).toBe(25);
  });
  it('사업마다 하나, 구역 가운데, 가상 사업은 이름의 대괄호 표식을 앞에', () => {
    const ls = projectLabels(file.projects);
    expect(ls.map((l) => l.id)).toEqual(file.projects.map((p) => p.id));
    expect(ls[0]!.text.startsWith(a.name.slice(0, a.name.indexOf(']') + 1))).toBe(true);
    const c = zoneCenter(a.zone)!;
    expect(c[0]).toBeCloseTo(127.031, 3);
    expect(c[1]).toBeCloseTo(37.50585, 4);
  });
});

describe('P37 B-2 보이기·순서', () => {
  it('지금 = 모두 숨김, 계획 2D = 점선·라벨만, 계획 3D = 덩어리·점선·라벨·철거 흐리게', () => {
    expect(futureVisibility('now', true)).toEqual({ fill: false, outline: false, labels: false, demolish: false });
    expect(futureVisibility('plan', false)).toEqual({ fill: false, outline: true, labels: true, demolish: false });
    expect(futureVisibility('plan', true)).toEqual({ fill: true, outline: true, labels: true, demolish: true });
  });
  it('순서: 지금 건물(·철거) → 미래 덩어리 → 선 → 라벨·HTML 핀', () => {
    expect(BLD_BEFORE[0]).toBe(FUTURE_LAYERS.fill); // 지금 건물은 미래 덩어리 아래
    expect(FUTURE_FILL_BEFORE).toEqual(['focus-dong-line', 'app-zone-line']); // 덩어리는 선 아래
    expect(FUTURE_OUTLINE_BEFORE[0]).toBe('app-cx-cluster'); // 점선은 단지 핀 아래
  });
});
