/**
 * P42 테스트용 가짜 Upstash REST(fetch 자리에 넣는다): SET(EX·NX)·GET·GETDEL·DEL·TTL·INCR·EXPIRE만, 시계를 바꿔 끼울 수 있다.
 * 받은 명령을 기록한다(토큰 머리 확인용).
 */
export function fakeUpstash(now: () => number) {
  const m = new Map<string, { v: string; exp: number | null }>();
  const calls: { cmd: string[]; auth: string | null }[] = [];
  const live = (k: string) => {
    const e = m.get(k);
    if (!e) return null;
    if (e.exp !== null && e.exp <= now()) {
      m.delete(k);
      return null;
    }
    return e;
  };
  const run = (c: string[]): unknown => {
    const [op, k = '', ...rest] = c;
    switch (op) {
      case 'SET': {
        const exIdx = rest.indexOf('EX');
        const nx = rest.includes('NX');
        if (nx && live(k)) return null;
        m.set(k, { v: rest[0]!, exp: exIdx >= 0 ? now() + Number(rest[exIdx + 1]) * 1000 : null });
        return 'OK';
      }
      case 'GET':
        return live(k)?.v ?? null;
      case 'GETDEL': {
        const e = live(k);
        m.delete(k);
        return e?.v ?? null;
      }
      case 'DEL':
        return m.delete(k) ? 1 : 0;
      case 'TTL': {
        const e = live(k);
        if (!e) return -2;
        return e.exp === null ? -1 : Math.ceil((e.exp - now()) / 1000);
      }
      case 'INCR': {
        const e = live(k);
        const n = (e ? Number(e.v) : 0) + 1;
        m.set(k, { v: String(n), exp: e?.exp ?? null });
        return n;
      }
      case 'EXPIRE': {
        const e = live(k);
        if (!e) return 0;
        e.exp = now() + Number(rest[0]) * 1000;
        return 1;
      }
      default:
        throw new Error(`모르는 명령 ${op}`);
    }
  };
  const fetchFn = (async (_url: string | URL | Request, init?: RequestInit) => {
    const cmd = JSON.parse(String(init?.body)) as string[];
    calls.push({ cmd, auth: new Headers(init?.headers).get('authorization') });
    try {
      return new Response(JSON.stringify({ result: run(cmd) }), { status: 200 });
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e) }), { status: 400 });
    }
  }) as typeof fetch;
  return { fetchFn, calls, keys: () => [...m.keys()].filter((k) => live(k)) };
}
