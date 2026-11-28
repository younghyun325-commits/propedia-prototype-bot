/**
 * P51R D155·D158 그림 전달(/api/wms) 처리 — Vercel 함수(api/wms.ts)와 개발 미들웨어(scripts/map/wmsDev.ts)가 같이 쓴다.
 *
 * 브라우저 → 같은 출처 /api/wms → (검사 wmsGuard.ts) → 브이월드 WMS → 받은 바이트를 **그대로** 돌려준다.
 * 그림을 고치거나 서버·저장소에 저장하지 않는다(메모리 캐시도 없음). 같은 그림의 반복 요청은 CDN 임시 캐시(Cache-Control)가 맡는다.
 * 브이월드에 보내는 값: 레이어·범위·크기·형식·키·도메인뿐(사용자 입력이 들어갈 자리가 없음).
 * 키 값은 응답·로그 어디에도 넣지 않는다. 로그는 한 줄(`wms layer=… status=… hint=… region=…`, P51S).
 * (P51S D162) 모든 응답에 x-propedia-region·build, 502에는 upstream 진단 헤더 3개(api/_lib/upstreamDiag.ts). 본문 사유 5가지(+ foreign_blocked).
 */
import { buildVworldWmsUrl, checkWmsRequest, type WmsRejectReason } from './wmsGuard.js';
import { serverHeaders, serverRegion, upstreamHeaders, upstreamHint, type UpstreamDiag } from './upstreamDiag.js';
import { domainSourceHeaders, resolveVworldDomain } from './vworldDomain.js';
import { attemptsHeader, retryIncorrectKey, type RetryClock } from './upstreamRetry.js';
import { vworldAuth } from './vworldRequest.js';

export const WMS_PATH = '/api/wms';
/** 브이월드 요청 시간 제한(필지 조회 전체 시간 제한과 같은 8초 — parcelAt.ts TOTAL_TIMEOUT_MS) */
export const WMS_TIMEOUT_MS = 8000;
/** 받은 그림이 이보다 크면 전달하지 않는다(512×512 PNG는 이보다 훨씬 작다) */
export const WMS_MAX_BYTES = 4 * 1024 * 1024;

export const WMS_CACHE_OK = 'public, s-maxage=86400, stale-while-revalidate=604800';
export const WMS_CACHE_REJECT = 'public, s-maxage=60';
export const WMS_CACHE_ERROR = 'no-store';

export type WmsUpstreamReason = 'domain_not_registered' | 'incorrect_key' | 'upstream_error' | 'timeout' | 'foreign_blocked';

export interface WmsFetchResponse {
  status: number;
  headers: { get(name: string): string | null };
  arrayBuffer(): Promise<ArrayBuffer>;
}
/** (P63-1 결정 B) headers = 등록 주소를 알리는 머리글(vworldRequest.ts — 방식에 따라 비어 있음) */
export type WmsFetch = (url: string, init: { signal: AbortSignal; headers?: Record<string, string> }) => Promise<WmsFetchResponse>;

export interface WmsDeps {
  fetch: WmsFetch;
  key: () => string | null | undefined;
  /** P52 D175 VWORLD_DOMAIN 원래 값(없으면 운영 주소 — api/_lib/vworldDomain.ts resolveVworldDomain, 필지 조회와 같은 규칙) */
  domain: () => string | null | undefined;
  log?: (line: string) => void;
  timeoutMs?: number;
  /** 진단 헤더용 환경(VERCEL_REGION·VERCEL_GIT_COMMIT_SHA). 없으면 process.env */
  env?: () => Record<string, string | undefined>;
  /** P56 재시도 시계(테스트용 가짜 시계). 없으면 실제 시계 */
  clock?: RetryClock;
}

export interface WmsResult {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array<ArrayBuffer> | string;
}

const json = (status: number, reason: WmsRejectReason | WmsUpstreamReason, cache: string, extra: Record<string, string>): WmsResult => ({
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, ...extra },
  body: JSON.stringify({ reason }),
});

const isPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

/** 브이월드 오류 문서(HTTP 200 + XML ServiceException code) → 사유 */
export function upstreamReason(body: Uint8Array): WmsUpstreamReason {
  const text = new TextDecoder().decode(body.slice(0, 4000));
  const code = /code="([^"]+)"/.exec(text)?.[1] ?? '';
  // INCORRECT_KEY = 키는 있으나 이 도메인에서 안 됨(P51 조사), INVALID_KEY = 등록 안 된 키
  if (code === 'INCORRECT_KEY') return 'domain_not_registered';
  if (code === 'INVALID_KEY') return 'incorrect_key';
  return 'upstream_error';
}

export function createWmsHandler(deps: WmsDeps) {
  const log = deps.log ?? ((line: string) => console.warn(line));
  const env = () => (deps.env ? deps.env() : undefined);
  /** 502 + 진단 헤더 + 로그 한 줄(좌표·키·도메인 없음) */
  /** 지역·빌드 + P52 D175 domain 출처(값은 넣지 않음) */
  const base = (): Record<string, string> => ({ ...serverHeaders(env()), ...domainSourceHeaders(resolveVworldDomain(deps.domain()).source) });
  const fail = (layer: string, reason: WmsUpstreamReason, d: UpstreamDiag): WmsResult => {
    log(`wms layer=${layer} status=${d.status} hint=${d.hint} region=${serverRegion(env())}`);
    return json(502, reason, WMS_CACHE_ERROR, { ...base(), ...upstreamHeaders(d) });
  };
  return {
    async handle(params: URLSearchParams): Promise<WmsResult> {
      const g = checkWmsRequest(params);
      if (!g.ok) return json(400, g.reason, WMS_CACHE_REJECT, base());
      const key = (deps.key() ?? '').trim();
      // 키가 없으면 브이월드를 부르지 않는다(upstream-status skipped)
      if (!key) return fail(g.layer, 'incorrect_key', { status: 'skipped', type: 'none', hint: 'incorrect_key' });
      const auth = vworldAuth(resolveVworldDomain(deps.domain()).domain);
      const url = buildVworldWmsUrl(g, key, auth.domain, auth);
      // 한 번 부르기(성공 그림 또는 실패 진단). 실패를 바로 502로 만들지 않고 재시도 판정에 넘긴다
      type Once = { ok: true; body: Uint8Array<ArrayBuffer> } | { ok: false; reason: WmsUpstreamReason; d: UpstreamDiag };
      const once = async (remainingMs: number): Promise<Once> => {
        try {
          const init = { signal: AbortSignal.timeout(Math.max(1, remainingMs)), ...(Object.keys(auth.headers).length ? { headers: auth.headers } : {}) };
          const r = await deps.fetch(url, init);
          const body = new Uint8Array(await r.arrayBuffer());
          const rawCt = r.headers.get('content-type');
          const ct = (rawCt ?? '').toLowerCase();
          if (r.status >= 200 && r.status < 300 && ct.startsWith('image/png') && isPng(body) && body.length <= WMS_MAX_BYTES) return { ok: true, body };
          const hint = upstreamHint(body);
          const reason: WmsUpstreamReason = hint === 'foreign_blocked' ? 'foreign_blocked' : upstreamReason(body);
          return { ok: false, reason, d: { status: r.status, type: rawCt ?? '', hint } };
        } catch (e) {
          const name = (e as { name?: string } | null)?.name ?? '';
          const timeout = name === 'TimeoutError' || name === 'AbortError';
          return { ok: false, reason: timeout ? 'timeout' : 'upstream_error', d: { status: timeout ? 'timeout' : 0, type: 'none', hint: 'unknown' } };
        }
      };
      // P56 D193 INCORRECT_KEY면 같은 요청을 최대 2번 더(300·700ms), 전체 8초 안
      const { value, attempts } = await retryIncorrectKey(once, (v) => !v.ok && v.d.hint === 'incorrect_key', {
        totalMs: deps.timeoutMs ?? WMS_TIMEOUT_MS,
        ...(deps.clock ? { clock: deps.clock } : {}),
      });
      if (value.ok) return { status: 200, headers: { 'Content-Type': 'image/png', 'Cache-Control': WMS_CACHE_OK, ...base(), ...attemptsHeader(attempts) }, body: value.body };
      const r = fail(g.layer, value.reason, value.d);
      return { ...r, headers: { ...r.headers, ...attemptsHeader(attempts) } };
    },
  };
}
