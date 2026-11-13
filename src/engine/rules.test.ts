import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRulesYaml } from '../../scripts/build-rules';
import type { Rule } from '../data/types';
import {
  RuleNotReadyError,
  activeRules,
  getRule,
  isBlocked,
  priceBandCap,
  requireBands,
  requireRatio,
} from './rules';

function loadRealRules(): Rule[] {
  const text = fs.readFileSync(path.resolve(__dirname, '../../data-src/rules.yaml'), 'utf8');
  const r = parseRulesYaml(text);
  if (!r.ok) throw new Error(r.errors.join('\n'));
  return r.rules;
}

const rules = loadRealRules();

describe('priceBandCap', () => {
  const bands = requireBands(getRule(rules, 'cap.price_band', '2026-01-01')!);
  it.each([
    [150000, 60000],
    [150001, 40000],
    [250000, 40000],
    [250001, 20000],
  ])('시세 %i만 원 → 한도 %i만 원', (price, cap) => {
    expect(priceBandCap(bands, price)).toBe(cap);
  });
});

describe('activeRules 날짜 필터', () => {
  it('2025-10-15에는 ltv.* 규칙이 없다', () => {
    const keys = activeRules(rules, '2025-10-15').map((r) => r.rule_key);
    expect(keys.filter((k) => k.startsWith('ltv.'))).toHaveLength(0);
  });
  it('2025-10-16에는 ltv.* 규칙이 있다', () => {
    const keys = activeRules(rules, '2025-10-16').map((r) => r.rule_key);
    expect(keys.filter((k) => k.startsWith('ltv.')).length).toBeGreaterThan(0);
    expect(keys).toContain('ltv.regulated.no_home');
  });
  it('effective_to가 지나면 빠진다', () => {
    const base = getRule(rules, 'dsr.cap.tier1', '2026-01-01')!;
    const ended: Rule = { ...base, effective_to: '2026-06-30' };
    expect(activeRules([ended], '2026-06-30')).toHaveLength(1);
    expect(activeRules([ended], '2026-07-01')).toHaveLength(0);
  });
});

describe('version 우선', () => {
  const v1 = getRule(rules, 'ltv.regulated.no_home', '2026-01-01')!;
  const v2 = {
    ...v1,
    version: 2,
    effective_from: '2027-01-01',
    value: { ratio: 0.5 },
  } as Rule;
  const withV2 = [...rules, v2];

  it('2026-12-31에는 version 1(0.40)', () => {
    expect(requireRatio(getRule(withV2, 'ltv.regulated.no_home', '2026-12-31')!)).toBe(0.4);
    const active = activeRules(withV2, '2026-12-31').filter((r) => r.rule_key === v1.rule_key);
    expect(active).toHaveLength(1);
    expect(requireRatio(active[0]!)).toBe(0.4);
  });
  it('2027-01-01에는 version 2(0.50)', () => {
    expect(requireRatio(getRule(withV2, 'ltv.regulated.no_home', '2027-01-01')!)).toBe(0.5);
    const active = activeRules(withV2, '2027-01-01').filter((r) => r.rule_key === v1.rule_key);
    expect(active).toHaveLength(1);
    expect(requireRatio(active[0]!)).toBe(0.5);
  });
});

describe('requireRatio / isBlocked', () => {
  it('값이 null이면 RuleNotReadyError', () => {
    const r = getRule(rules, 'ltv.capital_nonregulated', '2026-01-01')!;
    expect(() => requireRatio(r)).toThrow(RuleNotReadyError);
    expect(() => requireRatio(r)).toThrow('아직 확인되지 않은 규칙: 수도권 비규제지역 LTV');
  });
  it('ratio 값을 돌려준다', () => {
    expect(requireRatio(getRule(rules, 'realization.apt.2026', '2026-11-14')!)).toBe(0.69);
  });
  it('blocked 규칙을 판별한다', () => {
    expect(isBlocked(getRule(rules, 'ltv.regulated.multi_home', '2026-01-01')!)).toBe(true);
    expect(isBlocked(getRule(rules, 'ltv.regulated.no_home', '2026-01-01')!)).toBe(false);
  });
  it('assumption.* 은 2026-11-14부터 유효', () => {
    expect(getRule(rules, 'assumption.mortgage.default', '2026-11-13')).toBeUndefined();
    expect(getRule(rules, 'assumption.mortgage.default', '2026-11-14')).toBeDefined();
  });
});
