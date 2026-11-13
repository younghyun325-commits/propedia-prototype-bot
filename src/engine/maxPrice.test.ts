import { describe, expect, it } from 'vitest';
import { maxAffordablePrice, searchMaxPrice } from './maxPrice';
import { EXAMPLE_AS_OF as ASOF, EXAMPLE_INPUT as EX } from './example';
import { loadTestRules, ok } from './testRules';
import { isPending } from './types';

const rules = loadTestRules();
const { priceMan, ...mortgageNoPrice } = EX.mortgage;
const base = { ...EX, mortgage: mortgageNoPrice };
void priceMan;

describe('maxAffordablePrice: 선택한 대출 기준 + 주담대만 병기', () => {
  it('기본 예시(주담대+신용): withSelectedLoans 23,700, mortgageOnly 20,000', () => {
    const r = ok(maxAffordablePrice(base, rules, ASOF));
    const sel = r.value.withSelectedLoans.value;
    expect(sel.priceMan).toBe(23700);
    expect(sel.binding).toBe('ltv');
    // LTV 후보는 23,700 × 40% = 9,480. 한도는 100만 원 단위 내림 규칙으로 9,400
    expect(sel.plan.value.mortgage?.value.candidates.ltv).toBeCloseTo(9480, 6);
    expect(sel.mortgageMan).toBe(9400);
    expect(sel.creditMan).toBe(2300);
    expect(sel.totalMan).toBeGreaterThanOrEqual(sel.priceMan);
    expect(sel.withinDsr).toBe(true);

    const mo = r.value.mortgageOnly?.value;
    expect(mo?.priceMan).toBe(20000);
    expect(mo?.creditMan).toBe(0);
    // 주 trace는 선택한 대출 기준
    expect(r.trace.formula).toBe(r.value.withSelectedLoans.trace.formula);
  });

  it('신용만 선택: 주담대 0, 신용은 DSR 여유 전체로 계산(5,800) → 17,800', () => {
    const r = ok(
      maxAffordablePrice({ ...base, include: { mortgage: false, credit: true } }, rules, ASOF),
    );
    const sel = r.value.withSelectedLoans.value;
    expect(sel.mortgageMan).toBe(0);
    expect(sel.binding).toBeNull();
    expect(sel.plan.value.creditHeadroom?.value.headroomMan).toBe(1316);
    expect(sel.creditMan).toBe(5800);
    expect(sel.priceMan).toBe(17800);
    expect(r.value.mortgageOnly).toBeNull();
  });

  it('신용 미선택이면 withSelectedLoans와 mortgageOnly가 같다(신용 0)', () => {
    const r = ok(
      maxAffordablePrice({ ...base, include: { mortgage: true, credit: false } }, rules, ASOF),
    );
    expect(r.value.withSelectedLoans.value.priceMan).toBe(20000);
    expect(r.value.withSelectedLoans.value.creditMan).toBe(0);
    expect(r.value.mortgageOnly?.value.priceMan).toBe(20000);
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

describe('searchMaxPrice (한 가지 조합)', () => {
  it('목업: 자기자본 1억 2,000만 → 최대 시세 2억 (주담대만, binding ltv)', () => {
    const r = ok(
      searchMaxPrice({ ...base, include: { mortgage: true, credit: false } }, rules, ASOF),
    );
    expect(r.value.priceMan).toBe(20000);
    expect(r.value.binding).toBe('ltv');
    expect(r.value.mortgageMan).toBe(8000);
    expect(r.value.mortgageAnnualStressMan).toBe(671);
    expect(r.value.headroomMan).toBe(1316);
    expect(r.value.withinDsr).toBe(true);
  });

  it('부대비용 함수가 있으면 그만큼 낮아진다', () => {
    const r = ok(
      searchMaxPrice(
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
      searchMaxPrice(
        { ...base, equityMan: 12345, include: { mortgage: false, credit: false } },
        rules,
        ASOF,
      ),
    );
    expect(r.value.priceMan).toBe(12345);
    expect(r.value.binding).toBeNull();
  });
});
