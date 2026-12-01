/** P1-1(A13, D368) 단지 대본 해시 서버 다시 계산: 화면과 서버가 같은 함수, 다르면 409 SCRIPT_MISMATCH, 승인 안 된 틀 버전은 거부. */
import { beforeEach, describe, expect, it } from 'vitest';
import { handleServerRoute } from '../../src/server/entry';
import { CONSENT_TEXTS, consentTextHash } from '../../src/engine/check/consentHash';
import { CHECK_TEXTS, type CheckQuestion } from '../../src/engine/check/questions';
import { defaultToggles, type Toggles } from '../../src/engine/check/toggles';
import { buildPayload, payloadFields, payloadScriptHashes, type PayloadFieldsInput } from '../../src/app/check/buildPayload';
import { cxScriptHash, scriptHashInput } from '../../src/shared/scriptHashInput';
import { addUser, fakeDeps, fakeState, req, type FakeState } from '../a08/fakeDb';

const Q = (ids: string[]): CheckQuestion[] => ids.map((id) => ({ id, auto: false }) as CheckQuestion);
const t = (over: Partial<Toggles> = {}): Toggles => ({ ...defaultToggles(), ...over });

/** 골든 입력 3개 — 프리셋 N1c·N2c·N3c 모양(단지 id는 실제 id 형식) */
const GOLDEN: PayloadFieldsInput[] = [
  { items: [{ cxId: 'kapt:A13583507', area: '30' }], profile: { use: 'live', move_in_by: '2027-06', homes: 'none' }, budgetMan: 120_000, toggles: t(), questions: Q(['listing_exists']), scriptVersion: CHECK_TEXTS.script.version },
  { items: [{ cxId: 'aptseq:11680-4795', area: '20' }, { cxId: 'kapt:A10027985', area: null }], profile: { use: 'later', homes: 'one_keep' }, budgetMan: 47_000, toggles: t({ budget: true, homes: true }), questions: Q(['listing_exists', 'asking_price']), scriptVersion: CHECK_TEXTS.script.version },
  { items: [{ cxId: 'OF-1168010100-69ae6031', area: 'O2' }], profile: {}, budgetMan: null, toggles: t({ use: false, move_in: false }), questions: Q(['listing_exists']), scriptVersion: CHECK_TEXTS.script.version },
];

let s: FakeState;
let consent: { text_version: string; text_hash: string; items: string[] };
beforeEach(async () => {
  s = fakeState();
  addUser(s, 'tok', 'u1', { tester: true });
  consent = { text_version: CONSENT_TEXTS.text_version, text_hash: await consentTextHash(), items: ['server_store', 'call_proxy'] };
});
const create = (payload: unknown, deps = fakeDeps(s)) => handleServerRoute(req('/api/check/create', { token: 'tok', body: { payload, consent } }), 'check-create', deps);

const fullPayload = async (g: PayloadFieldsInput) => {
  const h = await payloadScriptHashes(g);
  return buildPayload({ ...g, items: g.items.map((i) => ({ ...i, scriptHash: h.get(i.cxId)! })) });
};

describe('골든: 화면 해시 = 서버 다시 계산', () => {
  for (const [i, g] of GOLDEN.entries()) {
    it(`골든 ${i + 1}: 같은 입력이면 같은 해시, 서버가 201`, async () => {
      const p = await fullPayload(g);
      for (const id of p.cx_ids) expect(p.script_hash[id]).toBe(await cxScriptHash(p, id));
      expect(p.script_hash[p.cx_ids[0]!]).toMatch(/^[0-9a-f]{64}$/);
      expect((await create(p)).status).toBe(201);
    });
  }
});

describe('해시 입력', () => {
  it('단지 이름이 아니라 단지 id가 들어간다(이름이 없어도 서버가 계산)', () => {
    const f = payloadFields(GOLDEN[0]!);
    const input = scriptHashInput(f, 'kapt:A13583507');
    expect(input).toContain('"cx_id":"kapt:A13583507"');
    expect(input).not.toContain('"place"');
  });
  it('켠 스위치·질문이 바뀌면 해시가 바뀐다, 같은 문장이 되는 값은 같다(한 채 팔 예정·유지)', async () => {
    const a = await cxScriptHash(payloadFields(GOLDEN[1]!), 'kapt:A10027985');
    const b = await cxScriptHash(payloadFields({ ...GOLDEN[1]!, toggles: t({ budget: false, homes: true }) }), 'kapt:A10027985');
    const c = await cxScriptHash(payloadFields({ ...GOLDEN[1]!, profile: { use: 'later', homes: 'one_sell' } }), 'kapt:A10027985');
    expect(a).not.toBe(b);
    expect(a).toBe(c);
  });
});

describe('서버 거부', () => {
  it('보낸 해시가 서버 계산과 다르면 409 SCRIPT_MISMATCH(저장 없음)', async () => {
    const p = await fullPayload(GOLDEN[0]!);
    const r = await create({ ...p, script_hash: { 'kapt:A13583507': 'a'.repeat(64) } });
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe('SCRIPT_MISMATCH');
    expect(s.requests).toHaveLength(0);
  });
  it('해시는 맞지만 스위치를 바꿔 보내면(다른 대본) 409', async () => {
    const p = await fullPayload(GOLDEN[1]!);
    expect((await create({ ...p, toggles: { ...p.toggles, budget: false } })).status).toBe(409);
  });
  it('틀 버전이 승인 목록에 없으면 거부', async () => {
    const p = await fullPayload(GOLDEN[0]!);
    expect((await (await create(p, fakeDeps(s, { approvedScripts: [] }))).json()).error).toBe('SCRIPT_MISMATCH');
  });
});
