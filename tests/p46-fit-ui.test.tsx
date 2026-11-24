/**
 * P46 C-2 5색 화면: 지도 핀 색 식·묶음 글·3D 단지 건물 색 식이 같은 상수(파랑 포함), 동 배지(파랑 0이면 뺌)·동별 탭 칸(초록·파랑·노랑),
 * "왜 이 색이에요?" 파랑 = 계산 줄 + 방법 + 확인 전 배지 + 고정 문구, 초록 = "내 돈 ○까지", 초록 이름 바뀜, 나열 순서 초록·파랑·노랑·빨강·회색.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import FitWhy from '../src/components/fit/FitWhy';
import { FIT_STATUSES, FIT_TEXT, LOAN_BANK_NOTE, type FitResult } from '../src/engine/fit';
import { fitStyle, fitCashLine } from '../src/lib/fitView';
import { catColorExpr, fitClusterText, fitColorExpr } from '../src/features/map/map/fitPins';
import { dongBadgeView, shownCats } from '../src/features/map/map/dongBadges';
import { man } from '../src/engine/trace';
import type { TraceRule } from '../src/engine/types';

afterEach(() => cleanup());

const RULE: TraceRule = { rule_key: 'ltv.regulated.no_home', version: 1, label: '규제지역 무주택 LTV', verified: false, source_title: 'x', checked_on: '2026-11-14' } as TraceRule;
const result = (over: Partial<FitResult>): FitResult => ({
  status: 'blue',
  band: '30',
  items: [{ key: 'price', verdict: 'pass', severity: 'none', fact: '내 돈 + 대출 추정 안에 추정 범위가 있어요', viaLoan: true, ruleIds: [RULE.rule_key] }],
  priceBasis: 'maxPrice',
  priceLimitMan: 100000,
  perBand: [],
  loan: { method: 'ltv_only', cashMan: 100000, loanMan: 60000, limitMan: 160000, overRule: false, ruleLoanMan: null, rules: [RULE] },
  loanNote: null,
  ...over,
});

describe('P46 이름·순서', () => {
  it('초록 = 내 돈으로 맞아요, 파랑 = 대출을 더하면 맞아요, 나열 순서', () => {
    expect(FIT_STATUSES).toEqual(['green', 'blue', 'yellow', 'red', 'gray']);
    expect(FIT_TEXT.green).toBe('내 돈으로 맞아요');
    expect(FIT_TEXT.blue).toBe('대출을 더하면 맞아요');
  });
});

describe('P46 지도 핀·묶음·3D 색 = 같은 상수', () => {
  it('색 식에 파랑 채움 색, 3D(feature-state)도 같은 표', () => {
    expect(fitColorExpr()).toContain(fitStyle('blue').fill);
    const d3 = catColorExpr(['feature-state', 'cat']);
    expect(d3[d3.indexOf('blue') + 1]).toBe(fitStyle('blue').fill);
    expect(fitClusterText({ green: 3, blue: 2, yellow: 5 })).toBe('초록 3 · 파랑 2 · 노랑 5');
    expect(fitClusterText({ blue: 0, red: 1 })).toBe('빨강 1');
  });
  it('동별: 칸은 초록·파랑·노랑, 배지는 파랑 0이면 뺀다', () => {
    expect(shownCats('fit')).toEqual(['green', 'blue', 'yellow']);
    const c = { green: 1, blue: 0, yellow: 2, red: 0, gray: 0, total: 3 };
    expect(dongBadgeView('1168010100', '역삼동', c, 'fit', true, null).parts.map((p) => p.cat)).toEqual(['green', 'yellow']);
    expect(dongBadgeView('1168010100', '역삼동', { ...c, blue: 4 }, 'fit', true, null).parts.map((p) => p.cat)).toEqual(['green', 'blue', 'yellow']);
  });
});

describe('P46 "왜 이 색이에요?"', () => {
  it('파랑: 계산 줄 "내 돈 ○ + 대출 추정 ○ = ○까지" + 방법 + 확인 전 배지 + 은행 심사 문구', () => {
    render(<FitWhy result={result({})} trace={null} />);
    const box = screen.getByTestId('fit-why-loan');
    expect(box.textContent).toContain(`내 돈 ${man(100000)} + 대출 추정 ${man(60000)} = ${man(160000)}까지 볼 수 있어요`);
    expect(screen.getByTestId('fit-why-loan-method').textContent).toContain('집값 기준');
    expect(screen.getByTestId('fit-why-bank-note').textContent).toBe(LOAN_BANK_NOTE);
    expect(screen.getByTestId('fit-why-loan-rules').textContent).toContain('확인 전');
    expect(screen.getByTestId('fit-why-badge').textContent).toContain('대출을 더하면 맞아요');
  });
  it('파랑 + 고정 금액이 규칙 한도보다 큼 → 한 줄', () => {
    render(<FitWhy result={result({ loan: { method: 'fixed', cashMan: 100000, loanMan: 90000, limitMan: 190000, overRule: true, ruleLoanMan: 40000, rules: [RULE] } })} trace={null} />);
    expect(screen.getByTestId('fit-why-loan-over').textContent).toContain('규칙 한도(확인 전)');
  });
  it('초록(파랑 계산을 한 경우): "내 돈 ○까지 볼 수 있어요"', () => {
    render(<FitWhy result={result({ status: 'green', items: [{ key: 'price', verdict: 'pass', severity: 'none', fact: 'x' }] })} trace={null} />);
    expect(screen.getByTestId('fit-why-cash').textContent).toBe(fitCashLine(man(100000)));
    expect(screen.queryByTestId('fit-why-loan')).toBeNull();
  });
  it('대출 규칙 확인 전(계산 못 함) → 안내 한 줄', () => {
    render(<FitWhy result={result({ status: 'yellow', loan: null, loanNote: '대출 규칙이 확인 전이라 대출을 더한 계산을 못 했어요' })} trace={null} />);
    expect(screen.getByTestId('fit-why-loan-note').textContent).toContain('대출 규칙이 확인 전');
  });
});
