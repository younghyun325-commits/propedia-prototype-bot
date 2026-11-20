/**
 * P32 C 단지 신호등 핀(순수 함수·상수). 색은 config/colors.ts fitStatus만(lib/fitView fitStyle) — 범례와 같은 상수.
 * - 핀: 지름 28px(반지름 12 + 흰 테두리 2) + 바깥 진한 선 1px(밑에 반지름 15 원), 누르는 영역 44px(투명 원 반지름 22)
 * - 고른 단지: 36px(반지름 16 + 테두리 2) + 후광(브랜드 강조 색, 반지름 26)
 * - 아이콘(✓ ! ✕ ?)은 스타일에 글꼴(glyphs)이 없어 HTML 마커로 그린다(MapView, 묶음이 풀린 줌에서만)
 * - 줌을 낮추면 묶음(MapLibre cluster) + clusterProperties로 색별 합계 → "초록 3 · 노랑 5"(0인 색은 생략)
 * - P34 자리: 줌을 키웠을 때 건물 나이 배지("30년+")는 아직 그리지 않는다(BUILDING_AGE_BADGE_SLOT)
 */
import type { FeatureCollection } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import { INK_DARK } from '../../../config/colors'
import { FIT_COLOR_NAME, FIT_STATUSES, type FitStatus } from '../../../engine/fit'
import { fitStyle } from '../../../lib/fitView'
import { selectionFor, type AppPoint } from '../state/appLayer'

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

/** P34에서 건물 나이 배지를 넣을 자리(이번에는 비워 둠) */
export const BUILDING_AGE_BADGE_SLOT = null

export const APP_CX_SOURCE = 'app-cx'
export const APP_CX_LAYERS = ['app-cx-cluster', 'app-cx-outline', 'app-cx-circle', 'app-cx-hit', 'app-cx-halo', 'app-cx-selected'] as const
export const APP_CX_HIT_LAYER = 'app-cx-hit'
export const APP_CX_CLUSTER_LAYER = 'app-cx-cluster'

/** 상태 → 채움 색 식(범례와 같은 fitStyle) */
export const fitColorExpr = (): unknown[] => [
  'match',
  ['get', 'status'],
  ...FIT_STATUSES.filter((s) => s !== 'gray').flatMap((s) => [s, fitStyle(s).fill]),
  fitStyle('gray').fill,
]

/** 묶음 색별 합계 */
export const fitClusterProperties = (): Record<string, unknown[]> =>
  Object.fromEntries(FIT_STATUSES.map((s) => [s, ['+', ['case', ['==', ['get', 'status'], s], 1, 0]]]))

/** 묶음 글자 "초록 3 · 노랑 5"(0인 색은 생략) */
export function fitClusterText(props: Partial<Record<FitStatus, unknown>>): string {
  return FIT_STATUSES.map((s) => [s, Number(props[s] ?? 0)] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${FIT_COLOR_NAME[s]} ${n}`)
    .join(' · ')
}

/** 지도에 넣을 점(고른 동 안, 범례 필터가 있으면 그 상태만) */
export function appCxFeatures(points: readonly AppPoint[], bjd: string | null, filter: readonly FitStatus[]): FeatureCollection {
  const on = filter.length ? new Set(filter) : null
  return {
    type: 'FeatureCollection',
    features: points
      .filter((p) => (!bjd || p.bjd === bjd) && (!on || on.has(p.status)))
      .map((p) => {
        const s = selectionFor(p)
        return {
          type: 'Feature',
          properties: { id: `${s.kind}:${s.id}`, kind: 'cx', name: p.name, status: p.status, asset: p.assetType },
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

/** 레이어(아래 → 위). selectedFilter는 MapView가 고른 단지 id 필터를 넣는다 */
export function appCxLayers(selectedColor: string, selectedFilter: unknown[]): LayerSpecification[] {
  const pin = FIT_PIN
  return [
    {
      id: 'app-cx-cluster', type: 'circle', source: APP_CX_SOURCE, filter: ['has', 'point_count'] as never,
      paint: { 'circle-radius': 16, 'circle-color': '#ffffff', 'circle-opacity': 0.95, 'circle-stroke-color': INK_DARK, 'circle-stroke-width': 1, 'circle-pitch-alignment': 'map' },
    },
    {
      id: 'app-cx-outline', type: 'circle', source: APP_CX_SOURCE, filter: POINT as never,
      paint: { 'circle-radius': pin.radius + pin.border + pin.outline, 'circle-color': INK_DARK, 'circle-opacity': 0.75, 'circle-pitch-alignment': 'map' },
    },
    {
      id: 'app-cx-circle', type: 'circle', source: APP_CX_SOURCE, filter: POINT as never,
      paint: {
        'circle-radius': pin.radius,
        'circle-color': fitColorExpr() as never,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': pin.border,
        'circle-pitch-alignment': 'map',
      },
    },
    {
      // 누르는 영역 44px(보이지 않음)
      id: 'app-cx-hit', type: 'circle', source: APP_CX_SOURCE, filter: POINT as never,
      paint: { 'circle-radius': pin.hit / 2, 'circle-color': '#ffffff', 'circle-opacity': 0, 'circle-pitch-alignment': 'map' },
    },
    {
      id: 'app-cx-halo', type: 'circle', source: APP_CX_SOURCE, filter: selectedFilter as never,
      paint: { 'circle-radius': pin.haloRadius, 'circle-color': selectedColor, 'circle-opacity': 0.25, 'circle-blur': 0.4, 'circle-pitch-alignment': 'map' },
    },
    {
      id: 'app-cx-selected', type: 'circle', source: APP_CX_SOURCE, filter: selectedFilter as never,
      paint: {
        'circle-radius': pin.selectedDiameter / 2 - pin.border,
        'circle-color': fitColorExpr() as never,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': pin.border,
        'circle-pitch-alignment': 'map',
      },
    },
  ] as LayerSpecification[]
}
