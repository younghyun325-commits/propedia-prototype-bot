/** A08-3 POST /api/check/create — 저장소를 메모리 가짜로 바꿔 시험(정상·401·403·400·409·중복·보상·속도 제한·로그). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { CONSENT_TEXTS, consentTextHash } from '../../src/engine/check/consentHash';
import { CHECK_TEXTS } from '../../src/engine/check/questions';
import { TOGGLE_IDS } from '../../src/engine/check/toggles';
import { addUser, fakeDeps, fakeState, req, type FakeState } from './fakeDb';
import { cxScriptHash, type ScriptHashFields } from '../../src/shared/scriptHashInput';

const H = (c: string) => c.repeat(64);
const payload = (over: Record<string, unknown> = {}) => ({
  cx_ids: ['kapt:A13583507', 'kapt:A10027985'],
  area_band: { 'kapt:A13583507': '30', 'kapt:A10027985': null },
  budget_band: '12',
  move_in_by: '2027-06',
  use: 'live',
  homes_band: '1',
  toggles: Object.fromEntries(TOGGLE_IDS.map((k) => [k, false])),
  questions: ['listing_exists'],
  script_version: CHECK_TEXTS.script.version,
  script_hash: { 'kapt:A13583507': H('a'), 'kapt:A10027985': H('b') },
  contact: null,
  ...over,
});
let consent: { text_version: string; text_hash: string; items: string[] };
let s: FakeState;
beforeEach(async () => {
  consent = { text_version: CONSENT_TEXTS.text_version, text_hash: await consentTextHash(), items: ['server_store', 'call_proxy'] };
  s = fakeState();
  addUser(s, 'tok', 'u1', { tester: true });
  addUser(s, 'other', 'u2');
});
afterEach(() => vi.restoreAllMocks());

/** P1-1(D368): 단지마다 해시 칸이 다 있으면 서버가 다시 계산하는 값으로 채운다(해시 불일치는 tests/a13/p1-script-hash가 따로 봄) */
async function withServerHashes(body: unknown): Promise<unknown> {
  const p = (body as { payload?: Record<string, unknown> } | null)?.payload;
  if (!p || !Array.isArray(p.cx_ids) || !p.script_hash || typeof p.script_hash !== 'object') return body;
  const keys = Object.keys(p.script_hash as object).sort();
  const ids = [...(p.cx_ids as string[])].sort();
  if (keys.join('|') !== ids.join('|')) return body;
  const script_hash = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await cxScriptHash(p as unknown as ScriptHashFields, id)])));
  return { ...(body as object), payload: { ...p, script_hash } };
}
const create = async (body: unknown, token = 'tok', deps = fakeDeps(s)) => handleServerRoute(req('/api/check/create', { token, body: await withServerHashes(body) }), 'check-create', deps);

describe('POST /api/check/create', () => {
  it('정상: 201 {id,status}만, 동의→요청(is_test)→항목 순 저장, 감사 기록은 id만', async () => {
    const r = await create({ payload: payload(), consent });
    expect(r.status).toBe(201);
    const body = await r.json();
    expect(Object.keys(body).sort()).toEqual(['id', 'status']);
    expect(s.consents).toHaveLength(1);
    expect(s.requests[0]!.is_test).toBe(true);
    expect(s.items.map((i) => [i.complex_id, i.area_band])).toEqual([
      ['kapt:A13583507', '30'],
      ['kapt:A10027985', null],
    ]);
    expect(s.audits).toEqual([{ actor: 'u1', action: 'check.create', target: body.id }]);
  });
  it('A11b-2: 승인된 대본 목록이 비면 409 SCRIPT_MISMATCH(저장 없음)', async () => {
    const r = await create({ payload: payload(), consent }, 'tok', fakeDeps(s, { approvedScripts: [] }));
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe('SCRIPT_MISMATCH');
    expect(s.requests).toHaveLength(0);
  });
  it('서버 꺼짐 → 503 SERVER_DISABLED', async () => {
    const r = await create({ payload: payload(), consent }, 'tok', { ...fakeDeps(s), db: null });
    expect(r.status).toBe(503);
    expect((await r.json()).error).toBe('SERVER_DISABLED');
  });
  it('토큰 없음 → 401', async () => {
    const r = await handleServerRoute(req('/api/check/create', { body: { payload: payload(), consent } }), 'check-create', fakeDeps(s));
    expect(r.status).toBe(401);
  });
  it('테스터 아님 → 403 BETA_ONLY(H-62b 전)', async () => {
    const r = await create({ payload: payload(), consent }, 'other');
    expect(r.status).toBe(403);
    expect((await r.json()).error).toBe('BETA_ONLY');
    expect(s.requests).toHaveLength(0);
  });
  it('H-62b 승인 뒤라면 테스터가 아니어도 통과(코드 상수 — 시험에서만 바꿔 끼움)', async () => {
    expect((await create({ payload: payload(), consent }, 'other', { ...fakeDeps(s), h62bApproved: true })).status).toBe(201);
  });
  it('모르는 칸 → 400 BAD_PAYLOAD + 칸 이름만(값은 돌려주지 않음)', async () => {
    const r = await create({ payload: payload({ income_man: 9000 }), consent });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(j.error).toBe('BAD_PAYLOAD');
    expect(JSON.stringify(j)).not.toContain('9000');
  });
  it('연락처 칸에 값 → 400(H-62b 전 연락처 받지 않음)', async () => {
    const r = await create({ payload: payload({ contact: '010-1234-5678' }), consent });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await r.json())).not.toContain('1234');
  });
  it('동의 문구 버전·해시가 다르면 409 CONSENT_OUTDATED', async () => {
    expect((await create({ payload: payload(), consent: { ...consent, text_version: 'draft-old' } })).status).toBe(409);
    expect((await create({ payload: payload(), consent: { ...consent, text_hash: H('0') } })).status).toBe(409);
  });
  it('필수 동의 빠짐·없는 항목 → 400 BAD_CONSENT', async () => {
    expect((await (await create({ payload: payload(), consent: { ...consent, items: ['server_store'] } })).json()).error).toBe('BAD_CONSENT');
    expect((await create({ payload: payload(), consent: { ...consent, items: ['server_store', 'call_proxy', 'contact_share'] } })).status).toBe(400);
  });
  it('대본 버전이 다르면 409 SCRIPT_OUTDATED, 단지의 대본 해시가 빠지면 400', async () => {
    expect((await create({ payload: payload({ script_version: 'old' }), consent })).status).toBe(409);
    const r = await create({ payload: payload({ script_hash: { 'kapt:A13583507': H('a') } }), consent });
    expect(r.status).toBe(400);
    expect((await r.json()).fields).toEqual(['script_hash']);
  });
  it('항목 0개·6개 → 400', async () => {
    expect((await create({ payload: payload({ cx_ids: [], area_band: {}, script_hash: {} }), consent })).status).toBe(400);
    const six = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(
      (await create({ payload: payload({ cx_ids: six, area_band: {}, script_hash: Object.fromEntries(six.map((x) => [x, H('c')])) }), consent })).status,
    ).toBe(400);
  });
  it('같은 내용을 10분 안에 다시 보내면 기존 id(새로 만들지 않음), 10분 뒤면 새로', async () => {
    let t = new Date('2026-12-02T05:00:00Z');
    const deps = fakeDeps(s, { now: () => t });
    const a = await (await create({ payload: payload(), consent }, 'tok', deps)).json();
    const b = await create({ payload: payload(), consent }, 'tok', deps);
    expect(b.status).toBe(200);
    expect((await b.json()).id).toBe(a.id);
    expect(s.requests).toHaveLength(1);
    t = new Date('2026-12-02T05:11:00Z');
    expect((await create({ payload: payload(), consent }, 'tok', deps)).status).toBe(201);
  });
  it('항목 저장이 실패하면 요청·동의를 지우고 500', async () => {
    s.failInsertItems = true;
    const r = await create({ payload: payload(), consent });
    expect(r.status).toBe(500);
    expect(s.requests).toHaveLength(0);
    expect(s.consents).toHaveLength(0);
    expect(s.items).toHaveLength(0);
  });
  it('시간당 5회 넘으면 429 RATE_LIMITED', async () => {
    const deps = fakeDeps(s);
    for (let i = 0; i < 5; i += 1) expect((await create({ payload: payload({ budget_band: String(i + 1) }), consent }, 'tok', deps)).status).toBe(201);
    expect((await create({ payload: payload({ budget_band: '99' }), consent }, 'tok', deps)).status).toBe(429);
  });
  it('본문 8KB 넘으면 413, 깨진 JSON 400', async () => {
    expect((await create('x'.repeat(9000))).status).toBe(413);
    expect((await create('{bad')).status).toBe(400);
  });
  it('GET은 405', async () => {
    expect((await handleServerRoute(req('/api/check/create', { token: 'tok' }), 'check-create', fakeDeps(s))).status).toBe(405);
  });
});

describe('서버 로그에 개인 값이 나오지 않는다', () => {
  it('예산·연락처·토큰·이메일이 담긴 요청을 처리해도 console에 그 값이 한 번도 없다', async () => {
    const lines: string[] = [];
    for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void lines.push(a.map(String).join(' ')));
    const { serverLog } = await import('../../src/server/log');
    addUser(s, 'secret-token-abc', 'u9', { tester: true, email: 'leak@example.invalid' });
    const deps = { ...fakeDeps(s), log: serverLog };
    await create({ payload: payload({ budget_band: '777' }), consent }, 'secret-token-abc', deps);
    await create({ payload: payload({ contact: '010-9876-5432', budget_band: '888' }), consent }, 'secret-token-abc', deps);
    await create({ payload: payload(), consent, email: 'leak@example.invalid' }, 'secret-token-abc', deps);
    serverLog('probe', { payload: { budget_band: '777' }, phone: '010-9876-5432', email: 'leak@example.invalid', token: 'secret-token-abc', note: 'Bearer secret-token-abc 010-9876-5432' });
    const all = lines.join('\n');
    expect(lines.length).toBeGreaterThan(0);
    for (const v of ['777', '888', '9876', 'leak@example.invalid', 'secret-token-abc']) expect(all).not.toContain(v);
  });
});
