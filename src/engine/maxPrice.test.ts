import { describe, expect, it } from 'vitest';
import { maxAffordablePrice } from './maxPrice';
import { EXAMPLE_AS_OF as ASOF, EXAMPLE_INPUT as EX } from './example';
import { loadTestRules, ok } from './testRules';
import { isPending } from './types';

const rules = loadTestRules();
const { priceMan, ...mortgageNoPrice } = EX.mortgage;
const base = { ...EX, mortgage: mortgageNoPrice };
void priceMan;

describe('maxAffordablePrice', () => {
  it('목업: 자기자본 1억 2,000만 → 최대 시세 2억 (주담대만, binding ltv)', () => {
    const r = ok(
      maxAffordablePrice({ ...base, include: { mortgage: true, credit: false } }, rules, ASOF),
    );
    expect(r.value.priceMan).toBe(20000);
    expect(r.value.binding).toBe('ltv');
    expect(r.value.mortgageMan).toBe(8000);
    expect(r.value.mortgageAnnualStressMan).toBe(671);
    expect(r.value.headroomMan).toBe(1316);
    expect(r.value.withinDsr).toBe(true);
  });

  it('신용대출까지 더하면 남은 DSR 여유만큼 최대 시세가 커진다', () => {
    const r = ok(maxAffordablePrice(base, rules, ASOF));
    expect(r.value.priceMan).toBe(23700);
    expect(r.value.binding).toBe('ltv');
    expect(r.value.mortgageMan).toBe(9400);
    expect(r.value.creditMan).toBe(2300);
    expect(r.value.totalMan).toBeGreaterThanOrEqual(r.value.priceMan);
    expect(r.value.withinDsr).toBe(true);
  });

  it('부대비용 함수가 있으면 그만큼 낮아진다', () => {
    const r = ok(
      maxAffordablePrice(
        { ...base, include: { mortgage: true, credit: false } },
        rules,
        ASOF,
        (v) => v * 0.05,
      ),
    );
    expect(r.value.priceMan).toBeLessThan(20000);
    expect(r.value.priceMan + r.value.costsMan).toBeLessThanOrEqual(r.value.totalMan);
  });

  it('대출이 없으면 자기자본이 최대 시세다(하한)', () => {
    const r = ok(
      maxAffordablePrice(
        { ...base, equityMan: 12345, include: { mortgage: false, credit: false } },
        rules,
        ASOF,
      ),
    );
    expect(r.value.priceMan).toBe(12345);
    expect(r.value.binding).toBeNull();
  });

  it('LTV 규칙이 확인 전인 지역이면 Pending', () => {
    const r = maxAffordablePrice(
      { ...base, mortgage: { ...base.mortgage, region: 'capital_nonregulated' } },
      rules,
      ASOF,
    );
    expect(isPending(r) && r.rule_key).toBe('ltv.capital_nonregulated');
  });
});
