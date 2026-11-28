/**
 * P14 B-2 브이월드 필지·토지 정보 조회(원본 core/live/vworld.py + core/geo.py를 TypeScript로 옮김).
 * 외부 실시간 호출만 한다: 2D 데이터 연속지적도(LP_PA_CBND_BUBUN GetFeature, 점 또는 PNU) 1회 +
 * 국가중점 토지이용계획(getLandUseAttr)·토지특성(getLandCharacteristics)·개별공시지가(getIndvdLandPriceAttr).
 * 지오코더(req/address)·주소 검색(req/search)·토지소유정보는 부르지 않는다.
 * 키는 매개변수로만 받고 응답·오류 문구·로그에 넣지 않는다. 결과는 저장하지 않는다(캐시는 parcelAt.ts 메모리만).
 * Vercel 함수(api/parcel-at.ts)와 개발 미들웨어(scripts/map/parcelAtDev.ts)가 같이 쓴다. 이 폴더(_lib)는 라우트가 아니다.
 */
import { upstreamHint, type UpstreamDiag, type UpstreamHint, type UpstreamStatus } from './upstreamDiag.js';

export const NED = 'https://api.vworld.kr/ned/data';
export const DATA_URL = 'https://api.vworld.kr/req/data';
export const PARCEL_DATA = 'LP_PA_CBND_BUBUN';
export const PARCEL_COORD_SOURCE = 'vworld-2d:LP_PA_CBND_BUBUN centroid';
// P42f: VWORLD_DOMAIN이 없을 때 domain 파라미터는 parcelAt.ts가 api/_lib/origin.ts getPublicOrigin('link')로 정한다(옛 DEFAULT_DOMAIN 삭제)
export const SOURCE = '브이월드(국토교통부 공간정보 오픈플랫폼)';
export const NOTE = '토지이음 토지이용계획확인서와 같은 원천 자료이며 참고용입니다';
export const UNAVAILABLE_NOTE = '토지 정보를 지금 불러오지 못했습니다';
export const NOT_FOUND_NOTE = '브이월드 토지 정보에 이 지번이 없습니다. 지번을 확인해 주세요';
export const NO_KEY_NOTE = '토지 정보 조회 키가 설정되지 않아 불러오지 못했습니다';
export const PARCEL_UNAVAILABLE_NOTE = '필지 정보를 지금 불러오지 못했습니다';
export const PARCEL_TIMEOUT_NOTE = '필지 조회 시간이 초과되었습니다. 다시 눌러 주세요';
export const PARCEL_NO_KEY_NOTE = '필지 조회 키가 설정되지 않아 불러오지 못했습니다';
export const PARCEL_NOT_FOUND_NOTE = '이 지점에서 필지를 찾지 못했습니다';
export const PARCEL_OUTSIDE_NOTE = '강남구 밖입니다. 프리토타입은 강남구 필지만 조회합니다';

/** 강남구 법정동 14개(data-src/gangnam-bjd.yaml과 같음, 테스트로 고정). 원본 _allowed_bjd(DB bjd_codes) 대신 */
export const GANGNAM_BJD = [
  '1168010100', '1168010300', '1168010400', '1168010500', '1168010600', '1168010700', '1168010800',
  '1168011000', '1168011100', '1168011200', '1168011300', '1168011400', '1168011500', '1168011800',
] as const;

/** 외부 호출 실패. 메시지는 오류 종류만(HTTP 코드·TimeoutError 등), URL·키 없음 */
export class LiveError extends Error {}

export type Params = Record<string, string | number>;
/**
 * P51S D162 마지막 응답의 진단 값(HTTP 상태·content-type·본문 단어 hint). 본문 자체는 담지 않는다.
 * httpFetcher가 채우고, 필지 조회가 실패하면 parcelAt.ts가 진단 헤더로 내보낸다.
 */
export type FetchMeta = { status?: UpstreamStatus; type?: string; hint?: UpstreamHint };
/** fetch(url, params, signal, meta) → JSON. 테스트는 저장 응답으로 바꿔 끼운다(meta는 채우지 않아도 된다) */
export type Fetcher = (url: string, params: Params, signal?: AbortSignal, meta?: FetchMeta, headers?: Record<string, string>) => Promise<unknown>;

/** 요청 하나 시간 제한(원본 TIMEOUT 4초)과 재시도(원본 1회) */
export const REQUEST_TIMEOUT_MS = 4000;
export const REQUEST_RETRIES = 1;

export const httpFetcher: Fetcher = async (url, params, signal, meta, headers) => {
  const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  let last = 'unknown';
  const note = (m: FetchMeta) => {
    if (meta) Object.assign(meta, m);
  };
  for (let i = 0; i <= REQUEST_RETRIES; i++) {
    if (signal?.aborted) {
      note({ status: 'timeout', type: 'none', hint: 'unknown' });
      throw new LiveError('TimeoutError');
    }
    const sigs = [AbortSignal.timeout(REQUEST_TIMEOUT_MS), ...(signal ? [signal] : [])];
    try {
      const r = await fetch(`${url}?${q.toString()}`, { signal: AbortSignal.any(sigs), ...(headers && Object.keys(headers).length ? { headers } : {}) });
      // 본문은 글로 읽어 JSON으로 바꾼다(실패하면 앞부분 단어만 진단에 씀, 본문은 버림)
      const text = await r.text().catch(() => '');
      note({ status: r.status, type: r.headers.get('content-type') ?? '', hint: upstreamHint(text) });
      if (!r.ok) {
        last = `HTTP ${r.status}`;
        continue;
      }
      try {
        return JSON.parse(text) as unknown;
      } catch {
        last = 'JSON 아님';
      }
    } catch (e) {
      const timeout = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
      last = timeout ? 'TimeoutError' : 'NetworkError';
      note({ status: timeout ? 'timeout' : 0, type: 'none', hint: 'unknown' });
    }
  }
  throw new LiveError(last);
};

// ---- 도형 계산(원본 core/geo.py: 경위도를 평면으로) ----
type Ring = number[][];
type Geom = { type: string; coordinates: unknown };

function polygonsOf(g: Geom): Ring[][] {
  if (g.type === 'Polygon') return [g.coordinates as Ring[]];
  if (g.type === 'MultiPolygon') return g.coordinates as Ring[][];
  return [];
}

function inRing(ring: Ring, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!;
    const yi = ring[i]![1]!;
    const xj = ring[j]![0]!;
    const yj = ring[j]![1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function contains(g: Geom, lon: number, lat: number): boolean {
  return polygonsOf(g).some((poly) => poly.length > 0 && inRing(poly[0]!, lon, lat) && !poly.slice(1).some((h) => inRing(h, lon, lat)));
}

function ringAreaCentroid(ring: Ring): [number, number, number] {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i] as [number, number];
    const [x1, y1] = ring[i + 1] as [number, number];
    const cr = x0 * y1 - x1 * y0;
    a += cr;
    cx += (x0 + x1) * cr;
    cy += (y0 + y1) * cr;
  }
  a /= 2;
  if (a === 0) return [0, ring[0]![0]!, ring[0]![1]!];
  return [a, cx / (6 * a), cy / (6 * a)];
}

/** [경도, 위도]. 가장 넓은 면 바깥 고리의 면적 중심이 도형 안일 때만, 아니면 null */
export function centroid(g: Geom): [number, number] | null {
  let best: [number, number, number] | null = null;
  for (const poly of polygonsOf(g)) {
    if (!poly.length) continue;
    const [a, x, y] = ringAreaCentroid(poly[0]!);
    if (best === null || Math.abs(a) > best[0]) best = [Math.abs(a), x, y];
  }
  if (!best) return null;
  return contains(g, best[1], best[2]) ? [best[1], best[2]] : null;
}

// ---- 필지(2D 데이터 연속지적도) ----
export type ParcelStatus = 'ok' | 'outside' | 'not_found' | 'unavailable' | 'timeout';
export type ParcelResult = {
  status: ParcelStatus;
  note: string | null;
  pnu: string | null;
  jibun: string | null;
  address: string | null;
  bjd_code: string | null;
  boundary: Geom | null;
  centroid: { lat: number; lon: number; source: string } | null;
  source: string;
  data: string;
  reason?: string;
  /** P51S 실패했을 때 브이월드 응답 진단(응답 본문 밖, parcelAt.ts가 헤더로만 내보냄) */
  diag?: UpstreamDiag;
};

function parcelResult(status: ParcelStatus, note: string | null, kw: Partial<ParcelResult> = {}): ParcelResult {
  return {
    status, note, pnu: null, jibun: null, address: null, bjd_code: null, boundary: null, centroid: null,
    source: SOURCE, data: PARCEL_DATA, ...kw,
  };
}

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {});

/** headers = (P63-1 결정 B) 등록 주소를 알리는 머리글(vworldRequest.ts, 방식에 따라 비어 있음) */
export type VworldCtx = { fetch: Fetcher; key: string; domain: string; signal?: AbortSignal; headers?: Record<string, string> };

async function parcelQuery(
  filter: Params,
  ctx: VworldCtx,
  allowedBjd: ReadonlySet<string> | null,
  click: [number, number] | null,
): Promise<ParcelResult> {
  if (!ctx.key) return parcelResult('unavailable', PARCEL_NO_KEY_NOTE, { reason: 'no_key', diag: { status: 'skipped', type: 'none', hint: 'incorrect_key' } });
  let j: unknown;
  const meta: FetchMeta = {};
  try {
    j = await ctx.fetch(
      DATA_URL,
      {
        service: 'data', request: 'GetFeature', version: '2.0', data: PARCEL_DATA, crs: 'EPSG:4326', format: 'json',
        size: 10, page: 1, geometry: 'true', attribute: 'true', key: ctx.key, domain: ctx.domain, ...filter,
      },
      ctx.signal,
      meta,
      ctx.headers,
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const timeout = msg.includes('Timeout');
    const diag: UpstreamDiag = {
      status: meta.status ?? (timeout ? 'timeout' : 0),
      type: meta.type ?? 'none',
      hint: meta.hint ?? 'unknown',
    };
    return parcelResult(timeout ? 'timeout' : 'unavailable', timeout ? PARCEL_TIMEOUT_NOTE : PARCEL_UNAVAILABLE_NOTE, { reason: msg, diag });
  }
  const resp = obj(obj(j).response);
  const st = resp.status;
  if (st === 'NOT_FOUND') return parcelResult('not_found', PARCEL_NOT_FOUND_NOTE);
  if (st !== 'OK') {
    const code = obj(resp.error).code;
    // 브이월드가 HTTP 200 + JSON 오류로 답한 경우(키·도메인 문제 등). 단어 검사는 받은 JSON에서(본문은 내보내지 않음)
    let hint = meta.hint;
    if (!hint || hint === 'unknown') {
      try {
        hint = upstreamHint(JSON.stringify(j));
      } catch {
        hint = 'unknown';
      }
    }
    const diag: UpstreamDiag = { status: meta.status ?? 200, type: meta.type ?? 'none', hint };
    return parcelResult('unavailable', PARCEL_UNAVAILABLE_NOTE, { reason: `${String(st ?? '응답 형식 다름')}${code ? ` ${String(code)}` : ''}`, diag });
  }
  const feats = ((obj(obj(resp.result).featureCollection).features as unknown[]) ?? []).filter(
    (f) => String(obj(obj(f).properties).pnu ?? '').length === 19,
  );
  if (!feats.length) return parcelResult('not_found', PARCEL_NOT_FOUND_NOTE);
  const f = obj(feats[0]);
  const p = obj(f.properties);
  const pnu = String(p.pnu);
  const geom = (f.geometry as Geom | undefined) ?? null;
  let c = geom ? centroid(geom) : null;
  if (c === null && click) c = [click[1], click[0]]; // 면적 중심이 면 밖이면 누른 점
  const base: Partial<ParcelResult> = {
    pnu,
    jibun: (p.jibun as string) || null,
    address: (p.addr as string) || null,
    bjd_code: pnu.slice(0, 10),
    boundary: geom,
    centroid: c ? { lat: c[1], lon: c[0], source: PARCEL_COORD_SOURCE } : null,
  };
  if (allowedBjd && !allowedBjd.has(pnu.slice(0, 10))) return parcelResult('outside', PARCEL_OUTSIDE_NOTE, base);
  return parcelResult('ok', null, base);
}

/** 지도에서 누른 점 → 그 점을 포함하는 필지(연속지적도 점 필터) */
export function parcelAt(lat: number, lon: number, ctx: VworldCtx, allowedBjd: ReadonlySet<string> | null) {
  return parcelQuery({ geomFilter: `POINT(${lon} ${lat})` }, ctx, allowedBjd, [lat, lon]);
}

/** PNU → 필지 경계 */
export function parcelByPnu(pnu: string, ctx: VworldCtx, allowedBjd: ReadonlySet<string> | null) {
  return parcelQuery({ attrFilter: `pnu:=:${pnu}` }, ctx, allowedBjd, null);
}

// ---- 토지 정보(국가중점 3종) ----
/** 응답 → field 목록. 결과 없음은 [], 오류는 null. 1건이면 객체로 오기도 한다 */
export function nedRecords(j: unknown): Record<string, unknown>[] | null {
  const o = obj(j);
  const firstKey = Object.keys(o)[0];
  if (firstKey === undefined) return null;
  const top = o[firstKey];
  if (!top || typeof top !== 'object') return null;
  const t = top as Record<string, unknown>;
  const code = String(t.resultCode ?? '');
  if (code && !['OK', 'INFO-000', '0'].includes(code)) return ['NODATA_ERROR', 'INFO-200'].includes(code) ? [] : null;
  const f = t.field;
  if (f === undefined || f === null) return [];
  return Array.isArray(f) ? (f as Record<string, unknown>[]) : [f as Record<string, unknown>];
}

/** 오류 응답의 결과 코드(예: INVALID_KEY). 키·URL 없음 */
export function nedError(j: unknown): string {
  const o = obj(j);
  const firstKey = Object.keys(o)[0];
  const t = firstKey === undefined ? null : obj(o[firstKey]);
  return t && t.resultCode ? String(t.resultCode) : '응답 형식 다름';
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const x = Number(String(v).replaceAll(',', ''));
  return Number.isFinite(x) && String(v).trim() !== '' ? x : null;
}

type Errors = Record<string, string>;

async function call(op: string, ctx: VworldCtx, errors: Errors, kw: Params): Promise<Record<string, unknown>[] | null> {
  let j: unknown;
  try {
    j = await ctx.fetch(`${NED}/${op}`, { key: ctx.key, domain: ctx.domain, format: 'json', ...kw }, ctx.signal, undefined, ctx.headers);
  } catch (e) {
    errors[op] = e instanceof Error ? e.message : String(e);
    return null;
  }
  const recs = nedRecords(j);
  if (recs === null) errors[op] = nedError(j);
  return recs;
}

/** 올해 기준으로 먼저, 없으면 작년으로 한 번 더 */
async function byYear(op: string, ctx: VworldCtx, pnu: string, year: number, errors: Errors) {
  let recs = await call(op, ctx, errors, { pnu, stdrYear: year, numOfRows: 10, pageNo: 1 });
  if (recs !== null && recs.length === 0) recs = await call(op, ctx, errors, { pnu, stdrYear: year - 1, numOfRows: 10, pageNo: 1 });
  return recs;
}

export type Land = {
  status: 'ok' | 'partial' | 'unavailable';
  pnu: string;
  jimok: string | null;
  area_m2: number | null;
  land_use_zone: string | null;
  land_use_zone2: string | null;
  zones: { name: string; relation: string | null; registered_on: string | null }[];
  use_situation: string | null;
  road_side: string | null;
  terrain: string | null;
  characteristics_year: number | null;
  official_price: { won_per_m2: number | null; year: number | null; announced_on: string | null } | null;
  location: { lat: number; lon: number; source: string } | null;
  missing: string[];
  source: string;
  fetched_at: string;
  from_cache: boolean;
  cache: 'memory' | null;
  found: boolean | null;
  note: string;
  errors: Errors | null;
};

function dedupeZones(recs: Record<string, unknown>[]) {
  const seen = new Set<string>();
  const out: Land['zones'] = [];
  for (const r of recs) {
    const name = String(r.prposAreaDstrcCodeNm ?? '').trim();
    const rel = String(r.cnflcAtNm ?? '').trim();
    const k = `${name}\u0000${rel}`;
    if (!name || seen.has(k)) continue;
    seen.add(k);
    out.push({ name, relation: rel || null, registered_on: (r.registDt as string) || null });
  }
  return out;
}

const s = (v: unknown) => (v === undefined || v === null || v === '' ? null : String(v));

/** 세 API와 좌표 → land 블록(원본 build_land). 값은 응답 그대로, 해석 문구 없음 */
export function buildLand(
  pnu: string,
  uses: Record<string, unknown>[] | null,
  chars: Record<string, unknown>[] | null,
  prices: Record<string, unknown>[] | null,
  loc: Land['location'],
  fetchedAt: string,
): Land {
  const c = chars && chars.length ? chars[0]! : null;
  const p = prices && prices.length ? prices[0]! : null;
  const missing = (
    [
      ['토지이용계획', uses && uses.length ? uses : null],
      ['토지특성', c],
      ['개별공시지가', p],
      ['좌표', loc],
    ] as const
  )
    .filter(([, v]) => !v)
    .map(([n]) => n);
  const okParts = 4 - missing.length;
  const status: Land['status'] = !missing.length ? 'ok' : okParts === 0 ? 'unavailable' : 'partial';
  const terrain = [s(c?.tpgrphHgCodeNm), s(c?.tpgrphFrmCodeNm)].filter(Boolean).join(' · ') || null;
  const z2 = s(c?.prposArea2Nm);
  return {
    status,
    pnu,
    jimok: s(c?.lndcgrCodeNm),
    area_m2: num(c?.lndpclAr),
    land_use_zone: s(c?.prposArea1Nm),
    land_use_zone2: z2 && z2 !== '지정되지않음' ? z2 : null,
    zones: dedupeZones(uses ?? []),
    use_situation: s(c?.ladUseSittnNm),
    road_side: s(c?.roadSideCodeNm),
    terrain,
    characteristics_year: num(c?.stdrYear),
    official_price: p ? { won_per_m2: num(p.pblntfPclnd), year: num(p.stdrYear), announced_on: s(p.pblntfDe) } : null,
    location: loc,
    missing,
    source: SOURCE,
    fetched_at: fetchedAt,
    from_cache: false,
    cache: null,
    found: null,
    note: status !== 'unavailable' ? NOTE : UNAVAILABLE_NOTE,
    errors: null,
  };
}

/** KST 'YYYY-MM-DDTHH:MM:SS+09:00'(원본 now_kst().isoformat(timespec='seconds')) */
export function kstIso(ms: number): string {
  const d = new Date(ms + 9 * 3600_000);
  return `${d.toISOString().slice(0, 19)}+09:00`;
}

/**
 * PNU → land 블록(원본 get_land, location을 주는 경로: 지오코더 없음). 실패해도 예외 없이 status로.
 * 원본은 세 API를 차례로 불렀지만 이 함수는 한꺼번에 부른다(전체 8초 제한 안에 들게).
 */
export async function getLand(pnu: string, location: Land['location'], ctx: VworldCtx, nowMs: number): Promise<Land> {
  if (!ctx.key) {
    const l = buildLand(pnu, null, null, null, null, kstIso(nowMs));
    return { ...l, note: NO_KEY_NOTE };
  }
  const errors: Errors = {};
  const year = new Date(nowMs + 9 * 3600_000).getUTCFullYear();
  const [uses, chars, prices] = await Promise.all([
    call('getLandUseAttr', ctx, errors, { pnu, numOfRows: 1000, pageNo: 1 }),
    byYear('getLandCharacteristics', ctx, pnu, year, errors),
    byYear('getIndvdLandPriceAttr', ctx, pnu, year, errors),
  ]);
  const land = buildLand(pnu, uses, chars, prices, location, kstIso(nowMs));
  land.errors = Object.keys(errors).length ? errors : null;
  land.found = uses === null || chars === null || prices === null ? null : Boolean(uses.length || chars.length || prices.length);
  if (land.found === false) land.note = NOT_FOUND_NOTE;
  return land;
}
