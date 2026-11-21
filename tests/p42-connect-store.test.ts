/**
 * P42 C-1 연결 코드 저장소: 메모리·Upstash(가짜 fetch)가 같은 시험을 통과한다 — NX 충돌, 10분(가짜 시간), 한 번만 넣기, 받아 가면 지움,
 * 비밀값 해시가 틀리면 못 읽음, 횟수 제한, 비밀값은 해시로만, 키 접두어.
 */
import { describe, expect, it } from 'vitest';
import { CONNECT_TTL_SEC, MemoryConnectStore, UpstashConnectStore, connectStoreFromEnv, sha256Hex, type ConnectStore } from '../api/_lib/connectStore';
import { fakeUpstash } from './helpers/fakeRedis';

type Make = () => { store: ConnectStore; tick: (sec: number) => void; keys: () => string[] };

const makers: [string, Make][] = [
  [
    'Memory',
    () => {
      let t = 1_700_000_000_000;
      const s = new MemoryConnectStore(() => t);
      const keys = () => (s.size(), [...(s as unknown as { m: Map<string, unknown> }).m.keys()]);
      return { store: s, tick: (sec) => (t += sec * 1000), keys };
    },
  ],
  [
    'Upstash(가짜 fetch)',
    () => {
      let t = 1_700_000_000_000;
      const f = fakeUpstash(() => t);
      return { store: new UpstashConnectStore('https://x.upstash.io/', 'tok', f.fetchFn), tick: (sec) => (t += sec * 1000), keys: f.keys };
    },
  ],
];

for (const [name, make] of makers)
  describe(`P42 C-1 저장소 — ${name}`, () => {
    it('NX: 같은 코드 세션은 두 번 못 만든다', async () => {
      const { store } = make();
      expect(await store.createSession('123456', 'h1', CONNECT_TTL_SEC)).toBe(true);
      expect(await store.createSession('123456', 'h2', CONNECT_TTL_SEC)).toBe(false);
      expect(await store.createSession('654321', 'h2', CONNECT_TTL_SEC)).toBe(true);
    });
    it('조건은 한 번만(두 번째는 locked), 세션 없으면 no-session', async () => {
      const { store } = make();
      expect(await store.putConditions('111111', 'p')).toBe('no-session');
      await store.createSession('111111', 'h', CONNECT_TTL_SEC);
      expect(await store.putConditions('111111', 'p1')).toBe('ok');
      expect(await store.putConditions('111111', 'p2')).toBe('locked');
    });
    it('받기: 넣기 전 waiting · 비밀값 해시 틀리면 gone(지우지 않음) · 맞으면 ready 후 지움 → gone', async () => {
      const { store, keys } = make();
      await store.createSession('222222', 'good', CONNECT_TTL_SEC);
      expect(await store.takeConditions('222222', 'good')).toEqual({ status: 'waiting' });
      await store.putConditions('222222', '2.abc');
      expect(await store.takeConditions('222222', 'bad')).toEqual({ status: 'gone' });
      expect(await store.takeConditions('222222', 'good')).toEqual({ status: 'ready', payload: '2.abc' });
      expect(await store.takeConditions('222222', 'good')).toEqual({ status: 'gone' });
      expect(keys().filter((k) => k.includes('222222'))).toEqual([]);
      // 받아 간 뒤 다시 넣기는 세션이 없어 no-session
      expect(await store.putConditions('222222', 'p')).toBe('no-session');
    });
    it('10분 뒤(가짜 시간) 세션·조건이 사라진다', async () => {
      const { store, tick } = make();
      await store.createSession('333333', 'h', CONNECT_TTL_SEC);
      tick(300);
      expect(await store.putConditions('333333', 'p')).toBe('ok');
      tick(301);
      expect(await store.takeConditions('333333', 'h')).toEqual({ status: 'gone' });
      expect(await store.putConditions('333333', 'p')).toBe('no-session');
    });
    it('조건은 세션보다 오래 남지 않는다', async () => {
      const { store, tick } = make();
      await store.createSession('444444', 'h', CONNECT_TTL_SEC);
      tick(590);
      await store.putConditions('444444', 'p');
      tick(11);
      expect(await store.takeConditions('444444', 'h')).toEqual({ status: 'gone' });
    });
    it('횟수 제한: 창 안에서 limit번까지 true, 창이 지나면 다시', async () => {
      const { store, tick } = make();
      const r: boolean[] = [];
      for (let i = 0; i < 6; i++) r.push(await store.hit('1.2.3.4:issue:1', 5, 60));
      expect(r).toEqual([true, true, true, true, true, false]);
      tick(61);
      expect(await store.hit('1.2.3.4:issue:1', 5, 60)).toBe(true);
    });
    it('키 이름 접두어 pc:s: · pc:c: · pc:r:', async () => {
      const { store, keys } = make();
      await store.createSession('555555', 'h', CONNECT_TTL_SEC);
      await store.putConditions('555555', 'p');
      await store.hit('ip:x', 1, 60);
      expect(keys().sort()).toEqual(['pc:c:555555', 'pc:r:ip:x', 'pc:s:555555']);
    });
  });

describe('P42 C-1 그 밖', () => {
  it('비밀값은 SHA-256 해시(64자)로만 — 원래 값은 저장소에 없다', async () => {
    let t = 0;
    const f = fakeUpstash(() => t);
    const s = new UpstashConnectStore('https://x.upstash.io', 'tok', f.fetchFn);
    const secret = 'S'.repeat(43);
    const h = await sha256Hex(secret);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    await s.createSession('666666', h, CONNECT_TTL_SEC);
    expect(JSON.stringify(f.calls)).not.toContain(secret);
    expect(f.calls[0]!.auth).toBe('Bearer tok');
    t += 1;
  });
  it('환경 변수 두 개가 다 있어야 Upstash, 아니면 null(기능 꺼짐)', () => {
    expect(connectStoreFromEnv({})).toBeNull();
    expect(connectStoreFromEnv({ UPSTASH_REDIS_REST_URL: 'https://x' })).toBeNull();
    expect(connectStoreFromEnv({ UPSTASH_REDIS_REST_TOKEN: 't' })).toBeNull();
    expect(connectStoreFromEnv({ UPSTASH_REDIS_REST_URL: 'https://x', UPSTASH_REDIS_REST_TOKEN: 't' })).toBeInstanceOf(UpstashConnectStore);
  });
  it('Upstash 오류 응답은 토큰·값 없이 오류로', async () => {
    const bad = (async () => new Response(JSON.stringify({ error: 'WRONGPASS secret-token' }), { status: 401 })) as unknown as typeof fetch;
    const s = new UpstashConnectStore('https://x', 'secret-token', bad);
    await expect(s.createSession('1', 'h', 1)).rejects.toThrow(/SET/);
    await expect(s.createSession('1', 'h', 1)).rejects.not.toThrow(/secret-token/);
  });
});
