import { describe, expect, it } from 'vitest';
import { computeFunding, includedLoans } from './fundingModel';
import { EXAMPLE_SECTIONS } from '../store/example';
import { emptySections, type AnalysisSections } from '../store/analysis';
import { isComplete, missingFields, missingForScreen } from '../store/validation';
import { loadTestRules, ok } from '../engine/testRules';
import { isPending } from '../engine/types';

const rules = loadTestRules();
const ASOF = '2026-11-14';
const ctx = { rules, asOf: ASOF, rates: null, products: null };
const at45: AnalysisSections = { ...EXAMPLE_SECTIONS, assumptions: { mortgageRatePct: 4.5 } };

describe('computeFunding (목업 예시)', () => {
  it('금리 4.5%: 합계 27,600 · 부족 12,400 · 최대 시세 23,700 / 주담대만 20,000', () => {
    const m = computeFunding(at45, ctx);
    expect(m.equityMan).toBe(12000);
    expect(m.baseRate.source).toBe('override');
    const plan = ok(m.plan!);
    expect(plan.value.totalMan).toBe(27600);
    expect(plan.value.shortfallMan).toBe(12400);
    expect(plan.value.mortgageMan).toBe(15600);
    const max = ok(m.maxPrice!);
    expect(max.value.withSelectedLoans.value.priceMan).toBe(23700);
    expect(max.value.mortgageOnly?.value.priceMan).toBe(20000);
    expect(ok(m.tier2Plan!).value.totalMan).toBe(28000);
  });

  it('S03 미리보기: 1금융권 DSR 여유 1,316, S07 단독 신용 한도 5,800(상품 한도 없음)', () => {
    const m = computeFunding(at45, ctx);
    expect(ok(m.headroomTier1!).value.headroomMan).toBe(1316);
    const c = ok(m.creditAlone!);
    expect(c.value.limitMan).toBe(5800);
    expect(c.trace.warnings.map((w) => w.code)).toContain('product_max_unknown');
  });

  it('금리 미수집·미입력이면 규칙 가정 금리(assumption.mortgage.default)', () => {
    const m = computeFunding(EXAMPLE_SECTIONS, ctx);
    expect(m.baseRate.source).toBe('assumption');
    expect(m.baseRate.rate).toBe(0.045);
  });

  it('비규제지역은 LTV Pending이고 숫자가 없다', () => {
    const m = computeFunding(
      { ...at45, mortgage: { ...at45.mortgage, region: 'capital_nonregulated' } },
      ctx,
    );
    expect(m.ltv && isPending(m.ltv)).toBe(true);
    expect(m.plan && isPending(m.plan)).toBe(true);
  });

  it('대출 없음이면 계획을 계산하지 않고 자기자본만', () => {
    const m = computeFunding({ ...at45, funding: { ...at45.funding, loanChoice: 'none' } }, ctx);
    expect(m.include).toEqual({ mortgage: false, credit: false });
    expect(m.plan).toBeNull();
    expect(m.equityMan).toBe(12000);
  });

  it('대출 종류 미선택·모르겠어요는 둘 다', () => {
    const s = emptySections();
    s.funding = { loanChoice: 'use', loanTypes: ['unknown'] };
    expect(includedLoans(s)).toEqual({ mortgage: true, credit: true });
    s.funding = { loanChoice: 'use', loanTypes: ['credit'] };
    expect(includedLoans(s)).toEqual({ mortgage: false, credit: true });
  });

  it('소득이 없으면 계획을 만들지 않고 빠진 입력을 알려 준다', () => {
    const s = { ...at45, loanCommon: { ...at45.loanCommon, annualIncomeMan: null } };
    const m = computeFunding(s, ctx);
    expect(m.plan).toBeNull();
    expect(m.planMissing).toEqual(['세전 연 소득']);
  });
});

describe('isComplete · missingFields', () => {
  it('빈 상태: 단계마다 필수 항목', () => {
    const s = emptySections();
    // P12: 거래 방식은 고정, 매물 유형·활용 방식은 기본값(아파트·실거주)이 있다
    expect(missingFields('conditions', s)).toEqual(['평형 또는 방 수', '관심 지역']);
    expect(
      missingFields('conditions', { ...s, listing: { assetTypes: [], use: undefined } }),
    ).toEqual(['매물 유형', '활용 방식', '평형 또는 방 수', '관심 지역']);
    expect(missingFields('funding', s)).toEqual(['보유 현금·예금']);
    expect(missingFields('loanCommon', s)).toEqual(['세전 연 소득', '신용점수 구간']);
    expect(missingFields('mortgage', s)).toEqual(['주택 시세', '집이 있는 곳', '지금 가진 집']);
    expect(isComplete('credit', s)).toBe(true);
  });

  it('예시 값은 모두 채워져 있다', () => {
    for (const k of ['conditions', 'funding', 'loanCommon', 'credit', 'mortgage'] as const) {
      expect(isComplete(k, EXAMPLE_SECTIONS)).toBe(true);
    }
  });

  it('0은 값이 있는 것(빈 값과 구분)', () => {
    const s = emptySections();
    s.funding = { cashMan: 0 };
    expect(isComplete('funding', s)).toBe(true);
  });

  it('방 수 모드면 방 수가 필요하고 평형은 보지 않는다', () => {
    const s = {
      ...EXAMPLE_SECTIONS,
      conditions: { ...EXAMPLE_SECTIONS.conditions, sizeMode: 'rooms' as const },
    };
    expect(missingFields('conditions', s)).toEqual(['평형 또는 방 수']);
  });

  it('월 상환액 직접 입력을 켜면 금액이 필요하다', () => {
    const s = {
      ...EXAMPLE_SECTIONS,
      loanCommon: { ...EXAMPLE_SECTIONS.loanCommon, monthlyOverrideOn: true },
    };
    expect(missingForScreen('S03', s)).toEqual(['월 상환액 합계']);
  });
});
