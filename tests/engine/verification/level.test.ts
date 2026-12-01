// A12a J 확인 수준 규칙 표(docs/pivot/VERIFICATION_LEVELS.md) — 표의 칸마다 + 경계(10%·10.1%·72시간 0분/1분·15%) + 무응답만 + 거부 섞임 + 한 곳이 두 번 답함
import { describe, expect, it } from 'vitest';
import { emptyResult } from '../../../src/engine/calls/resultSchema';
import { latestPerBroker, verifyItem, type VerifyCall } from '../../../src/engine/verification/level';
import type { PriceBasis } from '../../../src/engine/listup/types';

const E = 100_000_000;
const AT = '2026-12-02T14:00:00+09:00';
const NOW = new Date('2026-12-02T15:00:00+09:00');
/** 추정 범위 15억~17억(만 원 단위) */
const EST: PriceBasis = { kind: 'estimate', area: '30', p50: 160_000, low80: 150_000, high80: 170_000, asOf: '2026-10', grade: 'A' };

let n = 0;
function yes(asking: number | null, over: Partial<VerifyCall> = {}): VerifyCall {
  n += 1;
  return {
    ...(emptyResult({ area_band: '30', called_at: AT }) as VerifyCall),
    reg_no: `B${n}`,
    outcome: 'answered',
    listing_exists: 'yes',
    asking_min: asking,
    asking_max: asking,
    asking_readback_ok: asking !== null,
    tenant_status: 'unknown',
    ...over,
  } as VerifyCall;
}
const no = (over: Partial<VerifyCall> = {}) => yes(null, { listing_exists: 'no', asking_readback_ok: false, ...over });
const miss = (outcome: VerifyCall['outcome'], over: Partial<VerifyCall> = {}): VerifyCall => {
  n += 1;
  return { ...(emptyResult({ area_band: '30', called_at: AT, outcome }) as VerifyCall), reg_no: `B${n}`, ...over } as VerifyCall;
};
const v = (results: VerifyCall[], estimate: PriceBasis | null = EST, now = NOW) => verifyItem({ results, estimate, now });

describe('A12a 수준 L0~L3', () => {
  it('1. 있음 1곳 → L1 · single', () => {
    expect(v([yes(16 * E)])).toMatchObject({ level: 'L1', consistency: 'single', refund: false });
  });
  it('2. 같은 평형·10% 안 두 곳 → L2 · consistent', () => {
    expect(v([yes(16 * E), yes(16.5 * E)])).toMatchObject({ level: 'L2', consistency: 'consistent' });
  });
  it('3. L2 + 방문 시간 → L3', () => {
    expect(v([yes(16 * E), yes(16.5 * E, { visit_slots: '토요일 오후' })]).level).toBe('L3');
  });
  it('4. L1에서 방문 시간만 있으면 L1 유지 + 까닭', () => {
    const r = v([yes(16 * E, { visit_slots: '내일' })]);
    expect(r.level).toBe('L1');
    expect(r.notes).toContain('visit_without_l2');
    expect(r.next_actions).toContain('visit_memo');
  });
  it('5. 정확히 10% 차이 → L2(경계 포함)', () => {
    expect(v([yes(15 * E), yes(16.5 * E)])).toMatchObject({ level: 'L2', consistency: 'consistent' });
  });
  it('6. 10.1% 차이 → L1 · price_gap', () => {
    expect(v([yes(15 * E), yes(16.515 * E)])).toMatchObject({ level: 'L1', consistency: 'price_gap' });
  });
  it('7. 평형대가 다르면 같은 가격이어도 L2 아님', () => {
    expect(v([yes(16 * E), yes(16 * E, { area_band: '40p' })]).level).toBe('L1');
  });
  it('8. 있음인데 호가가 없는 두 곳 → L1(가격대를 모름) + 까닭', () => {
    const r = v([yes(null, { asking_readback_ok: false }), yes(null, { asking_readback_ok: false })]);
    expect(r.level).toBe('L1');
    expect(r.notes).toContain('yes_without_asking');
    expect(r.price_position).toBe('unknown');
  });
  it('9. 세 곳 중 두 곳만 10% 안 → L2 + price_gap(전체 폭은 10% 넘음)', () => {
    expect(v([yes(15 * E), yes(15.5 * E), yes(18 * E)])).toMatchObject({ level: 'L2', consistency: 'price_gap' });
  });
  it('10. 호가 범위는 가운데 값으로 비교(15~16억 vs 16억)', () => {
    expect(v([yes(null, { asking_min: 15 * E, asking_max: 16 * E, asking_readback_ok: true }), yes(16 * E)]).level).toBe('L2');
  });
});

describe('A12a 불일치·모두 없음·응답 0곳', () => {
  it('11. 있음·없음 섞임 → mixed_availability, 수준은 있음 기준', () => {
    expect(v([yes(16 * E), no()])).toMatchObject({ level: 'L1', consistency: 'mixed_availability' });
    expect(v([yes(16 * E), yes(16.2 * E), no()])).toMatchObject({ level: 'L2', consistency: 'mixed_availability' });
  });
  it('12. 모두 없음 → L0 · 2주 뒤 다시 확인 · 환원 아님', () => {
    const r = v([no(), no()]);
    expect(r).toMatchObject({ level: 'L0', consistency: 'consistent', refund: false });
    expect(r.next_actions).toEqual(['recheck_2w']);
  });
  it('13. 응답 0곳(무응답만) → L0 · refund', () => {
    const r = v([miss('no_answer'), miss('busy'), miss('no_answer'), miss('no_answer')]);
    expect(r).toMatchObject({ level: 'L0', consistency: 'none', refund: true, counts: { attempted: 4, answered: 0 } });
    expect(r.next_actions).toEqual(['refund']);
  });
  it('14. 거부 섞임: 거부·수신 거부는 응답이 아님 · 남은 있음 1곳 → L1', () => {
    expect(v([miss('refused'), miss('opt_out'), yes(16 * E)])).toMatchObject({ level: 'L1', counts: { attempted: 3, answered: 1, yes: 1 } });
  });
  it('15. 응답했지만 매물을 모름 → L0, 환원 아님', () => {
    expect(v([yes(null, { listing_exists: 'unknown', asking_readback_ok: false })])).toMatchObject({ level: 'L0', refund: false, consistency: 'single' });
  });
  it('16. 한 곳이 두 번 답함 → 최근 것만(있음 → 없음이면 없음)', () => {
    const first = yes(16 * E, { reg_no: 'X', called_at: '2026-12-02T10:00:00+09:00' });
    const later = no({ reg_no: 'X', called_at: '2026-12-02T11:00:00+09:00' });
    expect(latestPerBroker([later, first])).toEqual([later]);
    expect(v([first, later])).toMatchObject({ level: 'L0', counts: { attempted: 1, answered: 1, yes: 0, no: 1 } });
  });
  it('17. 같은 사무소 두 번 "있음"은 L2가 아님', () => {
    expect(v([yes(16 * E, { reg_no: 'Y', called_at: '2026-12-02T10:00:00+09:00' }), yes(16 * E, { reg_no: 'Y' })]).level).toBe('L1');
  });
});

describe('A12a 오래됨(72시간)', () => {
  const at = (h: number, m: number) => new Date(Date.parse(AT) + (h * 60 + m) * 60_000);
  it('18. 정확히 72시간 0분 → fresh', () => {
    expect(v([yes(16 * E)], EST, at(72, 0)).freshness).toBe('fresh');
  });
  it('19. 72시간 1분 → stale + 2주 뒤 다시 확인', () => {
    const r = v([yes(16 * E)], EST, at(72, 1));
    expect(r.freshness).toBe('stale');
    expect(r.next_actions).toContain('recheck_2w');
  });
  it('20. 오래됨은 가장 최근 응답 기준(무응답 통화는 세지 않음)', () => {
    const old = yes(16 * E, { called_at: '2026-11-25T14:00:00+09:00' });
    const recentMiss = miss('no_answer', { called_at: '2026-12-02T14:00:00+09:00' });
    expect(v([old, recentMiss]).freshness).toBe('stale');
  });
});

describe('A12a 가격 위치(추정 15억~17억)', () => {
  it('21. 범위 안 → in_range', () => {
    expect(v([yes(16 * E)]).price_position).toBe('in_range');
  });
  it('22. 상한보다 높음 → above', () => {
    expect(v([yes(17.1 * E)]).price_position).toBe('above');
  });
  it('23. 하한보다 정확히 15% 낮음 → in_range(15% "넘게"가 아님)', () => {
    expect(v([yes(12.75 * E)]).price_position).toBe('in_range');
  });
  it('24. 하한보다 15% 넘게 낮음 → below_15 · 조건 확인·다시 확인', () => {
    const r = v([yes(12.74 * E)]);
    expect(r.price_position).toBe('below_15');
    expect(r.next_actions).toEqual(expect.arrayContaining(['recheck_condition', 'recheck_2w', 'call_directly']));
  });
  it('25. 중앙값으로 판단(세 곳)', () => {
    expect(v([yes(12 * E), yes(12.2 * E), yes(16 * E)])).toMatchObject({ price_position: 'below_15', median_asking: 12.2 * E });
  });
  it('26. 가격 기준 unknown·없음 → unknown, 실거래 기준은 중앙값 하나', () => {
    expect(v([yes(16 * E)], { kind: 'unknown', area: '30', reason: 'too_few_trades' }).price_position).toBe('unknown');
    expect(v([yes(16 * E)], null).price_position).toBe('unknown');
    const t: PriceBasis = { kind: 'trades', area: '30', median: 160_000, count: 4, from: '2025-12', to: '2026-11' };
    expect(v([yes(16 * E)], t).price_position).toBe('in_range');
    expect(v([yes(16.1 * E)], t).price_position).toBe('above');
  });
});
