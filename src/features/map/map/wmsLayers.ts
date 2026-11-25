/**
 * P51 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도) 정의 한 곳(D149~D153).
 * - 레이어 이름은 원본 manifest `wms_layer`(GetCapabilities로 확인한 이름, 2026-11-10)와 같다(reference.ts WMS).
 * - (P51R D155) 브라우저는 같은 출처 /api/wms(서버 함수 api/wms.ts)에서 그림을 받는다 — 브이월드 WMS가 CORS 헤더를 보내지 않아 직접 받은 그림은
 *   MapLibre가 쓸 수 없다. 주소에 싣는 값은 레이어 이름·크기·그림 범위(bbox)뿐이고 키·도메인은 서버가 붙인다. 사용자 입력(조건·돈·관심 단지)은 넣지 않는다
 *   (tests/p51r-wms-client-url). 브라우저에 키를 보내지 않는다.
 * - 줌·투명도는 화면 상수(규칙 숫자 아님, 아래 `WMS_LAYER_STYLE`).
 * - 켜는 스위치 `wmsLayersEnabled()`: FEATURES.wmsLayers(P51R true) 또는 화면 검사 빌드(VITE_WMS_REVIEW=1). 켜져 있어도 실제 '준비됨'은
 *   실행 때 시험 그림 1장으로 정한다(wmsProbe.ts, D157).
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

/** P51R D155 같은 출처 그림 전달 함수(api/wms.ts). 브라우저는 브이월드를 직접 부르지 않는다 */
export const WMS_RELAY_PATH = '/api/wms'
/** 출처 한 줄(레이어 탭·범례) */
export const WMS_SOURCE_LINE = '국토교통부 브이월드 · 색은 브이월드 지도 그대로예요'

/**
 * P51R D156 지도 소스 범위(경위도 [서, 남, 동, 북]) = 강남구 경계 상자 + 여유 2km(지상 거리). 이 밖 타일은 MapLibre가 요청하지 않는다.
 * 서버 검사(api/_lib/wmsGuard.ts wmsBoundsLonLat)와 같은 값(tests/p51r-wms-guard가 대조).
 */
export const WMS_BOUNDS_LONLAT: readonly [number, number, number, number] = [126.985933, 37.43815, 127.146852, 37.553807]

/** D157 시험 그림 범위: 은마 일대 256×256(EPSG:3857, basemap:check와 같음) */
export const WMS_PROBE_BBOX = '14144770,4509096,14145370,4509696'

export const isWmsId = (id: string): id is WmsId => (WMS_IDS as readonly string[]).includes(id)
export const wmsMinZoom = (id: WmsId): number => WMS_LAYER_STYLE[id].minZoom
export const wmsDefaultOpacity = (id: WmsId): number => WMS_LAYER_STYLE[id].opacity

/**
 * 켜는 스위치: 운영은 FEATURES.wmsLayers(P51R true — 실제로 보이는지는 실행 때 시험 그림으로 정함, wmsProbe.ts),
 * 화면 검사 빌드는 VITE_WMS_REVIEW=1(실행기가 /api/wms를 가짜 그림으로 답함).
 */
export function wmsLayersEnabled(feature: boolean = FEATURES.wmsLayers, review: boolean = import.meta.env?.VITE_WMS_REVIEW === '1'): boolean {
  return feature || review
}

/** 레이어가 '준비됨'인가: 스위치 켬 + 실행 때 시험 그림이 왔음(D157) */
export const wmsReady = (probe: string, enabled: boolean = wmsLayersEnabled()): boolean => enabled && probe === 'ready'

const relayQuery = (layer: string) => `layer=${encodeURIComponent(layer)}&width=256&height=256`

/**
 * MapLibre raster 소스 주소(tileSize 256, {bbox-epsg-3857} 자리표를 MapLibre가 채움). 같은 출처 /api/wms로 — 실려 가는 값은 레이어 이름·크기·bbox뿐
 * (키·도메인은 서버가 붙임, 사용자 입력 자리 없음). origin은 지금 화면 주소(MapLibre가 절대 주소를 받게).
 */
export function wmsTileUrl(id: WmsId, origin: string): string {
  // {bbox-epsg-3857}는 인코딩되지 않게 따로 붙인다
  return `${origin}${WMS_RELAY_PATH}?${relayQuery(WMS_DEFS[id].layer)}&bbox={bbox-epsg-3857}`
}

/** D157 시험 그림 주소(같은 출처, 상대 주소) */
export const wmsProbeUrl = (): string => `${WMS_RELAY_PATH}?${relayQuery(WMS_DEFS['ref-zoning'].layer)}&bbox=${WMS_PROBE_BBOX}`

/** 줌 때문에 안 보이면 그 최소 줌, 보이면 null("더 확대하면 보여요") */
export const wmsZoomBlocked = (id: WmsId, zoom: number | null): number | null => (zoom === null || zoom >= wmsMinZoom(id) ? null : wmsMinZoom(id))
