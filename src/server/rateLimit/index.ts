/**
 * A13d-2 속도 제한 어댑터 — 확인 요청(시간당 5)·주문(시간당 10)·의견(시간당 20).
 * - `upstash`: `UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`이 **둘 다** 있을 때. REST `pipeline`으로 INCR + EXPIRE NX + TTL(고정 창). 패키지 없이 fetch.
 * - `db`(기본): 지금까지처럼 그 사용자가 창 안에 만든 행 수를 센다(기능마다 세는 함수를 넘김).
 * - Upstash 호출이 실패하면 db 방식으로 넘어간다(막히지 않음) — audit_events에 `ratelimit.fallback` 이름만.
 * 키는 `rl:<기능>:<user_id SHA-256 앞 16자>` — 사용자 id 원문을 바깥 서비스에 보내지 않는다.
 */
import type { ServerEnv } from '../supabaseAdmin';

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  resetSec: number;
}
export interface RateLimiter {
  readonly kind: 'upstash' | 'db';
  hit(key: string, limit: number, windowSec: number): Promise<RateLimitResult>;
}

export type RateFeature = 'check' | 'order' | 'feedback' | 'event' | 'invite';

type FetchFn = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** 사용자 id → 해시 앞 16자(소문자 16진수) */
export async function userKeyHash(userId: string): Promise<string> {
  const d = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
export const rateKey = async (feature: RateFeature, userId: string): Promise<string> => `rl:${feature}:${await userKeyHash(userId)}`;

/** Upstash REST(고정 창): 한 번의 pipeline에 INCR · EXPIRE NX · TTL. 실패(네트워크·HTTP·모양)면 던진다 — 부르는 쪽이 db로 넘어감 */
export function upstashRateLimiter(cfg: { url: string; token: string }, fetchFn: FetchFn = globalThis.fetch as unknown as FetchFn, timeoutMs = 1500): RateLimiter {
  const base = cfg.url.replace(/\/+$/, '');
  return {
    kind: 'upstash',
    async hit(key, limit, windowSec) {
      const r = await fetchFn(`${base}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, String(windowSec), 'NX'],
          ['TTL', key],
        ]),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!r.ok) throw new Error(`upstash http ${r.status}`);
      const body = (await r.json()) as { result?: unknown; error?: unknown }[];
      const n = Array.isArray(body) ? body[0]?.result : undefined;
      const ttl = Array.isArray(body) ? body[2]?.result : undefined;
      if (typeof n !== 'number' || body.some((x) => x?.error)) throw new Error('upstash shape');
      return { ok: n <= limit, remaining: Math.max(0, limit - n), resetSec: typeof ttl === 'number' && ttl > 0 ? ttl : windowSec };
    },
  };
}

/** db 방식 — 키는 쓰지 않고 넘겨받은 세는 함수(창 시작 시각 → 그 뒤 만든 행 수)로 판정 */
export function dbRateLimiter(count: (sinceIso: string) => Promise<number>, now: () => Date): RateLimiter {
  return {
    kind: 'db',
    async hit(_key, limit, windowSec) {
      const n = await count(new Date(now().getTime() - windowSec * 1000).toISOString());
      return { ok: n < limit, remaining: Math.max(0, limit - n - 1), resetSec: windowSec };
    },
  };
}

/** 환경 변수 두 개가 다 있을 때만 Upstash, 아니면 null(= db 방식) */
export function getRateLimiter(env: ServerEnv, fetchFn?: FetchFn): RateLimiter | null {
  const url = (env.UPSTASH_REDIS_REST_URL ?? '').trim();
  const token = (env.UPSTASH_REDIS_REST_TOKEN ?? '').trim();
  if (!url || !token || !/^https:\/\//.test(url)) return null;
  return upstashRateLimiter({ url, token }, fetchFn);
}

export interface LimitDeps {
  rateLimiter?: RateLimiter | null;
  now: () => Date;
  log: (event: string, fields?: Record<string, unknown>) => void;
}

/** 세 API 공용: Upstash가 있으면 먼저, 실패하면 db 세기로(그때 audit 이름만 남김) */
export async function hitLimit(
  deps: LimitDeps,
  opts: { feature: RateFeature; userId: string; limit: number; windowSec: number; dbCount: (sinceIso: string) => Promise<number>; audit: (action: string) => Promise<void> },
): Promise<RateLimitResult & { via: 'upstash' | 'db' }> {
  if (deps.rateLimiter) {
    try {
      const r = await deps.rateLimiter.hit(await rateKey(opts.feature, opts.userId), opts.limit, opts.windowSec);
      return { ...r, via: 'upstash' };
    } catch {
      deps.log('ratelimit.fallback', { feature: opts.feature });
      await opts.audit('ratelimit.fallback').catch(() => {});
    }
  }
  const r = await dbRateLimiter(opts.dbCount, deps.now).hit('', opts.limit, opts.windowSec);
  return { ...r, via: 'db' };
}
