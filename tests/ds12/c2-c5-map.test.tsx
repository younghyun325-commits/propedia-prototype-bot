/**
 * DS12-C C2~C5(D599~D603) 지도 — 줌 범위(동 상자 · 중간 줌 초록·파랑·노랑 · 15 이상 모든 색), 글씨 겹침 순서, 최소 글씨 크기, 동 상자 모양·설명,
 * 생활 아이콘 크기·직선거리 줄, 레이어 패널(늘 켜진 레이어 · 네 묶음 · 묶음 전체 단추 · 법령 이름 · 배경 지도는 지도 단추 상자 · 옛 저장값 무시).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createExpression } from '@maplibre/maplibre-gl-style-spec';
import { DONG_BOX, MID_LABEL, MID_ZOOM, NEAR_ZOOM, dongBounds, dongBoxSortKey, hideFarColors, labelSortKey, midFilter } from '../../src/app/v2/list/farZoomRules';
import { LIST_LAYERS, type LayerId, type LayerState } from '../../src/app/v2/list/listV2Model';
import { ALWAYS_ON_LAYERS, DEFAULT_LAYERS, LAYER_GROUPS, parseLayers } from '../../src/app/v2/list/layerPanel';
import { plainMapFar as MF } from '../../src/copy/plainMapFar';
import { plainLayers as LP } from '../../src/copy/plainLayers';
import { checkPlain } from '../../src/copy/check';
import LayerList from '../../src/app/v2/list/LayerList';
import { DETAIL_HIDDEN_LAYERS, DETAIL_LEGAL_NAMES } from '../../src/app/v2/list/DetailLower';
import FitLegend from '../../src/app/v2/list/FitLegend';
import { DEFAULT_MAP_PREFS } from '../../src/app/v2/list/listV2Model';

const ROOT = path.resolve(__dirname, '../..');
const MAP_SRC = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/ListMap.tsx'), 'utf8');

/** 지도 식을 그 줌·속성으로 계산(MapLibre 스타일 식 그대로) */
const evalAt = (expr: unknown, zoom: number, props: Record<string, unknown>) => {
  const e = createExpression(expr as never, 'layers[0].layout.symbol-sort-key');
  if (e.result !== 'success') throw new Error(JSON.stringify(e.value));
  return e.value.evaluate({ zoom } as never, { type: 'Point', properties: props, geometry: { type: 'Point', coordinates: [0, 0] } } as never);
};

describe('C3 줌 범위(D600) — 12 · 13.5 · 14.5 · 16', () => {
  it('상수: 동 상자 < 13 ≤ 중간 < 15 ≤ 모든 색', () => {
    expect(MID_ZOOM).toBe(13);
    expect(NEAR_ZOOM).toBe(15);
  });
  it('레이어 줌 범위가 지도 코드에 그대로(동 상자 · 점 · 경계 · 중간 글씨 · 가까운 글씨)', () => {
    expect(MAP_SRC).toMatch(/id: 'dong-box', type: 'symbol', source: 'dbox', maxzoom: MID_ZOOM/);
    expect(MAP_SRC).toMatch(/id: 'area-fill', type: 'fill', source: 'area', minzoom: MID_ZOOM/);
    expect(MAP_SRC).toMatch(/id: 'band-lbl', type: 'symbol', source: 'cx', minzoom: NEAR_ZOOM/);
    expect(MAP_SRC).toMatch(/id: 'band-lbl-mid',[\s\S]{0,80}minzoom: MID_ZOOM,\s*maxzoom: NEAR_ZOOM/);
    expect(MAP_SRC).toMatch(/setLayerZoomRange\('far-dot', mode === 'age' \? 0 : MID_ZOOM, NEAR_ZOOM\)/);
  });
  it('경계 불투명도: 15 미만에서는 빨강·회색 0, 초록·노랑은 그대로 · 15 이상은 모두', () => {
    const op = hideFarColors(0.12);
    for (const z of [13.5, 14.5]) {
      expect(evalAt(op, z, { color: 'red' })).toBe(0);
      expect(evalAt(op, z, { color: 'gray' })).toBe(0);
      expect(evalAt(op, z, { color: 'green' })).toBe(0.12);
      expect(evalAt(op, z, { color: 'yellow' })).toBe(0.12);
    }
    expect(evalAt(op, 16, { color: 'red' })).toBe(0.12);
  });
  it('중간 줌 글씨 거르기: 초록·파랑·노랑만', () => {
    for (const [c, on] of [['green', true], ['blue', true], ['yellow', true], ['red', false], ['gray', false]] as const) expect(evalAt(midFilter(), 14, { color: c })).toBe(on);
  });
  it('글씨 겹침 순서: 초록 → 파랑 → 노랑, 같은 색이면 맞는 비율이 높은 쪽(작은 값이 먼저 그려져 남음)', () => {
    const k = (color: string, rk: number) => evalAt(labelSortKey(), 14, { color, rk }) as number;
    expect(k('green', 10)).toBeLessThan(k('blue', 100));
    expect(k('blue', 10)).toBeLessThan(k('yellow', 100));
    expect(k('green', 90)).toBeLessThan(k('green', 50));
  });
  it('최소 글씨 크기: 중간 줌 그림 12px부터(P28 예외), 줌 15에 가까울수록 커짐', () => {
    expect(MID_LABEL.px).toBe(12);
    expect(MID_LABEL.weight).toBe(700);
    expect(MID_LABEL.halo).toBe(1.5);
    expect(MAP_SRC).toMatch(/'icon-size': \['interpolate', \['linear'\], \['zoom'\], MID_ZOOM, 1, NEAR_ZOOM, 1\.15\]/);
  });
});

describe('C2 동 상자(D599)', () => {
  it('모양: 여백 6·10px · 점 10px · 숫자 15px 700 · 흰 90%', () => {
    expect(DONG_BOX).toEqual({ padX: 10, padY: 6, dot: 10, font: 15, weight: 700, bg: 0.9 });
  });
  it('겹치면 단지 수가 많은 상자가 남음(작은 값이 먼저)', () => {
    expect(evalAt(dongBoxSortKey(), 12, { n: 40 }) as number).toBeLessThan(evalAt(dongBoxSortKey(), 12, { n: 3 }) as number);
  });
  it('누르면 그 동 단지 상자로 · 목록은 동별 보기', () => {
    const fs1 = [
      { properties: { bjd: 'a' }, geometry: { coordinates: [127.0, 37.5] as [number, number] } },
      { properties: { bjd: 'a' }, geometry: { coordinates: [127.02, 37.49] as [number, number] } },
      { properties: { bjd: 'b' }, geometry: { coordinates: [127.1, 37.4] as [number, number] } },
    ];
    expect(dongBounds(fs1, 'a')).toEqual([
      [127.0, 37.49],
      [127.02, 37.5],
    ]);
    expect(dongBounds(fs1, 'z')).toBeNull();
    expect(MAP_SRC).toMatch(/cb\.current\.onDongBox\?\.\(bjd\)/);
    const list = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/ListV2.tsx'), 'utf8');
    expect(list).toMatch(/q\.set\('group', 'dong'\)/);
  });
  it('설명 문구: 색마다 한 줄 + 누르면 이 동으로(손가락은 한 번 더)', () => {
    expect(MF.green(3)).toBe('내 조건에 맞아요 3곳');
    expect(MF.hintTouch).toContain('한 번 더');
    expect(MAP_SRC).toMatch(/isTouchOnly\(\) && legendFor\.current !== bjd/);
  });
});

describe('C4 생활 아이콘(D602)', () => {
  it('20px · 글자 12px 굵게 · 줌 16부터 22px · 가격 글씨 층 아래(겹치면 아이콘이 숨음)', () => {
    expect(MAP_SRC).toMatch(/const INFRA_ICON = \{ px: 20, glyph: 12, bigPx: 22, bigZoom: 16 \}/);
    expect(MAP_SRC).toMatch(/type: 'symbol',\s*source: `pt-\$\{id\}`/);
    expect(MAP_SRC).toMatch(/'icon-allow-overlap': false,\s*\},\s*\},\s*'clusters'/);
  });
  it('누르면 이름 + 고른 단지에서 직선거리', () => {
    expect(MF.fromSelected('은마', 362)).toBe('은마에서 직선거리 360m');
    expect(MF.fromSelected('은마', 1530)).toBe('은마에서 직선거리 1.5km');
    for (const w of ['도보', '걸어서']) expect(MF.fromSelected('a', 100)).not.toContain(w);
  });
});

describe('C5 레이어 패널(D603)', () => {
  const state = (on: Partial<LayerState> = {}): LayerState => ({ ...DEFAULT_LAYERS, ...on });
  it('단지·단지 경계·개발 계획은 늘 켜짐 — 옛 저장값(꺼 둔 값)은 무시', () => {
    expect([...ALWAYS_ON_LAYERS]).toEqual(['complex', 'area', 'redev']);
    const l = parseLayers(JSON.stringify({ complex: false, area: false, redev: false, subway: true }));
    expect(l.complex && l.area && l.redev).toBe(true);
    expect(l.subway).toBe(true);
  });
  it('묶음 넷(교통·교육·생활·규제·고시), 늘 켜진 레이어는 패널에 없음 · 법령 이름(용도지역·지구단위계획구역)', () => {
    expect(LAYER_GROUPS.map((g) => LP.groups[g.id])).toEqual(['교통', '교육', '생활', '규제·고시']);
    const { container } = render(
      <div data-ui="v2">
        <LayerList layers={state()} onToggle={() => undefined} />
      </div>,
    );
    for (const id of ALWAYS_ON_LAYERS) expect(screen.queryByTestId(`v2l-layer-${id}`)).toBeNull();
    expect(screen.getByTestId('v2l-layer-zoning').textContent).toContain('용도지역');
    expect(screen.getByTestId('v2l-layer-district').textContent).toContain('지구단위계획구역');
    expect(container.textContent).not.toContain('땅 쓰임새');
    expect(screen.queryByTestId('v2l-lgroup-basemap')).toBeNull();
    expect(checkPlain(container.firstElementChild!)).toEqual([]);
  });
  it('묶음 제목 = 묶음 전체 켜기 → 모두 켜져 있으면 모두 끄기', () => {
    const toggled: LayerId[] = [];
    const { rerender } = render(<LayerList layers={state({ subway: true })} onToggle={(id) => toggled.push(id)} />);
    fireEvent.click(screen.getByTestId('v2l-lgroup-all-move'));
    expect(toggled).toEqual(['bus']);
    toggled.length = 0;
    rerender(<LayerList layers={state({ subway: true, bus: true })} onToggle={(id) => toggled.push(id)} />);
    fireEvent.click(screen.getByTestId('v2l-lgroup-all-move'));
    expect(toggled.sort()).toEqual(['bus', 'subway']);
  });
  it('좁은 창 시트: 묶음마다 접고 펴기(details) + 안에 묶음 전체 단추', () => {
    render(<LayerList layers={state()} onToggle={() => undefined} tiles />);
    const g = screen.getByTestId('v2l-lgroup-life');
    expect(g.tagName).toBe('DETAILS');
    expect(screen.getByTestId('v2l-lgroup-all-life').textContent).toBe('생활 모두 켜기');
  });
  it('배경 지도 고르기는 지도 단추 상자(FitLegend)', () => {
    const on = vi.fn();
    render(<FitLegend far={{ farRed: false, farGray: false }} blueOn={false} onFar={() => undefined} prefs={DEFAULT_MAP_PREFS} onPrefs={on} />);
    fireEvent.click(screen.getByTestId('v2l-basemap-satellite'));
    expect(on).toHaveBeenCalledWith({ basemap: 'satellite' });
  });
  it('상세 "지도에 같이 보기"에도 늘 켜진 레이어 단추가 없음', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/DetailLower.tsx'), 'utf8');
    expect(src).toMatch(/LIST_LAYERS\.filter\(\(l\) => !DETAIL_HIDDEN_LAYERS\.includes\(l\.id\)\)/);
    // 상세 덩어리에 따로 둔 값 = 공용 값
    expect([...DETAIL_HIDDEN_LAYERS]).toEqual([...ALWAYS_ON_LAYERS]);
    for (const [id, name] of Object.entries(DETAIL_LEGAL_NAMES)) expect(LP.names[id as LayerId]).toBe(name);
    expect(LIST_LAYERS.length).toBeGreaterThan(ALWAYS_ON_LAYERS.length);
  });
  it('MCP 묶음 입력(listV2Model·plainList)은 건드리지 않음 — 화면 전용 규칙·문구는 layerPanel·plainLayers(bundleVersion 그대로)', () => {
    const bundle = fs.readFileSync(path.join(ROOT, 'api/_lib/mcpBundle.js'), 'utf8');
    expect(bundle).not.toContain('layerPanel');
    expect(bundle).not.toContain('plainLayers');
    expect(bundle).toContain('"c157ec181f17"');
  });
});
