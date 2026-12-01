// A11a-1 A 통화 결과 형식: 칸마다 정상·오류, 칸끼리 규칙 5개, 모르는 칸 거부
import { describe, expect, it } from 'vitest';
import { emptyResult, parseCallResult, RESULT_ERRORS, type CallResultInput } from '../../../src/engine/calls/resultSchema';

const AT = '2026-12-02T14:05:00+09:00';
const ok: CallResultInput = {
  ...emptyResult({ area_band: '30', called_at: AT }),
  outcome: 'answered',
  listing_exists: 'yes',
  listing_count_band: '2-3',
  asking_min: 1_550_000_000,
  asking_max: 1_600_000_000,
  asking_readback_ok: true,
  floor_band: 'mid',
  move_in_from: '2027-03',
  tenant_status: 'tenant',
  visit_slots: '토요일 오후',
  memo: '집주인 협의 필요',
  duration_sec: 95,
};
const errs = (x: unknown) => {
  const r = parseCallResult(x);
  return r.ok ? [] : r.errors;
};
const msgs = (x: unknown) => errs(x).map((e) => e.message);

describe('A11a-1 결과 형식 — 칸마다', () => {
  it('정상 1건 · 무응답 기본값', () => {
    expect(parseCallResult(ok).ok).toBe(true);
    expect(parseCallResult(emptyResult({ area_band: 'O2', called_at: AT })).ok).toBe(true);
  });
  const bad: [keyof CallResultInput, unknown][] = [
    ['outcome', 'maybe'],
    ['listing_exists', 'y'],
    ['listing_count_band', '5'],
    ['asking_min', 1.5],
    ['asking_max', -1],
    ['asking_readback_ok', 'yes'],
    ['floor_band', 'top'],
    ['move_in_from', '2027-13'],
    ['move_in_from', '2027/03'],
    ['tenant_status', 'renter'],
    ['visit_slots', 'x'.repeat(201)],
    ['contact_share_ok', 'y'],
    ['memo', 'x'.repeat(501)],
    ['duration_sec', -3],
    ['duration_sec', 1.2],
    ['area_band', '50'],
    ['called_at', '2026-12-02T05:05:00Z'],
    ['called_at', '2026-12-02 14:05'],
    ['source', 'robot'],
  ];
  it.each(bad)('%s = %j → 오류', (k, v) => {
    expect(errs({ ...ok, [k]: v }).some((e) => e.path === k)).toBe(true);
  });
  it('입주 now·평형 코드 40p·오피스텔 O4·초 단위 시각 정상', () => {
    expect(parseCallResult({ ...ok, move_in_from: 'now', area_band: '40p' }).ok).toBe(true);
    expect(parseCallResult({ ...ok, area_band: 'O4', called_at: '2026-12-02T14:05:31.120+09:00' }).ok).toBe(true);
  });
  it('모르는 칸 거부(대표자명 등)', () => {
    expect(parseCallResult({ ...ok, rep_name: '홍길동' }).ok).toBe(false);
    expect(parseCallResult({ ...ok, phone: '0212345678' }).ok).toBe(false);
  });
});

describe('A11a-1 결과 형식 — 칸끼리 규칙', () => {
  it('① 응답 아님 → 매물·호가·층·입주·세입자 칸은 비어야 함', () => {
    for (const o of ['no_answer', 'busy', 'refused', 'wrong_number', 'opt_out', 'callback'] as const) {
      expect(msgs({ ...ok, outcome: o })).toContain(RESULT_ERRORS.notAnsweredFields);
      expect(parseCallResult(emptyResult({ outcome: o, area_band: '30', called_at: AT })).ok).toBe(true);
    }
    expect(errs({ ...emptyResult({ area_band: '30', called_at: AT }), tenant_status: 'none' }).map((e) => e.path)).toEqual(['tenant_status']);
  });
  it('② 아래쪽 ≤ 위쪽, 하나만 있으면 같은 값', () => {
    expect(msgs({ ...ok, asking_min: 1_700_000_000 })).toContain(RESULT_ERRORS.minMax);
    const one = parseCallResult({ ...ok, asking_max: null });
    expect(one.ok && [one.value.asking_min, one.value.asking_max]).toEqual([1_550_000_000, 1_550_000_000]);
    const two = parseCallResult({ ...ok, asking_min: null });
    expect(two.ok && [two.value.asking_min, two.value.asking_max]).toEqual([1_600_000_000, 1_600_000_000]);
  });
  it('③ 호가가 있으면 복창 확인이 필요해요', () => {
    expect(msgs({ ...ok, asking_readback_ok: false })).toContain(RESULT_ERRORS.readback);
    expect(parseCallResult({ ...ok, asking_min: null, asking_max: null, asking_readback_ok: false }).ok).toBe(true);
  });
  it('④ 매물 없음 → 호가·개수 비어야 함', () => {
    expect(msgs({ ...ok, listing_exists: 'no' })).toContain(RESULT_ERRORS.noListingAsking);
    expect(parseCallResult({ ...ok, listing_exists: 'no', listing_count_band: null, asking_min: null, asking_max: null }).ok).toBe(true);
  });
  it('⑤ 1억 미만·300억 초과는 입력 실수', () => {
    expect(msgs({ ...ok, asking_min: 155_000, asking_max: 155_000 })).toContain(RESULT_ERRORS.askingRange);
    expect(msgs({ ...ok, asking_max: 30_000_000_001 })).toContain(RESULT_ERRORS.askingRange);
    expect(parseCallResult({ ...ok, asking_min: 100_000_000, asking_max: 30_000_000_000 }).ok).toBe(true);
  });
});
