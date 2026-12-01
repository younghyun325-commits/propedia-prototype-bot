// A11a-1 C 발신 판단: 막힘 이유 12개 각각 단독 · 여러 개 동시 · 모두 통과 · 주 경계 · 시간대 무관 · 공휴일 자료 3가지
import { describe, expect, it } from 'vitest';
import { CALL_BLOCK_TEXT, CALL_BLOCKS, canPlaceCall, countCalls, DEFAULT_CALL_FLAGS, normalizePhone, type CallBlock, type CanPlaceCallInput } from '../../../src/engine/calls/canPlaceCall';
import { holidaySourceFrom } from '../../../src/engine/calls/holidaySet';
import { forbiddenIn } from '../../../src/lib/wording';

const kst = (s: string) => new Date(`${s}:00+09:00`);
const PHONE = '02-555-1234';
/** 모두 통과하는 입력(화요일 오후, 허용 번호, 확인된 수동 공휴일, 동의·결제·같은 대본) */
const pass = (): CanPlaceCallInput => ({
  now: kst('2026-12-01T14:00'),
  flags: { callsEnabled: true, allowlistOnly: true },
  allowlist: new Set([normalizePhone(PHONE)]),
  broker: { reg_no: '11680-2020-00001', phone: PHONE },
  optOut: new Set(),
  counts: { today: 0, week: 0 },
  holidays: { kind: 'manual', set: new Set(['2026-12-25']), confirmed: true },
  request: { paid: true, consents: ['server_store', 'call_proxy'], approvedScriptHash: 'abcd1234' },
  scriptHash: 'abcd1234',
  itemState: { answered: 0, attempted: 0 },
});
const blocks = (i: CanPlaceCallInput) => {
  const r = canPlaceCall(i);
  return r.ok ? [] : r.blocks;
};

const single: [CallBlock, (i: CanPlaceCallInput) => CanPlaceCallInput][] = [
  ['CALLS_DISABLED', (i) => ({ ...i, flags: { ...i.flags, callsEnabled: false } })],
  ['NOT_IN_ALLOWLIST', (i) => ({ ...i, allowlist: new Set(['0299998888']) })],
  ['OUTSIDE_HOURS', (i) => ({ ...i, now: kst('2026-12-01T19:00') })],
  ['HOLIDAY', (i) => ({ ...i, now: kst('2026-12-25T14:00') })],
  ['HOLIDAY_DATA_MISSING', (i) => ({ ...i, holidays: { kind: 'missing' } })],
  ['BROKER_OPTED_OUT', (i) => ({ ...i, optOut: new Set([i.broker.reg_no]) })],
  ['BROKER_DAILY_CAP', (i) => ({ ...i, counts: { today: 1, week: 1 } })],
  ['BROKER_WEEKLY_CAP', (i) => ({ ...i, counts: { today: 0, week: 3 } })],
  ['SCRIPT_HASH_MISMATCH', (i) => ({ ...i, scriptHash: 'ffff0000' })],
  ['NO_CONSENT', (i) => ({ ...i, request: { ...i.request, consents: ['server_store'] } })],
  ['NOT_PAID', (i) => ({ ...i, request: { ...i.request, paid: false } })],
  ['ITEM_DONE', (i) => ({ ...i, itemState: { answered: 2, attempted: 2 } })],
];

describe('A11a-1 canPlaceCall', () => {
  it('모두 통과 1건', () => {
    expect(canPlaceCall(pass())).toEqual({ ok: true });
  });
  it('이유 12개가 모두 시험에 있다 · 문구에 금지어 없음', () => {
    expect(single.map(([b]) => b).sort()).toEqual([...CALL_BLOCKS].sort());
    for (const t of Object.values(CALL_BLOCK_TEXT)) expect(forbiddenIn(t)).toEqual([]);
  });
  it.each(single)('%s 단독', (b, f) => {
    expect(blocks(f(pass()))).toEqual([b]);
  });
  it('여러 개 동시 — 첫 번째에서 멈추지 않고 모두', () => {
    const i = pass();
    const r = blocks({ ...i, flags: DEFAULT_CALL_FLAGS, now: kst('2026-12-06T11:00'), holidays: { kind: 'missing' }, request: { paid: false, consents: [], approvedScriptHash: 'x' } });
    expect(r).toEqual(['CALLS_DISABLED', 'OUTSIDE_HOURS', 'HOLIDAY_DATA_MISSING', 'SCRIPT_HASH_MISMATCH', 'NO_CONSENT', 'NOT_PAID']);
  });
  it('기본 플래그는 막힘(통화 꺼짐·허용 번호만)', () => {
    expect(DEFAULT_CALL_FLAGS).toEqual({ callsEnabled: false, allowlistOnly: true });
    expect(blocks({ ...pass(), flags: DEFAULT_CALL_FLAGS, allowlist: new Set() })).toEqual(['CALLS_DISABLED', 'NOT_IN_ALLOWLIST']);
  });
  it('허용 번호만 끄면 목록 밖 번호도 통과 · 전화번호 모양 정규화(+82)', () => {
    expect(canPlaceCall({ ...pass(), flags: { callsEnabled: true, allowlistOnly: false }, allowlist: new Set() }).ok).toBe(true);
    expect(canPlaceCall({ ...pass(), broker: { reg_no: 'x', phone: '+82 2 555 1234' } }).ok).toBe(true);
  });
  it('수신 거부는 전화번호로도', () => {
    expect(blocks({ ...pass(), optOut: new Set([normalizePhone(PHONE)]) })).toEqual(['BROKER_OPTED_OUT']);
  });
  it('단지 끝: 시도 4곳이면 응답이 없어도 끝', () => {
    expect(blocks({ ...pass(), itemState: { answered: 0, attempted: 4 } })).toEqual(['ITEM_DONE']);
    expect(canPlaceCall({ ...pass(), itemState: { answered: 1, attempted: 3 } }).ok).toBe(true);
  });
  it('공휴일 자료: 확인 전 수동 목록이면 막힘, API 목록이면 통과', () => {
    expect(blocks({ ...pass(), holidays: { kind: 'manual', set: new Set(), confirmed: false } })).toEqual(['HOLIDAY_DATA_MISSING']);
    expect(canPlaceCall({ ...pass(), holidays: holidaySourceFrom({ status: 'ok', days: [{ date: '2026-12-25', kind: 'holiday' }] }, null) }).ok).toBe(true);
    expect(holidaySourceFrom({ status: 'not_fetched', days: [] }, null)).toEqual({ kind: 'missing' });
  });
  it('시간대 무관 — 같은 순간을 UTC Date로 줘도 같은 결과', () => {
    const utc = new Date(Date.UTC(2026, 11, 1, 5, 0)); // = 서울 14:00
    expect(canPlaceCall({ ...pass(), now: utc })).toEqual({ ok: true });
    const lateUtc = new Date(Date.UTC(2026, 11, 1, 10, 0)); // = 서울 19:00
    expect(blocks({ ...pass(), now: lateUtc })).toEqual(['OUTSIDE_HOURS']);
  });
});

describe('A11a-1 countCalls(주 = 서울 월~일)', () => {
  it('일요일 23:59 → 월요일 00:00이면 새 주', () => {
    const calls = [kst('2026-12-01T10:00'), kst('2026-12-03T10:00'), kst('2026-12-06T23:59')];
    expect(countCalls(calls, kst('2026-12-06T23:59'))).toEqual({ today: 1, week: 3 });
    expect(countCalls(calls, kst('2026-12-07T00:00'))).toEqual({ today: 0, week: 0 });
  });
  it('UTC로 저장된 시각도 서울 날짜로 셈', () => {
    // 2026-12-06 15:30Z = 서울 12-07 00:30(월)
    expect(countCalls([new Date('2026-12-06T15:30:00Z')], kst('2026-12-07T10:00'))).toEqual({ today: 1, week: 1 });
  });
  it('미래 시각은 세지 않음', () => {
    expect(countCalls([kst('2026-12-08T10:00')], kst('2026-12-07T10:00'))).toEqual({ today: 0, week: 0 });
  });
});
