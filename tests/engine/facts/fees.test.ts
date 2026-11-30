// A03b F-7 관리비 사실(순수 함수, 픽스처만)
import { describe, expect, it } from 'vitest';
import { buildFeeFacts, monthsBetween, type FeeFactsInput, type FeeMonth } from '../../../src/engine/facts/fees';

const ym = (i: number) => {
  // 2026-10부터 i개월 전
  const k = 2026 * 12 + 9 - i;
  return `${Math.floor(k / 12)}${String((k % 12) + 1).padStart(2, '0')}`;
};
const month = (i: number, labor = 1_000_000, cleaning = 500_000): FeeMonth => ({
  ym: ym(i),
  common: { labor, cleaning },
  individual: { heating: 300_000, water: 100_000 },
  ltrf: { accrual: 200_000, balance: 9_000_000, rate: 12.5 },
});
const base = (n: number, o: Partial<FeeFactsInput> = {}): FeeFactsInput => ({
  months: Array.from({ length: n }, (_, i) => month(i)),
  householdCount: 100,
  feeAreaM2: 1000,
  unitMode: 'complex_total',
  today: '2026-11-15',
  ...o,
});
const get = (fs: ReturnType<typeof buildFeeFacts>, id: string) => fs.find((x) => x.id === id)!;

describe('buildFeeFacts', () => {
  it('개월 수 0 → 모두 unknown(no_data 또는 입력 까닭)', () => {
    const fs = buildFeeFacts(base(0));
    expect(fs.every((x) => x.status === 'unknown' && x.value === null && x.reason === 'no_data')).toBe(true);
    expect(buildFeeFacts(base(0, { missingReason: 'not_fetched' })).every((x) => x.reason === 'not_fetched')).toBe(true);
    // 항목별 사실은 자료가 있을 때만
    expect(fs.some((x) => x.id.includes('.item.'))).toBe(false);
  });
  it('3개월 → latest만, avg12 unknown(too_few_months)', () => {
    const fs = buildFeeFacts(base(3));
    expect(get(fs, 'fee.common.latest')).toMatchObject({ value: 1_500_000, status: 'ok', as_of: '2026-10' });
    expect(get(fs, 'fee.common.avg12')).toMatchObject({ value: null, status: 'unknown', reason: 'too_few_months' });
    expect(get(fs, 'fee.per_m2')).toMatchObject({ value: null, reason: 'too_few_months' });
    expect(get(fs, 'fee.months').value).toBe(3);
  });
  it('6·11개월 → partial, 12개월 → ok(13개월이면 최근 12개월만)', () => {
    expect(get(buildFeeFacts(base(6)), 'fee.common.avg12')).toMatchObject({ status: 'partial', value: 1_500_000 });
    expect(get(buildFeeFacts(base(11)), 'fee.per_m2')).toMatchObject({ status: 'partial', value: 1500 });
    const f12 = buildFeeFacts(base(12));
    expect(get(f12, 'fee.common.avg12')).toMatchObject({ status: 'ok', value: 1_500_000 });
    expect(get(f12, 'fee.common.item.labor.avg12')).toMatchObject({ status: 'ok', value: 1_000_000 });
    expect(get(f12, 'fee.individual.avg12')).toMatchObject({ status: 'ok', value: 400_000 });
    expect(get(f12, 'fee.ltrf.rate')).toMatchObject({ value: 12.5, unit: '%' });
    expect(get(buildFeeFacts(base(13)), 'fee.months').value).toBe(12);
  });
  it('기준 월이 today보다 4개월 넘게 이전이면 stale', () => {
    expect(monthsBetween('202610', '2027-02-28')).toBe(4);
    expect(get(buildFeeFacts(base(12, { today: '2027-02-28' })), 'fee.per_m2').status).toBe('ok');
    const st = buildFeeFacts(base(12, { today: '2027-03-01' }));
    expect(get(st, 'fee.per_m2')).toMatchObject({ status: 'stale', value: 1500 });
    expect(get(st, 'fee.common.latest').status).toBe('stale');
  });
  it('면적 0·null, 세대수 null', () => {
    expect(get(buildFeeFacts(base(12, { feeAreaM2: 0 })), 'fee.per_m2')).toMatchObject({ value: null, reason: 'no_area' });
    expect(get(buildFeeFacts(base(12, { feeAreaM2: null })), 'fee.per_m2')).toMatchObject({ value: null, reason: 'no_area' });
    expect(get(buildFeeFacts(base(12, { householdCount: null })), 'fee.per_household')).toMatchObject({ value: null, reason: 'no_households' });
  });
  it('unitMode 네 가지', () => {
    const t = buildFeeFacts(base(12));
    expect(get(t, 'fee.per_m2').value).toBe(1500);
    expect(get(t, 'fee.per_household').value).toBe(15000);
    const pm = buildFeeFacts(base(12, { unitMode: 'per_m2' }));
    expect(get(pm, 'fee.per_m2').value).toBe(1_500_000);
    expect(get(pm, 'fee.per_household')).toMatchObject({ value: null, reason: 'unit_other' });
    const ph = buildFeeFacts(base(12, { unitMode: 'per_household' }));
    expect(get(ph, 'fee.per_household').value).toBe(1_500_000);
    const un = buildFeeFacts(base(12, { unitMode: 'unknown' }));
    expect(get(un, 'fee.per_m2')).toMatchObject({ value: null, reason: 'unit_unconfirmed' });
    expect(get(un, 'fee.common.avg12').value).toBe(1_500_000);
    expect(get(un, 'fee.common.avg12').unit).toContain('단위 확인 전');
  });
  it('음수 항목은 그 달 그 항목만 빼고 개월 수는 그대로', () => {
    const months = Array.from({ length: 12 }, (_, i) => (i === 0 ? month(0, -5) : month(i)));
    const fs = buildFeeFacts(base(12, { months }));
    expect(get(fs, 'fee.months').value).toBe(12);
    expect(get(fs, 'fee.common.latest').value).toBe(500_000);
    expect(get(fs, 'fee.common.item.labor.avg12')).toMatchObject({ value: 1_000_000, status: 'partial' });
  });
  it('이상치 표시: 중앙값 5배 초과·0 이하면 flags outlier(값은 그대로)', () => {
    expect(get(buildFeeFacts(base(12, { perM2Median: 200 })), 'fee.per_m2')).toMatchObject({ value: 1500, flags: ['outlier'] });
    expect(get(buildFeeFacts(base(12, { perM2Median: 1000 })), 'fee.per_m2').flags).toBeUndefined();
    const zero = Array.from({ length: 12 }, (_, i) => ({ ...month(i), common: { labor: 0 } }));
    expect(get(buildFeeFacts(base(12, { months: zero })), 'fee.per_m2')).toMatchObject({ value: 0, flags: ['outlier'] });
  });
  it('반올림: 원/㎡ 정수, 원/세대 100원 단위', () => {
    const odd = Array.from({ length: 12 }, (_, i) => ({ ...month(i), common: { labor: 1_234_567 } }));
    const fs = buildFeeFacts(base(12, { months: odd, feeAreaM2: 1000, householdCount: 7 }));
    expect(get(fs, 'fee.per_m2').value).toBe(1235);
    expect(get(fs, 'fee.per_household').value).toBe(176_400);
  });
  it('모든 사실에 source·as_of·status', () => {
    for (const n of [0, 3, 12]) for (const x of buildFeeFacts(base(n))) {
      expect(x.source).toBeTruthy();
      expect(x).toHaveProperty('as_of');
      expect(x.status).toBeTruthy();
    }
  });
});
