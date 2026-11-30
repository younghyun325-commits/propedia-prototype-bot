/**
 * P42 C-2 /api/connect(발급) · /api/connect/status · /api/connect/take — 포트 없이 핸들러를 바로 부른다.
 * status, 발급(충돌 다시 뽑기·횟수 제한), take(waiting/ready/gone), CORS 앱 origin만, 8KB 상한, 캐시 금지, 로그에 조건 값 없음, 저장소 없으면 enabled false.
 * Vercel 함수 파일(api/connect/*.ts)이 묶음의 handleConnectFromEnv를 부르는지도 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { MemoryConnectStore, sha256Hex } from '../api/_lib/connectStore';
import { CONNECT_MAX_BODY, RATE, handleConnectRequest, issueCode, randomCode, type ConnectDeps, type ConnectRoute } from '../src/mcp/connect';
import { encodeLink } from '../src/domain/conditionLink';

const ROOT = process.cwd();
const APP = 'http://localhost:5173';
const req = (route: ConnectRoute, init: { method?: string; body?: unknown; origin?: string | null; ip?: string; raw?: string } = {}) => {
  const url = route === 'issue' ? 'http://localhost:5173/api/connect' : `http://localhost:5173/api/connect/${route}`;
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-forwarded-for': init.ip ?? '10.0.0.1' };
  if (init.origin !== null) headers.origin = init.origin ?? APP;
  const body = init.raw ?? (init.body === undefined ? undefined : JSON.stringify(init.body));
  return new Request(url, { method: init.method ?? (route === 'status' ? 'GET' : 'POST'), headers, body });
};

describe('P42 C-2 status', () => {
  it('저장소가 있으면 enabled true, 없으면 false', async () => {
    const on = await handleConnectRequest(req('status'), 'status', { store: new MemoryConnectStore() });
    expect(await on.json()).toEqual({ enabled: true });
    const off = await handleConnectRequest(req('status'), 'status', { store: null });
    expect(await off.json()).toEqual({ enabled: false });
    expect(off.headers.get('cache-control')).toBe('no-store');
  });
  it('저장소가 없으면 발급·받기는 404 { enabled: false }', async () => {
    const r = await handleConnectRequest(req('issue'), 'issue', { store: null });
    expect(r.status).toBe(404);
    expect(await r.json()).toMatchObject({ enabled: false });
  });
});

describe('P42 C-2 발급', () => {
  it('6자리 코드 + 비밀값 43자 + 만료 10분, 비밀값은 저장소에 해시로만', async () => {
    const store = new MemoryConnectStore(() => 0);
    const r = await handleConnectRequest(req('issue'), 'issue', { store, now: () => 0 });
    expect(r.status).toBe(200);
    const j = (await r.json()) as { code: string; secret: string; expiresAt: string };
    expect(j.code).toMatch(/^\d{6}$/);
    expect(j.secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(j.expiresAt).toBe(new Date(600_000).toISOString());
    const dump = JSON.stringify([...(store as unknown as { m: Map<string, unknown> }).m.entries()]);
    expect(dump).not.toContain(j.secret);
    expect(dump).toContain(await sha256Hex(j.secret));
  });
  it('코드가 겹치면 다시 뽑는다(최대 5번), 5번 다 겹치면 503', async () => {
    const store = new MemoryConnectStore();
    await store.createSession('000001', 'x', 600);
    const seq = ['000001', '000001', '000002'];
    const r = await issueCode(store, 'ip', Date.now(), { code: () => seq.shift()! });
    expect(r.ok && r.out.code).toBe('000002');
    const all = await issueCode(store, 'ip2', Date.now(), { code: () => '000001' });
    expect(all).toEqual({ ok: false, reason: 'busy' });
  });
  it('IP당 1분 5회(6번째 429), 다른 IP는 따로', async () => {
    const store = new MemoryConnectStore(() => 0);
    const deps: ConnectDeps = { store, now: () => 0 };
    const s: number[] = [];
    for (let i = 0; i < RATE.issuePerMin + 1; i++) s.push((await handleConnectRequest(req('issue', { ip: '1.1.1.1' }), 'issue', deps)).status);
    expect(s).toEqual([200, 200, 200, 200, 200, 429]);
    expect((await handleConnectRequest(req('issue', { ip: '2.2.2.2' }), 'issue', deps)).status).toBe(200);
  });
  it('randomCode: 앞자리 0 포함 6자리, 치우친 큰 값은 다시 뽑음', () => {
    let i = 0;
    const vals = [0xffffffff, 42];
    expect(randomCode(() => new Uint32Array([vals[i++]!]))).toBe('000042');
    for (let k = 0; k < 50; k++) expect(randomCode()).toMatch(/^\d{6}$/);
  });
});

describe('P42 C-2 받기', () => {
  it('waiting → ready(fields·dropped) → gone, 틀린 비밀값은 gone', async () => {
    const store = new MemoryConnectStore();
    const deps: ConnectDeps = { store };
    const { code, secret } = (await (await handleConnectRequest(req('issue'), 'issue', deps)).json()) as { code: string; secret: string };
    const take = async (s = secret) => (await handleConnectRequest(req('take', { body: { code, secret: s } }), 'take', deps)).json();
    expect(await take()).toEqual({ status: 'waiting' });
    await store.putConditions(code, encodeLink({ 'listing.use': { value: 'jeonse', s: 'said' } }));
    expect(await take('A'.repeat(43))).toEqual({ status: 'gone' });
    expect(await take()).toEqual({ status: 'ready', fields: { 'listing.use': { value: 'jeonse', s: 'said' } }, dropped: [] });
    expect(await take()).toEqual({ status: 'gone' });
  });
  it('형식이 틀린 본문은 400, 8KB 넘으면 413, GET은 405', async () => {
    const deps: ConnectDeps = { store: new MemoryConnectStore() };
    expect((await handleConnectRequest(req('take', { body: { code: '12', secret: 'x' } }), 'take', deps)).status).toBe(400);
    expect((await handleConnectRequest(req('take', { raw: '{not json' }), 'take', deps)).status).toBe(400);
    expect((await handleConnectRequest(req('take', { raw: JSON.stringify({ code: '123456', secret: 'a'.repeat(CONNECT_MAX_BODY) }) }), 'take', deps)).status).toBe(413);
    expect((await handleConnectRequest(req('take', { method: 'GET' }), 'take', deps)).status).toBe(405);
    expect((await handleConnectRequest(req('issue', { body: { code: '1' } }), 'issue', deps)).status).toBe(400);
  });
});

describe('P42 C-2 CORS·캐시·로그', () => {
  it('앱 origin(허용 목록, 없으면 운영 주소·localhost)만 허용, 그 밖은 403', async () => {
    const deps: ConnectDeps = { store: new MemoryConnectStore(), allowedOrigins: ['https://app.example'] };
    const ok = await handleConnectRequest(req('status', { origin: 'https://app.example' }), 'status', deps);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://app.example');
    expect(ok.headers.get('access-control-allow-credentials')).toBeNull();
    const bad = await handleConnectRequest(req('issue', { origin: 'https://evil.example' }), 'issue', deps);
    expect(bad.status).toBe(403);
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
    // 허용 목록이 없으면 localhost와 운영 주소
    const d2: ConnectDeps = { store: new MemoryConnectStore() };
    expect((await handleConnectRequest(req('status', { origin: 'http://localhost:4180' }), 'status', d2)).status).toBe(200);
    // A01 D269: 원본 운영 주소는 이 저장소의 사이트 주소가 아니다(설정이 없으면 로컬 개발 주소만)
    expect((await handleConnectRequest(req('status', { origin: 'https://propedia-prototype-mcp.vercel.app' }), 'status', d2)).status).toBe(403);
    expect((await handleConnectRequest(req('status', { origin: 'http://localhost:5183' }), 'status', d2)).status).toBe(200);
    // P42f: 옛 기본 주소는 더 이상 운영 주소가 아니다
    expect((await handleConnectRequest(req('status', { origin: 'https://propedia-prototype.vercel.app' }), 'status', d2)).status).toBe(403);
    expect((await handleConnectRequest(req('status', { origin: 'https://other.vercel.app' }), 'status', d2)).status).toBe(403);
    // 같은 출처(Origin 머리 없음)는 허용
    expect((await handleConnectRequest(req('status', { origin: null }), 'status', d2)).status).toBe(200);
    // 미리 묻기(OPTIONS)
    const pre = await handleConnectRequest(req('issue', { method: 'OPTIONS', origin: 'http://localhost:4180' }), 'issue', d2);
    expect(pre.status).toBe(204);
  });
  it('모든 응답 캐시 금지, 로그에는 경로·상태·시간만(코드·비밀값·조건 값 없음)', async () => {
    const lines: string[] = [];
    const store = new MemoryConnectStore();
    const deps: ConnectDeps = { store, log: (e) => lines.push(JSON.stringify(e)) };
    const iss = await handleConnectRequest(req('issue'), 'issue', deps);
    expect(iss.headers.get('cache-control')).toBe('no-store');
    const { code, secret } = (await iss.json()) as { code: string; secret: string };
    await store.putConditions(code, encodeLink({ 'listing.use': { value: 'wolse', s: 'said' } }));
    const tk = await handleConnectRequest(req('take', { body: { code, secret } }), 'take', deps);
    expect(tk.headers.get('cache-control')).toBe('no-store');
    expect(lines.length).toBe(2);
    for (const l of lines) {
      expect(Object.keys(JSON.parse(l)).sort()).toEqual(['ms', 'route', 'status']);
      for (const s of [code, secret, 'wolse']) expect(l).not.toContain(s);
    }
  });
  it('console.log를 직접 부르지 않는다(로그는 deps.log만)', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await handleConnectRequest(req('issue'), 'issue', { store: new MemoryConnectStore() });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('P42 C-2 Vercel 함수 파일', () => {
  it('api/connect/index·status·take가 묶음의 handleConnectFromEnv를 알맞은 경로로 부른다', () => {
    for (const [f, route] of [
      ['index.ts', 'issue'],
      ['status.ts', 'status'],
      ['take.ts', 'take'],
    ] as const) {
      const s = fs.readFileSync(path.join(ROOT, 'api', 'connect', f), 'utf8');
      expect(s, f).toContain("from '../_lib/mcpBundle.js'");
      expect(s, f).toContain(`'${route}'`);
      expect(s, f).toMatch(/export function (POST|GET)/);
    }
    expect(fs.readFileSync(path.join(ROOT, 'api', '_lib', 'mcpBundle.js'), 'utf8')).toContain('handleConnectFromEnv');
  });
});
