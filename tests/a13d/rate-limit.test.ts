/** A13d-2 속도 제한 어댑터 — Upstash REST(가짜 fetch)·창 경계·실패 시 DB로 넘어감·키 해시·세 API 연결. 네트워크 없음. */
import fs from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { dbRateLimiter, getRateLimiter, hitLimit, rateKey, upstashRateLimiter, userKeyHash, type RateLimiter } from '../../src/server/rateLimit';
import { addUser, fakeDeps, fakeState, req, type FakeState } from '../a08/fakeDb';

type Call = { url: string; body: unknown; auth: string };
/** 가짜 Upstash: 키마다 숫자, 창(초) 동안 유지 — 시각은 바깥에서 줌 */
function fakeUpstash(clock: { t: number }, calls: Call[] = [], mode: 'ok' | 'http500' | 'throw' | 'shape' = 'ok') {
  const store = new Map<string, { n: number; until: number }>();
  return async (url: string, init: { method: string; headers: Record<string, string>; body: string }) => {
    calls.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization ?? '' });
    if (mode === 'throw') throw new Error('net');
    if (mode === 'http500') return { ok: false, status: 500, json: async () => ({}) };
    if (mode === 'shape') return { ok: true, status: 200, json: async () => [{ error: 'WRONGTYPE' }] };
    const cmds = JSON.parse(init.body) as string[][];
    const key = cmds[0]![1]!;
    let e = store.get(key);
    if (!e || e.until <= clock.t) e = { n: 0, until: Infinity };
    e.n++;
    if (e.until === Infinity) e.until = clock.t + Number(cmds[1]![2]) * 1000;
    store.set(key, e);
    return { ok: true, status: 200, json: async () => [{ result: e!.n }, { result: 1 }, { result: Math.ceil((e!.until - clock.t) / 1000) }] };
  };
}

describe('키', () => {
  it('rl:<기능>:<해시 앞 16자> — 사용자 id 원문 없음', async () => {
    const k = await rateKey('check', '6f1c2a00-aaaa-bbbb-cccc-1234567890ab');
    expect(k).toMatch(/^rl:check:[0-9a-f]{16}$/);
    expect(k).not.toContain('6f1c2a00');
    expect(await userKeyHash('u1')).toBe(await userKeyHash('u1'));
    expect(await userKeyHash('u1')).not.toBe(await userKeyHash('u2'));
  });
});

describe('Upstash(가짜 fetch)', () => {
  it('pipeline INCR·EXPIRE NX·TTL, Bearer 토큰, 고정 창 경계', async () => {
    const clock = { t: 0 };
    const calls: Call[] = [];
    const rl = upstashRateLimiter({ url: 'https://x.upstash.io/', token: 'tkn' }, fakeUpstash(clock, calls));
    const res = [];
    for (let i = 0; i < 6; i++) res.push(await rl.hit('rl:check:aa', 5, 3600));
    expect(res.map((r) => r.ok)).toEqual([true, true, true, true, true, false]);
    expect(res[4]).toMatchObject({ remaining: 0, resetSec: 3600 });
    expect(calls[0]).toMatchObject({ url: 'https://x.upstash.io/pipeline', auth: 'Bearer tkn', body: [['INCR', 'rl:check:aa'], ['EXPIRE', 'rl:check:aa', '3600', 'NX'], ['TTL', 'rl:check:aa']] });
    clock.t = 3_599_000;
    expect((await rl.hit('rl:check:aa', 5, 3600)).ok).toBe(false);
    clock.t = 3_600_000; // 창이 끝남 → 새 창
    expect(await rl.hit('rl:check:aa', 5, 3600)).toMatchObject({ ok: true, remaining: 4 });
  });
  it('HTTP 오류·모양 오류·네트워크 오류는 던짐', async () => {
    for (const mode of ['http500', 'shape', 'throw'] as const) await expect(upstashRateLimiter({ url: 'https://x', token: 't' }, fakeUpstash({ t: 0 }, [], mode)).hit('k', 5, 60)).rejects.toThrow();
  });
  it('환경 변수 둘 다 있을 때만(https) Upstash, 아니면 null(db)', () => {
    expect(getRateLimiter({})).toBeNull();
    expect(getRateLimiter({ UPSTASH_REDIS_REST_URL: 'https://x.upstash.io' })).toBeNull();
    expect(getRateLimiter({ UPSTASH_REDIS_REST_URL: 'http://x', UPSTASH_REDIS_REST_TOKEN: 't' })).toBeNull();
    expect(getRateLimiter({ UPSTASH_REDIS_REST_URL: 'https://x.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't' })?.kind).toBe('upstash');
  });
});

describe('DB 방식·넘어가기', () => {
  it('db: 창 안 행 수 < 한도면 통과(경계 = 한도에서 막힘)', async () => {
    const now = () => new Date('2026-12-02T05:00:00Z');
    let since = '';
    const rl = dbRateLimiter(async (s) => {
      since = s;
      return 5;
    }, now);
    expect((await rl.hit('', 5, 3600)).ok).toBe(false);
    expect(since).toBe('2026-12-02T04:00:00.000Z');
    expect((await dbRateLimiter(async () => 4, now).hit('', 5, 3600)).ok).toBe(true);
  });
  it('Upstash 실패 → DB로, audit에 ratelimit.fallback 이름만, 로그에 id 없음', async () => {
    const audits: string[] = [];
    const logs: string[] = [];
    const broken: RateLimiter = { kind: 'upstash', hit: async () => Promise.reject(new Error('down')) };
    const r = await hitLimit(
      { rateLimiter: broken, now: () => new Date(), log: (e, f) => logs.push(`${e} ${JSON.stringify(f)}`) },
      { feature: 'order', userId: 'user-secret-id', limit: 10, windowSec: 3600, dbCount: async () => 3, audit: async (a) => void audits.push(a) },
    );
    expect(r).toMatchObject({ ok: true, via: 'db' });
    expect(audits).toEqual(['ratelimit.fallback']);
    expect(logs.join()).not.toContain('user-secret-id');
  });
});

describe('세 API가 어댑터를 쓴다', () => {
  let s: FakeState;
  beforeEach(() => {
    s = fakeState();
    addUser(s, 'tok', 'u1', { tester: true });
  });
  it('의견: Upstash 한도(20) 넘으면 429 — DB 행 수와 무관', async () => {
    const clock = { t: 0 };
    const deps = fakeDeps(s, { rateLimiter: upstashRateLimiter({ url: 'https://x', token: 't' }, fakeUpstash(clock)) });
    const send = () => handleServerRoute(req('/api/feedback', { token: 'tok', body: { route: '/', kind: 'liked', body: '좋아요' } }), 'feedback', deps);
    for (let i = 0; i < 20; i++) expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(429);
  });
  it('의견: Upstash가 죽어도 막히지 않음(DB로) + audit', async () => {
    const deps = fakeDeps(s, { rateLimiter: upstashRateLimiter({ url: 'https://x', token: 't' }, fakeUpstash({ t: 0 }, [], 'throw')) });
    const r = await handleServerRoute(req('/api/feedback', { token: 'tok', body: { route: '/', kind: 'liked', body: '좋아요' } }), 'feedback', deps);
    expect(r.status).toBe(201);
    expect(s.audits).toContainEqual({ actor: null, action: 'ratelimit.fallback', target: null });
  });
  it('세 처리 파일이 hitLimit을 부르고 행 수를 직접 비교하지 않음', () => {
    for (const f of ['checkCreate', 'pay', 'feedback']) {
      const t = fs.readFileSync(`src/server/handlers/${f}.ts`, 'utf8');
      expect(t).toContain('hitLimit(deps');
      expect(t).not.toMatch(/Since\([^)]*\)\)\s*>=/);
    }
  });
});
