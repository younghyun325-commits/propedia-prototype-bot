/**
 * DS10 S12 지도 묶음 — 반경(D557) · 동 보기(D559) · 확대 안내(D560) · 레이어 패널 더 보기(D554·D555·D562~D564) · 건물 카드(D566) · 사업·고시 보기(D567).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { circlePolygon, dongAt, dongMask, pinsWithin } from '../../src/app/v2/list/mapExtras';
import LayerExtras, { zoomHintOf } from '../../src/app/v2/list/LayerExtras';
import { buildingCardText } from '../../src/app/v2/list/map3d';
import { centerOf, planRows } from '../../src/app/v2/list/PlanList';
import { gosiFeatures } from '../../src/app/v2/list/gosiCard';
import { DEFAULT_LAYERS, DEFAULT_MAP_PREFS, parseMapPrefs } from '../../src/app/v2/list/listV2Model';
import { LAYER_GROUPS } from '../../src/app/v2/list/layerPanel';
import { plainList as L } from '../../src/copy/plainList';

const ROOT = path.resolve(__dirname, '../..');
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const BANNED = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정'];

describe('반경 · 동 보기', () => {
  it('원 다각형은 닫혀 있고 반경 안 목록 단지를 직선으로 셈', () => {
    const c = circlePolygon(127.05, 37.5, 500);
    expect(c[0]).toEqual(c[c.length - 1]);
    const pins = [
      { cx: 'a', lng: 127.05, lat: 37.5 },
      { cx: 'b', lng: 127.053, lat: 37.5 }, // 약 265m
      { cx: 'c', lng: 127.07, lat: 37.5 }, // 약 1.8km
    ];
    expect(pinsWithin(pins, 127.05, 37.5, 500)).toBe(2);
    expect(pinsWithin(pins, 127.05, 37.5, 1000)).toBe(2);
  });
  it('가운데 동 찾기 · 덮개는 고른 동을 구멍으로', () => {
    const g = read('public/data/map/base/bjd.geojson') as { features: { properties: { bjd_code: string; name: string }; geometry: { type: string; coordinates: unknown } }[] };
    const ds = g.features.map((f) => ({ code: f.properties.bjd_code, name: f.properties.name, polys: f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]) }));
    // 은마(대치동) 대표점 근처
    expect(dongAt(ds, 127.0633, 37.4995)?.name).toBe('대치동');
    expect(dongAt(ds, 126.0, 37.0)).toBeNull();
    const m = dongMask(dongAt(ds, 127.0633, 37.4995)!) as { geometry: { coordinates: unknown[] } };
    expect(m.geometry.coordinates.length).toBeGreaterThan(1);
  });
});

describe('레이어 패널 더 보기', () => {
  it('새 레이어 3개가 묶음 안에(역 반경 원은 없음)', () => {
    const all = LAYER_GROUPS.flatMap((g) => g.layers);
    expect(all).toEqual(expect.arrayContaining(['schoolZone', 'brokers', 'gosiParcel']));
    expect(all.some((id) => /ring|radius/i.test(id))).toBe(false);
  });
  it('지도 설정: 자동 레이어 기본 켬 · 찜만 보기 기본 끔', () => {
    expect(DEFAULT_MAP_PREFS.autoLayers).toBe(true);
    expect(DEFAULT_MAP_PREFS.watchOnly).toBe(false);
    expect(parseMapPrefs('{"autoLayers":false,"watchOnly":true}')).toMatchObject({ autoLayers: false, watchOnly: true });
  });
  it('확대 안내: 켠 레이어가 지금 줌에서 안 보일 때만, 보이기 시작하는 가장 낮은 줌', () => {
    expect(zoomHintOf({ ...DEFAULT_LAYERS, bus: true }, 13)).toEqual({ ids: ['bus'], to: 15 });
    expect(zoomHintOf({ ...DEFAULT_LAYERS, bus: true }, 15)).toBeNull();
    expect(zoomHintOf(DEFAULT_LAYERS, 10)).toBeNull();
  });
  it('스위치 2 · 서울시 참고 2종 안내 · 땅 쓰임새 색인(켰을 때만) · 금지어 없음', () => {
    const { container, rerender } = render(<div data-ui="v2"><LayerExtras layers={DEFAULT_LAYERS} prefs={DEFAULT_MAP_PREFS} onPrefs={() => {}} /></div>);
    expect(screen.getByTestId('v2l-auto-layers')).toBeChecked();
    expect(screen.getByTestId('v2l-watch-only')).not.toBeChecked();
    expect(screen.getByTestId('v2l-seoul-ref').textContent).toContain('이용 조건');
    expect(screen.queryByTestId('v2l-zoning-index')).toBeNull();
    rerender(<div data-ui="v2"><LayerExtras layers={{ ...DEFAULT_LAYERS, zoning: true, bus: true, gosiParcel: true }} prefs={DEFAULT_MAP_PREFS} onPrefs={() => {}} /></div>);
    expect(screen.getByTestId('v2l-zoning-index').querySelectorAll('li').length).toBe(9);
    expect(screen.getByTestId('v2l-bus-note').textContent).toContain('노선');
    // 노선 카드 문구(정류장을 누른 뒤) — 실제 도로와 다를 수 있다는 말
    expect(L.extras.routeNote).toContain('실제 도로와 다를 수 있어요');
    for (const w of BANNED) expect(container.textContent, w).not.toContain(w);
  });
});

describe('건물 카드 · 사업·고시 보기', () => {
  it('건물 카드: 근거별 글, 층수 어림은 확인 전, 층고 숫자 없음', () => {
    expect(buildingCardText({ h: 30.24, floors: 9, height_basis: 'gis' })).toBe('높이 30.2m · 지상 9층 · 건물 자료 높이');
    expect(buildingCardText({ h: 27, floors: 9, height_basis: 'floors' })).toBe('높이 약 27m · 지상 9층 · 층수로 어림한 높이(확인 전)');
    expect(buildingCardText({ height_basis: 'none', floors: 3 })).toBe('높이 자료가 없어요 · 지상 3층');
  });
  it('사업·고시: 정비사업 먼저(가나다) → 고시 구역, 가운데 점이 있음', () => {
    const redev = read('public/data/gangnam/redev/projects.geojson');
    const gosi = gosiFeatures([read('public/data/map/layers/propedia_regulations.geojson'), read('public/data/map/layers/propedia_projects.geojson')]);
    const rows = planRows(redev, gosi);
    expect(rows.length).toBe(redev.features.length + gosi.features.length);
    const names = rows.slice(0, redev.features.length).map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ko')));
    expect(rows.every((r) => r.center !== null)).toBe(true);
    for (const w of BANNED) expect(JSON.stringify(rows), w).not.toContain(w);
    expect(centerOf({ type: 'Point', coordinates: [1, 2] })).toEqual([1, 2]);
  });
});
