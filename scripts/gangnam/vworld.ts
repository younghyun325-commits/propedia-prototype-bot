/**
 * 브이월드 지오코더 API 2.0 응답 해석. 순수 함수.
 * 문서: https://www.vworld.kr/dev/v4dv_geocoderguide2_s001.do (일일 40,000건)
 * 요청: https://api.vworld.kr/req/address?service=address&request=getCoord&version=2.0&crs=epsg:4326
 *       &type=ROAD|PARCEL&address=…&format=json&key=…
 * 응답: response.status OK | NOT_FOUND | ERROR, response.result.point.x(경도)·y(위도), response.error.code·text
 */

export const VWORLD_GEOCODE_URL = 'https://api.vworld.kr/req/address';
export const VWORLD_GEOCODE_SOURCE = {
  title: '브이월드 지오코더 API 2.0',
  url: 'https://www.vworld.kr/dev/v4dv_geocoderguide2_s001.do',
};

/** 강남구 경계 박스(대략). 밖이면 의심 목록 */
export const GANGNAM_BBOX = { latMin: 37.45, latMax: 37.54, lonMin: 127.01, lonMax: 127.13 };

export type GeoType = 'ROAD' | 'PARCEL';

export interface GeocodeResult {
  status: 'ok' | 'not_found' | 'error';
  lat: number | null;
  lon: number | null;
  refined: string | null;
  error: string | null;
}

/** 키·도메인 문제로 거절된 응답. 이 경우 멈추고 보고한다. */
export class VworldKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VworldKeyError';
  }
}

const KEY_ERROR_RE = /INCORRECT_KEY|INVALID_KEY|UNAVAILABLE_KEY|DOMAIN|인증키|도메인/i;

export function parseGeocode(json: unknown): GeocodeResult {
  const r = (json as { response?: Record<string, unknown> } | null)?.response;
  if (!r) return { status: 'error', lat: null, lon: null, refined: null, error: 'response 없음' };
  const status = String(r.status ?? '');
  if (status === 'OK') {
    const point = (r.result as { point?: { x?: string; y?: string } } | undefined)?.point;
    const lon = Number(point?.x);
    const lat = Number(point?.y);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return { status: 'error', lat: null, lon: null, refined: null, error: '좌표 없음' };
    }
    const refined = (r.refined as { text?: string } | undefined)?.text ?? null;
    return { status: 'ok', lat, lon, refined, error: null };
  }
  if (status === 'NOT_FOUND') {
    return { status: 'not_found', lat: null, lon: null, refined: null, error: null };
  }
  const err = r.error as { code?: string; text?: string } | undefined;
  const msg = `${err?.code ?? status} ${err?.text ?? ''}`.trim();
  if (KEY_ERROR_RE.test(msg)) throw new VworldKeyError(`브이월드가 키를 거절했어요: ${msg}`);
  return { status: 'error', lat: null, lon: null, refined: null, error: msg };
}

export function outsideGangnam(lat: number | null, lon: number | null): boolean {
  if (lat === null || lon === null) return false;
  const b = GANGNAM_BBOX;
  return lat < b.latMin || lat > b.latMax || lon < b.lonMin || lon > b.lonMax;
}
