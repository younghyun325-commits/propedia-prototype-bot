/**
 * P34 B-2 건축물대장 받기 핵심(네트워크·캐시·대기를 밖에서 넣는다 → tests/p34-fetch.test.ts가 가짜 fetch로 확인).
 * - 캐시: <pnu>/<operation>-<page>.json. 있으면 다시 부르지 않는다(--refresh일 때만 다시).
 * - 속도: 요청 사이 200ms 이상(초당 5건 이하). 실패하면 2초·4초·8초 뒤 다시(3번).
 * - 페이지: numOfRows 100, totalCount까지.
 * - 하루 호출량 제한(코드 22)이나 키 문제(20·30·31·32)면 바로 멈춘다. 다음 실행은 캐시 덕분에 이어서 받는다.
 * 보내는 값은 공개 식별자(PNU에서 나눈 시군구·법정동·대지구분·번·지)뿐이다(원칙 1).
 */
import { HUB_BASE, HUB_ERROR, type HubItem, type HubOp } from './hub';
import { pnuToHubParams } from './pnu';

export const FETCH_PARAMS = {
  numOfRows: 100,
  /** 요청 사이 최소 간격(ms) → 초당 5건 이하 */
  minGapMs: 200,
  retryDelaysMs: [2000, 4000, 8000],
} as const;

export interface CachedPage {
  fetched_at: string;
  totalCount: number;
  items: HubItem[];
}

export interface RegisterCache {
  read(pnu: string, op: HubOp, page: number): CachedPage | null;
  write(pnu: string, op: HubOp, page: number, data: CachedPage): void;
}

export interface FetchDeps {
  fetchImpl: (url: string) => Promise<{ status: number; text: () => Promise<string> }>;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  cache: RegisterCache;
  /** 서비스키(포털 표기 그대로, 인코딩·디코딩 어느 쪽이든) */
  serviceKey: string;
}

export type PageOutcome =
  | { kind: 'ok'; totalCount: number; items: HubItem[] }
  | { kind: 'quota'; reason: string }
  | { kind: 'auth'; reason: string }
  | { kind: 'fail'; reason: string };

export interface FetchStats {
  calls: number;
  cacheHits: number;
  retries: number;
  fetchedPnus: number;
  failed: { pnu: string; op: HubOp; reason: string }[];
  stopped: null | { kind: 'quota' | 'auth'; reason: string; atPnu: string };
}

export function hubUrl(op: HubOp, pnu: string, page: number, serviceKey: string): string {
  const p = pnuToHubParams(pnu);
  const qs = new URLSearchParams({
    ...p,
    _type: 'json',
    numOfRows: String(FETCH_PARAMS.numOfRows),
    pageNo: String(page),
  });
  let key = serviceKey;
  try {
    key = decodeURIComponent(serviceKey);
  } catch {
    /* 이미 디코딩된 키 */
  }
  return `${HUB_BASE}/${op}?serviceKey=${encodeURIComponent(key)}&${qs.toString()}`;
}

const asArray = (v: unknown): HubItem[] =>
  Array.isArray(v) ? (v as HubItem[]) : v && typeof v === 'object' ? [v as HubItem] : [];

/** 응답 한 장 → 결과(정상·호출량 제한·키 문제·실패). 키 값은 결과 문장에 넣지 않는다 */
export function classifyResponse(status: number, text: string): PageOutcome {
  const code = /returnReasonCode["\s:>]*"?(\d{2})/.exec(text)?.[1] ?? null;
  const msg = /errMsg["\s:>]*"?([A-Z_]+)/.exec(text)?.[1] ?? '';
  if (code && (HUB_ERROR.quota as readonly string[]).includes(code)) return { kind: 'quota', reason: `${code} ${msg}`.trim() };
  if (code && (HUB_ERROR.auth as readonly string[]).includes(code)) return { kind: 'auth', reason: `${code} ${msg}`.trim() };
  if (code) return { kind: 'fail', reason: `${code} ${msg}`.trim() };
  if (status >= 400) return { kind: 'fail', reason: `HTTP ${status}` };
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch {
    return { kind: 'fail', reason: `JSON이 아닌 응답(${text.slice(0, 40).replace(/\s+/g, ' ')})` };
  }
  const resp = (j as { response?: { header?: { resultCode?: string; resultMsg?: string }; body?: Record<string, unknown> } }).response;
  const rc = String(resp?.header?.resultCode ?? '');
  if (rc === '22') return { kind: 'quota', reason: `22 ${resp?.header?.resultMsg ?? ''}`.trim() };
  if (rc !== '00' && rc !== '0' && rc !== '000' && rc !== '03')
    return { kind: 'fail', reason: `resultCode ${rc || '없음'} ${resp?.header?.resultMsg ?? ''}`.trim() };
  const body = resp?.body ?? {};
  const items = asArray((body.items as { item?: unknown } | undefined)?.item);
  const total = Number(body.totalCount ?? items.length);
  return { kind: 'ok', totalCount: Number.isFinite(total) ? total : items.length, items };
}

/** 받을 PNU 전부(겹치는 PNU는 한 번만) → 캐시. 호출량 제한·키 문제면 멈추고 그때까지의 숫자를 돌려준다 */
export async function fetchRegister(
  pnus: readonly string[],
  ops: readonly HubOp[],
  deps: FetchDeps,
  opt: { refresh?: boolean } = {},
): Promise<FetchStats> {
  const stats: FetchStats = { calls: 0, cacheHits: 0, retries: 0, fetchedPnus: 0, failed: [], stopped: null };
  let last = -Infinity;
  const call = async (url: string): Promise<PageOutcome> => {
    for (let attempt = 0; ; attempt++) {
      const wait = last + FETCH_PARAMS.minGapMs - deps.now();
      if (wait > 0) await deps.sleep(wait);
      last = deps.now();
      stats.calls++;
      let out: PageOutcome;
      try {
        const res = await deps.fetchImpl(url);
        out = classifyResponse(res.status, await res.text());
      } catch (e) {
        out = { kind: 'fail', reason: e instanceof Error ? e.message : String(e) };
      }
      if (out.kind !== 'fail' || attempt >= FETCH_PARAMS.retryDelaysMs.length) return out;
      stats.retries++;
      await deps.sleep(FETCH_PARAMS.retryDelaysMs[attempt]!);
    }
  };

  const unique = [...new Set(pnus)].sort();
  for (const pnu of unique) {
    let ok = true;
    for (const op of ops) {
      let page = 1;
      let pages = 1;
      while (page <= pages) {
        const hit = opt.refresh ? null : deps.cache.read(pnu, op, page);
        if (hit) {
          stats.cacheHits++;
          pages = Math.max(1, Math.ceil(hit.totalCount / FETCH_PARAMS.numOfRows));
          page++;
          continue;
        }
        const out = await call(hubUrl(op, pnu, page, deps.serviceKey));
        if (out.kind === 'quota' || out.kind === 'auth') {
          stats.stopped = { kind: out.kind, reason: out.reason, atPnu: pnu };
          return stats;
        }
        if (out.kind === 'fail') {
          stats.failed.push({ pnu, op, reason: out.reason });
          ok = false;
          break;
        }
        deps.cache.write(pnu, op, page, { fetched_at: new Date(deps.now()).toISOString(), totalCount: out.totalCount, items: out.items });
        pages = Math.max(1, Math.ceil(out.totalCount / FETCH_PARAMS.numOfRows));
        page++;
      }
    }
    if (ok) stats.fetchedPnus++;
  }
  return stats;
}
