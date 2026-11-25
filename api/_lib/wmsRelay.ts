/**
 * P51R D155·D158 그림 전달(/api/wms) 처리 — Vercel 함수(api/wms.ts)와 개발 미들웨어(scripts/map/wmsDev.ts)가 같이 쓴다.
 *
 * 브라우저 → 같은 출처 /api/wms → (검사 wmsGuard.ts) → 브이월드 WMS → 받은 바이트를 **그대로** 돌려준다.
 * 그림을 고치거나 서버·저장소에 저장하지 않는다(메모리 캐시도 없음). 같은 그림의 반복 요청은 CDN 임시 캐시(Cache-Control)가 맡는다.
 * 브이월드에 보내는 값: 레이어·범위·크기·형식·키·도메인뿐(사용자 입력이 들어갈 자리가 없음).
 * 키 값은 응답·로그 어디에도 넣지 않는다. 로그는 사유 한 줄(`wms reason=… layer=… status=…`).
 */
import { buildVworldWmsUrl, checkWmsRequest, type WmsRejectReason } from './wmsGuard.js';

export const WMS_PATH = '/api/wms';
/** 브이월드 요청 시간 제한(필지 조회 전체 시간 제한과 같은 8초 — parcelAt.ts TOTAL_TIMEOUT_MS) */
export const WMS_TIMEOUT_MS = 8000;
/** 받은 그림이 이보다 크면 전달하지 않는다(512×512 PNG는 이보다 훨씬 작다) */
export const WMS_MAX_BYTES = 4 * 1024 * 1024;

export const WMS_CACHE_OK = 'public, s-maxage=86400, stale-while-revalidate=604800';
export const WMS_CACHE_REJECT = 'public, s-maxage=60';
export const WMS_CACHE_ERROR = 'no-store';

export type WmsUpstreamReason = 'domain_not_registered' | 'incorrect_key' | 'upstream_error' | 'timeout';

export interface WmsFetchResponse {
  status: number;
  headers: { get(name: string): string | null };
  arrayBuffer(): Promise<ArrayBuffer>;
}
export type WmsFetch = (url: string, init: { signal: AbortSignal }) => Promise<WmsFetchResponse>;

export interface WmsDeps {
  fetch: WmsFetch;
  key: () => string | null | undefined;
  domain: () => string;
  log?: (line: string) => void;
  timeoutMs?: number;
}

export interface WmsResult {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array<ArrayBuffer> | string;
}

const json = (status: number, reason: WmsRejectReason | WmsUpstreamReason, cache: string): WmsResult => ({
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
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
  return {
    async handle(params: URLSearchParams): Promise<WmsResult> {
      const g = checkWmsRequest(params);
      if (!g.ok) return json(400, g.reason, WMS_CACHE_REJECT);
      const key = (deps.key() ?? '').trim();
      if (!key) {
        log(`wms reason=incorrect_key layer=${g.layer} detail=key_missing`);
        return json(502, 'incorrect_key', WMS_CACHE_ERROR);
      }
      const url = buildVworldWmsUrl(g, key, deps.domain());
      try {
        const r = await deps.fetch(url, { signal: AbortSignal.timeout(deps.timeoutMs ?? WMS_TIMEOUT_MS) });
        const body = new Uint8Array(await r.arrayBuffer());
        const ct = (r.headers.get('content-type') ?? '').toLowerCase();
        if (r.status >= 200 && r.status < 300 && ct.startsWith('image/png') && isPng(body) && body.length <= WMS_MAX_BYTES) {
          return { status: 200, headers: { 'Content-Type': 'image/png', 'Cache-Control': WMS_CACHE_OK }, body };
        }
        const reason = upstreamReason(body);
        log(`wms reason=${reason} layer=${g.layer} status=${r.status}`);
        return json(502, reason, WMS_CACHE_ERROR);
      } catch (e) {
        const name = (e as { name?: string } | null)?.name ?? '';
        const reason: WmsUpstreamReason = name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'upstream_error';
        log(`wms reason=${reason} layer=${g.layer}`);
        return json(502, reason, WMS_CACHE_ERROR);
      }
    },
  };
}
