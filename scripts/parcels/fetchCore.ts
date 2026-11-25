/**
 * P50 C-2 필지 경계 받기(순수에 가까운 핵심 — 받기·저장·기다리기를 밖에서 넣는다. tests/p50-parcels-fetch가 가짜 응답으로 본다).
 *
 * - 브이월드 2D 데이터 연속지적도(LP_PA_CBND_BUBUN) GetFeature, PNU 하나씩(attrFilter pnu:=:<PNU>) — P14 필지 조회(api/_lib/vworld.ts)와 같은 요청 모양.
 * - 먼저 PNU 하나로 시험하고, 키·도메인·권한 문제면 나머지를 받지 않고 멈춘다(aborted).
 * - 예의: 요청 사이 최소 MIN_INTERVAL_MS, 동시 요청 1개, 실패하면 RETRY_DELAYS_MS 뒤 두 번 다시. 호출량 제한 응답이나 한 번에 MAX_REQUESTS_PER_RUN이면 멈추고
 *   받은 것까지 남긴다(다음 실행이 캐시부터 이어 받음). 이 숫자들은 받기 운영 상수다(규칙 숫자 아님).
 * - 캐시에는 필지 다각형·PNU·지번(지목 글자 포함)만 남긴다. 그 밖의 칸(주소·공시지가·소유 관련 등)은 쓰지 않는다.
 * - 키 값은 어떤 글에도 넣지 않는다(오류 글은 maskSecrets로 가린다).
 */

export const PARCEL_FETCH = {
  url: 'https://api.vworld.kr/req/data',
  data: 'LP_PA_CBND_BUBUN',
  MIN_INTERVAL_MS: 200,
  RETRY_DELAYS_MS: [1000, 3000] as readonly number[],
  /** 한 번 실행에 보낼 최대 요청 수(일일 한도에 가까워지지 않게 — 다음 실행이 캐시부터 이어 받음) */
  MAX_REQUESTS_PER_RUN: 3000,
} as const;

/** 캐시에 남기는 필지 속성(이 밖의 칸은 버린다) */
export const PARCEL_KEEP_PROPS = ['pnu', 'jibun'] as const;

/** 키·도메인·권한 문제(나머지를 받아도 같은 오류) */
const FATAL_CODES = new Set(['INCORRECT_KEY', 'UNAVAILABLE_KEY', 'INVALID_KEY', 'INCORRECT_DOMAIN', 'UNREGISTERED_DOMAIN', 'UNAUTHORIZED', 'NO_PERMISSION']);
/** 호출량 제한(받은 데까지 두고 멈춤) */
const LIMIT_CODES = new Set(['OVER_REQUEST_LIMIT', 'LIMIT_EXCEEDED']);

export interface ParcelGeom {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][];
}
export interface CachedParcel {
  pnu: string;
  status: 'ok' | 'not_found';
  features: { properties: { pnu: string; jibun: string | null }; geometry: ParcelGeom }[];
}

export type ParcelFetchOutcome =
  | { kind: 'ok'; parcel: CachedParcel }
  | { kind: 'fatal'; code: string; message: string }
  | { kind: 'limit'; code: string; message: string }
  | { kind: 'error'; message: string };

export type RawFetcher = (url: string, params: Record<string, string>) => Promise<unknown>;

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {});

export function requestParams(pnu: string, key: string, domain: string): Record<string, string> {
  return {
    service: 'data', request: 'GetFeature', version: '2.0', data: PARCEL_FETCH.data, crs: 'EPSG:4326', format: 'json',
    size: '10', page: '1', geometry: 'true', attribute: 'true', key, domain, attrFilter: `pnu:=:${pnu}`,
  };
}

/** 응답 하나 → 결과(필지 속성은 PARCEL_KEEP_PROPS만) */
export function readResponse(pnu: string, j: unknown): ParcelFetchOutcome {
  const resp = obj(obj(j).response);
  const st = String(resp.status ?? '');
  if (st === 'NOT_FOUND') return { kind: 'ok', parcel: { pnu, status: 'not_found', features: [] } };
  if (st !== 'OK') {
    const err = obj(resp.error);
    const code = String(err.code ?? st ?? 'UNKNOWN');
    const message = String(err.text ?? err.message ?? st ?? '응답 형식 다름');
    if (FATAL_CODES.has(code)) return { kind: 'fatal', code, message };
    if (LIMIT_CODES.has(code)) return { kind: 'limit', code, message };
    return { kind: 'error', message: `${code} ${message}` };
  }
  const feats = ((obj(obj(resp.result).featureCollection).features as unknown[]) ?? [])
    .map(obj)
    .filter((f) => String(obj(f.properties).pnu ?? '') === pnu && f.geometry && /^(Multi)?Polygon$/.test(String(obj(f.geometry).type)));
  if (!feats.length) return { kind: 'ok', parcel: { pnu, status: 'not_found', features: [] } };
  return {
    kind: 'ok',
    parcel: {
      pnu,
      status: 'ok',
      features: feats.map((f) => {
        const p = obj(f.properties);
        const g = obj(f.geometry);
        return {
          properties: { pnu: String(p.pnu), jibun: typeof p.jibun === 'string' && p.jibun ? p.jibun : null },
          geometry: { type: g.type as ParcelGeom['type'], coordinates: g.coordinates as ParcelGeom['coordinates'] },
        };
      }),
    },
  };
}

export interface ParcelCache {
  has(pnu: string): boolean;
  write(p: CachedParcel): void;
}

export interface FetchDeps {
  fetcher: RawFetcher;
  cache: ParcelCache;
  key: string;
  domain: string;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
  /** 오류 글에서 키를 가리는 함수 */
  mask: (s: string) => string;
  maxRequests?: number;
}

export interface FetchSummary {
  status: 'done' | 'aborted' | 'limit' | 'max_requests';
  targets: number;
  cached: number;
  fetched: number;
  notFound: number;
  failed: string[];
  requests: number;
  /** 첫 시험이 막혔을 때 오류(키 값 없음) */
  abort?: { code: string; message: string };
}

async function fetchOne(pnu: string, d: FetchDeps, count: () => void): Promise<ParcelFetchOutcome> {
  let last: ParcelFetchOutcome = { kind: 'error', message: 'not tried' };
  for (let i = 0; i <= PARCEL_FETCH.RETRY_DELAYS_MS.length; i++) {
    if (i > 0) await d.sleep(PARCEL_FETCH.RETRY_DELAYS_MS[i - 1]!);
    count();
    try {
      last = readResponse(pnu, await d.fetcher(PARCEL_FETCH.url, requestParams(pnu, d.key, d.domain)));
    } catch (e) {
      last = { kind: 'error', message: d.mask(e instanceof Error ? e.message : String(e)) };
    }
    if (last.kind !== 'error') return last;
  }
  return last;
}

/** 대상 PNU를 차례로 받는다(캐시 있으면 건너뜀). 첫 요청(시험)이 키·도메인·권한 문제면 aborted */
export async function fetchParcels(pnus: readonly string[], d: FetchDeps): Promise<FetchSummary> {
  const max = d.maxRequests ?? PARCEL_FETCH.MAX_REQUESTS_PER_RUN;
  const todo = pnus.filter((p) => !d.cache.has(p));
  const s: FetchSummary = { status: 'done', targets: pnus.length, cached: pnus.length - todo.length, fetched: 0, notFound: 0, failed: [], requests: 0 };
  let first = true;
  for (const pnu of todo) {
    if (s.requests >= max) {
      s.status = 'max_requests';
      break;
    }
    if (!first) await d.sleep(PARCEL_FETCH.MIN_INTERVAL_MS);
    const r = await fetchOne(pnu, d, () => s.requests++);
    if (r.kind === 'fatal') {
      s.status = 'aborted';
      s.abort = { code: r.code, message: d.mask(r.message) };
      d.log(`[parcels] 멈춤: ${r.code} ${d.mask(r.message)}`);
      break;
    }
    if (r.kind === 'limit') {
      s.status = 'limit';
      d.log(`[parcels] 호출량 제한: ${r.code} — 받은 데까지 두고 멈춰요`);
      break;
    }
    if (r.kind === 'error') {
      // 첫 시험이 계속 실패하면(네트워크 등) 나머지도 보내지 않는다
      if (first) {
        s.status = 'aborted';
        s.abort = { code: 'ERROR', message: d.mask(r.message) };
        d.log(`[parcels] 첫 시험 실패: ${d.mask(r.message)}`);
        break;
      }
      s.failed.push(pnu);
      continue;
    }
    first = false;
    d.cache.write(r.parcel);
    if (r.parcel.status === 'not_found') s.notFound++;
    else s.fetched++;
  }
  return s;
}
