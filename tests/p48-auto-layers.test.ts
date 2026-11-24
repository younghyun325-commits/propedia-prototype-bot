// @vitest-environment jsdom
/**
 * P48 D131 자동 레이어 대상: 공식 참고는 상태가 ready인 것만(지금 0개 — H-06 끈 2종·WMS 3종 '준비 중') → 아무것도 켜지 않고 안내 글,
 * 조건 대응표대로 생활 인프라만, 대응 없는 조건은 안 켬, 이미 켠 레이어는 그대로, 스위치 끄면 바로 되돌림(세션 테스트와 함께),
 * 레이어 탭 스위치·설명·"단지 선택으로 켬" 표시.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AUTO_LAYERS_COPY, CONDITION_INFRA_MAP, OFFICIAL_REF_AUTO, autoTargetFor } from '../src/config/autoLayers';
import { applyRefLayerSwitch, type Manifest } from '../src/features/map/api/map';
import { PREFERENCES } from '../src/config/preferences';
import { PANEL_LAYER_IDS } from '../src/features/map/state/url';
import { POI_KEYS } from '../src/features/map/infra/poiSelect';
import { autoLayerSession, useAutoLayerState } from '../src/lib/autoLayerSession';
import { connectAutoLayers, resetAutoLayers, setAutoTarget, snapOf } from '../src/features/map/state/useAutoLayers';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { defaultLayers } from '../src/features/map/state/url';
import { useUiPrefs } from '../src/store/uiPrefs';
import { forbiddenIn } from '../src/lib/wording';

const manifest = (): Manifest => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'map', 'manifest.json'), 'utf8')) as Manifest;
const readyIds = (m: Manifest) => m.layers.filter((l) => l.status === 'ready').map((l) => l.id);

describe('P48 공식 참고', () => {
  it('5개 id는 모두 실제 패널 레이어, 지금 앱이 보는 manifest(H-06 스위치 뒤)에서 ready인 것은 0개', () => {
    for (const id of OFFICIAL_REF_AUTO) expect(PANEL_LAYER_IDS).toContain(id);
    const m = applyRefLayerSwitch(manifest());
    const t = autoTargetFor([], readyIds(m));
    expect(t.official).toEqual([]);
    expect(t.layers).toEqual([]);
  });
  it('준비되면(ready) 목록에 있어 자동으로 들어온다(준비 중은 켜지 않음)', () => {
    const t = autoTargetFor([], ['ref-zoning', 'ref-uije', 'schools']);
    expect(t.official).toEqual(['ref-uije', 'ref-zoning']);
    expect(t.layers).toEqual(['ref-uije', 'ref-zoning']);
  });
});

describe('P48 조건 → 생활 인프라', () => {
  it('대응표의 조건 id는 모두 실제 선호 조건, 레이어 id·편의시설 분류도 실제 값', () => {
    const ids = new Set(PREFERENCES.map((p) => p.id));
    for (const [k, t] of Object.entries(CONDITION_INFRA_MAP)) {
      expect(ids.has(k), k).toBe(true);
      for (const l of t.layers) expect(PANEL_LAYER_IDS).toContain(l);
      for (const p of t.poi) expect(POI_KEYS).toContain(p);
    }
  });
  it('대응표대로만: 초품아·초등·중학교 → 학교, 학원가 → 학원, 역 가까움 → 지하철역, 광역버스 → 버스정류장', () => {
    expect(autoTargetFor(['elementary'], [])).toMatchObject({ layers: ['schools'], poi: [] });
    expect(autoTargetFor(['middle_walk', 'elementary_walk'], [])).toMatchObject({ layers: ['schools'], poi: [] });
    expect(autoTargetFor(['academy'], [])).toMatchObject({ layers: [], poi: ['academy'] });
    expect(autoTargetFor(['station_near'], [])).toMatchObject({ layers: ['stations'], poi: [] });
    expect(autoTargetFor(['express_bus'], [])).toMatchObject({ layers: ['bus_stops'], poi: [] });
  });
  it('대응이 없는 조건(신축·준신축·대단지·GTX·도서관 — 도서관 레이어 없음)은 아무것도 켜지 않는다', () => {
    expect(autoTargetFor(['new_5y', 'semi_new_10y', 'large_complex', 'gtx', 'library', 'near_work', 'childcare'], [])).toMatchObject({ layers: [], poi: [] });
  });
});

const pt = (id: string): AppPoint =>
  ({ complexId: id, assetType: 'apartment', name: id, bjd: '1168010100', lon: 127.03, lat: 37.5, coord: 'gis_building', originId: null, status: 'green', pnu: null }) as AppPoint;

describe('P48 이미 켠 레이어', () => {
  let off: (() => void) | null = null;
  beforeEach(() => {
    localStorage.clear();
    useUiPrefs.getState().reload();
    resetAutoLayers();
    useMapStore.setState({ selected: null, layers: defaultLayers(), poi: {} });
    useAppLayer.setState({ points: [pt('kapt:A')], bjd: '1168010100' });
    off = connectAutoLayers();
  });
  afterEach(() => off?.());
  it('공식 참고가 0개면 아무것도 켜지 않고(조건도 없으면) 안내 글 상태(officialReady 0)', () => {
    setAutoTarget(autoTargetFor([], readyIds(applyRefLayerSwitch(manifest()))));
    const before = snapOf(useMapStore.getState());
    useMapStore.getState().select({ kind: 'cx', id: 'kapt:A' });
    expect(snapOf(useMapStore.getState())).toEqual(before);
    expect(useAutoLayerState.getState()).toMatchObject({ active: true, officialReady: 0, autoLayers: [] });
  });
  it('이미 켜 둔 학교·지하철역(기본 켜짐)은 그대로 — 자동 목록에 없어 해제해도 꺼지지 않는다', () => {
    setAutoTarget(autoTargetFor(['elementary', 'station_near'], []));
    useMapStore.getState().select({ kind: 'cx', id: 'kapt:A' });
    expect(autoLayerSession.autoLayers).toEqual([]);
    useMapStore.getState().clearSelection();
    expect(useMapStore.getState().layers.schools.visible).toBe(true);
    expect(useMapStore.getState().layers.stations.visible).toBe(true);
  });
});

describe('P48 문구', () => {
  it('스위치·설명·표시·안내 문구, 금지어 없음', () => {
    expect(AUTO_LAYERS_COPY.switch).toBe('단지를 고르면 관련 레이어 켜기');
    expect(AUTO_LAYERS_COPY.help).toBe('공식 참고 중 지금 볼 수 있는 레이어와, 내 조건에 있는 생활 인프라를 켜요.');
    expect(AUTO_LAYERS_COPY.noOfficial).toBe('지금 켤 수 있는 공식 참고 레이어가 없어요');
    expect(AUTO_LAYERS_COPY.autoMark).toBe('단지 선택으로 켬');
    for (const t of Object.values(AUTO_LAYERS_COPY)) expect(forbiddenIn(t)).toEqual([]);
  });
  it('스위치 기본값은 켬(uiPrefs autoLayers), 깨진 값이면 기본값', () => {
    localStorage.setItem('propedia-ui', JSON.stringify({ autoLayers: 'yes' }));
    useUiPrefs.getState().reload();
    expect(useUiPrefs.getState().autoLayers).toBe(true);
    useUiPrefs.getState().setAutoLayers(false);
    expect(JSON.parse(localStorage.getItem('propedia-ui')!).autoLayers).toBe(false);
  });
});
