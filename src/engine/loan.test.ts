import { describe, expect, it } from 'vitest';
import {
  creditLimit,
  dsrHeadroom,
  existingAnnualDebtService,
  fundingPlan,
  mortgageLimit,
  type MortgageInput,
  ltvPreview,
} from './loan';
import { annualPayment, roundMonthly } from './finance';
import { EXAMPLE_AS_OF as ASOF, EXAMPLE_INPUT as EX } from './example';
import { loadTestRules, ok } from './testRules';
import { isPending } from './types';

const rules = loadTestRules();

const mortgageInput = (over: Partial<MortgageInput> = {}): MortgageInput => ({
  ...EX.mortgage,
  tier: 1,
  headroomMan: 1316,
  ...over,
});

describe('목업 재현 (기본 예시 값)', () => {
  it('기존 연 원리금: 신용 696, 기타 188, 합계 884', () => {
    const r = ok(existingAnnualDebtService(EX.existing, rules, ASOF));
    expect(r.value.parts?.credit.raw).toBeCloseTo(695.98, 2);
    expect(r.value.parts?.other.raw).toBeCloseTo(188.02, 2);
    expect(r.value.parts?.credit.man).toBe(696);
    expect(r.value.parts?.other.man).toBe(188);
    expect(r.value.parts?.mortgage.man).toBe(0);
    expect(r.value.totalMan).toBe(884);
    expect(r.trace.assumptions.map((a) => a.key)).toEqual([
      'assumption.existing.credit',
      'assumption.existing.other',
    ]);
    expect(r.trace.assumptions[0]?.value).toBe('5년·6% 원리금균등');
    expect(r.trace.formula).toContain('= 884만');
  });

  it('DSR 여유 1,316', () => {
    const ex = ok(existingAnnualDebtService(EX.existing, rules, ASOF));
    const r = ok(
      dsrHeadroom({ incomeMan: 5500, tier: 1, existingAnnualMan: ex.value.totalRaw }, rules, ASOF),
    );
    expect(r.value.headroomMan).toBe(1316);
    expect(r.trace.formula).toBe('5,500만 × 40% − 884만 = 1,316만');
    expect(r.trace.rules.map((x) => x.rule_key)).toEqual(['dsr.cap.tier1']);
    expect(r.trace.rules[0]?.verified).toBe(false);
  });

  it('주담대: LTV 16,000, 가격 구간 60,000, DSR 15,684.28 → binding dsr, 15,600', () => {
    const r = ok(mortgageLimit(mortgageInput(), rules, ASOF));
    expect(r.value.candidates.ltv).toBe(16000);
    expect(r.value.candidates.priceBand).toBe(60000);
    expect(r.value.candidates.dsr).toBeCloseTo(15684.28, 1);
    expect(r.value.binding).toBe('dsr');
    expect(r.value.limitMan).toBe(15600);
    expect(r.value.stressRate).toBeCloseTo(0.075, 10);
    expect(r.trace.warnings).toEqual([]);
  });

  it('주담대 월 상환액(4.5%, 30년, 15,600) 79', () => {
    const r = ok(mortgageLimit(mortgageInput(), rules, ASOF));
    expect(r.value.monthlyPaymentMan).toBe(79);
    expect(roundMonthly(annualPayment(15600, 0.045, 360) / 12)).toBe(79);
  });

  it('신용대출 단독 DSR 한도(5%, 5년) 5,800', () => {
    const r = ok(
      creditLimit(
        { productMaxMan: 6000, headroomAfterMortgageMan: 1316, existingCreditLimitMan: 3000 },
        rules,
        ASOF,
      ),
    );
    expect(r.value.dsrCand).toBeCloseTo(5811.32, 1);
    expect(r.value.limitMan).toBe(5800);
    expect(r.trace.warnings.map((w) => w.code)).toEqual(['income_multiple_unverified']);
    expect(r.trace.warnings[0]?.message).toBe('연소득 기준 신용대출 한도는 아직 반영하지 않았어요');
  });

  it('주담대 15,600 배정 후 신용 한도 0, fundingPlan 합계 27,600·부족액 12,400', () => {
    const r = ok(fundingPlan(EX, rules, ASOF));
    expect(r.value.mortgageMan).toBe(15600);
    expect(r.value.mortgage?.value.binding).toBe('dsr');
    expect(r.value.creditMan).toBe(0);
    expect(r.value.totalMan).toBe(27600);
    expect(r.value.shortfallMan).toBe(12400);
    expect(r.value.mortgageMonthlyMan).toBe(79);
    expect(r.trace.formula).toBe(
      '자기자본 1억 2,000만 + 주담대 1억 5,600만 + 신용대출 0원 = 2억 7,600만',
    );
  });

  it('2금융권(DSR 50%) 주담대: 주담대 16,000(binding ltv), 합계 28,000', () => {
    const r = ok(fundingPlan({ ...EX, tier: 2 }, rules, ASOF));
    expect(r.value.headroom.value.headroomMan).toBe(1866);
    expect(r.value.mortgageMan).toBe(16000);
    expect(r.value.mortgage?.value.binding).toBe('ltv');
    // 신용대출은 1금융권(DSR 40%) 기준: 884 + 1,342.5 > 2,200 → 0
    expect(r.value.creditMan).toBe(0);
    expect(r.value.totalMan).toBe(28000);
  });
});

describe('금융권 분리(mortgageTier·creditTier)', () => {
  it('주담대 2금융권 + 신용 1금융권이면 합계 28,000', () => {
    const r = ok(fundingPlan({ ...EX, tier: 2, creditTier: 1 }, rules, ASOF));
    expect(r.value.headroom.value.capRatio).toBe(0.5);
    expect(r.value.creditHeadroom?.value.capRatio).toBe(0.4);
    expect(r.value.totalMan).toBe(28000);
  });

  it('신용대출도 2금융권이면 신용 여유를 2금융권 DSR로 다시 계산한다', () => {
    const r = ok(fundingPlan({ ...EX, tier: 2, creditTier: 2 }, rules, ASOF));
    expect(r.value.creditHeadroom?.value.capRatio).toBe(0.5);
    expect(r.value.creditMan).toBeGreaterThan(0);
    expect(r.value.totalMan).toBeGreaterThan(28000);
  });
});

describe('비수도권 스트레스 DSR(dsr.stress.non_capital)', () => {
  it('비수도권 LTV가 확인되어도 스트레스 가산금리가 null이면 그 규칙으로 Pending', () => {
    const patched = rules.map((r) =>
      r.rule_key === 'ltv.non_capital' && r.unit === 'ratio' ? { ...r, value: { ratio: 0.5 } } : r,
    );
    const m = mortgageLimit(mortgageInput({ region: 'non_capital' }), patched, ASOF);
    expect(isPending(m) && m.rule_key).toBe('dsr.stress.non_capital');
    expect(isPending(m) && m.also).toBeUndefined();
    expect(isPending(m) && m.message).toContain('스트레스 DSR 가산금리(비수도권)');
  });

  it('비수도권이라도 수도권 가산금리 규칙으로 대신 계산하지 않는다', () => {
    const patched = rules.map((r) =>
      r.rule_key === 'ltv.non_capital' && r.unit === 'ratio' ? { ...r, value: { ratio: 0.5 } } : r,
    );
    const p = fundingPlan(
      { ...EX, mortgage: { ...EX.mortgage, region: 'non_capital' } },
      patched,
      ASOF,
    );
    expect(isPending(p)).toBe(true);
  });
});

describe('경계·예외', () => {
  it.each([
    [150000, 60000],
    [150001, 40000],
    [250000, 40000],
    [250001, 20000],
  ])('시세 %i의 가격 구간 후보는 %i', (price, cap) => {
    const r = ok(
      mortgageLimit(mortgageInput({ priceMan: price, headroomMan: 99999 }), rules, ASOF),
    );
    expect(r.value.candidates.priceBand).toBe(cap);
  });

  it('기존 원리금이 DSR 한도를 넘으면 여유 0, 주담대 0, dsr_exceeded', () => {
    const r = ok(
      fundingPlan(
        { ...EX, existing: { ...EX.existing, monthlyPaymentOverrideMan: 200 } },
        rules,
        ASOF,
      ),
    );
    expect(r.value.headroom.value.headroomMan).toBe(0);
    expect(r.value.mortgageMan).toBe(0);
    expect(r.trace.warnings.map((w) => w.code)).toContain('dsr_exceeded');
  });

  it('소득 0이면 여유 0, 오류 없이 0', () => {
    const r = ok(dsrHeadroom({ incomeMan: 0, tier: 1, existingAnnualMan: 0 }, rules, ASOF));
    expect(r.value.headroomMan).toBe(0);
    const plan = ok(fundingPlan({ ...EX, incomeMan: 0 }, rules, ASOF));
    expect(plan.value.mortgageMan).toBe(0);
    expect(plan.value.creditMan).toBe(0);
    expect(plan.value.totalMan).toBe(12000);
  });

  it('keep_one_or_more면 주담대 0과 blocked 경고', () => {
    const r = ok(mortgageLimit(mortgageInput({ homes: 'keep_one_or_more' }), rules, ASOF));
    expect(r.value.limitMan).toBe(0);
    expect(r.value.blocked).toBe(true);
    expect(r.trace.warnings).toEqual([
      {
        code: 'mortgage_blocked',
        message: '구입 목적 주택담보대출 제한',
        source: 'ltv.regulated.multi_home',
      },
    ]);
  });

  it('capital_nonregulated면 Pending(ltv.capital_nonregulated)', () => {
    const r = mortgageLimit(mortgageInput({ region: 'capital_nonregulated' }), rules, ASOF);
    expect(isPending(r)).toBe(true);
    if (isPending(r)) expect(r.rule_key).toBe('ltv.capital_nonregulated');
  });

  it('non_capital도 Pending(ltv.non_capital), fundingPlan도 Pending', () => {
    const r = mortgageLimit(mortgageInput({ region: 'non_capital' }), rules, ASOF);
    expect(isPending(r) && r.rule_key).toBe('ltv.non_capital');
    // 비수도권 스트레스 가산금리(dsr.stress.non_capital)도 확인 전이라 함께 알린다
    expect(isPending(r) && r.also).toEqual(['dsr.stress.non_capital']);
    const p = fundingPlan(
      { ...EX, mortgage: { ...EX.mortgage, region: 'non_capital' } },
      rules,
      ASOF,
    );
    expect(isPending(p) && p.rule_key).toBe('ltv.non_capital');
  });

  it.each(['mixed', 'periodic', 'fixed'] as const)(
    'rateType %s면 적용 비율이 확인 전이라 변동금리 기준(1.0)으로 계산하고 stress_factor_unverified',
    (rateType) => {
      const r = ok(mortgageLimit(mortgageInput({ rateType }), rules, ASOF));
      expect(r.value.limitMan).toBe(15600);
      expect(r.value.stressRate).toBeCloseTo(0.075, 10);
      expect(r.trace.warnings).toHaveLength(1);
      expect(r.trace.warnings[0]).toMatchObject({
        code: 'stress_factor_unverified',
        source: `dsr.stress.factor.${rateType}`,
      });
      expect(r.trace.warnings[0]?.message).toContain(
        '스트레스 금리 적용 비율을 아직 확인하지 못해',
      );
    },
  );

  it('rateType fixed(전 기간 고정): dsr.stress.factor.fixed 행을 쓰고 null이면 1.0으로 대체', () => {
    const r = ok(mortgageLimit(mortgageInput({ rateType: 'fixed' }), rules, ASOF));
    expect(r.trace.rules.map((x) => x.rule_key)).toContain('dsr.stress.factor.fixed');
    expect(r.trace.warnings[0]?.message).toContain('고정형(전 기간 고정)');
    // 변동금리와 같은 한도(보수적 대체)
    const v = ok(mortgageLimit(mortgageInput({ rateType: 'variable' }), rules, ASOF));
    expect(r.value.limitMan).toBe(v.value.limitMan);
  });

  it('상품 최대 한도가 null이면 상품 한도를 빼고 계산하고 product_max_unknown 경고', () => {
    const r = ok(
      creditLimit(
        { productMaxMan: null, headroomAfterMortgageMan: 1316, existingCreditLimitMan: 3000 },
        rules,
        ASOF,
      ),
    );
    // 남은 여유 1,316만·5년·5% → 약 5,812만 → 100만 원 내림 5,800
    expect(r.value.limitMan).toBe(5800);
    expect(r.value.productMaxMan).toBeNull();
    expect(r.trace.formula).not.toContain('상품 최대');
    expect(r.trace.warnings.map((w) => w.code)).toContain('product_max_unknown');
  });

  it('ltvPreview: 규제지역 무주택 4억 × 40% = 1억 6,000만, 비규제는 Pending, 1주택 이상은 제한', () => {
    const a = ok(
      ltvPreview({ priceMan: 40000, region: 'regulated', homes: 'none_or_disposal' }, rules, ASOF),
    );
    expect(a.value.ratio).toBe(0.4);
    expect(a.value.amountRaw).toBe(16000);
    expect(a.trace.rules.map((x) => x.rule_key)).toEqual(['ltv.regulated.no_home']);
    const b = ltvPreview(
      { priceMan: 40000, region: 'capital_nonregulated', homes: 'none_or_disposal' },
      rules,
      ASOF,
    );
    expect(isPending(b) && b.rule_key).toBe('ltv.capital_nonregulated');
    const c = ok(
      ltvPreview({ priceMan: 40000, region: 'regulated', homes: 'keep_one_or_more' }, rules, ASOF),
    );
    expect(c.value.blocked).toBe(true);
    expect(c.value.blockedMessage).toBe('구입 목적 주택담보대출 제한');
  });

  it('신용 한도 3,000 + 새 신용 8,000이면 credit.over_100m 경고', () => {
    const r = ok(
      creditLimit(
        { productMaxMan: 8000, headroomAfterMortgageMan: 2000, existingCreditLimitMan: 3000 },
        rules,
        ASOF,
      ),
    );
    expect(r.value.limitMan).toBe(8000);
    const w = r.trace.warnings.find((x) => x.code === 'credit_over_100m');
    expect(w?.message).toContain('대출 후 1년간 규제지역 주택 구입 제한');
    expect(w?.source).toBe('credit.over_100m');
  });

  it('신용 합계 1억 이하면 over_100m 경고가 없다', () => {
    const r = ok(
      creditLimit(
        { productMaxMan: 7000, headroomAfterMortgageMan: 2000, existingCreditLimitMan: 3000 },
        rules,
        ASOF,
      ),
    );
    expect(r.value.limitMan).toBe(7000);
    expect(r.trace.warnings.some((x) => x.code === 'credit_over_100m')).toBe(false);
  });

  it('월 상환액 직접 입력(월 80)이면 기존 연 원리금 960, assumptions 비어 있음', () => {
    const r = ok(
      existingAnnualDebtService({ ...EX.existing, monthlyPaymentOverrideMan: 80 }, rules, ASOF),
    );
    expect(r.value.totalMan).toBe(960);
    expect(r.value.source).toBe('override');
    expect(r.trace.assumptions).toEqual([]);
    expect(r.trace.rules).toEqual([]);
  });

  it('기존 주담대 잔액이 있으면 assumption.existing.mortgage를 쓴다', () => {
    const r = ok(
      existingAnnualDebtService(
        { mortgageBalanceMan: 10000, creditLimitTotalMan: 0, otherBalanceMan: 0 },
        rules,
        ASOF,
      ),
    );
    expect(r.value.totalRaw).toBeCloseTo(annualPayment(10000, 0.045, 360), 8);
    expect(r.trace.assumptions.map((a) => a.key)).toEqual(['assumption.existing.mortgage']);
  });

  it('asOf 2025-10-15(10·15 대책 전)이면 LTV 규칙이 없어 Pending', () => {
    const r = mortgageLimit(mortgageInput(), rules, '2025-10-15');
    expect(isPending(r)).toBe(true);
    if (isPending(r)) {
      expect(r.rule_key).toBe('ltv.regulated.no_home');
      expect(r.message).toContain('2025-10-15');
    }
  });

  it('주담대만 보면 신용대출은 계산하지 않는다', () => {
    const r = ok(fundingPlan({ ...EX, include: { mortgage: true, credit: false } }, rules, ASOF));
    expect(r.value.credit).toBeNull();
    expect(r.value.totalMan).toBe(27600);
    expect(r.trace.warnings.some((w) => w.code === 'income_multiple_unverified')).toBe(false);
  });

  it('신용만 보면 단독 DSR 한도 5,800이 그대로 붙는다', () => {
    const r = ok(fundingPlan({ ...EX, include: { mortgage: false, credit: true } }, rules, ASOF));
    expect(r.value.mortgage).toBeNull();
    expect(r.value.creditMan).toBe(5800);
    expect(r.value.totalMan).toBe(17800);
  });
});

describe('오피스텔(비주택) 담보', () => {
  it('property_type officetel → Pending(ltv.non_housing.regulated), 숫자를 만들지 않는다', () => {
    const r = mortgageLimit(mortgageInput({ propertyType: 'officetel' }), rules, ASOF);
    expect(isPending(r)).toBe(true);
    if (isPending(r)) expect(r.rule_key).toBe('ltv.non_housing.regulated');
    const p = ltvPreview(
      {
        priceMan: 40000,
        region: 'regulated',
        homes: 'none_or_disposal',
        propertyType: 'officetel',
      },
      rules,
      ASOF,
    );
    expect(isPending(p) && p.rule_key).toBe('ltv.non_housing.regulated');
  });

  it('비규제지역 오피스텔 → Pending(ltv.non_housing.other)', () => {
    const r = mortgageLimit(
      mortgageInput({ propertyType: 'officetel', region: 'capital_nonregulated' }),
      rules,
      ASOF,
    );
    expect(isPending(r) && r.rule_key).toBe('ltv.non_housing.other');
  });
});
