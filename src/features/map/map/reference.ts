/**
 * 공식 참고 레이어 (docs/map/PLAN.md P15). 참고 레이어는 클릭 대상이 아니다.
 *
 * 1) 빌드 GeoJSON 2종 (pipeline/import_reference.py, 공공누리 4유형 — 도형 가공 없음):
 *    서울시 도시계획사업 현황(서울플랜+) · 의제처리구역. 행을 처음 켤 때만 불러온다(켤 때 불러오기).
 *    모양(P33): 계획서 3-5 색 — 도시계획사업 주황 실선 + 면 15%, 의제처리구역 청록 실선 + 면 15% + 45° 빗금
 *    (src/config/mapStyles.ts ZONE_STYLE, 범례와 같은 상수). P15까지는 두 레이어 모두 회색 점선이었다.
 *    라벨: 줌 15 이상에서 DGM_NM + '참고'.
 * 2) 브이월드 WMS 3종 — 이름은 GetCapabilities로 확인 (pipeline/check_wms.py, 2026-11-10).
 *    GetLegendGraphic·LegendURL이 없어 범례는 표시하지 않는다(용도지역은 P33 색인).
 *    P51(D149·D150): 브라우저가 직접 받는 주소는 wmsLayers.ts. 단 브이월드 WMS는 CORS 헤더를 보내지 않아(WMTS는 보냄, 2026-11-25 다시 확인)
 *    MapLibre가 그림을 쓸 수 없어 운영은 FEATURES.wmsLayers false('준비 중'). 원본의 서버 프록시는 이번 범위 밖(P51 지시 — 영현 결정 대기).
 *    연속지적도는 원본 기록상 0.6m/px보다 거친 요청에 빈 그림을 줬다(원본은 줌 17) — P51 D151은 줌 16.
 */
import type { LayerSpecification } from 'maplibre-gl'
import type { PanelLayerId } from '../state/url'
import { ZONE_STYLE, dashPaint, type ZoneKey } from '../../../config/mapStyles'
import { WMS_LAYER_STYLE } from './wmsLayers'

export type RefGeoId = 'ref-seoulplan' | 'ref-uije'
export type RefWmsId = 'ref-zoning' | 'ref-district' | 'ref-cadastral'

export const REF_GEOJSON: Record<RefGeoId, { file: string; attribution: string }> = {
  'ref-seoulplan': {
    file: '/data/map/layers/ref_seoulplan.geojson',
    attribution: '서울시 도시계획사업 현황: 서울 열린데이터광장 (공공누리 4유형)',
  },
  'ref-uije': {
    file: '/data/map/layers/ref_uije.geojson',
    attribution: '의제처리구역: 서울특별시·공공데이터포털 (공공누리 4유형)',
  },
}
export const REF_GEO_IDS = Object.keys(REF_GEOJSON) as RefGeoId[]

/** Capabilities 확인 결과: 이름 | 제목 | 스타일 (2026-11-10). P51: 보이는 줌은 wmsLayers.ts WMS_LAYER_STYLE(D151 13·14·16) */
export const WMS: Record<RefWmsId, { layer: string; title: string; minZoom: number }> = {
  'ref-zoning': { layer: 'lt_c_uq111', title: '도시지역', minZoom: WMS_LAYER_STYLE['ref-zoning'].minZoom }, // 강남구는 모두 도시지역
  'ref-district': { layer: 'lt_c_upisuq161', title: '지구단위계획', minZoom: WMS_LAYER_STYLE['ref-district'].minZoom },
  'ref-cadastral': { layer: 'lp_pa_cbnd_bubun', title: '연속지적도', minZoom: WMS_LAYER_STYLE['ref-cadastral'].minZoom },
}
export const REF_WMS_IDS = Object.keys(WMS) as RefWmsId[]
export const WMS_ATTRIBUTION = '참고 WMS: 국토교통부 브이월드'
export const REF_LABEL_MIN_ZOOM = 15

export const isRefGeo = (id: string): id is RefGeoId => id in REF_GEOJSON
export const isRefWms = (id: string): id is RefWmsId => id in WMS

export const REF_OPACITY = { line: 0.9, raster: 0.75 } as const

/** 참고 레이어 → 구역 색(계획서 3-5). 지구단위계획구역은 WMS(그림)라 도형 스타일이 없다(범례 상수만 준비) */
export const REF_ZONE: Record<RefGeoId, ZoneKey> = { 'ref-seoulplan': 'urbanProject', 'ref-uije': 'deemedZone' }

/** GeoJSON 참고 레이어 스타일 (소스 id = 패널 id). 면 → (빗금) → 테두리 */
export function refGeoLayers(id: RefGeoId): LayerSpecification[] {
  const z = ZONE_STYLE[REF_ZONE[id]]
  const dash = dashPaint(z.shape)
  return [
    { id: `${id}-fill`, type: 'fill', source: id, paint: { 'fill-color': z.fill ?? z.stroke, 'fill-opacity': z.fillOpacity } },
    ...(z.hatch
      ? [{ id: `${id}-hatch`, type: 'fill', source: id, paint: { 'fill-pattern': z.hatch.imageId, 'fill-opacity': 1 } } as LayerSpecification]
      : []),
    { id: `${id}-line`, type: 'line', source: id,
      paint: { 'line-color': z.stroke, 'line-width': z.width, ...(dash ? { 'line-dasharray': dash } : {}), 'line-opacity': REF_OPACITY.line } },
  ]
}

/** P51 WMS 그림 층(소스 id = 패널 id). 투명도 100% = 레이어별 기본값(D152) */
export function refWmsLayer(id: RefWmsId): LayerSpecification {
  return { id: `${id}-raster`, type: 'raster', source: id, minzoom: WMS[id].minZoom,
    paint: { 'raster-opacity': WMS_LAYER_STYLE[id].opacity } }
}

/** 켜진 참고 레이어의 출처 (우하단 출처 줄에 이어 붙임) */
export function refAttributions(visible: (id: PanelLayerId) => boolean): string[] {
  const out: string[] = REF_GEO_IDS.filter(visible).map((id) => REF_GEOJSON[id].attribution)
  if (REF_WMS_IDS.some(visible)) out.push(WMS_ATTRIBUTION)
  return out
}

/** 줌 조건 때문에 안 보이면 안내 (null이면 보임) */
export function zoomBlocked(id: string, zoom: number | null): number | null {
  if (!isRefWms(id) || zoom === null) return null
  return zoom < WMS[id].minZoom ? WMS[id].minZoom : null
}
