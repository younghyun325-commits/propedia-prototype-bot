/**
 * P42 A-2 서버가 배포 자료를 받는 방법: origin은 PUBLIC_ORIGIN(없으면 운영 주소)만 · 파일마다 5초 제한·한 번 다시 · 동시 요청은 한 번 받기 ·
 * 모양이 틀린 자료는 계산하지 않음 · initialize·tools/list·get_condition_form·build_condition_link는 자료 없이 답한다. 네트워크·포트 없음(가짜 fetch).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { DATA_FAIL_TEXT, MCP_DATA_FILES, assembleData, fetchJsonWithRetry, httpDataLoader } from '../src/mcp/data';
import { dataOriginOf, handleMcpRequest, type McpDeps } from '../src/mcp/server';
import { DEFAULT_PUBLIC_ORIGIN } from '../src/config/publicOrigin';
import { inProcessClient, structured } from '../scripts/mcp/inProcess';

const ROOT = process.cwd();
const real = (rel: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', ...rel.split('/')), 'utf8')) as unknown;
const rels = Object.values(MCP_DATA_FILES) as string[];

/** /data/<rel>을 디스크에서 돌려주는 가짜 fetch(부른 주소 기록) */
function fakeFetch(opts: { fail?: (url: string, n: number) => 'timeout' | 500 | null; bad?: string } = {}) {
  const calls: string[] = [];
  const fn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    const n = calls.filter((c) => c === url).length;
    const f = opts.fail?.(url, n) ?? null;
    if (f === 'timeout')
      return new Promise<Response>((_, rej) => init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))));
    if (f === 500) return new Response('x', { status: 500 });
    const rel = url.split('/data/')[1]!;
    const body = rel === opts.bad ? { nope: true } : real(rel);
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe('P42 A-2 자료 받는 origin', () => {
  // P42e: 그 사이에 VERCEL_URL이 들어갔다(p42e-data-read). 여기서는 VERCEL_URL 없이 본다
  it('PUBLIC_ORIGIN만(요청 host가 아님), 없으면 운영 주소', async () => {
    expect(dataOriginOf(null)).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(dataOriginOf('https://example.test/')).toBe('https://example.test');
    const seen: string[] = [];
    const deps: McpDeps = { loadData: async (o) => (seen.push(o), Promise.reject(new Error('x'))), publicOrigin: 'https://pub.example', log: () => {} };
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_complex', arguments: { id: 'kapt:A13583507' } } });
    // 다른 host에서 온 요청이어도 자료는 PUBLIC_ORIGIN에서
    const init = { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'evil.example' }, body };
    await handleMcpRequest(new Request('https://evil.example/api/mcp', init), deps);
    expect(seen).toEqual(['https://pub.example']);
  });
});

describe('P42 A-2 시간 제한·다시 받기·한 번 받기', () => {
  it('5초 안에 못 받으면 한 번 다시 받고, 둘 다 실패하면 McpDataError', async () => {
    vi.useFakeTimers();
    try {
      const f = fakeFetch({ fail: () => 'timeout' });
      const p = fetchJsonWithRetry('https://a.test/data/rules.json', f.fn).catch((e) => e);
      await vi.advanceTimersByTimeAsync(5_000);
      await vi.advanceTimersByTimeAsync(5_000);
      const e = (await p) as Error;
      expect(e.name).toBe('McpDataError');
      expect(e.message).toBe(DATA_FAIL_TEXT);
      expect(f.calls.length).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it('첫 번째가 500이면 두 번째에 받는다', async () => {
    const f = fakeFetch({ fail: (_u, n) => (n === 1 ? 500 : null) });
    const v = (await fetchJsonWithRetry('https://a.test/data/rules.json', f.fn)) as { rules: unknown[] };
    expect(v.rules.length).toBeGreaterThan(0);
    expect(f.calls.length).toBe(2);
  });
  it('동시에 온 요청 셋은 같은 받기를 기다린다(파일마다 한 번), 다음 요청은 메모리', async () => {
    const f = fakeFetch();
    const load = httpDataLoader(f.fn);
    const [a, b, c] = await Promise.all([load('https://pub.test'), load('https://pub.test'), load('https://pub.test')]);
    expect(a).toBe(b);
    expect(b).toBe(c);
    expect(f.calls.length).toBe(rels.length);
    await load('https://pub.test');
    expect(f.calls.length).toBe(rels.length);
    expect(f.calls.every((u) => u.startsWith('https://pub.test/data/'))).toBe(true);
  });
  it('실패하면 메모리에 두지 않아 다음 요청에 다시 받는다', async () => {
    let broken = true;
    const f = fakeFetch({ fail: () => (broken ? 500 : null) });
    const load = httpDataLoader(f.fn);
    await expect(load('https://pub.test')).rejects.toThrow(DATA_FAIL_TEXT);
    broken = false;
    await expect(load('https://pub.test')).resolves.toBeTruthy();
  });
});

describe('P42 A-2 모양 검사', () => {
  it('모양이 틀린 파일이 하나라도 있으면 계산하지 않는다(assembleData 실패)', async () => {
    for (const bad of ['rules.json', 'gangnam/complexes.json', 'gangnam/estimates.json']) {
      await expect(assembleData(async (rel) => (rel === bad ? { nope: true } : real(rel)))).rejects.toThrow(DATA_FAIL_TEXT);
    }
    await expect(assembleData(async (rel) => real(rel))).resolves.toBeTruthy();
  });
  it('count_matching·get_complex는 자료를 못 받으면 "자료를 받지 못했어요…"(isError), 숫자를 내지 않는다', async () => {
    const f = fakeFetch({ bad: 'gangnam/estimates.json' });
    const c = await inProcessClient({ loadData: httpDataLoader(f.fn), log: () => {} });
    for (const [name, args] of [
      ['count_matching', { fields: {} }],
      ['get_complex', { id: 'kapt:A13583507' }],
    ] as const) {
      const r = (await c.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
      expect(r.isError, name).toBe(true);
      expect(r.content[0]!.text).toBe(DATA_FAIL_TEXT);
    }
    await c.close();
  });
});

describe('P42 A-2 자료 없이 답하는 것', () => {
  it('initialize·tools/list·get_condition_form·build_condition_link는 자료를 받지 않는다', async () => {
    const loadData = vi.fn(async () => {
      throw new Error('자료를 부르면 안 돼요');
    });
    const c = await inProcessClient({ loadData, log: () => {} });
    const tools = await c.listTools();
    expect(tools.tools.length).toBeGreaterThanOrEqual(4);
    const form = structured<{ fields: { key: string; options?: unknown[] }[] }>(await c.callTool({ name: 'get_condition_form', arguments: {} }));
    expect(form.fields.find((x) => x.key === 'conditions.dongs')!.options!.length).toBe(14);
    const link = structured<{ link: string; filled: number }>(
      await c.callTool({ name: 'build_condition_link', arguments: { fields: { 'conditions.dongs': { value: ['역삼'], said: true } } } }),
    );
    expect(link.filled).toBe(1);
    expect(loadData).not.toHaveBeenCalled();
    await c.close();
  });
});
