/**
 * P32 C 단지 신호등 핀(순수 함수·상수). 색은 config/colors.ts fitStatus만(lib/fitView fitStyle) — 범례와 같은 상수.
 * - 핀: 지름 28px(반지름 12 + 흰 테두리 2) + 바깥 진한 선 1px(밑에 반지름 15 원), 누르는 영역 44px(투명 원 반지름 22)
 * - 고른 단지: 36px(반지름 16 + 테두리 2) + 후광(브랜드 강조 색, 반지름 26)
 * - 아이콘(✓ ! ✕ ?)은 스타일에 글꼴(glyphs)이 없어 HTML 마커로 그린다(MapView, 묶음이 풀린 줌에서만)
 * - 줌을 낮추면 묶음(MapLibre cluster) + clusterProperties로 색별 합계 → "초록 3 · 노랑 5"(0인 색은 생략)
 * - P34 색 기준 전환: 점마다 신호등 상태(status)와 건물 나이(age)를 함께 싣고, 지금 색 기준의 값을 cat에 넣어 칠한다(두 값의 이름이 겹치지 않음).
 *   묶음은 8개 합계를 모두 세고 글자는 색 기준에 맞춰 고른다. 줌 16 이상 나이 배지("30년+")는 MapView가 HTML 마커로 그린다(AGE_BADGE_MIN_ZOOM).
 */
import type { FeatureCollection } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import { INK_DARK } from '../../../config/colors'
import { FIT_COLOR_NAME, FIT_STATUSES, type FitStatus } from '../../../engine/fit'
import { AGE_CLASSES, type AgeClass, type AgeThresholds } from '../../../engine/age'
import { fitStyle } from '../../../lib/fitView'
import { ageClusterText, ageStyle } from '../../../lib/ageView'
import type { MapColorMode } from '../../../store/uiPrefs'
import { selectionFor, type AppPoint } from '../state/appLayer'
import { PILL_SORT_KEY } from './fitPills'

export const FIT_PIN = {
  /** 핀 지름(px) = (radius + border) × 2 */
  diameter: 28,
  radius: 12,
  border: 2,
  outline: 1,
  /** 누르는 영역 지름(px) */
  hit: 44,
  selectedDiameter: 36,
  haloRadius: 26,
  /** 이 줌 이하에서 묶는다(이보다 크면 핀 하나씩 + 아이콘) */
  clusterMaxZoom: 14,
  clusterRadius: 40,
} as const

/** P34 E-3 나이 배지가 보이는 줌(이상). 색 기준과 관계없이 보인다 */
export const AGE_BADGE_MIN_ZOOM = 16

export const APP_CX_SOURCE = 'app-cx'
export const APP_CX_LAYERS = ['app-cx-cluster', 'app-cx-pill', 'app-cx-outline', 'app-cx-circle', 'app-cx-hit', 'app-cx-halo', 'app-cx-selected'] as const
export const APP_CX_HIT_LAYER = 'app-cx-hit'
export const APP_CX_CLUSTER_LAYER = 'app-cx-cluster'
/** P52 D166 유리 상자(기호 층, 조건 비교 색 기준일 때. 건물 나이 기준은 원 + 글자 그대로) */
export const APP_CX_PILL_LAYER = 'app-cx-pill'
/** P52 D168 멀리 보기에서도 늘 보이는 핀(고른 단지)과 범례 스위치로 켠 빨강·회색 핀 — 묶지 않는 소스 */
export const APP_CX_EXTRA_SOURCE = 'app-cx-x'
export const APP_CX_EXTRA_LAYERS = ['app-cx-x-outline', 'app-cx-x-circle', 'app-cx-x-hit', 'app-cx-x-halo', 'app-cx-x-selected'] as const
export const APP_CX_EXTRA_HIT_LAYER = 'app-cx-x-hit'
/** 핀 원(아이콘 마커·준비 표시가 읽는 층) */
export const APP_CX_CIRCLE_LAYERS = ['app-cx-circle', 'app-cx-x-circle'] as const

/**
 * P52 D168 멀리 보기(줌 15 미만, 조건 비교 색 기준)에서 핀 자료를 둘로 나눈다.
 * - 묶는 소스(clustered): 초록·파랑·노랑만 — 빨강·회색은 묶음 계산에서 빠져 유리 상자 수에 들어가지 않고, 빨강·회색만 있는 곳에 빈 묶음이 생기지 않는다.
 * - 묶지 않는 소스(extra): 고른 단지(색과 상관없이 — 검색·'동별' 목록·조건 맞춤순 줄은 모두 focusComplex로 고르기라 같은 길)
 *   + 범례 스위치로 켠 빨강·회색. 고른 단지는 묶는 소스에서 빼서 묶음 안으로 사라지지 않게 한다.
 * 가까이(줌 15 이상)·건물 나이 기준은 지금 그대로(모두 묶는 소스, extra 비움). 판정·자료는 바꾸지 않고 화면에서 숨기기만 한다.
 */
export function splitFarPins(
  fc: FeatureCollection,
  o: { far: boolean; mode: MapColorMode; showRed: boolean; showGray: boolean; keepId: string | null },
): { clustered: FeatureCollection; extra: FeatureCollection } {
  if (!o.far || o.mode !== 'fit') return { clustered: fc, extra: EMPTY_FC }
  const clustered: FeatureCollection['features'] = []
  const extra: FeatureCollection['features'] = []
  for (const f of fc.features) {
    const st = String(f.properties?.status ?? '')
    const id = String(f.properties?.id ?? '')
    if (o.keepId && id === o.keepId) extra.push(f)
    else if (st === 'red') {
      if (o.showRed) extra.push(f)
    } else if (st === 'gray') {
      if (o.showGray) extra.push(f)
    } else clustered.push(f)
  }
  return { clustered: { type: 'FeatureCollection', features: clustered }, extra: { type: 'FeatureCollection', features: extra } }
}

const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] }

/** 색 기준에 따른 값(cat): 조건 비교면 신호등 상태, 건물 나이면 나이 구분. 핀·묶음·P35 3D 단지 건물이 같이 쓴다 */
export function pinCat(mode: MapColorMode, status: FitStatus, age: AgeClass | undefined): FitStatus | AgeClass {
  return mode === 'age' ? (age ?? 'unknown') : status
}

/** cat → 채움 색(범례와 같은 fitStyle·ageStyle). 식(catColorExpr)과 같은 표에서 나온다 */
export function catFill(cat: FitStatus | AgeClass): string {
  return (FIT_STATUSES as readonly string[]).includes(cat) ? fitStyle(cat as FitStatus).fill : ageStyle(cat as AgeClass).fill
}

/** cat 값을 읽는 식(점 속성 ['get','cat'] 또는 3D 건물 ['feature-state','cat']) → 채움 색 식. 신호등 4개·나이 4개 이름이 겹치지 않는다 */
export const catColorExpr = (getter: unknown[]): unknown[] => [
  'match',
  getter,
  ...FIT_STATUSES.filter((s) => s !== 'gray').flatMap((s) => [s, catFill(s)]),
  ...AGE_CLASSES.flatMap((c) => [c, catFill(c)]),
  catFill('gray'),
]

/** 지금 색 기준의 값(cat) → 채움 색 식(범례와 같은 fitStyle·ageStyle) */
export const fitColorExpr = (): unknown[] => catColorExpr(['get', 'cat'])

/** 묶음 합계: 신호등 상태별(status)·나이 구분별(age) 모두 */
export const fitClusterProperties = (): Record<string, unknown[]> =>
  Object.fromEntries([
    ...FIT_STATUSES.map((s) => [s, ['+', ['case', ['==', ['get', 'status'], s], 1, 0]]]),
    ...AGE_CLASSES.map((c) => [c, ['+', ['case', ['==', ['get', 'age'], c], 1, 0]]]),
  ])

/** 색 기준에 맞는 묶음 글자 */
export function pinClusterText(props: Record<string, unknown>, mode: MapColorMode, t: AgeThresholds | null): string {
  return mode === 'age' ? ageClusterText(props as Partial<Record<AgeClass, unknown>>, t) : fitClusterText(props as Partial<Record<FitStatus, unknown>>)
}

/** 묶음 글자 "초록 3 · 노랑 5"(0인 색은 생략) */
export function fitClusterText(props: Partial<Record<FitStatus, unknown>>): string {
  return FIT_STATUSES.map((s) => [s, Number(props[s] ?? 0)] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${FIT_COLOR_NAME[s]} ${n}`)
    .join(' · ')
}

/**
 * 지도에 넣을 점(고른 동 안, 지금 색 기준의 범례 필터가 있으면 그 값만).
 * P39: 동 자리에 동 코드 묶음(Set)을 주면 그 동들(동 범위 = 그 동 + 이웃 동)의 단지를 넣는다. null = 모든 동(강남구 전체).
 */
export function appCxFeatures(
  points: readonly AppPoint[],
  bjd: string | null | ReadonlySet<string>,
  filter: readonly FitStatus[],
  mode: MapColorMode = 'fit',
  ageFilter: readonly AgeClass[] = [],
): FeatureCollection {
  const on = mode === 'fit' && filter.length ? new Set<string>(filter) : mode === 'age' && ageFilter.length ? new Set<string>(ageFilter) : null
  const inScope = (b: string) => (bjd === null ? true : typeof bjd === 'string' ? b === bjd : bjd.has(b))
  return {
    type: 'FeatureCollection',
    features: points
      .filter((p) => inScope(p.bjd) && (!on || on.has(mode === 'age' ? (p.age ?? 'unknown') : p.status)))
      .map((p) => {
        const s = selectionFor(p)
        const age = p.age ?? 'unknown'
        return {
          type: 'Feature',
          properties: { id: `${s.kind}:${s.id}`, kind: 'cx', name: p.name, status: p.status, age, cat: pinCat(mode, p.status, age), asset: p.assetType },
          geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
        }
      }),
  }
}

export function appCxSource(data: FeatureCollection) {
  return {
    type: 'geojson' as const,
    data,
    promoteId: 'id',
    cluster: true,
    clusterMaxZoom: FIT_PIN.clusterMaxZoom,
    clusterRadius: FIT_PIN.clusterRadius,
    clusterProperties: fitClusterProperties(),
  }
}

const POINT = ['!', ['has', 'point_count']]

/** P52 묶지 않는 소스(늘 보이는 핀) */
export function appCxExtraSource(data: FeatureCollection) {
  return { type: 'geojson' as const, data, promoteId: 'id' }
}

/**
 * P52 D166·D167 유리 상자 기호 층. 그림은 MapView가 styleimagemissing에서 만든다(pillImage.ts).
 * 겹침: icon-allow-overlap false(기호 층 기본값 — 겹치면 sort key가 작은 상자가 남는다). 처음 상태는 조건 비교·파랑 칸 없음·기본 바탕.
 */
export function appCxPillLayer(iconExpr: unknown[], filter: unknown[], sortKey: unknown[], visible: boolean): LayerSpecification {
  return {
    id: APP_CX_PILL_LAYER, type: 'symbol', source: APP_CX_SOURCE, filter: filter as never,
    layout: {
      'icon-image': iconExpr as never,
      'icon-allow-overlap': false,
      'icon-ignore-placement': false,
      'symbol-sort-key': sortKey as never,
      'icon-pitch-alignment': 'viewport',
      visibility: visible ? 'visible' : 'none',
    },
  } as LayerSpecification
}

/** 핀 층(바깥 선·원·누르는 영역·후광·고른 단지) — 묶는 소스(app-cx)와 묶지 않는 소스(app-cx-x)가 같은 모양 */
function pinLayers(prefix: string, source: string, selectedColor: string, selectedFilter: unknown[], pointFilter: unknown[] | null): Record<string, unknown>[] {
  const pin = FIT_PIN
  const f = pointFilter ? { filter: pointFilter as never } : {}
  return [
    {
      id: `${prefix}-outline`, type: 'circle', source, ...f,
      paint: { 'circle-radius': pin.radius + pin.border + pin.outline, 'circle-color': INK_DARK, 'circle-opacity': 0.75, 'circle-pitch-alignment': 'map' },
    },
    {
      id: `${prefix}-circle`, type: 'circle', source, ...f,
      paint: {
        'circle-radius': pin.radius,
        'circle-color': fitColorExpr() as never,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': pin.border,
        'circle-pitch-alignment': 'map',
      },
    },
    {
      id: `${prefix}-hit`, type: 'circle', source, ...f,
      paint: { 'circle-radius': pin.hit / 2, 'circle-color': '#ffffff', 'circle-opacity': 0, 'circle-pitch-alignment': 'map' },
    },
    {
      id: `${prefix}-halo`, type: 'circle', source, filter: selectedFilter as never,
      paint: { 'circle-radius': pin.haloRadius, 'circle-color': selectedColor, 'circle-opacity': 0.25, 'circle-blur': 0.4, 'circle-pitch-alignment': 'map' },
    },
    {
      id: `${prefix}-selected`, type: 'circle', source, filter: selectedFilter as never,
      paint: {
        'circle-radius': pin.selectedDiameter / 2 - pin.border,
        'circle-color': fitColorExpr() as never,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': pin.border,
        'circle-pitch-alignment': 'map',
      },
    },
  ]
}

/** P52 묶지 않는 소스 층(아래 → 위). selectedFilter는 MapView가 고른 단지 id 필터를 넣는다 */
export function appCxExtraLayers(selectedColor: string, selectedFilter: unknown[]): LayerSpecification[] {
  return pinLayers('app-cx-x', APP_CX_EXTRA_SOURCE, selectedColor, selectedFilter, null) as LayerSpecification[]
}

/** 레이어(아래 → 위). selectedFilter는 MapView가 고른 단지 id 필터를 넣는다. pill = 유리 상자 층(조건 비교일 때 보임) */
export function appCxLayers(selectedColor: string, selectedFilter: unknown[], pill?: { iconExpr: unknown[]; filter: unknown[]; visible: boolean }): LayerSpecification[] {
  return [
    {
      id: 'app-cx-cluster', type: 'circle', source: APP_CX_SOURCE, filter: ['has', 'point_count'] as never,
      // P52: 조건 비교 색 기준에서는 유리 상자(app-cx-pill)가 대신하므로 숨긴다(건물 나이 기준은 원 + 글자 그대로)
      layout: { visibility: pill && pill.visible ? 'none' : 'visible' },
      paint: { 'circle-radius': 16, 'circle-color': '#ffffff', 'circle-opacity': 0.95, 'circle-stroke-color': INK_DARK, 'circle-stroke-width': 1, 'circle-pitch-alignment': 'map' },
    },
    ...(pill ? [appCxPillLayer(pill.iconExpr, pill.filter, PILL_SORT_KEY, pill.visible)] : []),
    ...pinLayers('app-cx', APP_CX_SOURCE, selectedColor, selectedFilter, POINT),
  ] as LayerSpecification[]
}
