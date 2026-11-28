/**
 * P14 B-2 /api/parcel-at 처리(입력 검사·메모리 캐시·호출 제한·응답 모양). Vercel 함수와 개발 미들웨어가 같이 쓴다.
 *
 * - 입력: ?lon=..&lat=..(지도 클릭) 또는 ?pnu=..(단지·사업에서 필지를 고를 때). **다른 쿼리 키는 400**(필지번호·좌표 외 값을 받지 않는다).
 * - 좌표가 원본 화면 범위(state/url.ts LON 126.90~127.25, LAT 37.40~37.60) 밖이면 outside(외부 호출 없음).
 * - PNU는 19자리 숫자, 앞 5자리 11680. 아니면 400과 사유.
 * - 하는 일: 브이월드 연속지적도 1회 + 토지 3종(외부 실시간만). 사업·고시·건축물은 넣지 않는다(브라우저가 정적 자료로 채움).
 * - 시간 제한: 전체 8초(요청 하나는 4초·재시도 1회). 넘으면 timeout, 외부 오류는 unavailable(원본 문구).
 * - 메모리 캐시: 같은 PNU(또는 소수 5자리로 반올림한 좌표) 10분, 최대 500건. 파일·DB·외부 저장소에 남기지 않는다.
 * - 호출 제한: 같은 IP 1초 1회·1분 30회. 넘으면 429 "잠시 뒤 다시 눌러 주세요".
 * - 응답·오류에 키·요청 주소를 넣지 않는다. land.errors에는 오류 종류(HTTP 코드·결과 코드)만.
 */
import { serverHeaders, serverRegion, upstreamHeaders, type UpstreamDiag } from './upstreamDiag.js';
import { cleanEnv, domainSourceHeaders, resolveVworldDomain } from './vworldDomain.js';
import { vworldAuth } from './vworldRequest.js';
import { attemptsHeader, retryIncorrectKey, type RetryClock } from './upstreamRetry.js';
import {
  GANGNAM_BJD,
  getLand,
  kstIso,
  parcelAt,
  parcelByPnu,
  PARCEL_OUTSIDE_NOTE,
  PARCEL_TIMEOUT_NOTE,
  PARCEL_UNAVAILABLE_NOTE,
  type Fetcher,
  type Land,
  type ParcelResult,
} from './vworld.js';

export const PARCEL_AT_PATH = '/api/parcel-at';
export const ALLOWED_QUERY_KEYS = ['lon', 'lat', 'pnu'] as const;
export const CLICK_LON = [126.9, 127.25] as const;
export const CLICK_LAT = [37.4, 37.6] as const;
export const TOTAL_TIMEOUT_MS = 8000;
export const CACHE_TTL_MS = 10 * 60_000;
export const CACHE_MAX = 500;
export const RATE = { perSecond: 1, perMinute: 30 } as const;
export const RATE_LIMIT_MESSAGE = '잠시 뒤 다시 눌러 주세요';

export type ParcelAtBody = {
  status: ParcelResult['status'] | 'bad_request' | 'rate_limited';
  message: string | null;
  pnu: string | null;
  jibun_address: string | null;
  boundary: ParcelResult['boundary'];
  centroid: ParcelResult['centroid'];
  land: Omit<Land, 'errors'> & { errors: Land['errors'] } | null;
  /** 조회한 날(KST 'YYYY-MM-DD') */
  as_of: string | null;
  source: string | null;
};

export type ParcelAtDeps = {
  fetch: Fetcher;
  /** 요청마다 읽는다(키를 바꿔도 다시 띄우지 않아도 됨) */
  key: () => string | undefined;
  domain: () => string | undefined;
  now?: () => number;
  /** P51S 진단 헤더용 환경(VERCEL_REGION·VERCEL_GIT_COMMIT_SHA). 없으면 process.env */
  env?: () => Record<string, string | undefined>;
  /** P51S 실패 로그 한 줄(`parcel-at status=… hint=… region=…`, 좌표·키·도메인 없음) */
  log?: (line: string) => void;
  /** P56 재시도 시계(테스트용 가짜 시계). 없으면 실제 시계 */
  clock?: RetryClock;
};

export type Reply = { status: number; body: ParcelAtBody; headers: Record<string, string> };

const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

function empty(status: ParcelAtBody['status'], message: string | null): ParcelAtBody {
  return { status, message, pnu: null, jibun_address: null, boundary: null, centroid: null, land: null, as_of: null, source: null };
}

/** 쿼리 검사(순수 함수). 문제가 있으면 사유 문장 */
export function checkQuery(q: URLSearchParams): { kind: 'pnu'; pnu: string } | { kind: 'point'; lon: number; lat: number } | { error: string } {
  const keys = [...new Set(q.keys())];
  const bad = keys.filter((k) => !(ALLOWED_QUERY_KEYS as readonly string[]).includes(k));
  if (bad.length) return { error: `쓸 수 없는 값이 있어요(${bad.join(', ')}). 필지번호(pnu) 또는 좌표(lon·lat)만 받아요` };
  for (const k of keys) if (q.getAll(k).length > 1) return { error: `${k}는 한 번만 보내 주세요` };
  const pnu = q.get('pnu');
  const hasPoint = q.has('lon') || q.has('lat');
  if (pnu !== null && hasPoint) return { error: '필지번호(pnu)와 좌표(lon·lat) 중 하나만 보내 주세요' };
  if (pnu !== null) {
    if (!/^\d{19}$/.test(pnu)) return { error: '필지번호는 19자리 숫자여야 해요' };
    if (!pnu.startsWith('11680')) return { error: '필지번호 앞 5자리가 강남구(11680)가 아니에요' };
    return { kind: 'pnu', pnu };
  }
  const lon = Number(q.get('lon'));
  const lat = Number(q.get('lat'));
  if (!q.has('lon') || !q.has('lat') || !Number.isFinite(lon) || !Number.isFinite(lat) || q.get('lon') === '' || q.get('lat') === '')
    return { error: '좌표(lon·lat)는 숫자 둘이 모두 있어야 해요' };
  return { kind: 'point', lon, lat };
}

export const inClickRange = (lon: number, lat: number) =>
  lon >= CLICK_LON[0] && lon <= CLICK_LON[1] && lat >= CLICK_LAT[0] && lat <= CLICK_LAT[1];

/** 같은 IP 1초 1회·1분 30회(메모리, 함수 인스턴스마다) */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private readonly rate = RATE) {}
  allow(ip: string, now: number): boolean {
    const list = (this.hits.get(ip) ?? []).filter((t) => now - t < 60_000);
    const lastSecond = list.filter((t) => now - t < 1000).length;
    if (lastSecond >= this.rate.perSecond || list.length >= this.rate.perMinute) {
      this.hits.set(ip, list);
      return false;
    }
    list.push(now);
    this.hits.set(ip, list);
    if (this.hits.size > 5000) this.hits.delete(this.hits.keys().next().value as string);
    return true;
  }
}

/** 10분·최대 500건 메모리 캐시(오래된 것부터 지움) */
export class TtlCache<T> {
  private m = new Map<string, { v: T; at: number }>();
  constructor(
    private readonly ttl = CACHE_TTL_MS,
    private readonly max = CACHE_MAX,
  ) {}
  get(k: string, now: number): T | undefined {
    const hit = this.m.get(k);
    if (!hit) return undefined;
    if (now - hit.at >= this.ttl) {
      this.m.delete(k);
      return undefined;
    }
    return hit.v;
  }
  set(k: string, v: T, now: number): void {
    this.m.delete(k);
    this.m.set(k, { v, at: now });
    while (this.m.size > this.max) this.m.delete(this.m.keys().next().value as string);
  }
  get size(): number {
    return this.m.size;
  }
}

export const cacheKey = (c: { kind: 'pnu'; pnu: string } | { kind: 'point'; lon: number; lat: number }) =>
  c.kind === 'pnu' ? `pnu:${c.pnu}` : `pt:${c.lon.toFixed(5)},${c.lat.toFixed(5)}`;

/** 처리기 하나(캐시·호출 제한을 품는다). 운영 함수는 모듈에서 한 번 만들고, 테스트는 새로 만든다 */
export function createParcelAtHandler(deps: ParcelAtDeps) {
  const cache = new TtlCache<ParcelAtBody>();
  const limiter = new RateLimiter();
  const allowed = new Set<string>(GANGNAM_BJD);
  const now = deps.now ?? (() => Date.now());
  const env = () => (deps.env ? deps.env() : undefined);
  const log = deps.log ?? ((line: string) => console.warn(line));

  async function handle(q: URLSearchParams, ip: string): Promise<Reply> {
    // P51S D162 모든 응답에 지역·빌드 헤더(본문 모양은 그대로). P52 D175 domain 출처(env | origin)만 — 값은 넣지 않는다
    const dom = resolveVworldDomain(deps.domain());
    const H = { ...HEADERS, ...serverHeaders(env()), ...domainSourceHeaders(dom.source) };
    const t = now();
    if (!limiter.allow(ip || 'unknown', t)) return { status: 429, body: empty('rate_limited', RATE_LIMIT_MESSAGE), headers: { ...H, 'Retry-After': '1' } };
    const c = checkQuery(q);
    if ('error' in c) return { status: 400, body: empty('bad_request', c.error), headers: H };
    if (c.kind === 'point' && !inClickRange(c.lon, c.lat)) return { status: 200, body: empty('outside', PARCEL_OUTSIDE_NOTE), headers: H };
    const ck = cacheKey(c);
    const hit = cache.get(ck, t);
    if (hit) return { status: 200, body: hit.land ? { ...hit, land: { ...hit.land, from_cache: true, cache: 'memory' } } : hit, headers: H };

    const deadline = AbortSignal.timeout(TOTAL_TIMEOUT_MS);
    // domain = 키에 등록한 서비스 URL(VWORLD_DOMAIN, 없으면 운영 주소) — P52 D175 WMS 중계와 같은 함수(api/_lib/vworldDomain.ts)
    // P63-1 결정 B: domain 값 모양·머리글은 WMS와 같은 공용 함수(api/_lib/vworldRequest.ts)
    const auth = vworldAuth(dom.domain);
    const vctx = { fetch: deps.fetch, key: cleanEnv(deps.key()), domain: auth.domain, signal: deadline, headers: auth.headers };
    const lookup = async (): Promise<ParcelResult> => {
      try {
        return c.kind === 'pnu' ? await parcelByPnu(c.pnu, vctx, allowed) : await parcelAt(c.lat, c.lon, vctx, allowed);
      } catch {
        return { status: 'unavailable', note: PARCEL_UNAVAILABLE_NOTE } as ParcelResult;
      }
    };
    // P56 D193 연속지적도 응답이 INCORRECT_KEY면 같은 요청을 최대 2번 더(300·700ms). 전체 8초(deadline)는 그대로
    const tried = await retryIncorrectKey(lookup, (p) => p.status === 'unavailable' && p.diag?.hint === 'incorrect_key' && p.diag.status !== 'skipped' && !deadline.aborted, {
      totalMs: TOTAL_TIMEOUT_MS,
      ...(deps.clock ? { clock: deps.clock } : {}),
    });
    let parcel: ParcelResult = tried.value;
    const AH = attemptsHeader(tried.attempts);
    if (deadline.aborted && parcel.status !== 'ok') parcel = { ...parcel, status: 'timeout', note: PARCEL_TIMEOUT_NOTE };
    const body: ParcelAtBody = {
      status: parcel.status,
      message: parcel.note ?? null,
      pnu: parcel.pnu ?? null,
      jibun_address: parcel.address ?? null,
      boundary: parcel.boundary ?? null,
      centroid: parcel.centroid ?? null,
      land: null,
      as_of: kstIso(t).slice(0, 10),
      source: parcel.source ?? null,
    };
    if (parcel.status === 'ok' && parcel.pnu) body.land = await getLand(parcel.pnu, parcel.centroid, vctx, t);
    // 실패(unavailable·timeout)와 토지 정보를 하나도 못 받은 결과는 캐시하지 않는다
    if (['ok', 'outside', 'not_found'].includes(body.status) && body.land?.status !== 'unavailable') cache.set(ck, body, t);
    // P51S 필지 조회 실패(unavailable·timeout)면 진단 헤더 3개 + 로그 한 줄. HTTP 상태·본문 모양은 그대로(200 + status)
    if (body.status === 'unavailable' || body.status === 'timeout') {
      const d: UpstreamDiag = parcel.diag ?? { status: body.status === 'timeout' ? 'timeout' : 0, type: 'none', hint: 'unknown' };
      log(`parcel-at status=${d.status} hint=${d.hint} region=${serverRegion(env())}`);
      return { status: 200, body, headers: { ...H, ...upstreamHeaders(d), ...AH } };
    }
    return { status: 200, body, headers: { ...H, ...AH } };
  }

  return { handle, cache, limiter };
}

/** 환경변수 값 정리 — P52에서 api/_lib/vworldDomain.ts로 옮김(같은 함수를 다시 내보낸다) */
export { cleanEnv };

/** 요청 IP(x-forwarded-for 첫 값 → x-real-ip → 소켓). 로그에 남기지 않는다 */
export function clientIp(get: (h: string) => string | null | undefined, socket?: string | null): string {
  const xf = get('x-forwarded-for');
  if (xf) return xf.split(',')[0]!.trim();
  return get('x-real-ip') ?? socket ?? 'unknown';
}
