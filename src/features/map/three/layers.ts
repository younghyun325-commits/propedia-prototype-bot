/**
 * P35 D-2 3D 건물 레이어(순수 함수, tests/p35-layers). 색은 config/colors.ts 상수만(코드에 hex 없음).
 *
 * | 레이어          | 대상                                   | 색                                   | 투명도 |
 * | bld-flat        | height_basis 'none'(높이 자료 없음)     | building3d.base                      | 바닥 면(높이 0) |
 * | bld-existing    | 고른 동의 일반 건물                     | building3d.base                      | 1 |
 * | bld-context     | 인접 동 건물 전부                       | building3d.base                      | 0.4 |
 * | bld-complex     | 고른 동의 단지 건물(complex_id 있음)    | 색 기준에 따라 신호등 4색 / 나이 3색 + 회색(feature-state cat) | 1 |
 * | bld-selected-line | 고른 단지 건물 바닥 테두리            | highlight.selected                   | 1 |
 * stale(철거 전으로 보이는 옛 건물)은 모든 레이어에서 뺀다. 높이 = h, 바닥 = 0, 줌 14.5 이상.
 */
import type { LayerSpecification } from 'maplibre-gl'
import { building3d, highlight } from '../../../config/colors'
import { FUTURE_STYLE, SELECT_STYLE } from '../../../config/mapStyles'
import { BLD_DEMOLISH } from '../future/ids'
import type { FitStatus } from '../../../engine/fit'
import type { AgeClass } from '../../../engine/age'
import type { MapColorMode } from '../../../store/uiPrefs'
import { catColorExpr, catFill, pinCat } from '../map/fitPins'
import { BLD_LAYERS, BLD_MIN_ZOOM, BLD_SOURCE } from './ids'

/** 인접 동 건물 투명도 */
export const CONTEXT_OPACITY = 0.4

export const NOT_STALE = ['!=', ['get', 'stale'], true]
export const NO_HEIGHT = ['==', ['get', 'height_basis'], 'none']
export const HAS_HEIGHT = ['!=', ['get', 'height_basis'], 'none']
// P63-1 결정 F: 동을 고르지 않으면(구 전체 3D) 모든 건물이 '고른 동' 쪽(흐리게 그리는 인접 동 없음)
const inDong = (bjd: string | null): unknown => (bjd ? ['==', ['get', 'bjd'], bjd] : true)
const notInDong = (bjd: string | null): unknown => (bjd ? ['!=', ['get', 'bjd'], bjd] : false)
const HAS_COMPLEX = ['has', 'complex_id']
const NO_COMPLEX = ['!', ['has', 'complex_id']]

/** 단지 건물 색 식: feature-state cat(핀과 같은 표 catColorExpr). 상태를 넣기 전에는 회색(판단할 자료 없음) */
export const complexColorExpr = (): unknown[] => catColorExpr(['feature-state', 'cat'])

/** 단지 건물 한 곳의 색 기준 값(핀 pinCat과 같은 함수, 기본값도 같다: 신호등 없으면 gray, 나이 없으면 unknown) */
export function buildingCat(
  mode: MapColorMode,
  complexId: string,
  fitMap: Readonly<Record<string, { status: FitStatus } | undefined>>,
  ageMap: Readonly<Record<string, AgeClass | undefined>>,
): FitStatus | AgeClass {
  return pinCat(mode, fitMap[complexId]?.status ?? 'gray', ageMap[complexId] ?? 'unknown')
}

export const buildingFill = (cat: FitStatus | AgeClass): string => catFill(cat)

const extrusion = (id: string, filter: unknown[], color: unknown, opacity: number, height: unknown): LayerSpecification =>
  ({
    id,
    type: 'fill-extrusion',
    source: BLD_SOURCE,
    minzoom: BLD_MIN_ZOOM,
    filter,
    paint: {
      'fill-extrusion-color': color,
      'fill-extrusion-height': height,
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': opacity,
    },
  }) as LayerSpecification

const H = ['coalesce', ['get', 'h'], 0]

/** 아래 → 위 순서. bjd = 고른 동, complexId = 고른 단지(없으면 테두리 없음) */
export function buildingLayers(bjd: string | null, complexId: string | null): LayerSpecification[] {
  return [
    extrusion(BLD_LAYERS.flat, ['all', NOT_STALE, NO_HEIGHT], building3d.base.fill, building3d.base.alpha, 0),
    extrusion(BLD_LAYERS.context, ['all', NOT_STALE, HAS_HEIGHT, notInDong(bjd)], building3d.base.fill, CONTEXT_OPACITY, H),
    extrusion(BLD_LAYERS.existing, ['all', NOT_STALE, HAS_HEIGHT, inDong(bjd), NO_COMPLEX], building3d.base.fill, building3d.base.alpha, H),
    extrusion(BLD_LAYERS.complex, ['all', NOT_STALE, HAS_HEIGHT, inDong(bjd), HAS_COMPLEX], complexColorExpr(), 1, H),
    {
      id: BLD_LAYERS.selected,
      type: 'line',
      source: BLD_SOURCE,
      minzoom: BLD_MIN_ZOOM,
      filter: selectedFilter(complexId) as never,
      paint: { 'line-color': highlight.selected, 'line-width': SELECT_STYLE.width },
    } as LayerSpecification,
  ]
}

/** P37 B-3: 철거될 건물 id(계획 보기에서만, 사람이 확인한 demolish)를 뺀다 */
export const notIn = (ids: readonly string[]): unknown[] => ['!', ['in', ['get', 'id'], ['literal', [...ids]]]]
export const isIn = (ids: readonly string[]): unknown[] => ['in', ['get', 'id'], ['literal', [...ids]]]

/**
 * 동이 바뀌면 필터만 다시 건다(레이어·소스를 다시 만들지 않음).
 * P37 B-3: demolish(계획 보기의 철거 건물 id)가 있으면 지금 건물 레이어 4개에서 그 id를 뺀다(없으면 P35와 같은 필터).
 */
export function dongFilters(bjd: string | null, demolish: readonly string[] = []): Record<string, unknown[]> {
  const extra = demolish.length ? [notIn(demolish)] : []
  return {
    [BLD_LAYERS.flat]: ['all', NOT_STALE, NO_HEIGHT, ...extra],
    [BLD_LAYERS.context]: ['all', NOT_STALE, HAS_HEIGHT, notInDong(bjd), ...extra],
    [BLD_LAYERS.existing]: ['all', NOT_STALE, HAS_HEIGHT, inDong(bjd), NO_COMPLEX, ...extra],
    [BLD_LAYERS.complex]: ['all', NOT_STALE, HAS_HEIGHT, inDong(bjd), HAS_COMPLEX, ...extra],
  }
}

/**
 * P37 B-3 철거될 지금 건물(계획 보기 + 3D). MapLibre는 3D 투명도를 레이어 단위로만 주므로 레이어를 하나 더 둔다.
 * 대상 = 사람이 확인한 demolish id(자동 후보 demolish-candidates.json은 쓰지 않음), 색 building3d.demolish, 투명도 0.25.
 */
export function demolishFilter(ids: readonly string[]): unknown[] {
  return ['all', NOT_STALE, isIn(ids)]
}
export function demolishLayer(ids: readonly string[]): LayerSpecification {
  return extrusion(BLD_DEMOLISH, demolishFilter(ids), FUTURE_STYLE.demolishFill, FUTURE_STYLE.demolishOpacity, H)
}

export function selectedFilter(complexId: string | null): unknown[] {
  return ['all', NOT_STALE, ['==', ['get', 'complex_id'], complexId ?? '']]
}

/** 3D 범례 줄(E-2) 견본 색 — 지도와 같은 상수 */
export const LEGEND_SWATCH = {
  existing: building3d.base.fill,
  flat: building3d.base.fill,
} as const

/** 순수: 레이어별 건물 수(보고·계측용, 레이어 필터와 같은 기준) */
export function layerCounts(
  features: readonly { properties: { bjd: string; height_basis: string; complex_id?: string; stale?: true } }[],
  bjd: string | null,
): Record<'flat' | 'existing' | 'context' | 'complex' | 'stale', number> {
  const c = { flat: 0, existing: 0, context: 0, complex: 0, stale: 0 }
  for (const { properties: p } of features) {
    if (p.stale) c.stale++
    else if (p.height_basis === 'none') c.flat++
    else if (bjd && p.bjd !== bjd) c.context++
    else if (p.complex_id) c.complex++
    else c.existing++
  }
  return c
}
