/**
 * P42e 서버 자료 읽기: 함수에 넣은 파일이 먼저 · 파일이 없을 때만 HTTP · HTTP 주소 순서 PUBLIC_ORIGIN → VERCEL_URL → 운영 주소 ·
 * 404·401·HTML이면 "자료를 받지 못했어요"이고 까닭은 진단에만 · 진단(?diag=1)은 PROPEDIA_DIAG=1일 때만. 네트워크·포트 없음(가짜 fetch).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { DATA_FAIL_TEXT, MCP_DATA_FILES, makeDataLoader, type DataDiagRow } from '../src/mcp/data';
import { publicDataReader } from '../src/mcp/dataFile';
import { dataOriginOf, handleMcpRequest, type McpDeps } from '../src/mcp/server';
import { handleRequestFromEnv } from '../src/mcp/entry';
import { DEFAULT_PUBLIC_ORIGIN } from '../api/_lib/origin';
import { inProcessClient } from '../scripts/mcp/inProcess';
import { classifyDataCause, dataDiagRows } from '../scripts/mcp/checkRemote';

const ROOT = process.cwd();
const rels = Object.values(MCP_DATA_FILES) as string[];
const realText = (rel: string) => fs.readFileSync(path.join(ROOT, 'public', 'data', ...rel.split('/')), 'utf8');

type Kind = 'json' | 404 | 401 | 'html' | 405 | 500;
/** 주소마다 응답 종류를 고르는 가짜 fetch(부른 주소 기록) */
function fakeFetch(kind: (url: string) => Kind = () => 'json') {
  const calls: string[] = [];
  const fn = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    const k = kind(url);
    if (k === 404) return new Response('{"detail":"Not Found"}', { status: 404, headers: { 'content-type': 'application/json' } });
    if (k === 401) return new Response('<!doctype html><title>Authentication Required</title>', { status: 401, headers: { 'content-type': 'text/html' } });
    if (k === 'html') return new Response('<!doctype html><html><div id="root"></div></html>', { status: 200, headers: { 'content-type': 'text/html' } });
    if (typeof k === 'number') return new Response('x', { status: k });
    const rel = url.split('/data/')[1]!.split('?')[0]!;
    return new Response(realText(rel), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const callBody = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_complex', arguments: { id: 'kapt:A13583507' } } });
const post = (url = 'https://app.example/api/mcp') =>
  new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: callBody });

describe('P42e 파일 읽기가 먼저', () => {
  it('파일이 모두 있으면 HTTP를 부르지 않는다(진단: 16개 모두 file·ok)', async () => {
    const f = fakeFetch();
    const l = makeDataLoader({ readLocal: publicDataReader(ROOT), fetchFn: f.fn });
    await expect(l.load('https://nowhere.example')).resolves.toBeTruthy();
    expect(f.calls).toEqual([]);
    const d = l.diag()!;
    expect(d.ok).toBe(true);
    expect(d.rows.map((r) => r.file)).toEqual(rels);
    expect(d.rows.every((r) => r.via === 'file' && r.reason === 'ok' && r.target === `public/data/${r.file}`)).toBe(true);
  });
  it('없는 파일만 HTTP로 받는다', async () => {
    const f = fakeFetch();
    const missing = 'gangnam/complex-buildings.json';
    const read = publicDataReader(ROOT);
    const l = makeDataLoader({ readLocal: (rel) => (rel === missing ? null : read(rel)), fetchFn: f.fn });
    await expect(l.load('https://pub.example')).resolves.toBeTruthy();
    expect(f.calls).toEqual([`https://pub.example/data/${missing}`]);
    const row = l.diag()!.rows.find((r) => r.file === missing)!;
    expect(row).toMatchObject({ via: 'http', status: 200, reason: 'ok', html: false });
  });
  it('publicDataReader: 저장소에서는 글, 자료 폴더가 없는 곳에서는 null', () => {
    expect(publicDataReader(ROOT)('rules.json')).toContain('rule_key');
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'p42e-'));
    try {
      expect(publicDataReader(empty)('rules.json')).toBeNull();
    } finally {
      fs.rmSync(empty, { recursive: true, force: true });
    }
  });
  it('실제 서버 입구(entry)도 저장소 파일을 읽는다 — 진단 켜면 16개 모두 file', async () => {
    const res = await handleRequestFromEnv(new Request('https://app.example/api/mcp?diag=1'), { PROPEDIA_DIAG: '1' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; rows: DataDiagRow[] };
    expect(body.ok).toBe(true);
    expect(body.rows.length).toBe(rels.length);
    expect(body.rows.every((r) => r.via === 'file')).toBe(true);
  });
});

describe('P42e HTTP로 받을 때 주소 순서', () => {
  it('PUBLIC_ORIGIN → VERCEL_URL(https:// 붙임) → 운영 주소', () => {
    expect(dataOriginOf('https://pub.example/', 'x-abc.vercel.app')).toBe('https://pub.example');
    expect(dataOriginOf(null, 'x-abc.vercel.app')).toBe('https://x-abc.vercel.app');
    expect(dataOriginOf('', 'https://x-abc.vercel.app/')).toBe('https://x-abc.vercel.app');
    expect(dataOriginOf(null, null)).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(dataOriginOf('  ', '')).toBe(DEFAULT_PUBLIC_ORIGIN);
  });
  it('요청 처리도 같은 순서로 loadData에 넘긴다(요청 host는 쓰지 않음)', async () => {
    const seen: string[] = [];
    const loadData: McpDeps['loadData'] = async (o) => (seen.push(o), Promise.reject(new Error('x')));
    await handleMcpRequest(post('https://evil.example/api/mcp'), { loadData, vercelUrl: 'x-abc.vercel.app', log: () => {} });
    await handleMcpRequest(post(), { loadData, publicOrigin: 'https://pub.example', vercelUrl: 'x-abc.vercel.app', log: () => {} });
    await handleMcpRequest(post(), { loadData, log: () => {} });
    expect(seen).toEqual(['https://x-abc.vercel.app', 'https://pub.example', DEFAULT_PUBLIC_ORIGIN]);
  });
});

describe('P42e 실패 까닭 구분(진단에만)', () => {
  for (const [kind, reason, html] of [
    [404, 'not_found', false],
    [401, 'protected', true],
    ['html', 'html', true],
    [500, 'http_error', false],
  ] as const) {
    it(`${kind} → "자료를 받지 못했어요" + 진단 ${reason}`, async () => {
      const f = fakeFetch(() => kind);
      const logs: string[] = [];
      const l = makeDataLoader({ fetchFn: f.fn, log: (x) => logs.push(x) });
      await expect(l.load('https://other.example')).rejects.toThrow(DATA_FAIL_TEXT);
      const d = l.diag()!;
      expect(d.ok).toBe(false);
      expect(d.rows.length).toBe(rels.length); // 하나가 먼저 실패해도 16개 모두 진단
      expect(d.rows.every((r) => r.reason === reason && r.html === html && r.via === 'http')).toBe(true);
      expect(d.rows[0]!.target).toBe('https://other.example/data/rules.json');
      // 로그는 파일·방법·상태·까닭만
      expect(logs.length).toBe(rels.length);
      expect(logs[0]).toMatch(/^mcp data file=rules\.json via=http status=(\d+) reason=\w+$/);
    });
  }
  it('모양 검사 실패는 shape', async () => {
    const read = publicDataReader(ROOT);
    const l = makeDataLoader({ readLocal: (rel) => (rel === 'gangnam/estimates.json' ? '{"nope":true}' : read(rel)) });
    await expect(l.load('https://x.example')).rejects.toThrow(DATA_FAIL_TEXT);
    expect(l.diag()!.rows.find((r) => r.file === 'gangnam/estimates.json')!.reason).toBe('shape');
  });
  it('도구 결과에는 까닭·주소·상태가 없다(DATA_FAIL_TEXT 한 줄)', async () => {
    const f = fakeFetch(() => 404);
    const l = makeDataLoader({ fetchFn: f.fn });
    const c = await inProcessClient({ loadData: l.load, dataDiag: l.diag, log: () => {} });
    const r = (await c.callTool({ name: 'get_complex', arguments: { id: 'kapt:A13583507' } })) as { isError?: boolean; content: { text: string }[]; structuredContent?: unknown };
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).toBe(DATA_FAIL_TEXT);
    const all = JSON.stringify(r);
    for (const bad of ['404', 'not_found', '/data/', 'https://', 'public/data']) expect(all).not.toContain(bad);
    await c.close();
  });
});

describe('P42e 진단 경로', () => {
  it('진단이 꺼져 있으면(PROPEDIA_DIAG 아님) GET ?diag=1도 405', async () => {
    expect((await handleRequestFromEnv(new Request('https://app.example/api/mcp?diag=1'), {})).status).toBe(405);
    expect((await handleRequestFromEnv(new Request('https://app.example/api/mcp?diag=1'), { PROPEDIA_DIAG: 'true' })).status).toBe(405);
    const l = makeDataLoader({ fetchFn: fakeFetch(() => 404).fn });
    expect((await handleMcpRequest(new Request('https://app.example/api/mcp?diag=1'), { loadData: l.load, log: () => {} })).status).toBe(405);
  });
  it('켜져 있으면 파일마다 방법·주소·상태·Content-Type·크기·HTML·까닭만(조건 값 없음)', async () => {
    const l = makeDataLoader({ fetchFn: fakeFetch(() => 401).fn });
    const res = await handleMcpRequest(new Request('https://app.example/api/mcp?diag=1'), { loadData: l.load, dataDiag: l.diag, publicOrigin: 'https://pub.example', log: () => {} });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = (await res.json()) as { diag: string; http_origin: string; ok: boolean; rows: DataDiagRow[] };
    expect(Object.keys(body).sort()).toEqual(['diag', 'http_origin', 'ok', 'rows']);
    expect(body).toMatchObject({ diag: 'p42e', http_origin: 'https://pub.example', ok: false });
    for (const r of body.rows) expect(Object.keys(r).sort()).toEqual(['bytes', 'contentType', 'file', 'html', 'reason', 'status', 'target', 'via']);
    // GET ?diag=1 말고 다른 GET은 그대로 405
    expect((await handleMcpRequest(new Request('https://app.example/api/mcp'), { loadData: l.load, dataDiag: l.diag, log: () => {} })).status).toBe(405);
  });
});

describe('P42e mcp:check-remote 원인 가리기', () => {
  const row = (reason: DataDiagRow['reason'], extra: Partial<DataDiagRow> = {}): DataDiagRow => ({
    file: 'rules.json',
    via: 'http',
    target: 'x',
    status: 200,
    contentType: 'application/json',
    bytes: 1,
    html: false,
    reason,
    ...extra,
  });
  it('서버 진단: 다른 주소 404 = 가, 같은 주소 404 = 다, 401·HTML = 나, 모양 = 라', () => {
    expect(classifyDataCause([row('not_found')], 'https://mine.example', DEFAULT_PUBLIC_ORIGIN)).toBe('가');
    expect(classifyDataCause([row('not_found')], 'https://mine.example', 'https://mine.example/')).toBe('다');
    expect(classifyDataCause([row('protected')], 'https://mine.example', 'https://mine.example')).toBe('나');
    expect(classifyDataCause([row('html')], 'https://mine.example', 'https://mine.example')).toBe('나');
    expect(classifyDataCause([row('shape')], 'https://mine.example', 'https://mine.example')).toBe('라');
    expect(classifyDataCause([row('ok')], 'https://mine.example', 'https://mine.example')).toBeNull();
  });
  // A01 D269: 기본 주소가 로컬 개발 주소(https 아님)라 원격 확인에서 "운영 기본 주소"를 따로 받아 보지 않는다 — 이 배포 파일만 본다
  it('서버 진단이 꺼져 있으면 직접 받아 본다: 이 배포만(기본 주소가 로컬이면 운영 기본 주소 줄 없음)', async () => {
    const f = fakeFetch((url) => (url.includes('/api/mcp') ? 405 :url.startsWith(DEFAULT_PUBLIC_ORIGIN) ? 404 : 'json'));
    const rows = await dataDiagRows('https://mine.example', f.fn);
    expect(rows.every((r) => r.info)).toBe(true);
    expect(DEFAULT_PUBLIC_ORIGIN.startsWith('http://localhost')).toBe(true);
    expect(rows.filter((r) => r.step.startsWith('자료 진단(이 배포)')).length).toBe(rels.length);
    expect(rows.filter((r) => r.step.startsWith('자료 진단(운영 기본 주소)')).length).toBe(0);
  });
});
