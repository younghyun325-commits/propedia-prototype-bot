/**
 * 룰 조회 순수 함수. React·fetch·Date 객체에 의존하지 않는다.
 * 날짜는 모두 'YYYY-MM-DD' 문자열이며 문자열 비교로 순서를 정한다(시간대 문제 회피).
 */
import type { PriceBand, Rule, RuleOf } from '../data/types';

export class RuleNotReadyError extends Error {
  readonly ruleKey: string;
  constructor(rule: Pick<Rule, 'rule_key' | 'label'>) {
    super(`아직 확인되지 않은 규칙: ${rule.label}`);
    this.name = 'RuleNotReadyError';
    this.ruleKey = rule.rule_key;
  }
}

export function isEffective(rule: Rule, asOf: string): boolean {
  return rule.effective_from <= asOf && (rule.effective_to === null || rule.effective_to >= asOf);
}

/** asOf에 효력이 있는 행 중 rule_key마다 version이 가장 높은 것만 남긴다. 입력 순서를 유지한다. */
export function activeRules(rules: readonly Rule[], asOf: string): Rule[] {
  const best = new Map<string, Rule>();
  for (const r of rules) {
    if (!isEffective(r, asOf)) continue;
    const cur = best.get(r.rule_key);
    if (!cur || r.version > cur.version) best.set(r.rule_key, r);
  }
  return rules.filter((r) => best.get(r.rule_key) === r);
}

export function getRule(rules: readonly Rule[], ruleKey: string, asOf: string): Rule | undefined {
  let found: Rule | undefined;
  for (const r of rules) {
    if (r.rule_key !== ruleKey || !isEffective(r, asOf)) continue;
    if (!found || r.version > found.version) found = r;
  }
  return found;
}

/** ratio 규칙의 값. 값이 아직 없으면 RuleNotReadyError. */
export function requireRatio(rule: Rule): number {
  if (rule.unit !== 'ratio') {
    throw new TypeError(`ratio 규칙이 아닙니다: ${rule.rule_key} (unit: ${rule.unit})`);
  }
  if (rule.value === null) throw new RuleNotReadyError(rule);
  return rule.value.ratio;
}

/** pp(가산금리) 규칙의 값. 값이 아직 없으면 RuleNotReadyError. */
export function requirePp(rule: Rule): number {
  if (rule.unit !== 'pp') {
    throw new TypeError(`pp 규칙이 아닙니다: ${rule.rule_key} (unit: ${rule.unit})`);
  }
  if (rule.value === null) throw new RuleNotReadyError(rule);
  return rule.value.pp;
}

/** 가격 구간 규칙의 구간 목록. 값이 아직 없으면 RuleNotReadyError. */
export function requireBands(rule: Rule): PriceBand[] {
  if (rule.unit !== 'man_won') {
    throw new TypeError(`가격 구간 규칙이 아닙니다: ${rule.rule_key} (unit: ${rule.unit})`);
  }
  if (rule.value === null) throw new RuleNotReadyError(rule);
  return rule.value.bands;
}

/**
 * 가격(만 원)에 해당하는 구간의 최대 한도(만 원).
 * 경계는 "이하" 포함: max_price_man >= priceMan인 첫 구간. 마지막 구간(null)은 상한 없음.
 */
export function priceBandCap(bands: readonly PriceBand[], priceMan: number): number {
  for (const b of bands) {
    if (b.max_price_man === null || priceMan <= b.max_price_man) return b.cap_man;
  }
  throw new RangeError('가격 구간에 상한 없는 마지막 구간(max_price_man: null)이 없습니다');
}

export function isBlocked(rule: Rule): rule is RuleOf<'blocked'> & { value: { blocked: true } } {
  return rule.unit === 'blocked' && rule.value !== null && rule.value.blocked === true;
}
