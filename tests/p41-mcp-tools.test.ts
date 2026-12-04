/**
 * P41 D(D67) 원격 MCP 도구 4개 — 포트를 열지 않고 handleMcpRequest를 SDK 클라이언트의 fetch에 바로 이어 부른다(node).
 * 도구 목록·설명(저장하지 않음·링크를 눌러야 들어감), 입력 검사(zod), 32KB 상한, build_condition_link 링크 = 앱 읽기 값,
 * origin 허용 목록, count_matching = 앱 숫자(시나리오 1~4 × 강남구 전체·역삼동), get_complex = 카드 기본 값만, 결과 문장 금지어 없음,
 * 로그에 도구 이름·시간 말고는 없음(조건 값 없음).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { profileToFormValue, profileToLinkEntries, readConditionLink } from '../src/domain/conditionLink';
import type { LinkCountData } from '../src/domain/linkCount';
import { handleMcpRequest, originFor, parseAllowedOrigins, type McpDeps } from '../src/mcp/server';
import { FORM_GUIDE, MCP_MAX_BODY, MCP_TOOL_NAMES, TOOL_TEXT, forbiddenInResult, mcpForbiddenIn } from '../src/mcp/tools';
import { V10_TOOL_NAMES } from '../src/mcp/tools10';
import { DEFAULT_PUBLIC_ORIGIN } from '../api/_lib/origin';
import { appCountForEntries, readLocalData } from '../scripts/mcp/appCount';
import { inProcessClient, structured } from '../scripts/mcp/inProcess';

const ROOT = process.cwd();
const TODAY = '2026-11-20';
const YEOKSAM = '1168010100';
let data: LinkCountData;
let logs: { tool: string; ok: boolean; ms: number }[] = [];
const deps = (): McpDeps => ({ loadData: async () => data, log: (e) => logs.push(e) });

beforeAll(async () => {
  data = await readLocalData(ROOT, TODAY);
}, 60_000);
afterEach(() => {
  logs = [];
  vi.restoreAllMocks();
});

const fieldsOf = (i: number) => {
  const p = profileFromSections(PRESETS[i]!.build().sections, { now: `${TODAY}T00:00:00.000Z`, batchId: 't' });
  return Object.fromEntries(Object.entries(profileToLinkEntries(p)).map(([k, e]) => [k, { value: profileToFormValue(k, e.value), said: e.s === 'said' }]));
};
const post = (body: string, headers: Record<string, string> = {}) =>
  handleMcpRequest(new Request('http://localhost:3000/api/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body }), deps());

describe('P41 D-2 도구 목록·설명', () => {
  it('도구 4개, 읽기 전용 표시, 설명에 "저장하지 않아요", 링크 도구는 "눌러야"', async () => {
    const c = await inProcessClient(deps());
    const t = (await c.listTools()).tools;
    // DS10 S10(D539): 옛 이름(별칭)은 그대로 + 새 도구 7개(get_complex는 같은 이름)
    expect(t.map((x) => x.name).sort()).toEqual([...MCP_TOOL_NAMES, ...V10_TOOL_NAMES].sort());
    // P42: send_conditions(연결 코드 저장소에 10분)만 읽기 전용이 아니다 — tests/p42-send-conditions
    for (const x of t.filter((y) => y.name !== 'send_conditions')) {
      expect(x.description, x.name).toContain('저장하지 않아요');
      expect(x.annotations?.readOnlyHint).toBe(true);
    }
    expect(t.find((x) => x.name === 'build_condition_link')!.description).toContain('눌러야');
    await c.close();
  });
  it('안내 7줄 이하(P42d D81): said·inferred·why·근거 없으면 비움, "짐작해서 채우지" 없음', async () => {
    expect(FORM_GUIDE.length).toBeLessThanOrEqual(7);
    const g = FORM_GUIDE.join(' ');
    for (const w of ['basis: "said"', 'basis: "inferred"', 'why', '비워 두세요']) expect(g).toContain(w);
    expect(g).not.toContain('짐작');
    const c = await inProcessClient(deps());
    const f = structured<{ fields: { key: string; options?: { value: string; label: string }[] }[]; guide: string[] }>(await c.callTool({ name: 'get_condition_form', arguments: {} }));
    expect(f.guide).toEqual([...FORM_GUIDE]);
    // 돈·대출 항목은 양식에 없다, 관심 동 선택지는 단지 자료의 14개 동
    for (const k of ['funding.totalAssetsMan', 'funding.loanChoice', 'loanCommon.annualIncomeMan']) expect(f.fields.map((x) => x.key)).not.toContain(k);
    expect(f.fields.find((x) => x.key === 'conditions.dongs')!.options!.length).toBe(14);
    await c.close();
  });
});

describe('P41 D-1 입력 검사·상한', () => {
  it('32KB 넘는 요청은 413, JSON이 아니면 400, GET은 405', async () => {
    const big = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'count_matching', arguments: { fields: { x: { value: 'a'.repeat(MCP_MAX_BODY) } } } } });
    expect((await post(big)).status).toBe(413);
    expect((await post('{not json')).status).toBe(400);
    expect((await handleMcpRequest(new Request('http://localhost:3000/api/mcp'), deps())).status).toBe(405);
  });
  it('틀린 동 코드·단지 id는 도구 오류(isError)', async () => {
    const c = await inProcessClient(deps());
    const a = await c.callTool({ name: 'count_matching', arguments: { fields: {}, dong: '역삼' } });
    expect(a.isError).toBe(true);
    const b = await c.callTool({ name: 'get_complex', arguments: { id: '../../etc/passwd' } });
    expect(b.isError).toBe(true);
    await c.close();
  });
  it('CORS는 열되 쿠키·인증 정보는 받지 않는다', async () => {
    const r = await handleMcpRequest(new Request('http://localhost:3000/api/mcp', { method: 'OPTIONS' }), deps());
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    expect(r.headers.get('access-control-allow-credentials')).toBeNull();
  });
});

describe('P41 D-2 build_condition_link', () => {
  it('링크를 앱 읽기 함수로 다시 읽으면 같은 값, said 없으면 AI가 채움, 돈 칸은 버림, 동 이름은 코드로', async () => {
    const c = await inProcessClient(deps());
    const r = structured<{ link: string; filled: number; dropped: { key: string; reason: string }[] }>(
      await c.callTool({
        name: 'build_condition_link',
        arguments: {
          fields: {
            'listing.use': { value: 'wolse', said: true },
            'regions.band': { value: ['20', '30'] },
            'conditions.dongs': { value: ['역삼동', '대치'] },
            'pref.elementary': { value: 'nice', said: true },
            'funding.totalAssetsMan': { value: 80000, said: true },
            'regions.officetelBand': { value: 'O9' },
            nope: { value: 1 },
          },
        },
      }),
    );
    // 요청 host가 localhost라 그 주소(허용 목록 기본값), 대시보드 첫 화면 `/`에 해시
    // A01 D270: 로컬 MCP 주소 포트 4183(LOCAL_MCP_URL)
    // DS8 D522: 링크는 가져오기 `/import`를 연다
    expect(r.link.startsWith('http://localhost:4183/import#c=2.')).toBe(true);
    const back = readConditionLink(r.link);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.link.entries['listing.use']).toEqual({ value: 'wolse', s: 'said' });
    expect(back.link.entries['pref.elementary']).toEqual({ value: { selected: true, level: 'nice' }, s: 'said' });
    expect(back.link.entries['regions.band']).toEqual({ value: ['20', '30'], s: 'llm' });
    expect(back.link.entries['conditions.dongs']).toEqual({ value: ['1168010100', '1168010600'], s: 'llm' });
    expect(r.dropped.map((d) => [d.key, d.reason]).sort()).toEqual(
      [
        ['funding.totalAssetsMan', 'not_allowed'],
        ['nope', 'unknown_key'],
        ['regions.officetelBand', 'bad_value'],
      ].sort(),
    );
    expect(r.filled).toBe(Object.keys(back.link.entries).length);
    expect(r.link).not.toContain('80000');
    await c.close();
  });
});

describe('P41 D-1 origin 허용 목록', () => {
  const req = (host: string, proto = 'https') => new Request(`${proto}://${host}/api/mcp`, { method: 'POST', headers: { host } });
  it('ALLOWED_ORIGINS가 없으면 운영 주소와 localhost만, 그 밖은 운영 주소', () => {
    expect(originFor(req('propedia-prototype-mcp.vercel.app'), null)).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(originFor(req('localhost:5173', 'http'), null)).toBe('http://localhost:5173');
    expect(originFor(req('evil.example'), null)).toBe(DEFAULT_PUBLIC_ORIGIN);
  });
  it('ALLOWED_ORIGINS가 있으면 그 목록만(localhost도 목록에 있어야 함)', () => {
    const allowed = parseAllowedOrigins(' https://a.example , https://b.example ');
    expect(allowed).toEqual(['https://a.example', 'https://b.example']);
    expect(originFor(req('b.example'), allowed)).toBe('https://b.example');
    expect(originFor(req('localhost:5173', 'http'), allowed)).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(originFor(req('c.example'), allowed, 'https://prod.example')).toBe('https://prod.example');
  });
});

describe('P41 D-2 count_matching = 앱 숫자', () => {
  for (const [i, preset] of PRESETS.entries())
    for (const dong of [null, YEOKSAM] as const)
      it(`${preset.id} · ${dong ? '역삼동' : '강남구 전체'}`, async () => {
        const c = await inProcessClient(deps());
        const fields = fieldsOf(i);
        const link = structured<{ link: string }>(await c.callTool({ name: 'build_condition_link', arguments: { fields } })).link;
        const r = structured<{ counts: Record<string, number>; scope: string; total: number; becauseOfEmpty: { yellow: number; gray: number } }>(
          // DS10 보충(D533): 예전 셈(counts)은 detail: true일 때만
          await c.callTool({ name: 'count_matching', arguments: dong ? { fields, dong, detail: true } : { fields, detail: true } }),
        );
        const back = readConditionLink(link);
        expect(back.ok).toBe(true);
        if (!back.ok) return;
        expect(r.counts).toEqual(appCountForEntries(back.link.entries, data, dong));
        expect(r.scope).toBe(dong ?? 'gu');
        expect(r.becauseOfEmpty.gray).toBe(0);
        expect(r.becauseOfEmpty.yellow).toBeLessThanOrEqual(r.counts.yellow!);
        // 점수·순위·단지 목록 칸이 없다
        // P42 0-C 1: 맨 앞 message(고정 첫 문장 + 빈 칸 때문에 노랑이 된 수)를 더함
        // P46 D117 countWithLoan(초록 + 파랑) 추가, counts에 blue(돈 정보를 받지 않아 늘 0)
        // DS10 S4(D531): + site_counts·site_note(사이트 목록 지도와 같은 함수로 센 색별 개수)
        expect(Object.keys(r).sort()).toEqual(['becauseOfEmpty', 'countWithLoan', 'counts', 'dropped', 'labels', 'message', 'note', 'scope', 'scopeName', 'site_counts', 'site_note', 'total']);
        expect(r.counts.blue).toBe(0);
        await c.close();
      }, 30_000);
});

describe('P41 D-2 get_complex', () => {
  it('카드 기본 값만(이름·동·집 종류·준공 연도·세대수·동 수·출처), 비교·순위 칸 없음', async () => {
    const c = await inProcessClient(deps());
    // DS10 보충(D533): 전부는 detail: true(기본 요약은 tests/ds10/mcp-compact)
    const r = structured<Record<string, unknown>>(await c.callTool({ name: 'get_complex', arguments: { id: 'kapt:A13583507', detail: true } }));
    // P49 D-2: + facts_for_ai(조건과 비교한 사실 묶음)·dropped(버린 조건 칸)
    // DS10 S4(D531): + site_view(사이트 카드와 같은 색·n/m·최근 실거래가)·site_facts(사이트 사실 파일 허용 목록)·기준일 — 비교·순위 칸은 여전히 없음
    expect(Object.keys(r).sort()).toEqual(['builtYear', 'builtYearBasis', 'buildings', 'dong', 'dongCode', 'dropped', 'facts_for_ai', 'households', 'id', 'kind', 'name', 'site_facts', 'site_facts_as_of', 'site_view', 'sources'].sort());
    expect(r).toMatchObject({ name: '은마', dong: '대치동', kind: '아파트' });
    const off = data.files.officetel!.complexes.complexes[0]!;
    const o = structured<Record<string, unknown>>(await c.callTool({ name: 'get_complex', arguments: { id: off.officetel_id, detail: true } }));
    expect(o).toMatchObject({ kind: '오피스텔', households: null, buildings: null });
    const none = structured<Record<string, unknown>>(await c.callTool({ name: 'get_complex', arguments: { id: 'kapt:NOPE00000' } }));
    expect(none).toEqual({ found: false, text: '이 id의 단지를 찾지 못했어요' });
    await c.close();
  });
});

describe('P41 D-2 금지어·로그', () => {
  it('도구 설명·안내·결과 문장에 금지어(추천·순위·인기·유망 등)가 없다', async () => {
    for (const t of Object.values(TOOL_TEXT)) expect(mcpForbiddenIn(`${t.title} ${t.description}`)).toEqual([]);
    expect(mcpForbiddenIn(FORM_GUIDE.join(' '))).toEqual([]);
    expect(mcpForbiddenIn('인기 순위 추천')).toEqual(expect.arrayContaining(['인기', '순위', '추천']));
    const c = await inProcessClient(deps());
    const fields = fieldsOf(2);
    for (const [name, args] of [
      ['get_condition_form', {}],
      ['build_condition_link', { fields }],
      ['count_matching', { fields }],
      ['get_complex', { id: 'kapt:A13583507' }],
    ] as const)
      expect(forbiddenInResult(structured(await c.callTool({ name, arguments: args as Record<string, unknown> }))), name).toEqual([]);
    await c.close();
  });
  it('로그는 도구 이름·걸린 시간만(조건 값·요청 본문 없음), 기본 로그도 같은 한 줄', async () => {
    const c = await inProcessClient(deps());
    await c.callTool({ name: 'count_matching', arguments: { fields: { 'listing.use': { value: 'jeonse', said: true } } } });
    expect(logs).toHaveLength(1);
    // DS10 S11(D541) 도구 이름·성공·시간만
    expect(Object.keys(logs[0]!).sort()).toEqual(['ms', 'ok', 'tool']);
    expect(logs[0]!.ok).toBe(true);
    await c.close();
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const body = JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'build_condition_link', arguments: { fields: { 'listing.use': { value: 'wolse', said: true } } } } });
    await handleMcpRequest(new Request('http://localhost:3000/api/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body }), { loadData: async () => data });
    const lines = spy.mock.calls.map((x) => x.map(String).join(' '));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l).toMatch(/^mcp tool=\w+ ok=[01] ms=\d+$/);
      expect(l).not.toContain('wolse');
    }
  });
});
