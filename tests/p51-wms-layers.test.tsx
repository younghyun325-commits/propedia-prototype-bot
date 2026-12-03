/**
 * P51 D151·D152 층·줌·투명도, 레이어 탭(준비 중 배지 없음 · 투명도 칸 · "더 확대하면 보여요" · 출처 줄 · 실패 줄), 주소 layers= 규칙.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LayersTab } from '../src/features/map/panel/LayersTab';
import { applyRefLayerSwitch, applyWmsSwitch, type Manifest } from '../src/features/map/api/map';
import { refWmsLayer, zoomBlocked } from '../src/features/map/map/reference';
import { PANEL_LAYERS, paintPlan } from '../src/features/map/map/layers';
import { WMS_LAYER_STYLE, WMS_SOURCE_LINE, WMS_IDS } from '../src/features/map/map/wmsLayers';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useWmsStatus, WMS_FAILED_TEXT } from '../src/features/map/state/wmsStatus';
import { parseAppUrl, toAppSearch } from '../src/features/map/state/url';

const ROOT = path.resolve(__dirname, '..');
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/map/manifest.json'), 'utf8')) as Manifest;
// P51R: 준비됨 = 실행 때 시험 그림 결과 'ready'(D157)
const ready = applyWmsSwitch(applyRefLayerSwitch(base), 'ready', true);

beforeEach(() => useWmsStatus.getState().reset());
afterEach(cleanup);

describe('P51 층·줌·투명도', () => {
  it('보이는 줌 용도지역 13 · 지구단위계획구역 14 · 지적도 16(화면 상수)', () => {
    expect(WMS_IDS.map((id) => refWmsLayer(id).minzoom)).toEqual([13, 14, 16]);
    expect(zoomBlocked('ref-zoning', 12.5)).toBe(13);
    expect(zoomBlocked('ref-cadastral', 15.9)).toBe(16);
    expect(zoomBlocked('ref-cadastral', 17)).toBeNull();
  });
  it('기본 투명도 0.5 · 0.7 · 0.8, 레이어 탭 투명도로 바뀜(100% = 기본)', () => {
    expect(WMS_IDS.map((id) => WMS_LAYER_STYLE[id].opacity)).toEqual([0.5, 0.7, 0.8]);
    expect(PANEL_LAYERS['ref-district'].layers).toEqual(['ref-district-raster']);
    expect(paintPlan('ref-district', 100, false)).toEqual([['ref-district-raster', 'raster-opacity', 0.7]]);
    expect(paintPlan('ref-cadastral', 50, false)).toEqual([['ref-cadastral-raster', 'raster-opacity', 0.4]]);
  });
  it('층 순서: 배경 지도 바로 뒤(덮개·사업·규제·P50 단지 영역 앞에 넣음)', () => {
    const mv = fs.readFileSync(path.join(ROOT, 'src/features/map/map/MapView.tsx'), 'utf8');
    const iBase = mv.indexOf('for (const { id, url } of basemapTileSources(key, basemap))');
    const iWms = mv.indexOf('for (const id of WMS_IDS) {');
    const iMask = mv.indexOf("layers.push({ id: 'mask'");
    const iProp = mv.indexOf('const specs = propediaLayers(colors, hl)');
    expect(iBase).toBeGreaterThan(0);
    expect(iBase).toBeLessThan(iWms);
    expect(iWms).toBeLessThan(iMask);
    expect(iWms).toBeLessThan(iProp);
    // P50 단지 영역은 'app-cx-cluster' 바로 아래(스타일 맨 뒤쪽) — WMS보다 위
    expect(fs.readFileSync(path.join(ROOT, 'src/features/map/areas/model.ts'), 'utf8')).toContain("AREA_BEFORE = 'app-cx-cluster'");
  });
});

describe('P51 레이어 탭', () => {
  const openRef = () => {
    render(<LayersTab manifest={ready} />);
  };
  it('준비됨이면 준비 중 배지 없이 켤 수 있고, 켜면 한 줄 설명·출처 줄', () => {
    act(() => useMapStore.getState().setLayerVisible('ref-zoning', false));
    openRef();
    for (const id of WMS_IDS) {
      const row = screen.getByTestId(`layer-row-${id}`);
      expect(row.textContent).not.toMatch(/준비 중/);
      expect((screen.getByTestId(`layer-toggle-${id}`) as HTMLInputElement).disabled).toBe(false);
      expect(screen.getByTestId(`wms-source-${id}`).textContent).toBe(WMS_SOURCE_LINE);
    }
    fireEvent.click(screen.getByTestId('layer-toggle-ref-zoning'));
    expect(useMapStore.getState().layers['ref-zoning'].visible).toBe(true);
    act(() => useMapStore.getState().setLayerVisible('ref-zoning', false));
  });
  it('켰는데 줌이 모자라면 "더 확대하면 보여요"(지적도 줌 15)', () => {
    act(() => {
      useMapStore.getState().setLayerVisible('ref-cadastral', true);
      useMapStore.getState().setZoom(15);
    });
    openRef();
    expect(screen.getByTestId('layer-zoomhint-ref-cadastral').textContent).toMatch(/확대/);
    act(() => useMapStore.getState().setLayerVisible('ref-cadastral', false));
  });
  it('실패한 레이어 줄에만 "지금 불러올 수 없어요 [다시 시도]", 누르면 풀림', () => {
    act(() => {
      useMapStore.getState().setLayerVisible('ref-zoning', true);
      useMapStore.getState().setLayerVisible('ref-district', true);
      for (let i = 0; i < 5; i++) useWmsStatus.getState().tile('ref-zoning', false);
    });
    openRef();
    expect(screen.getByTestId('wms-failed-ref-zoning').textContent).toContain(WMS_FAILED_TEXT);
    expect(screen.queryByTestId('wms-failed-ref-district')).toBeNull();
    fireEvent.click(screen.getByTestId('wms-retry-ref-zoning'));
    expect(screen.queryByTestId('wms-failed-ref-zoning')).toBeNull();
    expect(useWmsStatus.getState().retryKey['ref-zoning']).toBe(1);
    act(() => {
      useMapStore.getState().setLayerVisible('ref-zoning', false);
      useMapStore.getState().setLayerVisible('ref-district', false);
    });
  });
});

describe('P51 주소 layers=', () => {
  it('사용자가 켠 WMS 레이어는 주소에 들어가고 다시 읽힌다', () => {
    const q = toAppSearch({ ...parseAppUrl(''), layers: { ...parseAppUrl('').layers, 'ref-zoning': { ...parseAppUrl('').layers['ref-zoning'], visible: true } } } as never);
    expect(q).toContain('ref-zoning');
    expect(parseAppUrl(q).layers['ref-zoning'].visible).toBe(true);
  });
});
