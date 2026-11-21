/**
 * P42 C-1 연결 코드 저장소 어댑터(서버 전용, api/_lib/mcpBundle.js에 함께 묶인다 — npm run build:mcp).
 * 코드·조건은 10분만 둔다. 비밀값은 그대로 두지 않고 SHA-256 해시만. 조건 값은 v2 링크 payload(값·출처)만.
 *
 * - MemoryConnectStore: 로컬·테스트·화면 검사용(한 프로세스 메모리, 시계를 바꿔 끼울 수 있음).
 * - UpstashConnectStore: 환경 변수 UPSTASH_REDIS_REST_URL·UPSTASH_REDIS_REST_TOKEN이 있을 때. 새 SDK 없이 fetch로 REST 명령만 부른다.
 * - 키 이름: pc:s:<code>(세션 = 비밀값 해시) · pc:c:<code>(조건) · pc:r:<…>(횟수).
 * 이 파일은 src/를 import하지 않는다(Vercel이 파일마다 바꿔 실행해도 혼자 읽히게).
 */

export const CONNECT_TTL_SEC = 600;
export const KEY_SESSION = (code: string) => `pc:s:${code}`;
export const KEY_CONDITIONS = (code: string) => `pc:c:${code}`;
export const KEY_RATE = (scope: string) => `pc:r:${scope}`;

export type PutResult = 'ok' | 'no-session' | 'locked';
export interface TakeResult {
  status: 'waiting' | 'ready' | 'gone';
  payload?: string;
}

export interface ConnectStore {
  /** 새 세션(NX). 같은 코드가 이미 있으면 false */
  createSession(code: string, secretHash: string, ttlSec: number): Promise<boolean>;
  /** 조건 넣기(한 번만). 세션 없음·만료 → 'no-session', 이미 넣음 → 'locked' */
  putConditions(code: string, payload: string): Promise<PutResult>;
  /** 조건 받기. 비밀값 해시가 맞아야 읽는다. ready면 세션·조건을 지운다 */
  takeConditions(code: string, secretHash: string): Promise<TakeResult>;
  /** 횟수 세기: windowSec 동안 limit번까지 true, 넘으면 false */
  hit(key: string, limit: number, windowSec: number): Promise<boolean>;
}

/** SHA-256(hex) — node 20·브라우저 공통 Web Crypto */
export async function sha256Hex(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ── 메모리 ──────────────────────────────

interface MemEntry {
  value: string;
  expiresAt: number;
}

export class MemoryConnectStore implements ConnectStore {
  private readonly m = new Map<string, MemEntry>();
  constructor(private readonly now: () => number = () => Date.now()) {}

  private get(key: string): MemEntry | null {
    const e = this.m.get(key);
    if (!e) return null;
    if (e.expiresAt <= this.now()) {
      this.m.delete(key);
      return null;
    }
    return e;
  }

  async createSession(code: string, secretHash: string, ttlSec: number): Promise<boolean> {
    if (this.get(KEY_SESSION(code))) return false;
    this.m.set(KEY_SESSION(code), { value: secretHash, expiresAt: this.now() + ttlSec * 1000 });
    return true;
  }

  async putConditions(code: string, payload: string): Promise<PutResult> {
    const s = this.get(KEY_SESSION(code));
    if (!s) return 'no-session';
    if (this.get(KEY_CONDITIONS(code))) return 'locked';
    this.m.set(KEY_CONDITIONS(code), { value: payload, expiresAt: s.expiresAt });
    return 'ok';
  }

  async takeConditions(code: string, secretHash: string): Promise<TakeResult> {
    const s = this.get(KEY_SESSION(code));
    if (!s || s.value !== secretHash) return { status: 'gone' };
    const c = this.get(KEY_CONDITIONS(code));
    if (!c) return { status: 'waiting' };
    this.m.delete(KEY_CONDITIONS(code));
    this.m.delete(KEY_SESSION(code));
    return { status: 'ready', payload: c.value };
  }

  async hit(key: string, limit: number, windowSec: number): Promise<boolean> {
    const k = KEY_RATE(key);
    const e = this.get(k);
    const n = (e ? Number(e.value) : 0) + 1;
    this.m.set(k, { value: String(n), expiresAt: e?.expiresAt ?? this.now() + windowSec * 1000 });
    return n <= limit;
  }

  /** 테스트용: 남은 키 수(만료 지난 것 제외) */
  size(): number {
    for (const k of [...this.m.keys()]) this.get(k);
    return this.m.size;
  }
}

// ── Upstash Redis REST ──────────────────────────────

export class UpstashError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpstashError';
  }
}

/**
 * Upstash REST: POST <url> 본문 = 명령 배열(["SET","k","v","EX","600","NX"]), 머리 Authorization: Bearer <token>, 답 {"result": …} 또는 {"error": …}.
 * 토큰·값은 오류 메시지에 넣지 않는다.
 */
export class UpstashConnectStore implements ConnectStore {
  private readonly url: string;
  constructor(
    url: string,
    private readonly token: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    this.url = url.replace(/\/+$/, '');
  }

  async cmd(...args: (string | number)[]): Promise<unknown> {
    const r = await this.fetchFn(this.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' },
      body: JSON.stringify(args.map(String)),
    });
    let body: { result?: unknown; error?: unknown } = {};
    try {
      body = (await r.json()) as typeof body;
    } catch {
      throw new UpstashError(`저장소 응답을 읽지 못했어요(HTTP ${r.status})`);
    }
    if (!r.ok || body.error !== undefined) throw new UpstashError(`저장소 명령(${String(args[0])})이 실패했어요(HTTP ${r.status})`);
    return body.result ?? null;
  }

  async createSession(code: string, secretHash: string, ttlSec: number): Promise<boolean> {
    return (await this.cmd('SET', KEY_SESSION(code), secretHash, 'EX', ttlSec, 'NX')) === 'OK';
  }

  async putConditions(code: string, payload: string): Promise<PutResult> {
    const ttl = Number(await this.cmd('TTL', KEY_SESSION(code)));
    if (!(ttl > 0)) return 'no-session';
    const ok = await this.cmd('SET', KEY_CONDITIONS(code), payload, 'EX', ttl, 'NX');
    return ok === 'OK' ? 'ok' : 'locked';
  }

  async takeConditions(code: string, secretHash: string): Promise<TakeResult> {
    const h = await this.cmd('GET', KEY_SESSION(code));
    if (typeof h !== 'string' || h !== secretHash) return { status: 'gone' };
    const payload = await this.cmd('GETDEL', KEY_CONDITIONS(code));
    if (typeof payload !== 'string') return { status: 'waiting' };
    await this.cmd('DEL', KEY_SESSION(code));
    return { status: 'ready', payload };
  }

  async hit(key: string, limit: number, windowSec: number): Promise<boolean> {
    const k = KEY_RATE(key);
    const n = Number(await this.cmd('INCR', k));
    if (n === 1) await this.cmd('EXPIRE', k, windowSec);
    return n <= limit;
  }
}

/** 환경 변수로 저장소 고르기(없으면 null = 연결 코드 기능 꺼짐) */
export function connectStoreFromEnv(env: Record<string, string | undefined>, fetchFn: typeof fetch = fetch): ConnectStore | null {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return new UpstashConnectStore(url, token, fetchFn);
}
