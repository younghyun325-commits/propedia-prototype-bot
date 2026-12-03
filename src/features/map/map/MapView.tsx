/**
 * 지도 셸 (docs/map/PLAN.md P12): 브이월드 WMTS 배경 4종 + 강남구 스포트라이트 + 법정동 경계·이름.
 * P13: Propedia 검증 레이어 4종(사업 구역·영향권·규제 구역·포함 판정 필지, public/data/layers).
 * P14: 좌측 패널과 연결 — 켜기·끄기는 setLayoutProperty('visibility'), 투명도·겹침 보기는 setPaintProperty(식),
 *      선택·검색 강조는 setFilter (스타일을 다시 만들지 않음). 호버 툴팁, 클릭 선택(겹치면 선택 목록), 라벨 겹침 피하기.
 * P17: 아파트 단지(실거래 신고 단지) — 레이어를 켜거나 단지를 고를 때만 불러온다. 클릭 우선순위는 사업 필지 다음.
 * P18: 생활 인프라(학교·역·버스정류장·편의시설) — 흰 원형 칩 + 아이콘(infra/icons.ts), 클러스터 개수·이름은 HTML 마커.
 *      아이콘은 히트 반경(12px, 정류장 8px) 안을 눌렀을 때만 고른다. 노선 선택 모드·반경 보기(infra/).
 *
 * MapLibre v6은 ESM 전용이고, worker를 import.meta.url 옆의 maplibre-gl-worker.mjs에서 찾는다
 * (node_modules/maplibre-gl/build/readme.md). Vite는 라이브러리를 묶어 그 옆 파일이 없으므로
 * worker 파일을 ?url로 내보내고 setWorkerUrl()로 지정한다. react-map-gl에는 namespace import를 mapLib로 넘긴다.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Map, Marker, type MapRef, type MapLayerMouseEvent } from 'react-map-gl/maplibre'
import type { LayerSpecification, MapGeoJSONFeature, StyleSpecification } from 'maplibre-gl'
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Point, Polygon } from 'geojson'
import { MapPin } from 'lucide-react'
import { getJson, useMapConfig, useMapProjects, useNotices } from '../api/map'
import { focusBlurSetting, MAP_FLAGS, type BlurPx } from '../flags'
import { FEATURES } from '../../../config/features'
import { appPointFor, selectionFor, useAppLayer, type AppPoint } from '../state/appLayer'
import { useDashMode } from '../../../lib/dashMode'
import { useDongCounts } from '../../../lib/dongCountsStore'
import { badgeModeOn, dongBadgeView, placeDongBadges } from './dongBadges'
import { DongBadge } from './DongBadge'
import { DASH } from '../../../config/dash'
import type { FitStatus } from '../../../engine/fit'
import type { AgeClass } from '../../../engine/age'

const NO_POINTS: AppPoint[] = []
import {
  FOCUS, buildFocusMask, findDong, focusPoints, maxBoundsFor, polygonsOf, tagBjd, type Area as FocusArea,
} from './focus'
import { UI } from '../copy/ui'
import { useMapStore, type ParcelLookup } from '../state/useMapStore'
import { featureId, isParcelLookup, parseSelected, PANEL_LAYER_IDS, type LayerStates, type Selected } from '../state/url'
import { lookupParcelAt, lookupParcelByPnu } from '../state/parcelLookup'
import { decideClick } from './pick'
import { useApartmentLayer, type ApartmentFC, type ApartmentProps } from '../market/apartments'
import {
  REF_GEO_IDS, REF_GEOJSON, REF_LABEL_MIN_ZOOM, refAttributions, refGeoLayers, refWmsLayer, type RefGeoId,
} from './reference'
import { GlassPanel } from '../ui/GlassPanel'
import { ATTRIBUTION, BASEMAPS, TILE_MAX_ZOOM, TILE_MIN_ZOOM } from './basemaps'
import { basemapTileSources, createBasemapTracker, isBasemapSource, type BasemapNoticeKind } from './basemapStatus'
import { Callout } from './Callout'
import { bboxOf, initialFitTarget, labelPoint, outsideMask, padBounds, type Bounds } from './geo'
import { MapControls } from './MapControls'
import { scopeArea, type ScopeArea } from './scope'
import { regulationIdForDoc } from '../../../config/regulationLinks'
import { motionMs } from '../ui/motion'
import { estimateLabelWidth, placeLabels, REGULATION_LABEL_MIN_ZOOM, type Box, type Placement } from './labels'
import {
  APARTMENT_LABEL_MIN_ZOOM, APARTMENT_SOURCE, apartmentLayers, permitHighlightLayers,
  DATE_FILTER_LAYERS, DEFAULT_COLORS, HATCH_ID, LAYER_FILES, PANEL_LAYERS, PROPEDIA_SOURCES, combineFilter, dot, hatchImage,
  hiddenProjectFilter, idFilter, labelText, paintPlan, propediaLayers, regulationLabel,
  readHighlightColors, readLayerColors, type HighlightColors, type LayerColors, type LayerKind, type PropediaFC,
  type PropediaProps,
} from './layers'
import { pointOffset, type Insets } from './insets'
import { focusComplex } from '../state/focusComplex'
import { consumeSkipFit, enterDong, switchDongTo } from '../state/mapScope'
import { CARD_KINDS, DONG_FOLLOW, followTarget, showDongNotice, showMapNotice } from '../state/dongFollow'
import { geoContains } from '../parcel/compose'
import { DongSwitchNotice } from '../ui/DongSwitchNotice'
import { useInfra } from '../infra/useInfra'
import { addChips, CHIP_IDS, chipImages } from '../infra/icons'
import {
  BUS_NAME_MIN_ZOOM, CLUSTER_LAYERS, CLUSTER_MAX_ZOOM, ICON_LAYERS, INFRA_SELECTED, INFRA_SOURCES, NAME_MIN_ZOOM, RADIUS_SOURCE,
  ROUTE_DIM, STATION_NAME_MIN_ZOOM, infraLayers, radiusLayers, routeFilter, type InfraData,
} from '../infra/layers'
import { circlePolygon } from '../infra/radius'
import { iconHit, type IconAt } from '../infra/pick'
import type { InfraProps } from '../infra/data'
import { zoomEaseTarget } from './zoomTo'
import { RouteChip } from '../infra/RouteChip'
import { ROUTE_ARROW_IMAGE, ROUTE_LINE_SOURCE, ROUTE_TURN_SOURCE, arrowImage, routeGeometry, routeLineLayers } from '../infra/routeLine'
import { RadiusPanel } from '../infra/RadiusPanel'
import {
  AGE_BADGE_MIN_ZOOM, APP_CX_CIRCLE_LAYERS, APP_CX_CLUSTER_LAYER, APP_CX_EXTRA_HIT_LAYER, APP_CX_EXTRA_SOURCE, APP_CX_HIT_LAYER, APP_CX_PILL_LAYER, APP_CX_SOURCE,
  appCxExtraLayers, appCxExtraSource, appCxFeatures, appCxLayers, appCxSource, pinClusterText, splitFarPins,
} from './fitPins'
import { FAR_BELOW_ZOOM, glassVariant, pillFilter, pillIconExpr } from './fitPills'
import { addPillImage, onReducedTransparencyChange, reducedTransparency } from './pillImage'
import { useUiPrefs } from '../../../store/uiPrefs'
import { useAgeStore } from '../../../lib/ageStore'
import { ageBadgeText, ageStyle, ageLabel } from '../../../lib/ageView'
import { fitStyle } from '../../../lib/fitView'
import { selectBlueOn, useFitStore } from '../../../lib/fitStore'
import { FitLegend } from '../panel/FitLegend'
import { MapMarksLegend } from '../panel/MapMarksLegend'
import { BROKER_DOT_STYLE, BUILDING_LIGHT, ZONE_STYLE } from '../../../config/mapStyles'
import { interestPinFilter, starsOnShownPins } from './interestPins'
import type { BuildingFeatureProps, BuildingsManifest } from '../../../data/buildingFiles'
import { BLD_HIT_LAYERS, MAX_PITCH_3D, NO_BUILDINGS_IN_DONG, VIEW_3D_CAMERA, VIEW_DONGS, ZOOM_IN_FOR_BUILDINGS } from '../three/ids'
import { camera3d, can3d, detectWebGL2 } from '../three/viewState'
import { loadManifest, viewportDongs } from '../three/loader'
import { readyMarkers, READY_ATTR } from '../three/ready'
import { buildingClickAction } from '../three/popup'
import type { PopupState } from '../three/Buildings3D'
import { loadFutureProjects } from '../future/loader'
import { MASSING_LAYERS, demolishIds, drawableProjects, massingHiddenIds, massingPopupText, projectLabels, tallestBuilding } from '../future/model'
import type { MassingBuildingProps } from '../../../data/massing'
import { selectFutureProject } from '../future/select'
import { FUTURE_LAYERS } from '../future/ids'
import { FutureNotice } from '../future/Notice'
// P50 2D 단지 영역(무늬 채우기 + 굵은 선 + 작은 기호 배지)
import FitAreaLayer from '../areas/FitAreaLayer'
import { useFitAreas } from '../areas/useFitAreas'
import { AREA_HIT_LAYERS, areaBadgeLabel } from '../areas/model'
import { FIT_AREA } from '../../../config/mapStyles'
import { areaSourceLine } from '../../../lib/areaSource'
// P51 공식 참고 WMS 3종
import { WMS_BOUNDS_LONLAT, WMS_IDS, isWmsId, wmsMinZoom, wmsReady, wmsTileUrl, type WmsId } from './wmsLayers'
import { ensureWmsProbe, useWmsProbe } from './wmsProbe'
import { useWmsStatus } from '../state/wmsStatus'

/** P33 코드로 만드는 구역 빗금(지금은 의제처리구역 하나) */
const ZONE_HATCHES = Object.values(ZONE_STYLE).flatMap((z) => (z.hatch ? [z.hatch] : []))

/** P35 F-3 3D 건물 코드(레이어·불러오기·팝업·범례 줄)는 3D를 처음 켤 때만 받는다 */
const Buildings3D = lazy(() => import('../three/Buildings3D'))
const BuildingPopup = lazy(() => import('../three/Buildings3D').then((m) => ({ default: m.BuildingPopup })))
const Legend3DRow = lazy(() => import('../three/Buildings3D').then((m) => ({ default: m.Legend3DRow })))
// P37 미래 건물(그릴 미래 사업이 있을 때만 묶음을 받는다)
const FutureLayer = lazy(() => import('../future/FutureLayer'))
const FutureLabels = lazy(() => import('../future/FutureLayer').then((m) => ({ default: m.FutureLabels })))
const FutureLegendRows = lazy(() => import('../future/FutureLayer').then((m) => ({ default: m.FutureLegendRows })))
const NO_IDS: readonly string[] = []
import {
  POI_KEYS, clusterCount, clusterFilter, clusterProperties, clusterRadiusExpr, iconFilter, poiClusterLayer, poiIconLayer,
  poiSelectedLayer, poiShown, poiSourceId, type PoiSel,
} from '../infra/poiSelect'

maplibregl.setWorkerUrl(workerUrl)

type Area = FeatureCollection<Polygon | MultiPolygon, { name: string; bjd_code?: string; sgg_code: string }>

const MIN_ZOOM = 11
const MAX_ZOOM = 19
const PAD_M = 2000 // 이동 범위: 강남구 경계 + 약 2km (지도 중심 기준)
const INK = '#1f2328' // --color-ink (MapLibre 페인트는 CSS 변수를 못 읽는다)
const BG = '#e2e3e1' // 타일이 오기 전 바탕 (회색 배경 평균값과 비슷하게)
const LABEL_H = 18
const LABEL_LIFT = 14 // .map-area-label translateY(-14px)

type Propedia = Partial<Record<LayerKind, PropediaFC>>
const KINDS = Object.keys(LAYER_FILES) as LayerKind[]
// 클릭 대상은 Propedia 도형만 (참고 레이어는 클릭 대상 아님). 우선순위는 map/pick.ts
const HIT_LAYERS = ['propedia-project-fill', 'propedia-regulation-fill', 'propedia-parcel-hit', 'apartments-fill', APP_CX_HIT_LAYER, APP_CX_EXTRA_HIT_LAYER] as const
const HOVER_ORDER: Record<string, number> = { cx: 0, parcel: 0, apartment: 1, regulation: 2, project: 3 } // 호버: 가장 작은 도형
/** 선택 강조 레이어 → 선택 종류 (apartments-selected → apt) */
const SELECTED_LAYERS: Record<string, string> = {
  'propedia-project-selected': 'project', 'propedia-regulation-selected': 'regulation',
  'propedia-parcel-selected': 'parcel', 'apartments-selected': 'apt',
  // P13 이 앱 단지 점: 원본 단지(apt)·이 앱만(cx) 어느 쪽이든 도형 id로 강조
  'app-cx-selected': '*',
  'app-cx-halo': '*',
  'app-cx-x-selected': '*',
  'app-cx-x-halo': '*',
  ...INFRA_SELECTED,
}
const CLICK_SOURCE = 'click-parcel'
/** P20: 지도 도형이 없는 규제를 고를 때 법정동·구 경계 점선 강조 (map/scope.ts) */
const SCOPE_SOURCE = 'scope-highlight'
/** P13 동 강조 덮개·이 앱 단지 */
const FOCUS_SOURCE = 'focus-mask'
const FOCUS_DONG_SOURCE = 'focus-dong'
/** P17 B-5 초등학교 통학구역(참고) 외곽선 */
const APP_ZONE_SOURCE = 'app-zones'
const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] }

type RefData = Partial<Record<RefGeoId, FeatureCollection<Polygon | MultiPolygon, Record<string, unknown>>>>

/** 스타일에 넣을 때와 지도에 바로 걸 때 같은 값을 쓰는 상태 묶음 */
type Snapshot = {
  layers: LayerStates; overlap: boolean; selected: Selected; searchPnu: string | null; routeArs?: string[]; poi?: PoiSel
  /** P19 '그날 기준': 숨긴 사업 번호, 효력 중이 아닌 규제 도형 id */
  hidden?: number[]; regDim?: string[]
}

/** 사업·영향권·필지 레이어의 고정 필터 (버퍼·판정). 날짜 필터는 이 위에 더한다 (P19) */
const BASE_FILTERS: Record<string, unknown[] | undefined> = Object.fromEntries(
  propediaLayers(DEFAULT_COLORS).map((l) => [l.id, (l as { filter?: unknown[] }).filter]),
)

/** 클릭 필지 강조 도형: 결과가 있고 지금 선택이 그 필지일 때만 */
function clickParcelData(parcel: ParcelLookup, selected: Selected): FeatureCollection {
  if (parcel.status !== 'done' || parcel.data.status !== 'ok' || !parcel.data.boundary) return EMPTY_FC
  if (!isParcelLookup(selected) || selected.id !== parcel.data.pnu) return EMPTY_FC
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { pnu: parcel.data.pnu }, geometry: parcel.data.boundary }] }
}

/** 점검 스크립트용 지도 객체 노출: 개발 서버 또는 ?debug=1일 때만 */
function exposeMap(): boolean {
  if (import.meta.env.DEV) return true
  try {
    return new URLSearchParams(window.location.search).get('debug') === '1'
  } catch {
    return false
  }
}

/** P13: 지도 파일 읽기는 api/map.ts getJson 한 곳(같은 출처 /data/map/) */
const loadJson = <T = Area>(path: string): Promise<T> => getJson<T>(path)

/** 레이어 id → 패널 레이어 (보임 여부) */
const LAYER_OWNER: Record<string, (typeof PANEL_LAYER_IDS)[number]> = Object.fromEntries(
  PANEL_LAYER_IDS.flatMap((p) => PANEL_LAYERS[p].layers.map((l) => [l, p])),
)

function selectedFilterFor(layerId: string, sel: Selected): unknown[] {
  const kind = SELECTED_LAYERS[layerId]
  if (kind === '*') return idFilter('id', sel ? featureId(sel) : null)
  return idFilter('id', sel && sel.kind === kind ? featureId(sel) : null)
}

/** 패널 상태를 레이어 정의에 넣는다 (배경 전환으로 스타일을 새로 만들 때도 상태 유지) */
function withState(specs: LayerSpecification[], snap: Snapshot): LayerSpecification[] {
  const paints: Record<string, Record<string, unknown>> = {}
  for (const id of PANEL_LAYER_IDS)
    for (const [layer, prop, v] of paintPlan(id, snap.layers[id].opacity, snap.overlap, snap.regDim)) (paints[layer] ??= {})[prop] = v
  return specs.map((l) => {
    const owner = LAYER_OWNER[l.id]
    const out = { ...l } as LayerSpecification & { layout?: Record<string, unknown>; paint?: Record<string, unknown>; filter?: unknown }
    if (owner) {
      // 편의시설은 분류마다 켜짐이 다르다 (P19-1)
      const pk = owner === 'pois' ? l.id.split('-')[1] : null
      const on = snap.layers[owner].visible && (!pk || !!snap.poi?.[pk])
      out.layout = { ...(out.layout ?? {}), visibility: on ? 'visible' : 'none' }
    }
    if (paints[l.id]) out.paint = { ...(out.paint ?? {}), ...paints[l.id] }
    if (l.id.endsWith('-selected')) out.filter = selectedFilterFor(l.id, snap.selected)
    if (l.id === 'propedia-parcel-search') out.filter = idFilter('pnu', snap.searchPnu)
    if (l.id === 'bus-route') out.filter = routeFilter(snap.routeArs ?? [])
    const dp = DATE_FILTER_LAYERS[l.id]
    if (dp) {
      // 필터가 없는 레이어(사업 면·선)에 filter: undefined를 넣으면 setStyle 검사에서 오류 — 있을 때만 넣는다
      const f = combineFilter(out.filter as unknown[] | undefined, hiddenProjectFilter(dp, snap.hidden ?? []))
      if (f) out.filter = f
      else delete out.filter
    }
    return out as LayerSpecification
  })
}

function buildStyle(
  basemap: keyof typeof BASEMAPS,
  /** 배경지도 키 (실행 중 /api/v1/map/config에서 받음, P20). 없으면 배경 없이 경계만 */
  key: string,
  gu: Area | null,
  dongs: Area | null,
  propedia: Propedia,
  colors: LayerColors,
  hl: HighlightColors,
  snap: Snapshot,
  ref: RefData = {},
  clickData: FeatureCollection = EMPTY_FC,
  apartments: ApartmentFC | null = null,
  infra: InfraData = { schools: null, stations: null, bus: null, pois: {} },
  radiusData: FeatureCollection = EMPTY_FC,
  scopeData: FeatureCollection = EMPTY_FC,
  focus: { mask: Feature | null; dong: Feature | null } = { mask: null, dong: null },
  appCx: FeatureCollection = EMPTY_FC, appZones: FeatureCollection = EMPTY_FC,
  /** P30 E-5 토지거래허가 규제 화면을 연 동안 아파트 단지 옅게 강조 */
  permit = false,
  /** P33 F 고른 버스 노선 선·회차 지점(없으면 빈 자료) */
  route: { lines: FeatureCollection; turn: FeatureCollection } = { lines: EMPTY_FC, turn: EMPTY_FC },
  /** P51 WMS 3종 그림 주소(준비됐을 때만) */
  wms: Partial<Record<WmsId, string>> = {},
  /** P52 D168 묶지 않는 핀(고른 단지·스위치로 켠 빨강·회색, 멀리 보기에서만) */
  appCxExtra: FeatureCollection = EMPTY_FC,
  /** P52 D166 유리 상자 층(그림 이름 식·필터·보임) */
  pill?: { iconExpr: unknown[]; filter: unknown[]; visible: boolean },
): StyleSpecification {
  const sources: StyleSpecification['sources'] = {}
  const layers: StyleSpecification['layers'] = [{ id: 'bg', type: 'background', paint: { 'background-color': BG } }]
  // P42f: 키가 비면 브이월드 주소를 만들지 않는다(회색 바탕 + 우리 레이어만, basemapStatus.ts)
  for (const { id, url } of basemapTileSources(key, basemap)) {
    sources[id] = {
      type: 'raster',
      tiles: [url],
      tileSize: 256,
      minzoom: TILE_MIN_ZOOM,
      maxzoom: TILE_MAX_ZOOM,
    }
    const paint = BASEMAPS[basemap].paint
    layers.push(paint ? { id, type: 'raster', source: id, paint } : { id, type: 'raster', source: id })
  }
  // P51 D152 공식 참고 WMS 그림: 배경 지도 바로 위(덮개·사업·규제·P50 단지 영역 아래). 레이어를 켰을 때만 MapLibre가 그림을 요청한다(기본 끔)
  for (const id of WMS_IDS) {
    const url = wms[id]
    if (!url) continue
    // P51R D156 bounds: 강남구 상자(+2km) 밖 타일은 요청하지 않는다(서버도 같은 상자로 거절)
    sources[id] = { type: 'raster', tiles: [url], tileSize: 256, minzoom: wmsMinZoom(id), bounds: [...WMS_BOUNDS_LONLAT] }
    layers.push(...withState([refWmsLayer(id)], snap))
  }
  if (gu) {
    sources.gu = { type: 'geojson', data: gu }
    // P13: 동을 고르면 강남구 바깥 덮개 대신 동 덮개(아래 focus-mask)
    if (!focus.mask) {
      sources.mask = { type: 'geojson', data: outsideMask(gu) }
      layers.push({ id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.55 } })
    }
  }
  // 공식 참고 WMS (P15, API 프록시): 보이는 레이어가 있을 때만 MapLibre가 타일을 요청한다. 줌 조건은 소스·레이어 minzoom
  // bounds = 강남구 경계 bbox: 서버 허용 범위(경계 + 2km, P16 0단계) 밖 타일을 아예 요청하지 않는다
  // P13: 공식 참고 WMS(서버 프록시 필요)는 P14에서. 소스를 넣지 않아 타일을 요청하지 않는다
  if (dongs) {
    sources.bjd = { type: 'geojson', data: dongs }
    // 커서 위치의 법정동을 찾기 위한 투명 면
    layers.push({ id: 'bjd-fill', type: 'fill', source: 'bjd', paint: { 'fill-color': INK, 'fill-opacity': 0 } })
    layers.push({
      id: 'bjd-line',
      type: 'line',
      source: 'bjd',
      paint: { 'line-color': INK, 'line-width': 0.75, 'line-opacity': 0.45 },
    })
  }
  // 공식 참고 GeoJSON (P15, 처음 켤 때 불러온 것만): Propedia 레이어 아래
  for (const id of REF_GEO_IDS) {
    if (!ref[id]) continue
    sources[id] = { type: 'geojson', data: ref[id]! }
    layers.push(...withState(refGeoLayers(id), snap))
  }
  // 아파트 단지 (P17, 불러온 것만): 참고 레이어 위, Propedia 레이어 아래
  if (apartments) {
    sources[APARTMENT_SOURCE] = { type: 'geojson', data: apartments, promoteId: 'id' }
    layers.push(...withState(apartmentLayers(colors, hl), snap))
    if (permit) layers.push(...permitHighlightLayers(colors))
  }
  // Propedia 검증 레이어 (스포트라이트 마스크·법정동 경계 위, 구 경계선 아래). 라벨은 HTML 마커
  const loadedKinds = KINDS.filter((k) => propedia[k])
  // 도형 id(feature.id)를 문자열 속성 id로 쓰도록 promoteId
  for (const k of loadedKinds) sources[PROPEDIA_SOURCES[k]] = { type: 'geojson', data: propedia[k]!, promoteId: 'id' }
  const specs = propediaLayers(colors, hl).filter(
    (l) => 'source' in l && loadedKinds.some((k) => PROPEDIA_SOURCES[k] === l.source),
  )
  layers.push(...withState(specs, snap))
  if (gu) {
    layers.push({ id: 'gu-line', type: 'line', source: 'gu', paint: { 'line-color': INK, 'line-width': 1.5 } })
  }
  // P13 동 강조 덮개(다른 동 흐리게) + 고른 동 경계선(브랜드 색 2.5px)
  if (focus.mask && focus.dong) {
    sources[FOCUS_SOURCE] = { type: 'geojson', data: focus.mask }
    sources[FOCUS_DONG_SOURCE] = { type: 'geojson', data: focus.dong }
    layers.push({ id: 'focus-mask', type: 'fill', source: FOCUS_SOURCE, paint: { 'fill-color': '#ffffff', 'fill-opacity': FOCUS.maskOpacity } })
    layers.push({ id: 'focus-dong-line', type: 'line', source: FOCUS_DONG_SOURCE, paint: { 'line-color': hl.selected, 'line-width': FOCUS.lineWidth } })
  }
  // P17 B-5 통학구역(참고): 레이어를 켜면 구역 전체(all) 옅은 선, 고른 단지 구역(selected)은 조금 더 진한 점선. 단지·학교 사이 선은 그리지 않는다
  sources[APP_ZONE_SOURCE] = { type: 'geojson', data: appZones }
  layers.push({ id: 'app-zone-line', type: 'line', source: APP_ZONE_SOURCE, paint: {
    'line-color': '#2f7d6d',
    'line-width': ['match', ['get', 'role'], 'selected', 2, 1],
    'line-opacity': ['match', ['get', 'role'], 'selected', 0.75, 0.4],
    'line-dasharray': [3, 2],
  } })
  // P32 이 앱 단지: 신호등 핀(조건 비교 색) + 줌을 낮추면 색별 개수 묶음(fitPins.ts)
  sources[APP_CX_SOURCE] = appCxSource(appCx)
  layers.push(...appCxLayers(hl.selected, selectedFilterFor('app-cx-selected', snap.selected), pill))
  // P52 D168 멀리 보기에서도 늘 보이는 핀(묶지 않음): 묶음 핀 위
  sources[APP_CX_EXTRA_SOURCE] = appCxExtraSource(appCxExtra)
  layers.push(...appCxExtraLayers(hl.selected, selectedFilterFor('app-cx-x-selected', snap.selected)))
  // 도형 없는 규제의 적용 범위 (P20): 선택 강조 색 점선
  sources[SCOPE_SOURCE] = { type: 'geojson', data: scopeData }
  layers.push({ id: 'scope-highlight-line', type: 'line', source: SCOPE_SOURCE,
    paint: { 'line-color': hl.selected, 'line-width': 3, 'line-dasharray': [2, 1.5] } })
  // 반경 보기 원 (P18) + 생활 인프라 칩 (불러온 것만): 면·선 위
  sources[RADIUS_SOURCE] = { type: 'geojson', data: radiusData }
  layers.push(...radiusLayers())
  const IS = INFRA_SOURCES
  const clustered = { cluster: true, clusterMaxZoom: CLUSTER_MAX_ZOOM, clusterRadius: 44 }
  // 편의시설 (P19-1): 분류마다 소스 하나, 하위 분류별 건수를 클러스터 속성으로 (하위 분류 필터 후 숫자)
  for (const k of POI_KEYS) {
    const fc = infra.pois[k]
    if (!fc) continue
    const cp = clusterProperties(k)
    sources[poiSourceId(k)] = { type: 'geojson', data: fc, promoteId: 'id', ...clustered, ...(cp ? { clusterProperties: cp } : {}) }
  }
  if (infra.schools) sources[IS.schools] = { type: 'geojson', data: infra.schools, promoteId: 'id', ...clustered }
  if (infra.bus) sources[IS.bus_stops] = { type: 'geojson', data: infra.bus, promoteId: 'id' }
  if (infra.stations) sources[IS.stations] = { type: 'geojson', data: infra.stations, promoteId: 'id' }
  // P33 F 버스 노선 선(정류장 칩 아래): 고른 노선이 없으면 빈 자료
  sources[ROUTE_LINE_SOURCE] = { type: 'geojson', data: route.lines }
  sources[ROUTE_TURN_SOURCE] = { type: 'geojson', data: route.turn }
  layers.push(...routeLineLayers())
  layers.push(...withState(infraLayers(infra, hl.selected, snap.poi ?? {}), snap))
  // 빈 곳 클릭으로 조회한 필지 강조 (브랜드 색 외곽선, P15)
  sources[CLICK_SOURCE] = { type: 'geojson', data: clickData }
  layers.push({ id: 'click-parcel-line', type: 'line', source: CLICK_SOURCE,
    paint: { 'line-color': hl.selected, 'line-width': 3.5, 'line-blur': 0.5 } })
  // P35 D-4 3D 건물 조명(늘 넣어 스타일을 다시 만들어도 같게, 2D에서는 영향 없음)
  return { version: 8, sources, layers, light: { ...BUILDING_LIGHT, position: [...BUILDING_LIGHT.position] } as StyleSpecification['light'] }
}

type Hover = { x: number; y: number; text: string; id: string }
type Pick = { x: number; y: number; items: { id: string; kind: string; name: string }[] }

type HitProps = { id: string; kind: string; name: string; verified?: number } & Partial<Omit<PropediaProps, 'id' | 'kind' | 'name'>> & Partial<Omit<ApartmentProps, 'id' | 'kind' | 'name'>>
type Cluster = { key: string; source: string; clusterId: number; lon: number; lat: number; n: number; fitText?: string }
const INFRA_LABEL_LIMIT = 400
function propsOf(f: MapGeoJSONFeature): HitProps {
  return f.properties as unknown as HitProps
}

/**
 * P13 D-3 진짜 흐림(기본 꺼짐, P14 A-2: /dev/map 스위치·세기 px): 지도 위 backdrop-filter blur 층에 고른 동 모양만 SVG clip-path로 구멍을 낸다.
 * 구멍은 move·resize 때 화면 좌표로 다시 계산한다(evenodd: 화면 사각형 + 동 고리).
 */
function FocusBlur({ getMap, loaded, dong, px }: { getMap: () => maplibregl.Map | undefined; loaded: boolean; dong: Feature<FocusArea>; px: BlurPx }) {
  const pathRef = useRef<SVGPathElement>(null)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const draw = () => {
      const c = map.getCanvas()
      let d = `M0 0H${c.clientWidth}V${c.clientHeight}H0Z`
      for (const poly of polygonsOf(dong.geometry))
        for (const ring of poly)
          d += ring.map((p, i) => {
            const q = map.project([p[0]!, p[1]!])
            return `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`
          }).join('') + 'Z'
      pathRef.current?.setAttribute('d', d)
    }
    draw()
    map.on('move', draw)
    map.on('resize', draw)
    return () => {
      map.off('move', draw)
      map.off('resize', draw)
    }
  }, [getMap, loaded, dong])
  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <clipPath id="map-focus-clip" clipPathUnits="userSpaceOnUse">
            <path ref={pathRef} clipRule="evenodd" />
          </clipPath>
        </defs>
      </svg>
      <div className="map-focus-blur" style={{ clipPath: 'url(#map-focus-clip)', backdropFilter: `blur(${px}px)`, WebkitBackdropFilter: `blur(${px}px)` }} data-testid="focus-blur" data-px={px} aria-hidden="true" />
    </>
  )
}

export default function MapView({ insets }: { insets: Insets }) {
  const mapRef = useRef<MapRef>(null)
  const basemap = useMapStore((s) => s.basemap)
  // P35 2D/3D: 실제로 3D를 그리는 조건 = 3D를 골랐고 + 자료(목록·고른 동 파일)와 WebGL2가 있음
  const view = useMapStore((s) => s.view)
  const buildingsAv = useMapStore((s) => s.buildings)
  const webgl2 = useMapStore((s) => s.webgl2)
  const [manifest, setManifest] = useState<BuildingsManifest | null>(null)
  const [bldPopup, setBldPopup] = useState<PopupState | null>(null)
  const layerStates = useMapStore((s) => s.layers)
  const overlap = useMapStore((s) => s.overlap)
  const selected = useMapStore((s) => s.selected)
  const searchHit = useMapStore((s) => s.searchHit)
  const viewRequest = useMapStore((s) => s.viewRequest)
  const mapMoving = useMapStore((s) => s.mapMoving)
  const setMapMoving = useMapStore((s) => s.setMapMoving)
  const projectsQ = useMapProjects().data
  // 배경지도 키는 빌드에 넣지 않고 실행 중에 받는다 (P20: 커밋된 public/map에 키가 남지 않게)
  const mapConfigQ = useMapConfig()
  const mapConfig = mapConfigQ.data
  const basemapKey = (mapConfig?.basemap.key ?? '').trim()
  const projects = projectsQ?.projects
  // P19 '그날 기준': 숨긴 사업(첫 근거 문서 발행 전)과 효력 중이 아닌 규제 — 식(setFilter·setPaintProperty)으로만 바꾼다
  const hiddenKey = (projectsQ?.hidden ?? []).map((h) => h.id).join(',')
  const hidden = useMemo(() => (hiddenKey ? hiddenKey.split(',').map(Number) : []), [hiddenKey])
  const regulations = useNotices().data?.regulations
  const regStatus = useMemo(() => new globalThis.Map((regulations ?? []).map((r) => [r.feature_id, r])), [regulations])
  const regDimKey = (regulations ?? []).filter((r) => r.status === 'not_started' || r.status === 'ended').map((r) => r.feature_id).join(',')
  const regDim = useMemo(() => (regDimKey ? regDimKey.split(',') : []), [regDimKey])
  const dateRef = useRef({ hidden, regDim })
  dateRef.current = { hidden, regDim }
  const [gu, setGu] = useState<Area | null>(null)
  const [dongs, setDongs] = useState<Area | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [propedia, setPropedia] = useState<Propedia>({})
  const [propediaDone, setPropediaDone] = useState(false)
  const colors = useMemo(() => readLayerColors(), [])
  const hl = useMemo(() => readHighlightColors(), [])
  const [cursor, setCursor] = useState<{ lat: number; lon: number; dong: string | null } | null>(null)
  const [hover, setHover] = useState<Hover | null>(null)
  const [pick, setPick] = useState<Pick | null>(null)
  const [placements, setPlacements] = useState<Record<string, Placement>>({})
  const initialCamera = useRef(useMapStore.getState().camera)
  const parcel = useMapStore((s) => s.parcel)
  // P14 A-2: 들어올 때 한 번 읽는다(운영 빌드는 늘 꺼짐)
  const [blur] = useState(() => focusBlurSetting())
  const [refData, setRefData] = useState<RefData>({})
  const refLoading = useRef(new Set<RefGeoId>())
  // 아파트 단지: 레이어를 켜거나 단지를 골랐을 때만 불러온다 (검색 창과 같은 캐시)
  // P18 반경 보기도 단지 수를 세므로 불러온다
  const radiusOn = useMapStore((s) => s.radius !== null)
  // P30 E-5: 서울 전역 아파트 토지거래허가구역 화면을 열면 이 동 아파트 단지를 옅게 강조(단지 도형이 필요)
  const permitOn = selected?.kind === 'regulation' && regulationIdForDoc(selected.id) === 'land-permit-seoul-apt'
  const aptWanted = layerStates.apartments.visible || selected?.kind === 'apt' || radiusOn || permitOn
  const aptQ = useApartmentLayer(aptWanted)
  const apartmentsAll = aptQ.data ?? null
  // P13 동 강조: 고른 동(S13 화면 → appLayer)
  const bjd = useAppLayer((s) => s.bjd)
  const appPoints = useAppLayer((s) => s.points)
  const appZones = useAppLayer((s) => s.zones)
  // P14 C-2: 즐겨찾기한 단지는 점 위에 작은 별(고른 동 안만)
  const favoriteIds = useAppLayer((s) => s.favoriteIds)
  const favPoints = useMemo(() => {
    const ids = new Set(favoriteIds)
    return appPoints.filter((p) => ids.has(p.complexId) && (!bjd || p.bjd === bjd))
  }, [appPoints, favoriteIds, bjd])
  // P42f: 배경 지도 안내 — 키 없음은 바로, 키가 있는데 타일이 연속 BASEMAP_FAIL_THRESHOLD번 실패하면 한 번(닫으면 이 세션에서 다시 안 뜸)
  const basemapTracker = useRef<ReturnType<typeof createBasemapTracker> | null>(null)
  if (!basemapTracker.current) basemapTracker.current = createBasemapTracker()
  const [basemapNotice, setBasemapNotice] = useState<BasemapNoticeKind | null>(null)
  useEffect(() => {
    if (mapConfigQ.isPending) return
    if (!basemapKey) setBasemapNotice(basemapTracker.current!.noKey())
  }, [mapConfigQ.isPending, basemapKey])
  const dismissBasemapNotice = useCallback(() => {
    basemapTracker.current!.dismiss()
    setBasemapNotice(null)
  }, [setBasemapNotice])
  const active3d = view === '3d' && can3d(buildingsAv, bjd, webgl2 === true)
  const active3dRef = useRef(active3d)
  active3dRef.current = active3d
  /** 한 번이라도 3D를 켰다(2D로 돌아가도 건물 묶음·레이어를 남겨 두고 숨기기만) */
  const shown3d = useRef(false)
  if (active3d) shown3d.current = true
  const selectedComplexId = useMemo(() => appPointFor(appPoints, selected)?.complexId ?? null, [appPoints, selected])
  // P37 보기 시점: 그릴 미래 사업이 있을 때만 계획 보기(점선·라벨, 3D면 덩어리 + 철거 흐리게)
  const futureView = useMapStore((s) => s.futureView)
  const future = useMapStore((s) => s.future)
  const futureDrawn = useMapStore((s) => s.futureDrawn)
  const futureProjects = useMemo(() => (future.status === 'ready' ? drawableProjects(future.file) : []), [future])
  const planOn = futureView === 'plan' && future.status === 'ready'
  // P60 계획 모형이 있는 사업: 구역 안 지금 건물은 흐리게가 아니라 숨기고, 라벨은 가장 높은 동 위에
  const massing = useMapStore((s) => s.massing)
  const massingHidden = useMemo(() => (planOn && active3d ? massingHiddenIds(Object.values(massing)) : NO_IDS), [planOn, active3d, massing])
  const demolish = useMemo(() => {
    if (!(planOn && active3d)) return NO_IDS
    const hide = new Set(massingHidden)
    return demolishIds(futureProjects).filter((id) => !hide.has(id))
  }, [planOn, active3d, futureProjects, massingHidden])
  const futureLabels = useMemo(
    () =>
      planOn
        ? projectLabels(futureProjects).map((l) => {
            const t = massing[l.id] ? tallestBuilding(massing[l.id]!) : null
            return t ? { ...l, at: t.at } : l
          })
        : [],
    [planOn, futureProjects, massing],
  )
  // P35 C-1·F-2: WebGL2와 3D 건물 목록 파일을 한 번 확인한다(없으면 3D 버튼을 숨김, 오류 안내 띠는 띄우지 않음)
  useEffect(() => {
    const st = useMapStore.getState()
    if (st.webgl2 === null) st.setWebgl2(detectWebGL2())
    let alive = true
    void loadManifest().then((m) => {
      if (!alive) return
      setManifest(m)
      useMapStore.getState().setBuildings(m ? { status: 'ready', dongs: Object.keys(m.dongs) } : { status: 'none' })
    })
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    if (aptQ.isError) setLoadError(`${UI.apartment.unavailable} (${aptQ.error.message})`)
  }, [aptQ.isError, aptQ.error])

  // 생활 인프라 (P18)
  const infra = useInfra()
  const route = useMapStore((s) => s.route)
  const radius = useMapStore((s) => s.radius)
  const radiusTool = useMapStore((s) => s.radiusTool)
  useEffect(() => {
    if (infra.error) setLoadError(`${UI.infra.loadError} (${infra.error})`)
  }, [infra.error])
  const routeArs = useMemo(() => (route ? (infra.routes.get(route)?.gangnam_stop_ids ?? []) : []), [route, infra.routes])
  const routeArsRef = useRef(routeArs)
  routeArsRef.current = routeArs
  // P33 F 고른 노선 선(정류장 순서대로 직선, 강남구 밖 구간은 끊음) — 정류장 좌표는 bus_stops.geojson
  const routeGeo = useMemo(() => {
    if (!route || !infra.bus) return { lines: EMPTY_FC, turn: EMPTY_FC }
    const byArs = new globalThis.Map(infra.bus.features.map((f) => [f.properties.ars_no, f.geometry.coordinates]))
    const g = routeGeometry(route, routeArs, (ars) => {
      const c = byArs.get(ars)
      return c ? { lon: c[0]!, lat: c[1]! } : null
    })
    return { lines: g.lines as FeatureCollection, turn: g.turn as FeatureCollection }
  }, [route, routeArs, infra.bus])
  const routeGeoRef = useRef(routeGeo)
  routeGeoRef.current = routeGeo
  const poiSel = useMapStore((s) => s.poi)
  const radiusFC = useMemo(
    () => (radius ? ({ type: 'FeatureCollection', features: [circlePolygon(radius)] } as FeatureCollection) : EMPTY_FC),
    [radius],
  )
  const radiusRef = useRef(radiusFC)
  radiusRef.current = radiusFC
  const infraById = useMemo(() => {
    const m = new globalThis.Map<string, InfraProps>()
    for (const fc of [infra.schools, infra.stations, infra.bus]) for (const f of fc?.features ?? []) m.set(f.properties.id, f.properties)
    for (const f of infra.poiFeatures) m.set(f.properties.id, f.properties)
    return m
  }, [infra.schools, infra.stations, infra.bus, infra.poiFeatures])
  const catLabel = useMemo(() => Object.fromEntries(infra.cats.map((c) => [c.key, c.label])), [infra.cats])
  const chipsRef = useRef<globalThis.Map<string, ImageData> | null>(null)
  const [clusters, setClusters] = useState<Cluster[]>([])

  // 공식 참고 GeoJSON: 행을 처음 켤 때만 불러온다 (켤 때 불러오기). 한 번 받은 것은 다시 받지 않는다
  useEffect(() => {
    if (!FEATURES.refLayers) return // P26 H-06: 꺼 두면 받지 않는다(dist에 파일도 없음)
    for (const id of REF_GEO_IDS) {
      if (!layerStates[id].visible || refData[id] || refLoading.current.has(id)) continue
      refLoading.current.add(id)
      loadJson<NonNullable<RefData[RefGeoId]>>(REF_GEOJSON[id].file)
        .then((fc) => setRefData((d) => ({ ...d, [id]: fc })))
        .catch((e: Error) => {
          refLoading.current.delete(id)
          setLoadError(`${UI.reference.loadError} (${e.message})`)
        })
    }
  }, [layerStates, refData])

  useEffect(() => {
    Promise.all([loadJson('/data/map/base/gangnam.geojson'), loadJson('/data/map/base/bjd.geojson')])
      .then(([g, d]) => {
        setGu(g)
        setDongs(d)
      })
      .catch((e: Error) => setLoadError(`경계 데이터를 불러오지 못했습니다 (${e.message})`))
    // Propedia 레이어: 하나가 없어도 나머지는 그린다
    Promise.allSettled(KINDS.map((k) => loadJson<PropediaFC>(LAYER_FILES[k]))).then((rs) => {
      const got: Propedia = {}
      const failed: string[] = []
      rs.forEach((r, i) => {
        const k = KINDS[i]!
        if (r.status === 'fulfilled') got[k] = r.value
        else failed.push(k)
      })
      setPropedia(got)
      setPropediaDone(true)
      if (failed.length) setLoadError(`Propedia 레이어를 불러오지 못했습니다 (${failed.join(', ')})`)
    })
  }, [])

  // ---- P13 동 강조: 다른 동 도형은 빼고(bjd_code 기준), 점은 동 안·경계 100m 안만(focusPoints)
  const dongF = useMemo(() => (dongs && bjd ? findDong(dongs as never, bjd) : null), [dongs, bjd])
  const focus = useMemo(
    () => ({ mask: dongs && bjd ? buildFocusMask(dongs as never, bjd) : null, dong: dongF as Feature | null }),
    [dongs, bjd, dongF],
  )
  const propediaF: Propedia = useMemo(() => {
    if (!dongs || !bjd) return propedia
    const out: Propedia = {}
    const projBjd = new globalThis.Map<number, string | null>()
    const tagged = (k: LayerKind) => (propedia[k] ? tagBjd(propedia[k] as never, dongs as never) : null)
    const proj = tagged('project') as PropediaFC | null
    for (const f of proj?.features ?? []) projBjd.set(Number(String(f.properties.id).split(':')[1]), (f.properties as { bjd_code?: string | null }).bjd_code ?? null)
    for (const k of KINDS) {
      const fc = k === 'project' ? proj : (tagged(k) as PropediaFC | null)
      if (!fc) continue
      out[k] = { ...fc, features: fc.features.filter((f) => {
        const p = f.properties as PropediaProps & { bjd_code?: string | null }
        // 영향권은 그 사업이 있는 동을 따른다
        const code = k === 'impact' && p.project_id !== undefined ? (projBjd.get(p.project_id) ?? p.bjd_code) : p.bjd_code
        return code === bjd
      }) }
    }
    return out
  }, [propedia, dongs, bjd])
  const apartments: ApartmentFC | null = useMemo(
    () => (apartmentsAll && bjd ? { ...apartmentsAll, features: apartmentsAll.features.filter((f) => (f.properties as { bjd_code?: string }).bjd_code === bjd) } : apartmentsAll),
    [apartmentsAll, bjd],
  )
  const { schools: iSchools, stations: iStations, bus: iBus, poiByCat: iPois } = infra
  const infraF = useMemo(() => {
    const fp = <T extends FeatureCollection<Point, object> | null>(fc: T): T => (fc && dongF ? (focusPoints(fc, dongF as Feature<FocusArea>) as unknown as T) : fc)
    return {
      schools: fp(iSchools), stations: fp(iStations), bus: fp(iBus),
      pois: Object.fromEntries(Object.entries(iPois).map(([k, v]) => [k, fp(v as never)])) as typeof iPois,
    }
  }, [iSchools, iStations, iBus, iPois, dongF])
  // P32 C-3·C-4: 범례 필터(고른 상태만) — 조건·필터가 바뀌면 스타일을 다시 만들지 않고 소스 데이터만 바꾼다(setData)
  const fitFilter = useAppLayer((s) => s.fitFilter)
  // P34 E-2 색 기준(조건 비교 | 건물 나이): 바뀌면 소스 데이터만 바꾼다(다시 계산하지 않음)
  const colorMode = useUiPrefs((s) => s.mapColorMode)
  const ageFilter = useAppLayer((s) => s.ageFilter)
  const ageThresholds = useAgeStore((s) => s.ages?.thresholds ?? null)
  const pinModeRef = useRef({ mode: colorMode, th: ageThresholds })
  pinModeRef.current = { mode: colorMode, th: ageThresholds }
  // P63-1 결정 G: 연차 배지는 기본으로 그리지 않는다 — 고른 단지(핀·건물·검색·동별 탭 어느 길이든 같은 선택)의 배지만,
  // 범례 스위치 "준공 연차 모두 보기"(uiPrefs ageBadgesAll)를 켜면 P34처럼 모든 단지(줌 16 이상)
  const ageBadgesAll = useUiPrefs((s) => s.ageBadgesAll)
  const selectedAppId = selected ? featureId(selected) : null
  const ageBadgeShown = useCallback((id: string) => ageBadgesAll || id === selectedAppId, [ageBadgesAll, selectedAppId])
  const ageBadgesRef = useRef<{ id: string; text: string; at: [number, number] }[]>([])
  ageBadgesRef.current = appPoints.flatMap((p) => {
    const text = ageBadgeText(p.age ?? 'unknown', ageThresholds)
    const s = selectionFor(p)
    const id = `${s.kind}:${s.id}`
    return text && ageBadgeShown(id) ? [{ id, text, at: [p.lon, p.lat] as [number, number] }] : []
  })
  // P39 F-2 대시보드 동 범위: 그 동 + 이웃 동(bjd-adjacency) 단지 핀, 고른 단지는 늘(검색 등으로 다른 동 단지를 골랐을 때). 구 전체 = 모든 동.
  // 옛 흐름(S13)은 그 동만(P13 그대로)
  const dash = useDashMode()
  const adjacency = useAppLayer((s) => s.adjacency)
  // P39 F-1·F-2 강남구 전체 + 줌 14 미만 = 동 배지만(핀 없음), 14 이상 = 핀만. 줌 값이 기준선을 넘을 때만 바뀐다(불린)
  const zoomNow = useMapStore((s) => s.zoom)
  const badgeOn = badgeModeOn(dash, bjd, zoomNow)
  // P43 C-3 레이어 탭 "관심 단지만 보기"(대시보드, 기본 끔): 핀을 관심 단지(favoriteIds)와 고른 단지만
  const interestOnly = useAppLayer((s) => s.interestOnly) && dash
  const pinPoints = useMemo(() => {
    if (badgeOn) return NO_POINTS
    const pts = interestOnly ? interestPinFilter(appPoints, { on: true, favoriteIds, selectedId: selectedComplexId }) : appPoints
    if (!bjd) return pts
    const allowed = new Set<string>([bjd, ...(dash ? (adjacency[bjd] ?? []) : [])])
    return pts.filter((p) => allowed.has(p.bjd) || (dash && p.complexId === selectedComplexId))
  }, [appPoints, bjd, dash, adjacency, selectedComplexId, badgeOn, interestOnly, favoriteIds])
  // P43 D-2 '근처 중개사' 카드가 펼쳐진 동안만 사무소 점(작은 회색, 번호 없음)
  const brokerDots = useAppLayer((s) => s.brokerDots)
  // P39 F-1 동 배지 숫자 = '동별' 탭과 같은 결과(domain/dongCounts selectDongCounts, lib/dongCountsStore)
  const dongCounts = useDongCounts()
  const condFilled = useAppLayer((s) => s.conditionsFilled)
  const hoverDong = useAppLayer((s) => s.hoverDong)
  const [badgeCompact, setBadgeCompact] = useState<{ compact: ReadonlySet<string>; overlaps: number }>({ compact: new Set(), overlaps: 0 })
  const appCx: FeatureCollection = useMemo(
    () => appCxFeatures(pinPoints, null, fitFilter, colorMode, ageFilter),
    [pinPoints, fitFilter, colorMode, ageFilter],
  )
  // P50 D141 대시보드 2D · 색 기준 '조건 비교' · 줌 15 이상(동 배지 화면 아님)이면 영역이 있는 단지를 영역으로, 핀은 영역 없는 단지만
  const areaOn = dash && colorMode === 'fit' && !active3d && !badgeOn && (zoomNow ?? 0) >= FIT_AREA.minZoom
  const areas = useFitAreas({ on: areaOn, appCx, appPoints })
  const pinCx: FeatureCollection = useMemo(
    () => (areas.drawn.size ? { ...appCx, features: appCx.features.filter((f) => !areas.drawn.has(String(f.properties?.id))) } : appCx),
    [appCx, areas.drawn],
  )
  // P52 D168 멀리 보기(줌 15 미만): 묶음은 초록·파랑·노랑만, 빨강·회색은 스위치를 켰을 때만·고른 단지는 늘(묶지 않는 소스). 줌 경계를 넘을 때만 바뀐다(불린)
  const far = (zoomNow ?? 0) < FAR_BELOW_ZOOM
  const farRed = useUiPrefs((s) => s.farRed)
  const farGray = useUiPrefs((s) => s.farGray)
  const keepId = selected ? featureId(selected) : null
  const split = useMemo(
    () => splitFarPins(pinCx, { far, mode: colorMode, showRed: farRed, showGray: farGray, keepId }),
    [pinCx, far, colorMode, farRed, farGray, keepId],
  )
  const appCxRef = useRef(split.clustered)
  appCxRef.current = split.clustered
  const appCxExtraRef = useRef(split.extra)
  appCxExtraRef.current = split.extra
  // P52 D166·D167 유리 상자: 파랑 칸(파랑 판정이 가능할 때만)·바탕(배경 지도·투명도 줄이기)·글자 배율이 그림 이름에 들어간다
  const blueOn = useFitStore(selectBlueOn)
  const [rtOn, setRtOn] = useState(reducedTransparency)
  useEffect(() => onReducedTransparencyChange(() => setRtOn(reducedTransparency())), [])
  const pillVariant = glassVariant(basemap, rtOn)
  const pillScale = useUiPrefs((s) => s.fontScale)
  const pillSpec = useMemo(
    () => ({ iconExpr: pillIconExpr(blueOn, pillVariant, pillScale), filter: pillFilter(blueOn), visible: colorMode === 'fit' }),
    [blueOn, pillVariant, pillScale, colorMode],
  )
  const pillRef = useRef(pillSpec)
  pillRef.current = pillSpec
  const relayoutRef = useRef<() => void>(() => {})
  /** 지금 그려진(묶이지 않은) 핀 id — 아이콘 마커는 이 핀에만(줌과 상관없이 묶음 밖 핀은 늘 아이콘) */
  const [pinIconIds, setPinIconIds] = useState<ReadonlySet<string>>(() => new Set())
  const pinIconKey = useRef('')
  const fitShown = useMemo(() => new Set(appCx.features.map((f) => String(f.properties?.id))), [appCx])
  const appById = useMemo(() => new globalThis.Map<string, AppPoint>(appPoints.map((p) => { const s = selectionFor(p); return [`${s.kind}:${s.id}`, p] as const })), [appPoints])
  // P50 D-3 영역 단지 기호 배지(화면 안만, 이동이 끝날 때 relayout이 고름)·이름(줌 17 이상, 라벨 배치 규칙)
  const areaDrawnRef = useRef<ReadonlySet<string>>(areas.drawn)
  areaDrawnRef.current = areas.drawn
  const appByIdRef = useRef(appById)
  appByIdRef.current = appById
  const [areaBadgeIds, setAreaBadgeIds] = useState<readonly string[]>(NO_IDS)
  const areaBadgeKey = useRef('')
  const guBounds: Bounds | null = useMemo(() => (gu ? bboxOf(gu.features) : null), [gu])
  const dongBounds: Bounds | null = useMemo(() => (dongF ? bboxOf([dongF as Feature<Polygon | MultiPolygon>]) : null), [dongF])
  // 이동 범위: 고른 동 bbox + 500m(maxBoundsFor). 동이 없으면 원본처럼 강남구 + 2km
  // P63-1 결정 E: 대시보드는 동을 지도 가운데로 따라 바꾸므로 동 범위에서도 강남구 + 2km(동 경계에서 막히지 않게)
  const panBounds = useMemo(
    () => (dongs && bjd && !dash ? maxBoundsFor(dongs as never, bjd) : guBounds ? padBounds(guBounds, PAD_M) : null),
    [dongs, bjd, guBounds, dash],
  )
  // P63-1 결정 E: 지도가 멈추고 0.8초 뒤 가운데 동으로(줌 14 이상·단지 카드가 닫혀 있을 때, 대시보드만)
  const followTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelFollow = useCallback(() => {
    if (followTimer.current) clearTimeout(followTimer.current)
    followTimer.current = null
  }, [])
  const scheduleFollow = useCallback(() => {
    if (!dash) return
    cancelFollow()
    followTimer.current = setTimeout(() => {
      followTimer.current = null
      const m = mapRef.current?.getMap()
      if (!m || !dongs) return
      const c = m.getCenter()
      const hit = (dongs.features as { geometry: Geometry; properties: { bjd_code?: string; name?: string } }[]).find((f) => geoContains(f.geometry, c.lng, c.lat))
      const sel = useMapStore.getState().selected
      const target = followTarget({
        zoom: m.getZoom(),
        centerBjd: hit?.properties.bjd_code ?? null,
        scopeBjd: useAppLayer.getState().bjd,
        cardOpen: !!sel && CARD_KINDS.includes(sel.kind),
      })
      if (!target) return
      enterDong(target, 'replace', { fit: false })
      showDongNotice(hit?.properties.name ?? target)
    }, DONG_FOLLOW.settleMs)
  }, [dash, dongs, cancelFollow])
  useEffect(() => cancelFollow, [cancelFollow])
  // P63-1 결정 F: 3D 건물은 화면에 보이는 동(고른 동 먼저, 가운데 가까운 순, 최대 4개)만 받는다. 줌 14 미만이면 새로 받지 않고 안내 한 번,
  // 건물 자료가 없는 동이 가운데면 그 동마다 안내 한 번(세션 메모리)
  const dongBoxes = useMemo(
    () =>
      (dongs?.features ?? []).map((f) => {
        const b = bboxOf([f as Feature<Polygon | MultiPolygon>])
        return { code: String((f.properties as { bjd_code?: string }).bjd_code ?? ''), box: [b[0][0], b[0][1], b[1][0], b[1][1]] as [number, number, number, number] }
      }),
    [dongs],
  )
  const [viewDongs, setViewDongs] = useState<readonly string[]>(NO_IDS)
  const zoomHintShown = useRef(false)
  const noDataShown = useRef(new Set<string>())
  const updateViewDongs = useCallback(() => {
    const m = mapRef.current?.getMap()
    if (!m || !active3dRef.current) return
    const c = m.getCenter()
    const centerDong = dongBoxes.length
      ? (dongs?.features as { geometry: Geometry; properties: { bjd_code?: string } }[] | undefined)?.find((f) => geoContains(f.geometry, c.lng, c.lat))?.properties.bjd_code ?? null
      : null
    if (m.getZoom() < VIEW_DONGS.minZoom) {
      if (!zoomHintShown.current) {
        zoomHintShown.current = true
        showMapNotice(ZOOM_IN_FOR_BUILDINGS)
      }
      return
    }
    if (centerDong && !manifest?.dongs[centerDong] && !noDataShown.current.has(centerDong)) {
      noDataShown.current.add(centerDong)
      showMapNotice(NO_BUILDINGS_IN_DONG)
    }
    if (!manifest) return
    const b = m.getBounds()
    const next = viewportDongs([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], [c.lng, c.lat], dongBoxes, Object.keys(manifest.dongs), useAppLayer.getState().bjd, VIEW_DONGS.maxLoad)
    setViewDongs((prev) => (prev.join(',') === next.join(',') ? prev : next))
  }, [dongBoxes, dongs, manifest])
  // 단지 카드를 닫으면 그때 가운데 동으로 맞춘다
  const cardOpenNow = !!selected && CARD_KINDS.includes(selected.kind)
  const wasCardOpen = useRef(cardOpenNow)
  useEffect(() => {
    if (wasCardOpen.current && !cardOpenNow) scheduleFollow()
    wasCardOpen.current = cardOpenNow
  }, [cardOpenNow, scheduleFollow])
  const labels = useMemo(
    () =>
      (dongs?.features ?? []).map((f) => ({
        id: f.properties.bjd_code ?? f.properties.name,
        name: f.properties.name,
        at: labelPoint(f.geometry),
      })),
    [dongs],
  )
  // P39 F-1 동 배지 내용(동 안쪽 대표점 = 동 이름 라벨과 같은 labelPoint)
  const badges = useMemo(
    () =>
      badgeOn && dongCounts
        ? labels.map((l) => ({ ...dongBadgeView(l.id, l.name, dongCounts.byDong[l.id], dongCounts.mode, condFilled || dongCounts.mode === 'age', ageThresholds), at: l.at }))
        : [],
    [badgeOn, dongCounts, labels, condFilled, ageThresholds],
  )
  const badgesRef = useRef(badges)
  badgesRef.current = badges
  const fontScale = useUiPrefs((s) => s.fontScale)
  /** 배지 겹침 정리(이동이 끝날 때·배지가 바뀔 때): 겹친 배지만 숫자만으로 */
  const layoutBadges = useCallback(() => {
    const map = mapRef.current?.getMap()
    const list = badgesRef.current
    if (!map || !list.length) return
    const boxes = list.map((b) => {
      const p = map.project(b.at as [number, number])
      return { code: b.code, x: p.x, y: p.y, w: DASH.badge.w * fontScale, h: DASH.badge.h * fontScale }
    })
    const r = placeDongBadges(boxes, DASH.badge.compactW * fontScale, DASH.badge.compactH * fontScale)
    setBadgeCompact((v) => {
      const same = v.overlaps === r.overlaps.length && v.compact.size === r.compact.size && [...r.compact].every((c) => v.compact.has(c))
      return same ? v : { compact: r.compact, overlaps: r.overlaps.length }
    })
  }, [fontScale])
  // 도형 없는 규제 (P20): 적용 범위로 법정동·구 경계를 대신 강조한다
  const regFeatureIds = useMemo(() => new Set((propedia.regulation?.features ?? []).map((f) => f.properties.id)), [propedia])
  const scope: ScopeArea | null = useMemo(
    // P30 E-5: 세 규제(regulationLinks)는 구 경계 강조를 하지 않는다(조정대상지역·투기과열지구는 문구로만, 토지거래허가는 단지 강조)
    () => (propediaDone && !(selected?.kind === 'regulation' && regulationIdForDoc(selected.id)) ? scopeArea(selected, regulations, regFeatureIds, dongs, gu) : null),
    [propediaDone, selected, regulations, regFeatureIds, dongs, gu],
  )
  const scopeRef = useRef<FeatureCollection>(EMPTY_FC)
  scopeRef.current = scope?.fc ?? EMPTY_FC
  // P51R D155·D157 공식 참고 WMS 3종: 스위치 켬 + 실행 때 시험 그림이 왔을 때만 그림 주소(같은 출처 /api/wms, 키는 서버만). 다시 시도하면 retryKey로 주소가 바뀐다
  const wmsRetryKey = useWmsStatus((s) => s.retryKey)
  const wmsFailedNow = useWmsStatus((s) => s.failed)
  const wmsProbe = useWmsProbe((s) => s.state)
  // P51R D157 세 번째 부르는 때: 주소(layers=)나 저장된 상태로 WMS 레이어가 이미 켜져 있으면 레이어 탭을 열지 않아도 시험 그림 1장(세션당 한 번)
  const wmsAnyOn = WMS_IDS.some((id) => !!layerStates[id]?.visible)
  useEffect(() => {
    if (wmsAnyOn) void ensureWmsProbe()
  }, [wmsAnyOn])
  const wmsTiles = useMemo((): Partial<Record<WmsId, string>> => {
    if (!wmsReady(wmsProbe)) return {}
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    return Object.fromEntries(WMS_IDS.map((id) => [id, `${wmsTileUrl(id, origin)}${wmsRetryKey[id] ? `&_r=${wmsRetryKey[id]}` : ''}`]))
  }, [wmsProbe, wmsRetryKey])
  // 스타일은 배경·데이터가 바뀔 때만 새로 만든다. 패널 상태는 만들 때의 값을 넣고, 이후 변경은 아래 effect가 지도에 바로 건다
  const style = useMemo(() => {
    const s = useMapStore.getState()
    return buildStyle(basemap, basemapKey, gu, dongs, propediaF, colors, hl, {
      layers: s.layers, overlap: s.overlap, selected: s.selected, searchPnu: s.searchHit?.pnu ?? null, routeArs: routeArsRef.current,
      poi: s.poi, ...dateRef.current,
    }, refData, clickParcelData(s.parcel, s.selected), apartments,
    infraF, radiusRef.current, scopeRef.current, focus, appCxRef.current, appZones ?? EMPTY_FC, permitOn, routeGeoRef.current, wmsTiles,
    appCxExtraRef.current, pillRef.current)
  }, [basemap, basemapKey, gu, dongs, propediaF, colors, hl, refData, apartments, infraF, focus, appZones, permitOn, wmsTiles])

  // 사업·규제 구역 라벨 (사람 확인 전이면 '확인 전')
  const areaLabels = useMemo(
    () =>
      (['project', 'regulation'] as const).flatMap((k) =>
        (propediaF[k]?.features ?? [])
          .filter((f) => !(k === 'project' && hidden.includes(Number(f.properties.id.split(':')[1]))))
          .map((f) => {
            const r = k === 'regulation' ? regStatus.get(f.properties.id) : undefined
            const inForce = !r || !(r.status === 'not_started' || r.status === 'ended')
            return {
              id: f.properties.id,
              kind: k,
              text: k === 'regulation' ? regulationLabel(labelText(f.properties), r?.status_label, inForce) : labelText(f.properties),
              at: labelPoint(f.geometry as Polygon | MultiPolygon),
              dim: !inForce,
            }
          }),
      ),
    [propediaF, hidden, regStatus],
  )

  // 공식 참고 라벨: 줌 15 이상, DGM_NM + '참고' (Propedia 라벨 다음 순위로 겹침 피하기)
  const refVisible = REF_GEO_IDS.map((id) => (layerStates[id].visible ? '1' : '0')).join('')
  const refLabels = useMemo(
    () =>
      REF_GEO_IDS.filter((_, i) => refVisible[i] === '1').flatMap((id) =>
        (refData[id]?.features ?? []).map((f, i) => ({
          id: `ref:${id}:${i}`,
          layer: id,
          text: `${String(f.properties.DGM_NM ?? '')} · ${UI.reference.labelSuffix}`,
          at: labelPoint(f.geometry),
        })),
      ),
    [refData, refVisible],
  )

  // 아파트 단지 라벨: 줌 15 이상, 화면 안의 단지만 (relayout에서 고른다)
  const aptVisible = layerStates.apartments.visible
  const aptLabels = useMemo(
    () =>
      aptVisible
        ? (apartments?.features ?? []).map((f) => ({
            id: f.properties.id, text: f.properties.name, at: [f.properties.lon, f.properties.lat] as [number, number],
          }))
        : [],
    [apartments, aptVisible],
  )

  // 생활 인프라 이름: 역 줌 13, 학교·편의시설 줌 16, 정류장 줌 17 이상 (relayout에서 화면 안만 고른다)
  const infraLabels = useMemo(() => {
    const out: { id: string; text: string; at: [number, number]; minZoom: number; kind: string }[] = []
    const add = (fs: { properties: InfraProps }[] | undefined, minZoom: number, kind: string) => {
      for (const f of fs ?? [])
        out.push({ id: `name:${f.properties.id}`, text: f.properties.name, at: [f.properties.lon, f.properties.lat], minZoom, kind })
    }
    if (layerStates.stations.visible) add(infra.stations?.features, STATION_NAME_MIN_ZOOM, 'station')
    if (layerStates.schools.visible) add(infra.schools?.features, NAME_MIN_ZOOM, 'school')
    if (layerStates.pois.visible) add(infra.poiFeatures.filter((f) => poiShown(poiSel, f.properties)), NAME_MIN_ZOOM, 'poi')
    if (layerStates.bus_stops.visible) add(infra.bus?.features, BUS_NAME_MIN_ZOOM, 'bus')
    return out
  }, [infra.stations, infra.schools, infra.poiFeatures, poiSel, infra.bus, layerStates.stations.visible,
    layerStates.schools.visible, layerStates.pois.visible, layerStates.bus_stops.visible])

  const [loaded, setLoaded] = useState(false)
  const getMap = () => mapRef.current?.getMap()
  const getMapStable = useCallback(() => mapRef.current?.getMap(), [])
  // P63-1 결정 F: 3D를 켜거나 동이 바뀌면 보이는 동을 다시 정한다(이동이 끝날 때도 onMoveEnd에서)
  useEffect(() => {
    if (loaded && active3d) updateViewDongs()
  }, [loaded, active3d, bjd, updateViewDongs])

  // P35 A-2 준비 표시: idle 뒤 실제 레이어 상태에서 읽어 지도 컨테이너에 단다(다시 그리지 않고 속성만)
  const containerRef = useRef<HTMLDivElement>(null)
  const appliedModeRef = useRef(colorMode)
  const updateMarkers = useCallback(() => {
    const map = mapRef.current?.getMap()
    const el = containerRef.current
    if (!map || !el) return
    const styleLoaded = map.isStyleLoaded() === true
    const circleLayers = styleLoaded ? APP_CX_CIRCLE_LAYERS.filter((l) => map.getLayer(l)) : []
    const pins = circleLayers.length ? map.queryRenderedFeatures({ layers: [...circleLayers] }) : []
    const bldVisible = styleLoaded && BLD_HIT_LAYERS.some((l) => !!map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none')
    const m = readyMarkers({
      styleLoaded,
      moving: map.isMoving(),
      pitch: map.getPitch(),
      buildingsVisible: bldVisible,
      renderedCats: pins.map((f) => String(f.properties.cat ?? '')),
      appliedMode: appliedModeRef.current,
      loadedDongs: map.getSource('bld') ? useMapStore.getState().buildingsLoaded : [],
      // P37 C-4: 미래 점선이 실제로 보이면 계획 보기, 그려진 사업 수
      futureVisible: styleLoaded && !!map.getLayer(FUTURE_LAYERS.outline) && map.getLayoutProperty(FUTURE_LAYERS.outline, 'visibility') !== 'none',
      futureProjects: useMapStore.getState().futureDrawn,
    })
    for (const [k, v] of Object.entries(m)) el.setAttribute(k, v)
  }, [])
  const updateMarkersRef = useRef(updateMarkers)
  updateMarkersRef.current = updateMarkers
  // 동별 건물 파일이 지도에 들어가면(idle 뒤) 표시를 다시 읽는다
  const buildingsLoadedKey = useMapStore((s) => s.buildingsLoaded.join(','))
  useEffect(() => {
    if (loaded) updateMarkers()
  }, [loaded, buildingsLoadedKey, futureDrawn, futureView, updateMarkers])

  // P37 B-1: 지도가 처음 idle이 된 뒤 미래 사업 목록만 받는다(앱 시작 때 받지 않음). 그릴 사업이 0건이면 이후 요청 없음
  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!loaded || !map || useMapStore.getState().future.status !== 'checking') return
    let alive = true
    map.once('idle', () => {
      void loadFutureProjects().then((file) => {
        if (alive) useMapStore.getState().setFuture({ status: drawableProjects(file).length ? 'ready' : 'none', file })
      })
    })
    // 이미 멈춰 있으면 idle이 다시 오지 않으므로 한 번 다시 그려 idle을 부른다
    map.triggerRepaint()
    return () => {
      alive = false
    }
  }, [loaded])

  // P37 B-4: 미래 사업 고르기. 지금 지도 사업과 같은 곳(도형 출처 propedia_projects, id = project_key)이면 그 사업 카드의 '미래 모습' 섹션을 펼쳐 연다(새 결정 4)
  const selectFuture = useCallback((id: string) => {
    setPick(null)
    selectFutureProject(id)
  }, [setPick])
  // 지금 지도 사업 도형 id → project_key(같은 곳 판정·카드 '미래 모습' 섹션용)
  const projectFeatures = propedia.project?.features
  useEffect(() => {
    const m: Record<string, string> = {}
    // P49 C-1 project_key → 구역 도형(자료 대기 미래 사업의 "계획대로 되면" 거리, 레이어 도형 그대로)
    const zones: Record<string, number[][][][]> = {}
    for (const f of projectFeatures ?? []) {
      const k = (f.properties as { project_key?: string }).project_key
      if (k) m[String(f.properties.id)] = k
      const g = f.geometry as { type: string; coordinates: unknown } | null
      if (k && g?.type === 'Polygon') zones[k] = [g.coordinates as number[][][]]
      else if (k && g?.type === 'MultiPolygon') zones[k] = g.coordinates as number[][][][]
    }
    useMapStore.getState().setProjectKeys(m)
    useMapStore.getState().setProjectZones(zones)
  }, [projectFeatures])

  // ---- 패널 상태 → 지도 (setLayoutProperty·setPaintProperty·setFilter, 다시 그리지 않음)
  // 스타일을 다시 만드는 중(데이터를 나중에 받아 setStyle)에 상태가 바뀌면 건너뛴 것을 기억했다가 스타일이 다 들어오면 다시 건다
  const applyPending = useRef(false)
  const applyState = useCallback(() => {
    const map = getMap()
    if (!map) return
    if (!map.isStyleLoaded()) {
      applyPending.current = true
      return
    }
    applyPending.current = false
    const s = useMapStore.getState()
    // P51 D153 연속 실패로 끈 WMS 레이어는 켜 둔 상태여도 숨긴다(다시 시도하면 돌아옴)
    const wmsFailed = useWmsStatus.getState().failed
    for (const id of PANEL_LAYER_IDS) {
      const vis = s.layers[id].visible && !(isWmsId(id) && wmsFailed[id]) ? 'visible' : 'none'
      for (const l of PANEL_LAYERS[id].layers) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', vis)
      for (const [l, prop, v] of paintPlan(id, s.layers[id].opacity, s.overlap, dateRef.current.regDim))
        if (map.getLayer(l)) map.setPaintProperty(l, prop as never, v as never)
    }
    for (const l of Object.keys(SELECTED_LAYERS)) {
      if (map.getLayer(l) && !DATE_FILTER_LAYERS[l]) map.setFilter(l, selectedFilterFor(l, s.selected) as never)
    }
    // 사업·영향권·필지: 고정 필터(또는 선택·검색 필터) + 그날 숨긴 사업 빼기 (P19)
    for (const [l, prop] of Object.entries(DATE_FILTER_LAYERS)) {
      if (!map.getLayer(l)) continue
      const base = l.endsWith('-selected') ? selectedFilterFor(l, s.selected)
        : l === 'propedia-parcel-search' ? idFilter('pnu', s.searchHit?.pnu ?? null) : BASE_FILTERS[l]
      map.setFilter(l, (combineFilter(base, hiddenProjectFilter(prop, dateRef.current.hidden)) ?? null) as never)
    }
    const click = map.getSource(CLICK_SOURCE) as maplibregl.GeoJSONSource | undefined
    click?.setData(clickParcelData(s.parcel, s.selected) as never)
    // 노선 선택 모드 (P18): 그 노선 정류장만 강조, 나머지 정류장은 흐리게
    if (map.getLayer('bus-route')) map.setFilter('bus-route', routeFilter(routeArsRef.current) as never)
    if (s.route && map.getLayer('bus-icon'))
      map.setPaintProperty('bus-icon', 'icon-opacity', Math.round((s.layers.bus_stops.opacity / 100) * ROUTE_DIM * 1000) / 1000)
    const rs = map.getSource(RADIUS_SOURCE) as maplibregl.GeoJSONSource | undefined
    rs?.setData(radiusRef.current as never)
    ;(map.getSource(ROUTE_LINE_SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(routeGeoRef.current.lines as never)
    ;(map.getSource(ROUTE_TURN_SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(routeGeoRef.current.turn as never)
    const sc = map.getSource(SCOPE_SOURCE) as maplibregl.GeoJSONSource | undefined
    sc?.setData(scopeRef.current as never)
    // 편의시설 (P19-1): 분류는 visibility, 하위 분류는 setFilter·setPaintProperty만 (소스·레이어를 다시 만들지 않음)
    for (const k of POI_KEYS) {
      if (!map.getLayer(poiIconLayer(k))) continue
      const on = s.poi[k]
      const vis = s.layers.pois.visible && on ? 'visible' : 'none'
      for (const l of [poiClusterLayer(k), poiIconLayer(k), poiSelectedLayer(k)]) map.setLayoutProperty(l, 'visibility', vis)
      if (!on) continue
      map.setFilter(poiIconLayer(k), iconFilter(k, on) as never)
      map.setFilter(poiClusterLayer(k), clusterFilter(k, on) as never)
      map.setPaintProperty(poiClusterLayer(k), 'circle-radius', clusterRadiusExpr(k, on) as never)
    }
  }, [])
  useEffect(() => {
    if (loaded) applyState()
  }, [loaded, layerStates, overlap, selected, searchHit, parcel, applyState, route, routeArs, routeGeo, radiusFC, poiSel, hidden, regDim, scope, wmsFailedNow])
  // P39 F-1 배지가 생기거나 바뀌면 겹침을 다시 본다(이동이 끝날 때도 onMoveEnd에서)
  useEffect(() => {
    if (loaded && badges.length) layoutBadges()
  }, [loaded, badges, layoutBadges])
  // P39 E-1 목록 ↔ 지도 강조: 마우스를 올린 동의 경계선만 진하게(색 채우기·덮개 없음)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !map.getLayer('bjd-line')) return
    const on = hoverDong ? ['==', ['get', 'bjd_code'], hoverDong] : false
    map.setPaintProperty('bjd-line', 'line-width', ['case', on, 2.5, 0.75] as never)
    map.setPaintProperty('bjd-line', 'line-opacity', ['case', on, 0.9, 0.45] as never)
    map.setPaintProperty('bjd-line', 'line-color', ['case', on, hl.selected, INK] as never)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, hoverDong, style])
  // P32 C-4: 핀 색·묶음 개수는 소스 데이터만 갈아 끼운다(지도 자료를 다시 받지 않음)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const src = map.getSource(APP_CX_SOURCE) as maplibregl.GeoJSONSource | undefined
    src?.setData(split.clustered as never)
    // P52 D168 늘 보이는 핀(묶지 않는 소스)
    ;(map.getSource(APP_CX_EXTRA_SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(split.extra as never)
    const mode = colorMode
    map.once('idle', () => {
      appliedModeRef.current = mode
      relayoutRef.current()
      updateMarkersRef.current()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, split])
  // P52 D166 유리 상자: 파랑 칸·바탕·글자 배율·색 기준이 바뀌면 층 설정만 바꾼다(그림은 styleimagemissing이 처음 필요할 때 만든다)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !map.getLayer(APP_CX_PILL_LAYER)) return
    map.setLayoutProperty(APP_CX_PILL_LAYER, 'icon-image', pillSpec.iconExpr as never)
    map.setFilter(APP_CX_PILL_LAYER, pillSpec.filter as never)
    map.setLayoutProperty(APP_CX_PILL_LAYER, 'visibility', pillSpec.visible ? 'visible' : 'none')
    if (map.getLayer(APP_CX_CLUSTER_LAYER)) map.setLayoutProperty(APP_CX_CLUSTER_LAYER, 'visibility', pillSpec.visible ? 'none' : 'visible')
  }, [loaded, pillSpec, style])
  // P50 영역으로 그린 단지가 바뀌면 배지·이름 자리를 다시 고른다
  useEffect(() => {
    if (loaded) relayoutRef.current()
  }, [loaded, areas.drawn])

  // 새로고침: URL sel=parcel:{pnu}면 같은 필지를 다시 조회해 강조한다 (한 번)
  const restored = useRef(false)
  useEffect(() => {
    if (!loaded || restored.current) return
    restored.current = true
    const s = useMapStore.getState()
    if (isParcelLookup(s.selected) && s.parcel.status === 'idle') void lookupParcelByPnu(s.selected.id)
  }, [loaded])

  // 이동 범위: 지도 중심을 강남구 경계 + 약 2km 안으로 묶는다.
  // MapLibre maxBounds는 화면 전체(패널 밑 포함)를 그 안에 넣으려고 줌을 키워 버려서(1440px 화면에서 줌 ~13.5)
  // 첫 화면에 강남구 전체가 들어가지 않는다 → maxBounds 대신 중심 제한(setTransformConstrain)을 쓴다.
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map || !panBounds) return
    const [[w, so], [e, n]] = panBounds
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
    map.setTransformConstrain((lngLat, zoom) => ({
      center: new maplibregl.LngLat(clamp(lngLat.lng, w, e), clamp(lngLat.lat, so, n)),
      zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM),
    }))
    return () => {
      map.setTransformConstrain(null)
    }
  }, [loaded, panBounds])

  const padding = useCallback(
    (extra = 24) => ({ top: insets.top + extra, bottom: insets.bottom + extra, left: insets.left + extra, right: insets.right + extra }),
    [insets],
  )

  /**
   * P35: 3D일 때 화면 이동(영역 맞추기·검색 이동)이 3D 기울기를 끊거나 0으로 되돌리지 않게 기울기 60°와 지금 방위를 함께 준다.
   * 영역 맞추기는 3D면 줌이 15보다 작아지지 않게(건물이 줌 14.5 이상에서 보임) 같은 중심으로 기울여 맞춘다. 2D는 원래대로 fitBounds.
   */
  const keep3d = useCallback((): { pitch?: number; bearing?: number } => {
    const m = mapRef.current?.getMap()
    return active3dRef.current && m ? { pitch: VIEW_3D_CAMERA.pitch, bearing: m.getBearing() } : {}
  }, [])
  const fitArea = useCallback(
    (b: maplibregl.LngLatBoundsLike, opts: { padding: number | maplibregl.PaddingOptions; maxZoom?: number; duration: number }) => {
      const m = mapRef.current?.getMap()
      if (!m) return
      if (active3dRef.current) {
        // P39: 3D로 들어오며 동 경계에 맞출 때(지도가 아직 기울기 전·패널 여백이 큰 경우) MapLibre가 NaN 좌표로 오류를 낸다
        // ('Invalid LngLat (NaN, NaN)'). 맞추기 계산이 실패하면 일반 맞추기로 넘어가고, 기울기는 2D↔3D 카메라 효과가 준다
        let cam: ReturnType<typeof m.cameraForBounds> | undefined
        try {
          cam = m.cameraForBounds(b, { padding: opts.padding, maxZoom: opts.maxZoom })
        } catch {
          cam = undefined
        }
        const c = cam?.center ? maplibregl.LngLat.convert(cam.center) : null
        if (c && Number.isFinite(c.lng) && Number.isFinite(c.lat)) {
          m.easeTo({ center: c, zoom: Math.max(cam?.zoom ?? VIEW_3D_CAMERA.minZoom, VIEW_3D_CAMERA.minZoom), ...keep3d(), duration: opts.duration })
          return
        }
      }
      try {
        m.fitBounds(b, opts)
      } catch {
        /* 맞출 수 없는 여백이면 지금 화면 그대로 */
      }
    },
    [keep3d],
  )

  // 첫 화면: URL에 카메라가 있으면 그대로. 없으면 sel 대상(사업·규제·사업 필지) bbox로, 그것도 없으면 강남구 전체를
  // 패널을 뺀 영역에 맞춘다 (한 번만). 19자리 필지 조회(sel=parcel:{PNU})는 조회 결과 경계로 따로 이동한다 (parcel.fit)
  const fitted = useRef(initialCamera.current !== null)
  // P13: 고른 동이 바뀌면 그 동에 맞춘다(패널 inset 반영). 처음 화면은 위 effect가 맞춘다
  const fittedBjd = useRef<string | null>(initialCamera.current !== null ? bjd : null)
  /** P39 C-3 구 전체로 나가며 맞추는 중(같은 커밋의 3D → 2D 기울기 되돌리기가 이 이동을 끊지 않게 한 번 건너뜀) */
  const scopeFitting = useRef(false)
  useEffect(() => {
    const map = mapRef.current
    if (!loaded || !map || !fitted.current || fittedBjd.current === bjd) return
    if (bjd && !dongBounds) return
    fittedBjd.current = bjd
    // P63-1 결정 E: 누른 것·지도 가운데를 따라 바꾼 동은 다시 맞추지 않는다(보던 자리 그대로)
    if (consumeSkipFit(bjd)) return
    // 동 들어가기: 그 동 경계로(패널 폭을 뺀 영역, 줄인 움직임이면 바로). P39 구 전체로 나가기: 강남구 경계로, 기울기·방위 0
    if (bjd && dongBounds) fitArea(dongBounds, { padding: padding(24), duration: motionMs(600) })
    else if (guBounds) {
      scopeFitting.current = true
      setTimeout(() => {
        scopeFitting.current = false
      }, 0)
      map.getMap().fitBounds(guBounds, { padding: { ...insets, top: insets.top + 24, bottom: insets.bottom + 24 }, pitch: 0, bearing: 0, duration: motionMs(600) })
    }
  }, [loaded, bjd, dongBounds, guBounds, insets, padding, fitArea])
  const initialSel = useRef(useMapStore.getState().selected)
  useEffect(() => {
    const map = mapRef.current
    if (!loaded || !map || !guBounds || fitted.current) return
    const sel = initialSel.current && !isParcelLookup(initialSel.current) ? initialSel.current : null
    const aptDone = sel?.kind !== 'apt' || aptQ.isFetched
    const infraFc = {
      school: infra.schools ?? undefined, station: infra.stations ?? undefined, bus: infra.bus ?? undefined,
      poi: infra.poiFeatures.length ? ({ type: 'FeatureCollection', features: infra.poiFeatures } as FeatureCollection) : undefined,
    }
    const infraWait = !!sel && sel.kind in infraFc && !infraFc[sel.kind as keyof typeof infraFc] && !infra.error
    const target = initialFitTarget(sel, { ...propedia, apt: apartments ?? undefined, ...infraFc }, propediaDone && aptDone && !infraWait)
    if (target === 'wait') return
    fitted.current = true
    fittedBjd.current = bjd
    if (target) fitArea(target, { padding: padding(80), maxZoom: 18, duration: 0 })
    else if (dongBounds) fitArea(dongBounds, { padding: padding(24), duration: 0 })
    else fitArea(guBounds, { padding: { ...insets, top: insets.top + 24, bottom: insets.bottom + 24 }, duration: 0 })
  }, [loaded, guBounds, dongBounds, bjd, insets, propedia, propediaDone, padding, fitArea, apartments, aptQ.isFetched, infra.schools, infra.stations,
    infra.bus, infra.poiFeatures, infra.error])

  // 도형 없는 규제 (P20): 고르면 그 범위(법정동 또는 강남구 전체)로 한 번 이동. URL에 카메라가 있으면 첫 복원은 그대로 둔다
  const fitScope = useCallback(
    (sc: ScopeArea) => {
      const map = mapRef.current
      if (!map) return
      if (sc.level === 'city' && guBounds)
        fitArea(guBounds, { padding: { ...insets, top: insets.top + 24, bottom: insets.bottom + 24 }, duration: motionMs(600) })
      else fitArea(sc.bounds, { padding: padding(60), maxZoom: 16, duration: motionMs(600) })
    },
    [guBounds, insets, padding, fitArea],
  )
  const scopeFitted = useRef<string | null>(null)
  const skipScopeFit = useRef(initialCamera.current !== null && useMapStore.getState().selected?.kind === 'regulation')
  useEffect(() => {
    if (!loaded || !scope) {
      if (!scope) scopeFitted.current = null
      return
    }
    if (scopeFitted.current === scope.key) return
    scopeFitted.current = scope.key
    if (skipScopeFit.current) {
      skipScopeFit.current = false
      return
    }
    fitScope(scope)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, scope?.key])

  // 이동 요청 (작업 탭·사업 카드·검색)
  useEffect(() => {
    const map = mapRef.current
    if (!loaded || !map || !viewRequest) return
    if (viewRequest.type === 'zoom') {
      // P29 G [여기까지 확대]: 중심은 그대로, 줌만(이미 그 이상이면 움직이지 않음)
      const to = zoomEaseTarget(map.getZoom(), viewRequest.zoom)
      if (to) map.easeTo({ ...to, duration: motionMs(600) })
    } else if (viewRequest.type === 'point') {
      // P39 E-2 동 안 단지 줄: 그 단지를 가운데로, 줌 유지(15 미만이면 15). 3D면 기울기·방위 그대로
      // P48 D130: 보이는 지도 영역(인스펙터·왼쪽 패널을 뺀 곳)의 가운데로 — 지도 여백(insets) 차이의 절반만큼 비킨다(지도 padding은 바꾸지 않음)
      map.easeTo({
        ...keep3d(),
        center: [viewRequest.lon, viewRequest.lat],
        zoom: Math.max(map.getZoom(), viewRequest.minZoom),
        offset: pointOffset(insets),
        duration: motionMs(600),
      })
    } else if (viewRequest.type === 'home') {
      if (guBounds) fitArea(guBounds, { padding: { ...insets, top: insets.top + 24, bottom: insets.bottom + 24 }, duration: motionMs(600) })
    } else if (viewRequest.type === 'feature') {
      const kind = viewRequest.id.split(':')[0] as 'project' | 'regulation'
      const f = propedia[kind]?.features.find((x) => x.properties.id === viewRequest.id)
      if (f) fitArea(bboxOf([f as Feature<Polygon | MultiPolygon>]), { padding: padding(60), maxZoom: 17, duration: motionMs(600) })
      else if (scope && scope.key.startsWith(viewRequest.id + ':')) fitScope(scope)
    } else {
      const [w, s, e, n] = viewRequest.bbox
      fitArea([[w, s], [e, n]], { padding: padding(60), maxZoom: 17, duration: motionMs(600) })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, viewRequest?.nonce])

  // 검색 결과: 필지 경계가 있으면 그 경계로, 없으면 임시 핀 위치로
  useEffect(() => {
    const map = mapRef.current
    if (!loaded || !map || !searchHit) return
    const f = searchHit.pnu ? propedia.parcel?.features.find((x) => x.properties.pnu === searchHit.pnu) : undefined
    if (f) {
      const b = bboxOf([f as Feature<Polygon | MultiPolygon>])
      fitArea(b, { padding: padding(80), maxZoom: 18, duration: motionMs(600) })
    } else if (searchHit.point) {
      if (motionMs(600) === 0) map.jumpTo({ ...keep3d(), center: searchHit.point, zoom: 17 })
      else map.flyTo({ ...keep3d(), center: searchHit.point, zoom: 17, duration: 600 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, searchHit?.nonce])
  const searchHasParcel = !!(searchHit?.pnu && propedia.parcel?.features.some((x) => x.properties.pnu === searchHit.pnu))

  // URL로 복원한 필지 조회 결과: 그 경계로 이동 (클릭 조회는 이동하지 않음)
  const fittedReq = useRef<number | null>(null)
  useEffect(() => {
    const map = mapRef.current
    if (!loaded || !map || parcel.status !== 'done' || !parcel.fit || fittedReq.current === parcel.reqId) return
    const g = parcel.data.boundary
    if (parcel.data.status !== 'ok' || !g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) return
    fittedReq.current = parcel.reqId
    fitArea(bboxOf([{ type: 'Feature', properties: {}, geometry: g }]), { padding: padding(80), maxZoom: 18, duration: 0 })
  }, [loaded, parcel, padding, fitArea])

  // P35 C-2 2D ↔ 3D 카메라: 3D = 기울기 60°·방위 −20°(줌 15 미만이면 15로), 2D = 기울기·방위 0. 움직임 줄이기면 바로 바꾼다
  const firstView = useRef(true)
  useEffect(() => {
    const map = mapRef.current
    if (!loaded || !map) return
    const z = map.getZoom()
    // 처음 들어올 때 2D면 카메라를 건드리지 않는다(URL 카메라 그대로)
    if (firstView.current && !active3d) {
      firstView.current = false
      return
    }
    firstView.current = false
    if (active3d) map.easeTo({ ...camera3d(z, VIEW_3D_CAMERA), duration: motionMs(VIEW_3D_CAMERA.duration) })
    else {
      // P39 구 전체로 나가며 이미 기울기 0으로 맞추는 중이면 그 이동을 끊지 않는다
      if (scopeFitting.current) scopeFitting.current = false
      else map.easeTo({ pitch: 0, bearing: 0, duration: motionMs(VIEW_3D_CAMERA.duration) })
      setBldPopup(null)
    }
  }, [loaded, active3d])
  const northUp = useCallback(() => {
    mapRef.current?.easeTo({ bearing: 0, duration: motionMs(400) })
  }, [])

  // 클러스터 개수 (HTML 마커): 그려진 클러스터 원만
  const clusterKey = useRef('')
  const updateClusters = useCallback(() => {
    const map = getMap()
    if (!map || !map.isStyleLoaded()) return
    const ls = CLUSTER_LAYERS.filter((l) => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none')
    const seen = new Set<string>()
    const out: Cluster[] = []
    for (const f of ls.length ? map.queryRenderedFeatures({ layers: [...ls] }) : []) {
      const key = `${f.source}:${f.properties.cluster_id}`
      if (seen.has(key)) continue
      seen.add(key)
      const [lon = 0, lat = 0] = (f.geometry as Point).coordinates
      const pk = f.source.startsWith('infra-poi-') ? f.source.slice('infra-poi-'.length) : null
      const n = pk ? clusterCount(f.properties, pk, useMapStore.getState().poi[pk] ?? []) : Number(f.properties.point_count)
      if (n > 0) out.push({ key, source: f.source, clusterId: Number(f.properties.cluster_id), lon, lat, n })
    }
    // P32 C-1 묶이지 않고 그려진 핀(아이콘 마커 대상)
    const circleLayers = APP_CX_CIRCLE_LAYERS.filter((l) => map.getLayer(l))
    if (circleLayers.length) {
      const ids = [...new Set(map.queryRenderedFeatures({ layers: [...circleLayers] }).map((f) => String(f.properties.id)))].sort()
      const k = ids.join('|')
      if (k !== pinIconKey.current) {
        pinIconKey.current = k
        setPinIconIds(new Set(ids))
      }
    }
    // P32 C-2 단지 묶음: 색별 개수. P52 D166·D167: 조건 비교 색 기준은 유리 상자(기호 층)가 그리므로 HTML 글자는 건물 나이 기준에서만
    if (map.getLayer(APP_CX_CLUSTER_LAYER) && map.getLayoutProperty(APP_CX_CLUSTER_LAYER, 'visibility') !== 'none')
      for (const f of map.queryRenderedFeatures({ layers: [APP_CX_CLUSTER_LAYER] })) {
        const key = `${f.source}:${f.properties.cluster_id}`
        if (seen.has(key)) continue
        seen.add(key)
        const [lon = 0, lat = 0] = (f.geometry as Point).coordinates
        out.push({ key, source: f.source, clusterId: Number(f.properties.cluster_id), lon, lat, n: Number(f.properties.point_count), fitText: pinClusterText(f.properties, pinModeRef.current.mode, pinModeRef.current.th) })
      }
    const k = out.map((c) => `${c.key}@${c.lon.toFixed(5)},${c.lat.toFixed(5)}#${c.n}${c.fitText ?? ''}`).sort().join('|')
    if (k !== clusterKey.current) {
      clusterKey.current = k
      setClusters(out)
    }
  }, [])

  // ---- 라벨 배치: 이동이 끝날 때마다 (줌별 표시 + 겹침 피하기)
  const relayout = useCallback(() => {
    const map = getMap()
    if (!map) return
    const zoom = map.getZoom()
    const obstacles: Box[] = labels.map((l) => {
      const p = map.project(l.at as [number, number])
      return { x: p.x, y: p.y, w: estimateLabelWidth(l.name, 12, 7, 4), h: 16 }
    })
    const inputs = areaLabels.map((l) => {
      const p = map.project(l.at as [number, number])
      return {
        id: l.id,
        x: p.x,
        y: p.y - LABEL_LIFT,
        w: estimateLabelWidth(l.text),
        h: LABEL_H,
        keep: l.kind === 'project',
        minZoom: l.kind === 'regulation' ? REGULATION_LABEL_MIN_ZOOM : undefined,
      }
    })
    const refInputs = refLabels.map((l) => {
      const p = map.project(l.at as [number, number])
      return { id: l.id, x: p.x, y: p.y - LABEL_LIFT, w: estimateLabelWidth(l.text), h: LABEL_H, minZoom: REF_LABEL_MIN_ZOOM }
    })
    // 아파트 라벨은 줌 15 이상에서 화면 안 단지만 배치한다 (모든 단지를 마커로 그리지 않음)
    const bounds = map.getBounds()
    const aptInputs =
      zoom < APARTMENT_LABEL_MIN_ZOOM
        ? []
        : aptLabels
            .filter((l) => bounds.contains(l.at))
            .map((l) => {
              const p = map.project(l.at)
              return { id: l.id, x: p.x, y: p.y, w: estimateLabelWidth(l.text), h: LABEL_H, minZoom: APARTMENT_LABEL_MIN_ZOOM }
            })
    // 생활 인프라 이름: 화면 안, 칩 아래 (칩 자리는 장애물)
    const iconBoxes: Box[] = []
    const infraInputs = infraLabels
      .filter((l) => zoom >= l.minZoom && bounds.contains(l.at))
      .slice(0, INFRA_LABEL_LIMIT)
      .map((l) => {
        const p = map.project(l.at)
        iconBoxes.push({ x: p.x, y: p.y, w: 24, h: 24 })
        return { id: l.id, x: p.x, y: p.y + 20, w: estimateLabelWidth(l.text, 11, 6.5, 3), h: 16, minZoom: l.minZoom }
      })
    // P34 E-3 나이 배지: 줌 16 이상, 화면 안 단지 핀 오른쪽(핀 자리는 장애물). 겹치면 숨긴다
    const badgeInputs =
      zoom < AGE_BADGE_MIN_ZOOM
        ? []
        : ageBadgesRef.current
            .filter((b) => bounds.contains(b.at))
            .map((b) => {
              const p = map.project(b.at)
              iconBoxes.push({ x: p.x, y: p.y, w: 30, h: 30 })
              return { id: `age:${b.id}`, x: p.x + 30, y: p.y, w: estimateLabelWidth(b.text, 11, 7, 10), h: 18, minZoom: AGE_BADGE_MIN_ZOOM }
            })
    // P50 D-3 단지 영역 배지(겹쳐도 숨기지 않음 — 장애물)·이름(줌 17 이상, 배지 아래, 겹치면 숨김)
    const areaIds = zoom >= FIT_AREA.minZoom ? [...areaDrawnRef.current].filter((fid) => { const p = appByIdRef.current.get(fid); return !!p && bounds.contains([p.lon, p.lat]) }).sort() : []
    const aKey = areaIds.join('|')
    if (aKey !== areaBadgeKey.current) {
      areaBadgeKey.current = aKey
      setAreaBadgeIds(areaIds)
    }
    const areaNameInputs = areaIds.flatMap((fid) => {
      const ap = appByIdRef.current.get(fid)!
      const p = map.project([ap.lon, ap.lat])
      iconBoxes.push({ x: p.x, y: p.y, w: FIT_AREA.badgeSize + 4, h: FIT_AREA.badgeSize + 4 })
      return zoom >= FIT_AREA.nameZoom ? [{ id: `aname:${fid}`, x: p.x, y: p.y + LABEL_H, w: estimateLabelWidth(ap.name), h: LABEL_H, minZoom: FIT_AREA.nameZoom }] : []
    })
    setPlacements(placeLabels([...inputs, ...refInputs, ...aptInputs, ...infraInputs, ...badgeInputs, ...areaNameInputs], zoom, [...obstacles, ...iconBoxes]))
    updateClusters()
  }, [labels, areaLabels, refLabels, aptLabels, infraLabels, updateClusters])
  relayoutRef.current = relayout
  useEffect(() => {
    if (loaded) relayout()
  }, [loaded, relayout])
  // P63-1 결정 G: 고른 단지·"준공 연차 모두 보기"가 바뀌면 연차 배지 자리를 다시 잡는다
  useEffect(() => {
    if (loaded) relayout()
  }, [loaded, relayout, ageBadgesAll, selectedAppId])
  // 하위 분류 필터가 바뀌면 그려진 뒤 클러스터 숫자를 다시 센다 (P19-1)
  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const run = () => updateClusters()
    map.once('idle', run)
    return () => {
      map.off('idle', run)
    }
  }, [loaded, poiSel, updateClusters])

  // ---- 호버·클릭
  const hoverText = useCallback(
    (f: MapGeoJSONFeature): string => {
      const p = propsOf(f)
      if (p.kind === 'cx') {
        const ap = appById.get(p.id)
        const tag = ap ? ` · ${fitStyle(ap.status).label}` : ''
        return `${p.name}${ap?.assetType === 'officetel' ? ' (오피스텔)' : ''}${tag}`
      }
      if (p.kind === 'apartment') return UI.apartment.hover(p.name, (p as ApartmentProps).build_year)
      const r = p as PropediaProps
      const tail = r.verified ? '' : ` · ${UI.map.unverified}`
      if (p.kind === 'project') {
        const line = projects?.find((x) => x.feature_id === p.id)?.hover_line ?? r.short_name ?? p.name
        return `${line}${tail}`
      }
      if (p.kind === 'parcel') return `${p.name} · ${UI.map.inclusion[r.inclusion ?? ''] ?? ''}${tail}`
      const eff = r.effective_from && r.effective_to ? ` · ${dot(r.effective_from)}~${dot(r.effective_to)}` : ''
      return `${p.name}${eff}${tail}`
    },
    [projects, appById],
  )

  /** 생활 인프라 아이콘: 히트 반경 안에서 가장 가까운 것 (보이는 아이콘 레이어만) */
  const iconAt = (pt: { x: number; y: number }): (IconAt & { props: InfraProps }) | null => {
    const map = getMap()
    if (!map) return null
    const ls = Object.keys(ICON_LAYERS).filter((l) => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none')
    if (!ls.length) return null
    const icons: (IconAt & { props: InfraProps })[] = []
    for (const f of map.queryRenderedFeatures([[pt.x - 12, pt.y - 12], [pt.x + 12, pt.y + 12]], { layers: ls })) {
      const id = String(f.properties.id)
      const props = infraById.get(id)
      if (!props) continue
      const p = map.project([props.lon, props.lat])
      icons.push({ id, kind: props.kind, x: p.x, y: p.y, props })
    }
    return iconHit(pt, icons) as (IconAt & { props: InfraProps }) | null
  }
  const infraHover = (p: InfraProps): string => {
    if (p.kind === 'school') return UI.infra.hover.school(p.name, p.level)
    if (p.kind === 'station') return UI.infra.hover.station(p.name, p.lines)
    if (p.kind === 'bus_stop') return UI.infra.hover.bus(p.name, p.ars_no)
    return UI.infra.hover.poi(p.name, catLabel[p.category] ?? p.category)
  }

  /** P50 D-4 누른(올린) 자리의 단지 영역(그려진 채우기 층에서) — 도형 id(cx:… · apt:…)·이름 */
  const areaAt = (pt: { x: number; y: number }): { id: string; kind: 'area'; name: string } | null => {
    const map = getMap()
    if (!map || !areaOn) return null
    const ls = AREA_HIT_LAYERS.filter((l) => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none')
    const f = ls.length ? map.queryRenderedFeatures([pt.x, pt.y], { layers: [...ls] })[0] : undefined
    return f ? { id: String(f.properties.id), kind: 'area', name: String(f.properties.name ?? '') } : null
  }
  const areaHover = (id: string, name: string): string => {
    const ap = appById.get(id)
    return `${name}${ap?.assetType === 'officetel' ? ' (오피스텔)' : ''}${ap ? ` · ${fitStyle(ap.status).label}` : ''}`
  }

  const targetsAt = (e: MapLayerMouseEvent) => {
    const seen = new Set<string>()
    return (e.features ?? [])
      .filter((f) => (HIT_LAYERS as readonly string[]).includes(f.layer.id))
      .filter((f) => {
        const id = propsOf(f).id
        if (seen.has(id)) return false
        seen.add(id)
        return true
      })
  }

  const onMouseMove = (e: MapLayerMouseEvent) => {
    const dongF = e.features?.find((f) => f.layer.id === 'bjd-fill')
    setCursor({ lat: e.lngLat.lat, lon: e.lngLat.lng, dong: (dongF?.properties?.name as string | undefined) ?? null })
    // P39 E-1 강남구 전체에서 지도 위 동 → 목록의 그 줄 강조(지도 쪽은 동 경계선만 진하게)
    if (dash && !bjd) {
      const code = (dongF?.properties?.bjd_code as string | undefined) ?? null
      if (useAppLayer.getState().hoverDong !== code) useAppLayer.setState({ hoverDong: code })
    }
    const st = useMapStore.getState()
    // 아이콘은 면 위에 있으므로 호버는 아이콘 먼저 (P18)
    const ic = st.mapMoving ? null : iconAt(e.point)
    if (ic) {
      setHover({ x: e.point.x, y: e.point.y, text: infraHover(ic.props), id: ic.id })
      if (st.hovered !== ic.id) st.setHovered(ic.id)
      return
    }
    // P50 단지 영역이 먼저(굵은 선 +1px·이름 말풍선)
    const ar = st.mapMoving ? null : areaAt(e.point)
    if (ar) {
      setHover({ x: e.point.x, y: e.point.y, text: areaHover(ar.id, ar.name), id: ar.id })
      if (st.hovered !== ar.id) st.setHovered(ar.id)
      return
    }
    const ts = targetsAt(e).sort((a, b) => (HOVER_ORDER[propsOf(a).kind] ?? 9) - (HOVER_ORDER[propsOf(b).kind] ?? 9))
    const t = ts[0]
    if (!t || st.mapMoving) {
      if (hover) setHover(null)
      if (st.hovered) st.setHovered(null)
      return
    }
    const id = propsOf(t).id
    setHover({ x: e.point.x, y: e.point.y, text: hoverText(t), id })
    if (st.hovered !== id) st.setHovered(id)
  }

  // P48 D130 지도 핀(대시보드 단지)을 고르면 단지 고르는 길 하나(focusComplex: 줌 17, 보이는 영역 가운데). 그 밖 대상은 지금처럼 선택만
  const selectTarget = (id: string, from: 'pin' | 'map-area' = 'pin') => {
    const ap = dash ? appById.get(id) : undefined
    if (ap && from === 'map-area' && focusComplex(ap.complexId, { from: 'map-area' })) return
    if (ap && focusComplex(ap.complexId, { from: 'pin' })) return
    useMapStore.getState().select(parseSelected(id))
  }

  const onClick = (e: MapLayerMouseEvent) => {
    // P39 동 배지(HTML 마커 button)를 누른 것은 지도 클릭(필지 조회)으로 치지 않는다
    if ((e.originalEvent?.target as Element | null)?.closest?.('.map-dong-badge')) return
    const st = useMapStore.getState()
    const map = getMap()
    // 반경 보기 도구 (P18): 누른 지점에 원
    if (st.radiusTool) {
      setPick(null)
      st.setRadius({ lon: e.lngLat.lng, lat: e.lngLat.lat, m: st.radius?.m ?? 500 })
      return
    }
    // 클러스터 원 → 그 묶음이 풀리는 줌으로 확대
    if (map) {
      const cl = [...CLUSTER_LAYERS, APP_CX_CLUSTER_LAYER, APP_CX_PILL_LAYER].filter((l) => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none')
      const c = cl.length ? map.queryRenderedFeatures(e.point, { layers: [...cl] })[0] : undefined
      if (c) {
        const src = map.getSource(c.source) as maplibregl.GeoJSONSource
        void src.getClusterExpansionZoom(Number(c.properties.cluster_id)).then((z) =>
          map.easeTo({ center: (c.geometry as Point).coordinates as [number, number], zoom: Math.min(z + 0.2, MAX_ZOOM), duration: motionMs(500) }),
        )
        return
      }
    }
    const feats = targetsAt(e)
    const ic = iconAt(e.point)
    const targets: { id: string; kind: string }[] = feats.map((f) => ({ id: propsOf(f).id, kind: propsOf(f).kind }))
    if (ic) targets.push({ id: ic.id, kind: ic.kind })
    // P50 D-4 단지 영역(사업·규제 구역보다 먼저 — pick.ts)
    const ar = areaAt(e.point)
    if (ar) targets.push({ id: ar.id, kind: 'area' })
    setBldPopup(null)
    // P37 B-4 미래 덩어리·점선: 핀·도형을 누르지 않았을 때만(핀이 먼저). 점선은 가늘어 둘레 6px 안을 본다
    if (!targets.length && map && useMapStore.getState().futureView === 'plan') {
      // P60 계획 모형 동: "101동 · 약 49층 (고시)" 작은 카드(3D에서만 덩어리가 보임)
      const ml = map.getLayer(MASSING_LAYERS.fill) && map.getLayoutProperty(MASSING_LAYERS.fill, 'visibility') !== 'none' ? map.queryRenderedFeatures(e.point, { layers: [MASSING_LAYERS.fill] })[0] : undefined
      if (ml) {
        setPick(null)
        setBldPopup({ x: e.point.x, y: e.point.y, props: {} as BuildingFeatureProps, massingText: massingPopupText(ml.properties as unknown as MassingBuildingProps) })
        return
      }
      const fl = [FUTURE_LAYERS.fill, FUTURE_LAYERS.outline].filter((l) => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none')
      const box: [[number, number], [number, number]] = [[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]]
      const fh = fl.length ? map.queryRenderedFeatures(box, { layers: fl })[0] : undefined
      if (fh) {
        selectFuture(String(fh.properties.project_id))
        return
      }
    }
    // P35 E-1 3D 건물: 핀·도형을 누르지 않았을 때만. 단지 건물 → 단지 인스펙터(2D와 같음), 일반 건물 → 작은 카드
    if (!targets.length && active3dRef.current && map) {
      const ls = BLD_HIT_LAYERS.filter((l) => map.getLayer(l))
      const b = ls.length ? map.queryRenderedFeatures(e.point, { layers: [...ls] })[0] : undefined
      if (b) {
        const p = b.properties as unknown as BuildingFeatureProps
        const act = buildingClickAction(p, appPoints)
        setPick(null)
        // P63-1 결정 E: 다른 동 건물이면 묻지 않고 그 동으로(지도는 그 자리)
        const own = act.type === 'inspector' ? act.point.bjd : (p.pnu ?? '').slice(0, 10)
        if (dash && /^11680\d{5}$/.test(own) && own !== useAppLayer.getState().bjd) switchDongTo(own)
        if (act.type === 'inspector') useMapStore.getState().select(selectionFor(act.point))
        else setBldPopup({ x: e.point.x, y: e.point.y, props: p })
        return
      }
    }
    const d = decideClick(targets)
    if (pick) {
      setPick(null) // 열린 선택 목록은 바깥을 누르면 닫기만 한다
      if (d.type === 'parcel-lookup') return
    }
    if (d.type === 'parcel-lookup') {
      // 빈 곳 = 필지 조회 (P15). 이전 요청은 취소된다
      void lookupParcelAt(e.lngLat.lat, e.lngLat.lng)
      return
    }
    if (d.type === 'select') {
      setPick(null)
      selectTarget(d.id, ar && ar.id === d.id ? 'map-area' : 'pin')
      return
    }
    const byId = new globalThis.Map<string, { id: string; kind: string; name: string }>(feats.map((f) => [propsOf(f).id, propsOf(f)]))
    if (ic) byId.set(ic.id, ic.props)
    setPick({
      x: e.point.x,
      y: e.point.y,
      items: d.items.map((it) => {
        const p = byId.get(it.id)!
        return { id: p.id, kind: p.kind, name: p.kind === 'project' ? ((p as unknown as PropediaProps).short_name ?? p.name) : p.name }
      }),
    })
  }

  useEffect(() => {
    if (!pick) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPick(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pick])

  const interactive = useMemo(
    () => [...(dongs ? ['bjd-fill'] : []), ...HIT_LAYERS.filter((l) => style.layers.some((x) => x.id === l))],
    [dongs, style],
  )

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      data-testid="map"
      {...{ [READY_ATTR.ready]: '0', [READY_ATTR.view]: '2d' }}
      role="region"
      aria-label="지도"
      data-basemap={basemap}
      data-layers={style.layers.map((l) => l.id).join(',')}
      // P39 F-3 준비 표시: 지도 범위(gu | dong:<코드>) — 캡처는 이 값을 기다린다
      data-scope={bjd ? `dong:${bjd}` : 'gu'}
      // P39 F-3 그려진 동 배지 수(구 전체·줌 14 미만이면 14, 그 밖 0)와 숫자만으로도 겹친 쌍 수
      data-dong-badges={badges.length}
      data-dong-badge-overlaps={badges.length ? badgeCompact.overlaps : 0}
      // P50 준비 표시: 영역으로 그린 단지 수(영역을 그리지 않으면 0)
      data-fit-areas={areaOn ? areas.drawn.size : 0}
    >
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        mapStyle={style}
        initialViewState={
          initialCamera.current
            ? { longitude: initialCamera.current.lon, latitude: initialCamera.current.lat, zoom: initialCamera.current.zoom }
            : { longitude: 127.06, latitude: 37.49, zoom: 12 }
        }
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        maxPitch={MAX_PITCH_3D}
        // P35 C-2: 3D에서만 Ctrl+끌기·오른쪽 끌기로 회전·기울이기(2D는 북쪽 위 고정)
        dragRotate={active3d}
        pitchWithRotate={active3d}
        touchPitch={active3d}
        attributionControl={false}
        interactiveLayerIds={interactive}
        cursor={radiusTool ? 'crosshair' : hover ? 'pointer' : 'default'}
        onMouseMove={onMouseMove}
        onMouseOut={() => {
          setCursor(null)
          setHover(null)
        }}
        onClick={onClick}
        // P51 D153 WMS 그림 실패는 지도를 만들 때부터 센다(주소 layers=로 켜 두면 첫 그림이 load 전에 실패할 수 있음). 그 밖 오류는 지금처럼 콘솔에
        // P63-2d: 배경 타일 실패도 같은 자리에서 센다 — 전에는 onLoad 안의 map.on('error')라, 가짜 응답처럼 빨리 실패한 첫 타일들이 load 전에 지나가 연속 실패 수가 5에 못 미치면 안내가 안 떴다
        onError={(e) => {
          const sid = (e as unknown as { sourceId?: string }).sourceId
          if (sid && isWmsId(sid)) useWmsStatus.getState().tile(sid, false)
          else if (isBasemapSource(sid)) setBasemapNotice(basemapTracker.current!.failure())
          else console.error(e.error)
        }}
        onSourceData={(ev) => {
          const e = ev as unknown as { sourceId?: string; tile?: unknown }
          if (e.tile && isBasemapSource(e.sourceId)) basemapTracker.current!.success()
          else if (e.tile) useWmsStatus.getState().tile(e.sourceId, true)
        }}
        onMoveStart={() => {
          cancelFollow()
          setMapMoving(true)
          setHover(null)
          setPick(null)
          setBldPopup(null)
          containerRef.current?.setAttribute(READY_ATTR.ready, '0')
        }}
        onMoveEnd={(e) => {
          setMapMoving(false)
          const c = e.target.getCenter()
          useMapStore.getState().setCamera({ lon: c.lng, lat: c.lat, zoom: e.target.getZoom() })
          useMapStore.getState().setZoom(e.target.getZoom())
          relayout()
          layoutBadges()
          scheduleFollow()
          updateViewDongs()
        }}
        onLoad={() => {
          const map = getMap()
          // 규제 구역 빗금: 스타일이 바뀌어도(배경 전환) 없으면 다시 넣는다
          // P33: 의제처리구역 45° 빗금도 같은 방식(코드로 만든 작은 그림, src/config/mapStyles.ts ZONE_STYLE.deemedZone.hatch)
          const addHatch = () => {
            if (map && !map.hasImage(HATCH_ID)) map.addImage(HATCH_ID, hatchImage(colors.regulation))
            for (const h of ZONE_HATCHES)
              if (map && !map.hasImage(h.imageId)) map.addImage(h.imageId, hatchImage(h.color, h.size, h.lineWidth, h.alpha))
            // P33 F 버스 노선 방향 화살표
            if (map && !map.hasImage(ROUTE_ARROW_IMAGE)) map.addImage(ROUTE_ARROW_IMAGE, arrowImage())
          }
          addHatch()
          map?.on('styleimagemissing', (e: { id: string }) => {
            if (e.id === HATCH_ID || e.id === ROUTE_ARROW_IMAGE || ZONE_HATCHES.some((h) => h.imageId === e.id)) addHatch()
            else if (map && CHIP_IDS.has(e.id) && chipsRef.current) addChips(map, chipsRef.current, e.id)
            // P52 D167 유리 상자 그림: 처음 필요할 때 캔버스로 그려 넣는다(이름에 칸 수·바탕·배율이 들어 있다)
            else if (map) addPillImage(map, e.id)
          })
          // 생활 인프라 칩 (P18): 한 번 만들어 두고, 스타일이 바뀌어 빠지면 위에서 다시 넣는다
          chipImages()
            .then((imgs) => {
              chipsRef.current = imgs
              if (map) addChips(map, imgs)
            })
            .catch((err: Error) => setLoadError(`${UI.infra.loadError} (${err.message})`))
          // P13·P42f: 배경 타일을 못 받으면(키 미등록 주소 등) 배경 없이 그리고, 연속 실패가 기준에 닿으면 안내 한 번 —
          //   P63-2d부터 실패·성공은 지도를 만들 때부터 <Map onError·onSourceData>가 센다(load 전 실패를 놓치지 않게, 두 번 세지 않게 여기서는 빼냄)
          map?.on('idle', () => {
            if (applyPending.current) applyState()
            updateClusters()
            updateMarkersRef.current()
          })
          // 점검 스크립트(tests/ui_check_map.py)가 페인트·렌더된 도형을 확인할 수 있게: 개발 서버 또는 ?debug=1일 때만
          if (exposeMap()) (window as unknown as { __propediaMap?: unknown }).__propediaMap = map
          if (map) useMapStore.getState().setZoom(map.getZoom())
          setLoaded(true)
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        {areaLabels.map((l) => {
          const pl = placements[l.id]
          if (pl && !pl.visible) return null
          // 선택한 사업·규제는 콜아웃(P16)이 같은 내용을 보여 주므로 라벨을 숨긴다
          if (selected && featureId(selected) === l.id) return null
          return (
            <Marker key={l.id} longitude={l.at[0]} latitude={l.at[1]} anchor="center" offset={pl ? [pl.dx, pl.dy] : [0, 0]}>
              <span
                className={`map-area-label map-area-label--${l.kind}`}
                data-testid="area-label"
                data-kind={l.kind}
                data-anchor={pl?.anchor ?? 'center'}
                data-dim={l.dim ? '1' : '0'}
                data-id={l.id}
                style={l.dim ? { opacity: 0.55 } : undefined}
              >
                {l.text}
              </span>
            </Marker>
          )
        })}
        {aptLabels.map((l) => {
          const pl = placements[l.id]
          if (!pl || !pl.visible) return null
          if (selected && featureId(selected) === l.id) return null
          return (
            <Marker key={l.id} longitude={l.at[0]} latitude={l.at[1]} anchor="center" offset={[pl.dx, pl.dy]}>
              <span className="map-area-label map-area-label--apartment" data-testid="apartment-label">{l.text}</span>
            </Marker>
          )
        })}
        {refLabels.map((l) => {
          const pl = placements[l.id]
          if (!pl || !pl.visible) return null
          return (
            <Marker key={l.id} longitude={l.at[0]} latitude={l.at[1]} anchor="center" offset={[pl.dx, pl.dy]}>
              <span className="map-area-label map-area-label--reference" data-testid="ref-label" data-layer={l.layer}>
                {l.text}
              </span>
            </Marker>
          )
        })}
        {infraLabels.map((l) => {
          const pl = placements[l.id]
          if (!pl || !pl.visible) return null
          return (
            <Marker key={l.id} longitude={l.at[0]} latitude={l.at[1]} anchor="center" offset={[pl.dx, pl.dy + 20]}>
              <span className={`map-infra-label map-infra-label--${l.kind}`} data-testid="infra-label" data-kind={l.kind}>{l.text}</span>
            </Marker>
          )
        })}
        {clusters.map((c) =>
          c.fitText !== undefined ? (
            <Marker key={c.key} longitude={c.lon} latitude={c.lat} anchor="center" style={{ pointerEvents: 'none' }}>
              <span className="map-fit-cluster" data-testid="fit-cluster" aria-label={`단지 ${c.n}곳: ${c.fitText}`}>
                {c.fitText}
              </span>
            </Marker>
          ) : (
            <Marker key={c.key} longitude={c.lon} latitude={c.lat} anchor="center" style={{ pointerEvents: 'none' }}>
              <span className="map-cluster-count" data-testid="cluster-count" data-source={c.source} aria-label={UI.infra.cluster(c.n)}>
                {c.n.toLocaleString('ko-KR')}
              </span>
            </Marker>
          ),
        )}
        {/* P32 C-1 핀 아이콘(✓ ! ✕ ?): 묶음 밖으로 그려진 핀에만, 누르기는 지도 원이 받는다 */}
        {appPoints
            .filter((p) => {
              const id = `${selectionFor(p).kind}:${selectionFor(p).id}`
              return fitShown.has(id) && pinIconIds.has(id)
            })
            .map((p) => {
              const st = colorMode === 'age' ? ageStyle(p.age ?? 'unknown') : fitStyle(p.status)
              const id = `${selectionFor(p).kind}:${selectionFor(p).id}`
              const sel = selected ? featureId(selected) === id : false
              return (
                <Marker key={`fit-${p.complexId}`} longitude={p.lon} latitude={p.lat} anchor="center" style={{ pointerEvents: 'none' }}>
                  <span
                    className={`map-fit-icon${sel ? ' map-fit-icon--sel' : ''}`}
                    data-testid="fit-pin-icon"
                    data-status={p.status}
                    data-age={p.age ?? 'unknown'}
                    data-mode={colorMode}
                    style={{ color: st.ink }}
                    aria-hidden="true"
                  >
                    {st.icon}
                  </span>
                </Marker>
              )
            })}
        {/* P34 E-3 줌 16 이상 나이 배지("30년+"): 색 기준과 관계없이, 겹치면 숨김(라벨 배치 placeLabels) */}
        {appPoints.map((p) => {
          const id = `${selectionFor(p).kind}:${selectionFor(p).id}`
          const pl = placements[`age:${id}`]
          const text = ageBadgeText(p.age ?? 'unknown', ageThresholds)
          // P50: 영역으로 그린 단지도(핀 대신 기호 배지) — 나이 배지는 색 기준·표시 방식과 관계없이(P34)
          if (!ageBadgeShown(id)) return null
          if (!pl || !pl.visible || !text || !fitShown.has(id) || !(pinIconIds.has(id) || (areaOn && areas.drawn.has(id)))) return null
          return (
            <Marker key={`age-${p.complexId}`} longitude={p.lon} latitude={p.lat} anchor="center" offset={[pl.dx, pl.dy]} style={{ pointerEvents: 'none' }}>
              <span className="map-age-badge" data-testid="age-badge" data-age={p.age} style={{ color: ageStyle(p.age ?? 'unknown').fill }} title={ageLabel(p.age ?? 'unknown', ageThresholds)}>
                {text}
              </span>
            </Marker>
          )
        })}
        {/* P14 관심(즐겨찾기) 별. P43 C-3: 대시보드에서는 핀이 그려진 단지에만(구 전체·줌 14 미만 동 배지 화면에서 별만 떠 있지 않게), 핀 크기는 그대로 */}
        {/* P50 D-3 단지 영역 기호 배지(16px, 흰 받침 + 신호등 기호, 관심 단지는 ★) + 줌 17 이상 이름. 누르면 그 단지(focusComplex 'map-area') */}
        {areaOn &&
          areaBadgeIds.map((fid) => {
            const p = appById.get(fid)
            if (!p) return null
            const st = fitStyle(p.status)
            const fav = favoriteIds.includes(p.complexId)
            const sel = selected ? featureId(selected) === fid : false
            const pl = placements[`aname:${fid}`]
            return (
              <Marker key={`area-${p.complexId}`} longitude={p.lon} latitude={p.lat} anchor="center">
                <span className="map-area-badge-wrap">
                <button
                  type="button"
                  className={`map-area-badge${sel ? ' map-area-badge--sel' : ''}`}
                  data-testid="area-badge"
                  data-status={p.status}
                  data-id={p.complexId}
                  data-fav={fav ? '1' : '0'}
                  style={{ color: st.fill }}
                  aria-label={areaBadgeLabel(p.name, p.status, fav)}
                  onClick={(e) => {
                    e.stopPropagation()
                    focusComplex(p.complexId, { from: 'map-area' })
                  }}
                >
                  <span aria-hidden="true">{st.icon}</span>
                  {fav && <span className="map-area-badge-star" aria-hidden="true">★</span>}
                </button>
                {pl?.visible && (
                  <span
                    className="map-area-label map-area-label--apartment map-area-name"
                    data-testid="area-name"
                    style={{ transform: `translate(calc(-50% + ${pl.dx}px), calc(-50% + ${pl.dy + LABEL_H}px))` }}
                  >
                    {p.name}
                  </span>
                )}
                </span>
              </Marker>
            )
          })}
        {starsOnShownPins(favPoints, (p) => `${selectionFor(p).kind}:${selectionFor(p).id}`, fitShown, dash)
          .filter((p) => !(areaOn && areas.drawn.has(`${selectionFor(p).kind}:${selectionFor(p).id}`)))
          .map((p) => (
            <Marker key={`fav-${p.complexId}`} longitude={p.lon} latitude={p.lat} anchor="bottom" offset={[0, -6]} style={{ pointerEvents: 'none' }}>
              <span className="map-fav-star" data-testid="fav-star-marker" data-id={p.complexId} aria-label={`${dash ? '관심 단지' : '즐겨찾기'} ${p.name}`}>★</span>
            </Marker>
          ))}
        {brokerDots.map((b) => (
          <Marker key={`broker-${b.id}`} longitude={b.lon} latitude={b.lat} anchor="center" style={{ pointerEvents: 'none' }}>
            <span className="map-broker-dot" data-testid="broker-dot" aria-hidden="true" style={{ background: BROKER_DOT_STYLE.fill, borderColor: BROKER_DOT_STYLE.ring }} />
          </Marker>
        ))}
        {parcel.status === 'loading' && parcel.point && (
          <Marker longitude={parcel.point[0]} latitude={parcel.point[1]} anchor="bottom">
            <span className="map-area-label" role="status" data-testid="parcel-loading-marker">{UI.parcel.loading}</span>
          </Marker>
        )}
        {/* P39 F-1 강남구 전체·줌 14 미만: 동 이름 라벨 대신 동 배지(button, 누르면 동 들어가기). 그 밖에는 동 이름 라벨 그대로 */}
        {badges.length
          ? badges.map((b) => {
              const compact = badgeCompact.compact.has(b.code)
              return (
                <Marker key={`badge-${b.code}`} longitude={b.at[0]} latitude={b.at[1]} anchor="center">
                  <DongBadge
                    b={b}
                    compact={compact}
                    hovered={hoverDong === b.code}
                    colorOf={(cat) => (dongCounts?.mode === 'age' ? ageStyle(cat as AgeClass).fill : fitStyle(cat as FitStatus).fill)}
                  />
                </Marker>
              )
            })
          : labels.map((l) => (
              <Marker key={l.id} longitude={l.at[0]} latitude={l.at[1]} anchor="center">
                <span className="map-dong-label" data-testid="dong-label" data-focus={bjd ? (l.id === bjd ? 'on' : 'off') : undefined}>
                  {l.name}
                </span>
              </Marker>
            ))}
        {searchHit?.point && !searchHasParcel && (
          <Marker longitude={searchHit.point[0]} latitude={searchHit.point[1]} anchor="bottom">
            <span className="map-search-pin" data-testid="search-pin" aria-label={`${UI.map.searchPin}: ${searchHit.label}`}>
              <MapPin size={28} aria-hidden="true" />
            </span>
          </Marker>
        )}
        {/* P37 미래 사업 라벨(계획 보기, HTML 마커) */}
        {planOn && futureLabels.length > 0 && (
          <Suspense fallback={null}>
            <FutureLabels labels={futureLabels} onSelect={selectFuture} />
          </Suspense>
        )}
      </Map>
      {/* 진짜 흐림은 지도 바로 위, 콜아웃·버튼·패널 아래 */}
      {blur.on && dongF && <FocusBlur getMap={getMap} loaded={loaded} dong={dongF as Feature<FocusArea>} px={blur.px} />}
      <Callout getMap={getMap} loaded={loaded} insets={insets} />
      {/* P63-1 결정 E 동을 따라 바꿨을 때 위쪽 알림(대시보드만) */}
      {dash && <DongSwitchNotice left={insets.left + 12} top={insets.top + 56} />}

      {/* P35 3D 건물(3D를 처음 켤 때 묶음을 받고, 2D로 돌아가도 남겨 둠 — 레이어만 숨김) */}
      {manifest && (active3d || shown3d.current) && (
        <Suspense fallback={null}>
          <Buildings3D
            getMap={getMapStable}
            loaded={loaded}
            active={active3d}
            bjd={bjd}
            manifest={manifest}
            complexId={selectedComplexId}
            onSlow={() => useMapStore.getState().fallbackSlow3d()}
            demolish={demolish}
            hidden={massingHidden}
            viewDongs={viewDongs}
          />
        </Suspense>
      )}
      {/* P37 미래 건물 레이어(그릴 미래 사업이 있을 때만 묶음을 받고, 도형 파일은 계획 보기를 처음 켤 때) */}
      {future.status === 'ready' && (
        <Suspense fallback={null}>
          <FutureLayer
            getMap={getMapStable}
            loaded={loaded}
            view={planOn ? 'plan' : 'now'}
            is3d={active3d}
            onDrawn={(n) => useMapStore.getState().setFutureDrawn(n)}
            opaque={rtOn}
          />
        </Suspense>
      )}
      {/* P50 2D 단지 영역 층(대시보드에서 줌 15에 처음 들어갈 때 파일을 받는다) */}
      {areas.data && (
        <FitAreaLayer
          getMap={getMapStable}
          loaded={loaded}
          data={areas.data}
          groups={areas.groups}
          selectedFid={selected ? featureId(selected) : null}
          hoveredFid={hover?.id ?? null}
          visible={areaOn}
          selectedColor={hl.selected}
        />
      )}
      <FitLegend
        insets={insets}
        areaSourceLines={areaOn ? areaSourceLine(areas.counts, areas.dates) : undefined}
        extra={
          <>
            <MapMarksLegend />
            {active3d && (
              <Suspense fallback={null}>
                <Legend3DRow />
              </Suspense>
            )}
            {planOn && future.file && (
              <Suspense fallback={null}>
                <FutureLegendRows floorRule={future.file.floor_height_rule} />
              </Suspense>
            )}
          </>
        }
      />
      {/* P37 C-2 계획 보기 고지(닫기 없음) + 검토 전 사업이 보이면 배지(H-56 미리보기 조건) */}
      {planOn && <FutureNotice projects={futureProjects} insets={insets} />}
      <MapControls insets={insets} basemapNotice={basemapNotice} onDismissBasemapNotice={dismissBasemapNotice} onNorthUp={northUp} />
      {/* P35 E-1 건물 정보 카드: 범례·버튼 위, 보이는 지도 영역 안으로 자리 맞춤 */}
      {bldPopup && manifest && active3d && (
        <Suspense fallback={null}>
          <BuildingPopup
            popup={bldPopup}
            asOf={manifest.as_of}
            onClose={() => setBldPopup(null)}
            area={{ w: containerRef.current?.clientWidth ?? 0, h: containerRef.current?.clientHeight ?? 0, insets }}
          />
        </Suspense>
      )}
      {MAP_FLAGS.busRoute && <RouteChip insets={insets} routes={infra.routes} />}
      {MAP_FLAGS.radius && <RadiusPanel insets={insets} infra={infra} apartments={apartments} projects={propedia.project ?? null} />}

      {/* 도형 없는 규제의 적용 범위 표시 (P20) */}
      {scope && (
        <GlassPanel
          role="status"
          data-testid="scope-label"
          data-level={scope.level}
          className="pointer-events-none absolute -translate-x-1/2 px-3 py-1.5 text-xs font-semibold"
          style={{ top: insets.top + 8, left: `calc(${insets.left}px + (100% - ${insets.left + insets.right}px) / 2)`, borderRadius: 999 }}
        >
          {scope.label}
        </GlassPanel>
      )}

      {/* 호버 툴팁 (이동 중 숨김) */}
      {hover && !mapMoving && (
        <GlassPanel
          role="tooltip"
          data-testid="map-tooltip"
          className="map-tooltip pointer-events-none absolute px-3 py-1.5 text-xs"
          style={{ left: hover.x + 14, top: hover.y + 14, borderRadius: 10, maxWidth: 360 }}
        >
          {hover.text}
        </GlassPanel>
      )}

      {/* 한 지점에 둘 이상 겹치면 선택 목록 */}
      {pick && (
        <GlassPanel
          role="menu"
          aria-label={UI.map.pickTitle}
          data-testid="pick-list"
          className="absolute p-1.5 text-sm"
          style={{ left: pick.x + 8, top: pick.y + 8, borderRadius: 12, minWidth: 220 }}
        >
          <p className="px-2 py-1 text-xs text-ink-muted">{UI.map.pickTitle}</p>
          {pick.items.map((it) => (
            <button
              key={it.id}
              role="menuitem"
              data-testid="pick-item"
              data-id={it.id}
              onClick={() => {
                selectTarget(it.id)
                setPick(null)
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-brand-indigo/10"
            >
              <span className="text-xs text-ink-muted">{UI.map.pickKind[it.kind]}</span>
              <span className="truncate">{it.name}</span>
            </button>
          ))}
        </GlassPanel>
      )}

      {/* 커서 위치 표시줄 */}
      <div
        data-testid="cursor-bar"
        className="glass pointer-events-none absolute px-3 py-1 text-xs"
        style={{ left: insets.left, bottom: insets.bottom, borderRadius: 999 }}
      >
        {cursor
          ? `위도 ${cursor.lat.toFixed(5)} · 경도 ${cursor.lon.toFixed(5)} · ${cursor.dong ?? '강남구 밖'}`
          : '지도 위에 커서를 올리면 위치가 표시됩니다'}
      </div>

      {/* 출처 (우하단) */}
      <div
        data-testid="attribution"
        className="glass pointer-events-none absolute px-3 py-1 text-right text-xs"
        // 참고 레이어 출처가 붙으면 길어진다: 왼쪽 커서 표시줄(약 280px)과 패널을 피해 줄을 바꾼다
        // 1024px 미만(P20)은 커서 표시줄이 없으므로 화면 폭 안에서만 줄을 바꾼다
        style={{ right: insets.right, bottom: insets.bottom, borderRadius: 12,
          maxWidth: `calc(100% - ${insets.left + insets.right + (window.innerWidth < 1024 ? 0 : 280)}px)` }}
      >
        {[ATTRIBUTION, ...refAttributions((id) => layerStates[id].visible)].join(' · ')}
      </div>

      {loadError && (
        <div role="alert" className="glass absolute px-4 py-2 text-sm" style={{ left: insets.left, top: insets.top }}>
          {loadError}
        </div>
      )}
    </div>
  )
}
