/**
 * P51 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도) 정의 한 곳(D149~D153).
 * - 레이어 이름은 원본 manifest `wms_layer`(GetCapabilities로 확인한 이름, 2026-11-10)와 같다(reference.ts WMS).
 * - 브라우저가 브이월드 WMS 그림을 직접 받는다(배경 지도 WMTS와 같은 방식). 주소에 싣는 값은 그림 범위(bbox)·크기·레이어 이름·키·도메인뿐 —
 *   사용자 입력(조건·돈·관심 단지)은 넣지 않는다(tests/p51-wms-url). 키는 빌드에 넣지 않고 실행 중 /api/map-config(배경 지도와 같은 키, D150)에서 받는다.
 * - 줌·투명도는 화면 상수(규칙 숫자 아님, 아래 `WMS_LAYER_STYLE`).
 * - 켜는 스위치 `wmsLayersEnabled()`: FEATURES.wmsLayers(운영 기본 false — P51 조사: 브이월드 WMS가 CORS 헤더를 보내지 않아 MapLibre가 그림을 못 쓰고,
 *   운영 도메인이 키에 등록되지 않음) 또는 화면 검사 빌드(VITE_WMS_REVIEW=1, 가짜 그림으로 화면만 검사).
 */
import { FEATURES } from '../../../config/features'

/**
 * D151·D152 보이는 줌(이상)·기본 투명도(레이어 탭 투명도 100% = 이 값). 화면 상수(규칙 숫자 아님).
 * mapStyles.ts가 아니라 여기 두는 까닭: mapStyles.ts는 MCP 묶음에 들어가 묶음 해시가 바뀐다(P51은 묶음 변화 없음이 기대값).
 * 층은 배경 지도 바로 위(사업·규제·P50 단지 영역 아래), 색은 브이월드가 정한다.
 */
export const WMS_LAYER_STYLE = {
  'ref-zoning': { minZoom: 13, opacity: 0.5 },
  'ref-district': { minZoom: 14, opacity: 0.7 },
  'ref-cadastral': { minZoom: 16, opacity: 0.8 },
} as const

export type WmsId = 'ref-zoning' | 'ref-district' | 'ref-cadastral'
export const WMS_IDS: readonly WmsId[] = ['ref-zoning', 'ref-district', 'ref-cadastral']

export interface WmsDef {
  /** 브이월드 WMS 레이어 이름(= 스타일 이름) */
  layer: string
  /** 화면 이름 */
  name: string
  /** 레이어 탭·범례 한 줄 */
  legend: string
}

export const WMS_DEFS: Readonly<Record<WmsId, WmsDef>> = {
  'ref-zoning': { layer: 'lt_c_uq111', name: '용도지역', legend: '용도지역 그림이에요. 색이 뜻하는 지역은 "용도지역 색 보기"에서 볼 수 있어요.' },
  'ref-district': { layer: 'lt_c_upisuq161', name: '지구단위계획구역', legend: '지구단위계획구역 범위 그림이에요.' },
  'ref-cadastral': { layer: 'lp_pa_cbnd_bubun', name: '지적도', legend: '필지 경계와 지번 그림이에요.' },
}

export const WMS_URL = 'https://api.vworld.kr/req/wms'
/** 출처 한 줄(레이어 탭·범례) */
export const WMS_SOURCE_LINE = '국토교통부 브이월드 · 색은 브이월드 지도 그대로예요'

export const isWmsId = (id: string): id is WmsId => (WMS_IDS as readonly string[]).includes(id)
export const wmsMinZoom = (id: WmsId): number => WMS_LAYER_STYLE[id].minZoom
export const wmsDefaultOpacity = (id: WmsId): number => WMS_LAYER_STYLE[id].opacity

/** 켜는 스위치: 운영은 FEATURES.wmsLayers, 화면 검사 빌드는 VITE_WMS_REVIEW=1 */
export function wmsLayersEnabled(feature: boolean = FEATURES.wmsLayers, review: boolean = import.meta.env?.VITE_WMS_REVIEW === '1'): boolean {
  return feature || review
}

/**
 * 화면 검사 빌드는 배경 지도 키가 없을 수 있다 — 그때만 자리표 키(실행기가 WMS 요청을 가짜 그림으로 바꾸므로 브이월드에 닿지 않음).
 * 운영 빌드는 VITE_WMS_REVIEW가 없어 이 갈래가 빌드에서 접혀 사라진다(check:dist가 자리표 글자를 막음).
 */
export const reviewPlaceholderKey = (): string | null => (import.meta.env?.VITE_WMS_REVIEW === '1' ? 'review-placeholder' : null)
export function wmsEffectiveKey(key: string | null | undefined): string {
  const k = (key ?? '').trim()
  return k || reviewPlaceholderKey() || ''
}

/** 레이어가 '준비됨'인가: 스위치 켬 + 키 있음(배경 지도 '키 없음' 판정과 같은 방식) */
export const wmsReady = (key: string | null | undefined, enabled: boolean = wmsLayersEnabled()): boolean => enabled && !!wmsEffectiveKey(key)

/**
 * MapLibre raster 소스 주소(tileSize 256, {bbox-epsg-3857} 자리표를 MapLibre가 채움). 실려 가는 값: 레이어·스타일 이름, 좌표계, 그림 형식·크기, bbox, 키, 도메인.
 * 도메인은 지금 화면 주소(origin) — 배경 지도 키에 등록한 서비스 주소와 맞아야 한다.
 */
export function wmsTileUrl(id: WmsId, key: string, domain: string): string {
  const l = WMS_DEFS[id].layer
  const q = new URLSearchParams({
    SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.3.0', LAYERS: l, STYLES: l, CRS: 'EPSG:3857',
    WIDTH: '256', HEIGHT: '256', FORMAT: 'image/png', TRANSPARENT: 'TRUE', KEY: key, DOMAIN: domain,
  })
  // {bbox-epsg-3857}는 URLSearchParams가 괄호를 바꾸지 않게 따로 붙인다
  return `${WMS_URL}?${q.toString()}&BBOX={bbox-epsg-3857}`
}

/** 줌 때문에 안 보이면 그 최소 줌, 보이면 null("더 확대하면 보여요") */
export const wmsZoomBlocked = (id: WmsId, zoom: number | null): number | null => (zoom === null || zoom >= wmsMinZoom(id) ? null : wmsMinZoom(id))
