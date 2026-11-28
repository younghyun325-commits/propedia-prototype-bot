/**
 * P51R D156 그림 전달 함수(/api/wms)의 입력 검사 — 열린 중계기가 되지 않게 받을 수 있는 값을 좁힌다(순수 함수, 테스트 대상).
 * 이 파일은 src/를 import하지 않는다(Vercel이 api/ 파일을 따로 바꿔 실행, P27). 큰 자료도 읽지 않는다(경계 상자는 숫자 상수).
 *
 * - 레이어: 허용 목록만(src/features/map/map/wmsLayers.ts WMS_DEFS와 같음 — tests/p51r-wms-guard가 대조).
 * - 범위(bbox): EPSG:3857, 강남구 경계 상자(+여유 2km, 지상 거리)와 **겹치는** 그림만. 지도 타일은 구 가장자리에서 상자 밖으로 조금 나가므로
 *   "겹침"으로 본다. 그림 크기는 아래 줌 검사로 묶인다(가장 낮은 줌 13 = 타일 한 장 약 4.9km). 브라우저 쪽 소스에는 같은 상자를 bounds로 줘
 *   상자 밖 타일은 요청하지 않는다(wmsLayers.ts WMS_BOUNDS_LONLAT).
 * - 크기: 256×256 또는 512×512만. 형식은 서버가 늘 image/png로 요청한다(받은 값을 쓰지 않음).
 * - 확대: bbox 폭으로 줌을 계산해 레이어 최소 줌(D151)보다 작으면 거절(too_far_out).
 * - 그 밖의 쿼리 칸은 무시하고, 브이월드 주소는 서버가 직접 조립한다(전달받은 주소를 부르지 않음).
 * - (P63-1 결정 B) domain 칸 이름·값 모양은 vworldRequest.ts 한 곳(필지 조회와 같은 방식).
 */
import { vworldAuth, type VworldAuth } from './vworldRequest.js';

/** 허용 레이어 = 브이월드 WMS 레이어 이름 → 보이는 최소 줌(D151, wmsLayers.ts WMS_LAYER_STYLE과 같음) */
export const WMS_ALLOWED_LAYERS: Readonly<Record<string, number>> = {
  lt_c_uq111: 13,
  lt_c_upisuq161: 14,
  lp_pa_cbnd_bubun: 16,
};

/** 강남구 경계 상자(경위도, public/data/map/base/gangnam.geojson에서 계산 — 테스트가 대조) */
export const GANGNAM_LONLAT = [127.008578, 37.456116, 127.124207, 37.535841] as const;
/** 상자 여유(지상 거리 m) */
export const WMS_BOX_MARGIN_M = 2000;
export const WMS_SIZES = [256, 512] as const;
/** 줌 계산 오차 허용(타일 경계 반올림) */
const ZOOM_EPS = 0.05;

const R = 6378137;
const M_PER_DEG_LAT = 111320;
const toMercX = (lon: number) => (R * lon * Math.PI) / 180;
const toMercY = (lat: number) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/** 여유를 더한 경위도 상자 [서, 남, 동, 북] */
export function wmsBoundsLonLat(): [number, number, number, number] {
  const [w, s, e, n] = GANGNAM_LONLAT;
  const midLat = ((s + n) / 2) * (Math.PI / 180);
  const dLat = WMS_BOX_MARGIN_M / M_PER_DEG_LAT;
  const dLon = WMS_BOX_MARGIN_M / (M_PER_DEG_LAT * Math.cos(midLat));
  return [w - dLon, s - dLat, e + dLon, n + dLat];
}

/** 같은 상자의 EPSG:3857 [minx, miny, maxx, maxy] */
export function wmsAllowedBox3857(): [number, number, number, number] {
  const [w, s, e, n] = wmsBoundsLonLat();
  return [toMercX(w), toMercY(s), toMercX(e), toMercY(n)];
}

/** bbox 폭(3857 m)과 그림 폭(px)으로 웹 지도 줌(타일 256 기준) */
export function zoomOf(bboxWidthM: number, widthPx: number): number {
  const res = bboxWidthM / widthPx;
  return Math.log2((2 * Math.PI * R) / 256 / res);
}

export type WmsRejectReason = 'bad_layer' | 'bad_bbox' | 'bad_size' | 'too_far_out';
export interface WmsRequestOk {
  ok: true;
  layer: string;
  bbox: [number, number, number, number];
  width: number;
  height: number;
  zoom: number;
}
export type WmsGuardResult = WmsRequestOk | { ok: false; reason: WmsRejectReason };

const num = (s: string) => (/^-?\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : NaN);

/** 쿼리 칸(layer·bbox·width·height만 읽음) → 허용이면 정리된 값, 아니면 거절 사유 */
export function checkWmsRequest(params: URLSearchParams): WmsGuardResult {
  const layer = params.get('layer') ?? '';
  if (!Object.prototype.hasOwnProperty.call(WMS_ALLOWED_LAYERS, layer)) return { ok: false, reason: 'bad_layer' };
  const width = num(params.get('width') ?? '');
  const height = num(params.get('height') ?? '');
  if (width !== height || !(WMS_SIZES as readonly number[]).includes(width)) return { ok: false, reason: 'bad_size' };
  const parts = (params.get('bbox') ?? '').split(',');
  if (parts.length !== 4) return { ok: false, reason: 'bad_bbox' };
  const b = parts.map(num) as [number, number, number, number];
  if (b.some((v) => !Number.isFinite(v)) || b[0] >= b[2] || b[1] >= b[3]) return { ok: false, reason: 'bad_bbox' };
  const box = wmsAllowedBox3857();
  const overlaps = b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1];
  if (!overlaps) return { ok: false, reason: 'bad_bbox' };
  const zoom = zoomOf(b[2] - b[0], width);
  if (zoom < WMS_ALLOWED_LAYERS[layer]! - ZOOM_EPS) return { ok: false, reason: 'too_far_out' };
  return { ok: true, layer, bbox: b, width, height, zoom };
}

export const VWORLD_WMS_URL = 'https://api.vworld.kr/req/wms';

/** 브이월드 주소를 서버가 직접 조립(검사를 통과한 값 + 서버의 키·도메인만) */
export function buildVworldWmsUrl(req: WmsRequestOk, key: string, domain: string, auth?: VworldAuth): string {
  const a = auth ?? vworldAuth(domain);
  const entries: [string, string][] = Object.entries({
    SERVICE: 'WMS',
    REQUEST: 'GetMap',
    VERSION: '1.3.0',
    LAYERS: req.layer,
    STYLES: req.layer,
    CRS: 'EPSG:3857',
    BBOX: req.bbox.join(','),
    WIDTH: String(req.width),
    HEIGHT: String(req.height),
    FORMAT: 'image/png',
    TRANSPARENT: 'TRUE',
    KEY: key,
  });
  entries.push([a.wmsDomainParam, a.domain]);
  // P63-1 결정 B: 방식 f는 칸 이름을 모두 소문자(2D 데이터 API 사양처럼)
  const q = new URLSearchParams(a.wmsLowerAll ? entries.map(([k, v]) => [k.toLowerCase(), v]) : entries);
  return `${VWORLD_WMS_URL}?${q.toString()}`;
}
