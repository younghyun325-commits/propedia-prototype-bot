/**
 * P15 자금 구성 도우미 엔진 테스트
 *
 * 검산(손계산) — P2 기준 시나리오(가격 40,000만, 주담대 4.5%·30년, 연소득 5,500만, 기존 신용 한도 3,000만·기타 500만):
 *   기존 연 원리금 = 884만(P2 목업 숫자, assumption.existing.* 가정 · 엔진 883.999)
 *   주담대 한도 15,600만(S09 fundingPlan, DSR 적용)
 *   월 상환액(기본 4.5%, 원리금균등): r = 0.00375, (1.00375)^360 = 3.8467
 *     15,600 × 0.00375 ÷ (1 − 1/3.8467) = 58.5 ÷ 0.74004 = 79.05 → 만 원 반올림 79(S09 mortgageMonthlyMan 79와 같음)
 *   DSR(스트레스 금리 4.5% + 3.0%p = 7.5%): r = 0.00625, (1.00625)^360 = 9.4084
 *     월 15,600 × 0.00625 ÷ (1 − 1/9.4084) = 97.5 ÷ 0.89371 = 109.10 → 연 1,309.2(엔진 1,308.93, S09 annualStressRaw와 같음)
 *     DSR = (884.0 + 1,308.9) ÷ 5,500 = 39.87% ≤ 40%(1금융권 한도)
 *   대출 0 행(실거주·비용 0): W = 자기자본 × (1+i)^N, P* = W, g = (자기자본 ÷ 가격)^(1/N)(1+i) − 1 = i
 *     자기자본 = 가격(대출 0) → g = 세후 예금 금리 = 3.00% × (1 − 0.154) = 2.538%
 */
import { describe, expect, it } from 'vitest';
import { amortizationSchedule, annualPayment, repaymentSchedule, roundMonthly } from './finance';
import { fundingPlan } from './loan';
import { EXAMPLE_AS_OF, EXAMPLE_INPUT } from './example';
import {
  fundingMix,
  loanSteps,
  splitLoan,
  type FundingMixInput,
  type FundingMixValue,
  type MixOpportunity,
} from './fundingMix';
import { loadTestRules, ok } from './testRules';
import { isPending } from './types';
import type { Rule } from '../data/types';
import { forbiddenInFundingMix } from '../lib/wording';

const rules = loadTestRules();
const asOf = EXAMPLE_AS_OF;
const plan = ok(fundingPlan(EXAMPLE_INPUT, rules, asOf)).value;

const live: MixOpportunity = {
  depositRatePre: 0.03,
  depositRateLabel: '테스트',
  use: 'live',
  depositReceivedMan: 0,
  rentMonthlyMan: null,
  holdingTaxAnnualMan: null,
  otherCostAnnualMan: null,
  defaultsUsed: [],
};

const base: FundingMixInput = {
  price: 40_000,
  priceBasis: 's06',
  assets: 12_000,
  income: 5_500,
  existingAnnualDebtPayment: plan.existing.value.totalRaw,
  products: {
    mortgage: {
      label: '주택담보대출',
      rate: 0.045,
      termMonths: 360,
      repay: 'annuity',
      tier: 1,
      stressRate: plan.mortgage!.value.stressRate,
    },
  },
  limits: { mortgageMax: plan.mortgageMan, creditMax: 0 },
  holdingYears: 5,
  opportunity: live,
};

const mix = (patch: Partial<FundingMixInput> = {}, r: readonly Rule[] = rules): FundingMixValue =>
  ok(fundingMix({ ...base, ...patch }, r, asOf)).value;

const creditTerms = {
  label: '신용대출',
  rate: 0.05,
  termMonths: 60,
  repay: 'annuity' as const,
  tier: 1 as const,
};

describe('행 만들기', () => {
  it('1,000만 간격, 마지막 행은 최대값(간격에 안 맞아도)', () => {
    const v = mix();
    expect(v.rows.map((r) => r.loanTotal)).toEqual([
      0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000,
      15000, 15600,
    ]);
    expect(v.step).toBe(1000);
    expect(v.rows.at(-1)!.isMaxLoan).toBe(true);
    expect(v.rows[0]!.isZeroLoan).toBe(true);
  });

  it('30행을 넘으면 간격 = (최대 ÷ 29)를 1,000만 단위로 올림, 바꾼 간격을 남긴다', () => {
    const s = loanSteps(45_000, 1000);
    expect(s.step).toBe(2000); // 45,000 ÷ 29 = 1,551.7 → 2,000
    expect(s.amounts.at(-1)).toBe(45_000);
    expect(s.amounts.length).toBeLessThanOrEqual(30);
    const v = mix({
      price: 100_000,
      income: 30_000,
      limits: { mortgageMax: 45_000, creditMax: 0 },
    });
    expect(v.step).toBe(2000);
    expect(v.requestedStep).toBe(1000);
    expect(v.rows.at(-1)!.loanTotal).toBe(45_000);
  });

  it('정확히 30행이면 간격을 그대로 둔다', () => {
    expect(loanSteps(29_000, 1000).step).toBe(1000);
    expect(loanSteps(29_000, 1000).amounts).toHaveLength(30);
    expect(loanSteps(29_100, 1000).step).toBe(2000);
  });

  it('담보대출을 먼저 한도까지 채우고 남는 액수를 신용대출로', () => {
    expect(splitLoan(17_000, 15_600)).toEqual({ mortgage: 15_600, credit: 1_400 });
    const v = mix({
      products: { ...base.products, credit: creditTerms },
      limits: { mortgageMax: 15_600, creditMax: 2_000 },
      income: 8_000,
    });
    const r = v.rows.find((x) => x.loanTotal === 17_000)!;
    expect(r).toMatchObject({ mortgage: 15_600, credit: 1_400 });
    expect(v.rows.at(-1)).toMatchObject({ loanTotal: 17_600, mortgage: 15_600, credit: 2_000 });
    expect(v.rows.find((x) => x.loanTotal === 15_000)).toMatchObject({ credit: 0 });
  });

  it('신용대출만 고르면 신용대출만 쓴다', () => {
    const v = mix({
      products: { credit: creditTerms },
      limits: { mortgageMax: 15_600, creditMax: 5_800 },
    });
    expect(v.maxLoan).toBe(5_800);
    expect(v.rows.every((r) => r.mortgage === 0)).toBe(true);
    expect(v.rows.at(-1)!.credit).toBe(5_800);
  });

  it('자기자본이 음수가 되는 행은 만들지 않는다(최대 = 검토 가격까지)', () => {
    const v = mix({ price: 10_000, limits: { mortgageMax: 15_600, creditMax: 0 } });
    expect(v.maxLoan).toBe(10_000);
    expect(v.rows.every((r) => r.equity >= 0)).toBe(true);
  });
});

describe('자기자본·남는 현금·부족액', () => {
  it('자기자본 = 가격 − 대출(취득 부대비용 0), 남는 현금 = 보유 자산 − 자기자본', () => {
    const v = mix();
    const r = v.rows.find((x) => x.loanTotal === 15_600)!;
    expect(r.equity).toBe(24_400);
    expect(r.shortfall).toBe(12_400); // S09 부족액과 같다
    expect(r.cashLeft).toBe(0);
    expect(plan.shortfallMan).toBe(12_400);
    const rich = mix({ assets: 30_000 });
    const r2 = rich.rows.find((x) => x.loanTotal === 15_600)!;
    expect(r2.cashLeft).toBe(5_600);
    expect(r2.shortfall).toBe(0);
  });

  it('보유 자산을 모두 쓰는 지점: 정확히 맞는 행', () => {
    const v = mix({ assets: 30_000 }); // 40,000 − 30,000 = 10,000(간격에 있음)
    expect(v.allAssetsPoint).toEqual({ loanTotal: 10_000, inserted: false });
    const r = v.rows.find((x) => x.isAllAssets)!;
    expect(r.loanTotal).toBe(10_000);
    expect(r.cashLeft).toBe(0);
    expect(r.shortfall).toBe(0);
    expect(v.rows.filter((x) => x.isAllAssets)).toHaveLength(1);
  });

  it('보유 자산을 모두 쓰는 지점: 두 행 사이면 한 줄을 따로 넣는다(100만 원 단위 올림)', () => {
    const v = mix({ assets: 30_550 }); // 40,000 − 30,550 = 9,450 → 9,500
    expect(v.allAssetsPoint).toEqual({ loanTotal: 9_500, inserted: true });
    const i = v.rows.findIndex((x) => x.isAllAssets);
    expect(v.rows[i - 1]!.loanTotal).toBe(9_000);
    expect(v.rows[i + 1]!.loanTotal).toBe(10_000);
    expect(v.rows[i]!.cashLeft).toBe(50);
    expect(v.rows[i - 1]!.shortfall).toBe(450);
  });

  it('보유 자산이 가격 이상이거나 최대 대출로도 모자라면 지점이 없다', () => {
    expect(mix({ assets: 50_000 }).allAssetsPoint).toBeNull();
    expect(mix().allAssetsPoint).toBeNull();
  });
});

describe('상환액·DSR(기존 엔진과 같음)', () => {
  it('P2 15,600 행: 월 상환액 = S09 79만, DSR = (기존 + 스트레스 연 원리금) ÷ 소득', () => {
    const r = mix().rows.find((x) => x.loanTotal === 15_600)!;
    expect(roundMonthly(r.monthlyPayment)).toBe(plan.mortgageMonthlyMan);
    expect(roundMonthly(r.monthlyPayment)).toBe(79);
    const s09Dsr =
      (plan.existing.value.totalRaw + plan.mortgage!.value.annualStressRaw) /
      EXAMPLE_INPUT.incomeMan;
    expect(r.dsrRatio).toBeCloseTo(s09Dsr, 12);
    expect(r.dsrRatio!).toBeCloseTo(0.3987, 4);
    expect(r.dsrCap).toBe(0.4);
    expect(r.paymentToIncome!).toBeCloseTo((r.monthlyPayment * 12) / 5_500, 12);
    expect(r.annualPayment).toBeCloseTo(annualPayment(15_600, 0.045, 360), 9);
  });

  it('신용대출 DSR은 assumption.credit.dsr_calc(loan 엔진과 같음), 신용 금융권 한도', () => {
    const v = mix({
      products: { ...base.products, credit: { ...creditTerms, tier: 2 } },
      limits: { mortgageMax: 15_600, creditMax: 2_000 },
      income: 8_000,
    });
    const r = v.rows.at(-1)!;
    const expected =
      (plan.existing.value.totalRaw +
        annualPayment(15_600, 0.075, 360) +
        annualPayment(2_000, 0.05, 60)) /
      8_000;
    expect(r.dsrRatio).toBeCloseTo(expected, 12);
    expect(r.dsrCap).toBe(0.5);
    expect(v.rows[0]!.dsrCap).toBe(0.4);
  });

  it('원리금균등·원금균등·만기일시 첫 달 상환액이 스케줄과 같다', () => {
    const P = 15_600;
    const ann = mix().rows.at(-1)!;
    expect(ann.monthlyPayment).toBeCloseTo(amortizationSchedule(P, 0.045, 360, 1)[0]!.payment, 9);
    expect(ann.monthlyPaymentAvg).toBeNull();
    const ep = mix({
      products: { mortgage: { ...base.products.mortgage!, repay: 'equal_principal' } },
    }).rows.at(-1)!;
    expect(ep.monthlyPayment).toBeCloseTo(P / 360 + P * 0.00375, 9);
    const sched = repaymentSchedule('equal_principal', P, 0.045, 360, 60);
    expect(ep.monthlyPaymentAvg).toBeCloseTo(sched.reduce((a, m) => a + m.payment, 0) / 60, 9);
    expect(ep.monthlyPaymentAvg!).toBeLessThan(ep.monthlyPayment);
    const bl = mix({
      products: { mortgage: { ...base.products.mortgage!, repay: 'bullet' } },
    }).rows.at(-1)!;
    expect(bl.monthlyPayment).toBeCloseTo(P * 0.00375, 9);
    expect(bl.balanceAtEnd).toBeCloseTo(P, 9);
    // DSR은 상환 방식과 상관없이 loan 엔진 방식(S09와 같음)
    expect(ep.dsrRatio).toBeCloseTo(ann.dsrRatio!, 12);
    expect(bl.dsrRatio).toBeCloseTo(ann.dsrRatio!, 12);
  });

  it('보유기간 이자·기간 말 잔액이 스케줄 합과 같다', () => {
    const r = mix().rows.at(-1)!;
    const s = amortizationSchedule(15_600, 0.045, 360, 60);
    expect(r.interestOverHolding).toBeCloseTo(
      s.reduce((a, m) => a + m.interest, 0),
      9,
    );
    expect(r.balanceAtEnd).toBeCloseTo(s[59]!.balance, 9);
  });

  it('대출이 늘면 월 상환액이 늘어난다(단조)', () => {
    const v = mix({
      products: { ...base.products, credit: creditTerms },
      limits: { mortgageMax: 15_600, creditMax: 3_000 },
      income: 9_000,
    });
    for (let i = 1; i < v.rows.length; i++)
      expect(v.rows[i]!.monthlyPayment).toBeGreaterThan(v.rows[i - 1]!.monthlyPayment);
  });
});

describe('필요 연 상승률', () => {
  it('대출 0 행 = 세후 예금 금리(실거주·비용 0)', () => {
    const r = mix().rows[0]!;
    expect(r.requiredGrowth!).toBeCloseTo(0.03 * (1 - 0.154), 10);
  });

  it('전세인데 보증금이 없으면 null과 사유, 설정이 없으면 null', () => {
    const v = mix({ opportunity: { ...live, use: 'jeonse', depositReceivedMan: null } });
    expect(v.rows[0]!.requiredGrowth).toBeNull();
    expect(v.rows[0]!.growthNull?.code).toBe('deposit_missing');
    expect(mix({ opportunity: null }).rows[0]!.growthNull?.code).toBe('no_opportunity');
  });
});

describe('표지·조건', () => {
  it('지금 고른 대출 행', () => {
    const v = mix({ current: { mortgage: 8_000, credit: 0 } });
    expect(v.rows.filter((r) => r.isCurrent).map((r) => r.loanTotal)).toEqual([8_000]);
    expect(mix().rows.some((r) => r.isCurrent)).toBe(false);
  });

  it('조건 입력 없음 → meets null', () => {
    const v = mix();
    expect(v.rows.every((r) => r.meets === null && r.meetsAll === null)).toBe(true);
  });

  it('월 상환 조건만', () => {
    const v = mix({ conditions: { maxMonthlyPayment: 50 } });
    expect(v.rows.find((r) => r.loanTotal === 9_000)!.meets).toEqual({
      payment: true,
      buffer: null,
    });
    expect(v.rows.find((r) => r.loanTotal === 10_000)!.meetsAll).toBe(false); // 50.67
    expect(v.buffer).toBeNull();
  });

  it('둘 다: 월 상환 ≤ 상한이고 남는 현금 ≥ 비상금', () => {
    const v = mix({
      assets: 40_000,
      conditions: { maxMonthlyPayment: 50, livingCostMonthly: 300, bufferMonths: 6 },
    });
    expect(v.buffer).toBe(1_800);
    const ok2 = v.rows.filter((r) => r.meetsAll).map((r) => r.loanTotal);
    expect(ok2).toEqual([2_000, 3_000, 4_000, 5_000, 6_000, 7_000, 8_000, 9_000]);
    expect(v.rows.find((r) => r.loanTotal === 1_000)!.meets).toEqual({
      payment: true,
      buffer: false,
    });
  });
});

describe('경고·반영 안 됨', () => {
  it('취득 부대비용 규칙이 null이면 0 + excluded + acq_cost_unverified', () => {
    const r = ok(fundingMix(base, rules, asOf));
    expect(r.value.acqCostRate).toBe(0);
    expect(r.value.excluded.map((e) => e.key)).toEqual(
      expect.arrayContaining(['tax.acquisition.rate', 'cost.purchase_brokerage.rate']),
    );
    expect(r.trace.warnings.map((w) => w.code)).toContain('acq_cost_unverified');
  });

  it('취득세 규칙 값이 있으면 자기자본에 더한다', () => {
    const withAcq = rules.map((x) =>
      x.rule_key === 'tax.acquisition.rate' ? ({ ...x, value: { ratio: 0.01 } } as Rule) : x,
    );
    const v = mix({}, withAcq);
    expect(v.rows[0]!.equity).toBeCloseTo(40_400, 9);
  });

  it('stress_factor_unverified(한도 계산 trace에서), opportunity_defaults_used, credit_bullet_balloon', () => {
    const fixedPlan = fundingPlan(
      { ...EXAMPLE_INPUT, mortgage: { ...EXAMPLE_INPUT.mortgage, rateType: 'fixed' } },
      rules,
      asOf,
    );
    if (isPending(fixedPlan)) throw new Error('pending');
    const r = ok(
      fundingMix(
        {
          ...base,
          inherit: [fixedPlan.trace],
          products: {
            ...base.products,
            credit: { ...creditTerms, repay: 'bullet', termMonths: 12 },
          },
          limits: { mortgageMax: 15_000, creditMax: 500 },
          opportunity: { ...live, defaultsUsed: ['예금 금리'] },
        },
        rules,
        asOf,
      ),
    );
    const codes = r.trace.warnings.map((w) => w.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        'stress_factor_unverified',
        'acq_cost_unverified',
        'opportunity_defaults_used',
        'credit_bullet_balloon',
      ]),
    );
  });

  it('결과 문구에 판단 표시가 없다', () => {
    const r = ok(
      fundingMix({ ...base, opportunity: { ...live, defaultsUsed: ['예금 금리'] } }, rules, asOf),
    );
    const text = JSON.stringify([r.trace, r.value.excluded]);
    expect(forbiddenInFundingMix(text)).toEqual([]);
  });
});

describe('DSR 한도를 넘는 행', () => {
  it('한도 계산과 맞지 않게 큰 한도를 넣으면 넘는 행을 빼고 경고한다', () => {
    const r = ok(
      fundingMix({ ...base, limits: { mortgageMax: 45_000, creditMax: 0 } }, rules, asOf),
    );
    expect(r.trace.warnings.map((w) => w.code)).toContain('dsr_cap_exceeded');
    expect(r.value.rows.every((x) => x.dsrRatio! <= x.dsrCap + 1e-9)).toBe(true);
  });
});
