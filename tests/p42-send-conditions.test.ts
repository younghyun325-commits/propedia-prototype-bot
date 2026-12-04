/**
 * P42 C-3 MCP 도구 send_conditions: 성공·없음·만료·사용됨·횟수 초과·저장소 없음 문장, 돈 칸 버림, 검사 함수가 build_condition_link와 같음,
 * 띄어쓴 코드 정리, 결과에 금지어 없음, 자료(/data/)를 받지 않음, 읽기 전용 표시가 아님. 포트·네트워크 없음.
 */
import { describe, expect, it, vi } from 'vitest';
import { MemoryConnectStore } from '../api/_lib/connectStore';
import { RATE, SEND_TEXT, issueCode, normalizeCode, takeCode } from '../src/mcp/connect';
import { TOOL_TEXT, fieldsToEntries, forbiddenInResult, mcpForbiddenIn } from '../src/mcp/tools';
import { inProcessClient, structured } from '../scripts/mcp/inProcess';
import type { McpDeps } from '../src/mcp/server';

const noData = vi.fn(async () => {
  throw new Error('send_conditions는 자료를 받지 않아요');
});

async function setup(opts: { store?: MemoryConnectStore | null; now?: () => number; ip?: string } = {}) {
  const store = opts.store === undefined ? new MemoryConnectStore(opts.now) : opts.store;
  const deps: McpDeps = { loadData: noData, log: () => {}, connectStore: store, now: opts.now };
  const c = await inProcessClient(deps);
  const send = async (code: string, fields: Record<string, unknown>) =>
    structured<{ status: string; message: string; filled: number; dropped: { key: string; reason: string; text: string }[] }>(
      await c.callTool({ name: 'send_conditions', arguments: { code, fields } }),
    );
  return { c, store, send };
}

const FIELDS = {
  'listing.use': { value: 'jeonse', said: true },
  'regions.band': { value: ['20', '30'] },
  'conditions.dongs': { value: ['역삼 1동', '반포동'], said: true },
  'funding.totalAssetsMan': { value: 50000, said: true },
  'loanCommon.annualIncomeMan': { value: 9000 },
  'nope.key': { value: 1 },
};

describe('P42 C-3 send_conditions 문장', () => {
  it('성공: "보냈어요…" + 채운·버린 수, 돈 칸·모르는 키·강남구 밖 동은 버림, 앱이 받으면 같은 값', async () => {
    const { c, store, send } = await setup();
    const iss = await issueCode(store!, 'ip', Date.now());
    if (!iss.ok) throw new Error('발급 실패');
    const code = `${iss.out.code.slice(0, 3)}-${iss.out.code.slice(3)}`;
    const r = await send(code, FIELDS);
    expect(r.status).toBe('ok');
    expect(r.filled).toBe(3);
    // P42d: 결과 문장에 "AI가 추론한 항목 n개"(regions.band는 said가 없어 추론)
    expect(r.message).toBe(SEND_TEXT.ok(3, r.dropped.length, 1));
    expect(r.message.startsWith("보냈어요. 앱 화면에서 '받은 조건 보기'를 눌러 확인해 주세요. 채운 항목 3개(AI가 추론한 항목 1개), 버린 항목 ")).toBe(true);
    expect(r.dropped.map((d) => [d.key, d.reason]).sort()).toEqual(
      [
        ['conditions.dongs', 'outside_gangnam'],
        ['funding.totalAssetsMan', 'not_allowed'],
        ['loanCommon.annualIncomeMan', 'not_allowed'],
        ['nope.key', 'unknown_key'],
      ].sort(),
    );
    const took = await takeCode(store!, iss.out.code, iss.out.secret);
    expect(took.status).toBe('ready');
    expect(took.fields).toEqual(fieldsToEntries(FIELDS as never).entries);
    expect(JSON.stringify(took)).not.toContain('50000');
    await c.close();
  });
  it('없는 코드·형식이 아닌 코드 → "코드를 찾지 못했어요…"', async () => {
    const { c, send } = await setup();
    expect((await send('123456', FIELDS)).message).toBe(SEND_TEXT.notFound);
    expect((await send('12 34 5', FIELDS)).message).toBe(SEND_TEXT.notFound);
    await c.close();
  });
  it('만료(10분 지남) → "코드를 찾지 못했어요…"', async () => {
    let t = 1_000_000;
    const { c, store, send } = await setup({ now: () => t });
    const iss = await issueCode(store!, 'ip', t);
    if (!iss.ok) throw new Error();
    t += 601_000;
    expect((await send(iss.out.code, FIELDS)).status).toBe('not_found');
    await c.close();
  });
  it('이미 보낸 코드 → "이 코드는 이미 쓰였어요…"(첫 값 그대로)', async () => {
    const { c, store, send } = await setup();
    const iss = await issueCode(store!, 'ip', Date.now());
    if (!iss.ok) throw new Error();
    expect((await send(iss.out.code, { 'listing.use': { value: 'live' } })).status).toBe('ok');
    const second = await send(iss.out.code, { 'listing.use': { value: 'wolse' } });
    expect(second.message).toBe(SEND_TEXT.used);
    const took = await takeCode(store!, iss.out.code, iss.out.secret);
    expect(took.fields!['listing.use']!.value).toBe('live');
    await c.close();
  });
  it('보내기 시도 IP당 1분 RATE.sendPerMin회(P42d 60회) 넘으면 "잠시 뒤 다시 해 주세요."(맞는 코드도 기다림)', async () => {
    const { c, store, send } = await setup({ now: () => 0 });
    const out: string[] = [];
    for (let i = 0; i < RATE.sendPerMin; i++) out.push((await send('999999', FIELDS)).status);
    expect(out.every((s) => s === 'not_found')).toBe(true);
    const iss = await issueCode(store!, 'other', 0);
    if (!iss.ok) throw new Error();
    const r = await send(iss.out.code, FIELDS);
    expect(r.message).toBe(SEND_TEXT.rateLimited);
    await c.close();
  });
  // DS11 T2(D580) 꺼짐 문장을 바꿈 — 사이트 가져오기 탭에 붙여 넣기로 안내
  it('저장소 없음 → "지금은 연결 코드를 쓸 수 없어요. 사이트의 가져오기 탭에서 대화 내용을 붙여 넣어 주세요."', async () => {
    const { c, send } = await setup({ store: null });
    const r = await send('123456', FIELDS);
    expect(r.status).toBe('disabled');
    expect(r.message).toBe('지금은 연결 코드를 쓸 수 없어요. 사이트의 가져오기 탭에서 대화 내용을 붙여 넣어 주세요.');
    await c.close();
  });
});

describe('P42 C-3 도구 정의', () => {
  it('설명: 코드를 직접 말했을 때만·짐작 금지·앱에서 확인해야 들어감, 읽기 전용 아님', async () => {
    const d = TOOL_TEXT.send_conditions.description;
    for (const w of ['6자리 코드를 직접 말했을 때만 쓰세요', '코드를 짐작하지 마세요', '앱에 바로 들어가지 않고, 사용자가 앱에서 확인해야 들어가요']) expect(d).toContain(w);
    const { c } = await setup();
    const t = (await c.listTools()).tools.find((x) => x.name === 'send_conditions')!;
    expect(t.annotations?.readOnlyHint).toBe(false);
    await c.close();
  });
  it('검사 함수는 build_condition_link와 같은 fieldsToEntries(자료를 받지 않음)', async () => {
    noData.mockClear();
    const { c, store, send } = await setup();
    const iss = await issueCode(store!, 'ip', Date.now());
    if (!iss.ok) throw new Error();
    await send(iss.out.code, FIELDS);
    const link = structured<{ filled: number; dropped: unknown[] }>(await c.callTool({ name: 'build_condition_link', arguments: { fields: FIELDS } }));
    const sent = await takeCode(store!, iss.out.code, iss.out.secret);
    expect(Object.keys(sent.fields!).length).toBe(link.filled);
    expect(noData).not.toHaveBeenCalled();
    await c.close();
  });
  it('코드 정리: 띄어쓰기·하이픈', () => {
    expect(normalizeCode(' 123 456 ')).toBe('123456');
    expect(normalizeCode('123-456')).toBe('123456');
    expect(normalizeCode('12345')).toBeNull();
    expect(normalizeCode('1234567')).toBeNull();
  });
  it('결과·설명에 금지어 없음', async () => {
    for (const t of Object.values(SEND_TEXT)) expect(mcpForbiddenIn(typeof t === 'function' ? t(3, 1) : t)).toEqual([]);
    expect(mcpForbiddenIn(`${TOOL_TEXT.send_conditions.title} ${TOOL_TEXT.send_conditions.description}`)).toEqual([]);
    const { c, send } = await setup();
    expect(forbiddenInResult(await send('123456', FIELDS))).toEqual([]);
    await c.close();
  });
});
