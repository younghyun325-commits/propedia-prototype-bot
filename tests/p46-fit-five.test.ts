/**
 * P46 D113~D115 5색 판정(순수): 대출 0으로 pass → 초록, 대출을 더해 pass → 파랑, 둘 다 fail → 빨강, 대출 더해 partial → 노랑,
 * 규제 block → 빨강, 실거주 아님·가격 기준 고정 → 파랑 없음, 규칙 null → 파랑 계산 없음 + 안내. 대출 추정 세 방법(engine/loanFit)의 trace.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Rule } from '../src/data/types';
import { classifyComplex, LOAN_NOT_READY_TEXT, type ClassifyInput, type FitLoanState } from '../src/engine/fit';
import { loanFitLimit, NO_INCOME_ASSUMPTION, type LoanFitInput } from '../src/engine/loanFit';
import { isPending } from '../src/engine/types';

const RULES = (JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'rules.json'), 'utf8')) as { rules: Rule[] }).rules;
const AS_OF = '2026-11-24';

const loan = (limitMan: number, cashMan = 100000): FitLoanState => ({
  info: { method: 'ltv_only', cashMan, loanMan: limitMan - cashMan, limitMan, overRule: false, ruleLoanMan: null, rules: [] },
  notReady: null,
});
const base = (over: Partial<ClassifyInput> = {}): ClassifyInput => ({
  complexId: 'c1',
  assetType: 'apartment',
  usage: 'live',
  bands: [{ band: '30', exists: true, estimate: { low: 140000, mid: 150000, high: 160000, grade: 'A' } }],
  priceBasis: 'maxPrice',
  priceLimitMan: 100000,
  budgetKnown: true,
  limitRules: [],
  prefs: [],
  regulation: null,
  estimateAsOf: '2026-10',
  loan: loan(200000),
  ...over,
});
const st = (x: ClassifyInput) => classifyComplex(x).value.status;

describe('P46 5색 판정 순서', () => {
  it('대출 0으로 pass → 초록(내 돈으로 맞아요)', () => {
    expect(st(base({ priceLimitMan: 170000 }))).toBe('green');
  });
  it('대출 0으로 fail, 대출을 더하면 pass → 파랑, 계산 줄 trace', () => {
    const r = classifyComplex(base());
    expect(r.value.status).toBe('blue');
    expect(r.value.items.find((i) => i.key === 'price')).toMatchObject({ verdict: 'pass', viaLoan: true });
    expect(r.value.loan?.limitMan).toBe(200000);
    expect(r.trace.assumptions.find((a) => a.key === 'loan_fit')?.value).toContain('내 돈');
  });
  it('대출 0으로 partial, 대출을 더하면 pass → 파랑', () => {
    expect(st(base({ priceLimitMan: 150000 }))).toBe('blue');
  });
  it('대출을 더해도 fail → 빨강, 대출을 더해 partial → 노랑', () => {
    expect(st(base({ loan: loan(120000) }))).toBe('red');
    expect(st(base({ loan: loan(150000) }))).toBe('yellow');
  });
  it('규제 block → 빨강(파랑보다 먼저)', () => {
    expect(st(base({ regulation: { severity: 'block', text: '토지거래허가', badge: null, regId: 'land-permit-seoul-apt' } }))).toBe('red');
  });
  it("다른 조건은 초록·파랑 같은 규칙: '꼭' 실패 → 빨강, C등급 → 노랑", () => {
    expect(st(base({ prefs: [{ id: 'x', label: 'x', level: 'must', verdict: 'fail', fact: 'x' }] }))).toBe('red');
    expect(st(base({ bands: [{ band: '30', exists: true, estimate: { low: 140000, mid: 150000, high: 160000, grade: 'C' } }] }))).toBe('yellow');
  });
  it('실거주가 아니거나(loan 없음) 가격 기준을 고정했으면 파랑 없음 — 지금 판정 그대로', () => {
    expect(st(base({ loan: null }))).toBe('red');
    const rental = classifyComplex(base({ usage: 'jeonse', priceBasis: 'fundsNeeded', loan: null, bands: [{ band: '30', exists: true, estimate: { low: 140000, mid: 150000, high: 160000, grade: 'A' }, funds: { low: 50000, high: 60000, depositMan: 90000, depositGe: false } }] }));
    expect(rental.value.status).toBe('green');
    expect(rental.value.loan).toBeUndefined();
  });
  it('대출 규칙이 확인 전(계산 못 함) → 파랑 없음 + 안내, 내 돈만으로 부족하면 노랑', () => {
    const r = classifyComplex(base({ loan: { info: null, notReady: LOAN_NOT_READY_TEXT } }));
    expect(r.value.status).toBe('yellow');
    expect(r.value.loanNote).toBe(LOAN_NOT_READY_TEXT);
    expect(r.value.items.find((i) => i.key === 'price')!.fact).toContain(LOAN_NOT_READY_TEXT);
  });
  it('여러 평형대: 초록 > 파랑 > 노랑 순으로 가장 나은 결과', () => {
    const r = classifyComplex(
      base({
        priceLimitMan: 150000,
        bands: [
          { band: '30', exists: true, estimate: { low: 140000, mid: 150000, high: 160000, grade: 'A' } },
          { band: '20', exists: true, estimate: { low: 90000, mid: 95000, high: 100000, grade: 'A' } },
        ],
      }),
    );
    expect(r.value.status).toBe('green');
    expect(r.value.perBand.map((b) => b.status)).toEqual(['blue', 'green']);
  });
});

describe('P46 D114 대출 추정 세 방법(지금 엔진·rules.json만)', () => {
  const input = (over: Partial<LoanFitInput> = {}): LoanFitInput => ({
    equityMan: 100000,
    incomeMan: null,
    existing: { mortgageBalanceMan: 0, creditLimitTotalMan: 0, otherBalanceMan: 0, monthlyPaymentOverrideMan: null },
    region: 'regulated',
    homes: 'none_or_disposal',
    rateType: 'variable',
    termMonths: 360,
    baseRate: 0.045,
    tier: 1,
    fixedLoanMan: null,
    ...over,
  });
  it('소득 없음: 집값 기준(LTV·가격 구간)만, DSR은 빼고 계산(가정 문장)', () => {
    const r = loanFitLimit(input(), RULES, AS_OF);
    expect(isPending(r)).toBe(false);
    if (isPending(r)) return;
    expect(r.value.method).toBe('ltv_only');
    expect(r.value.limitMan).toBeGreaterThan(100000);
    expect(r.value.loanMan).toBe(r.value.limitMan - 100000);
    expect(r.trace.assumptions.find((a) => a.key === 'loan_fit.income')?.value).toBe(NO_INCOME_ASSUMPTION);
    expect(r.trace.rules.map((x) => x.rule_key)).toContain('ltv.regulated.no_home');
    // DSR 스트레스 규칙을 읽지 않는다
    expect(r.trace.rules.map((x) => x.rule_key)).not.toContain('dsr.stress.capital_variable');
  });
  it('소득 있음: DSR까지(같은 자산이면 한도가 집값 기준보다 크지 않다)', () => {
    const a = loanFitLimit(input(), RULES, AS_OF);
    const b = loanFitLimit(input({ incomeMan: 5000 }), RULES, AS_OF);
    if (isPending(a) || isPending(b)) throw new Error('pending');
    expect(b.value.method).toBe('with_income');
    expect(b.value.limitMan).toBeLessThanOrEqual(a.value.limitMan);
    expect(b.trace.rules.map((x) => x.rule_key)).toContain('dsr.stress.capital_variable');
  });
  it('금액 고정: 그 값 그대로(출처 사용자), 규칙 한도보다 크면 경고 한 줄', () => {
    const r = loanFitLimit(input({ fixedLoanMan: 50000 }), RULES, AS_OF);
    if (isPending(r)) throw new Error('pending');
    expect(r.value).toMatchObject({ method: 'fixed', loanMan: 50000, limitMan: 150000, overRule: false });
    const big = loanFitLimit(input({ fixedLoanMan: 900000 }), RULES, AS_OF);
    if (isPending(big)) throw new Error('pending');
    expect(big.value.overRule).toBe(true);
    expect(big.trace.warnings.some((w) => w.code === 'loan_over_rule' && w.message.includes('규칙 한도(확인 전)'))).toBe(true);
  });
  it('규칙 값이 null이면 Pending(숫자를 만들지 않음)', () => {
    const rules = RULES.map((r) => (r.rule_key === 'ltv.regulated.no_home' ? ({ ...r, value: null } as unknown as Rule) : r));
    expect(isPending(loanFitLimit(input(), rules, AS_OF))).toBe(true);
  });
  it('다주택(대출 제한 규칙) → 대출 0 → 파랑이 생기지 않는다', () => {
    const r = loanFitLimit(input({ homes: 'keep_one_or_more' }), RULES, AS_OF);
    if (isPending(r)) throw new Error('pending');
    expect(r.value.loanMan).toBe(0);
  });
});
