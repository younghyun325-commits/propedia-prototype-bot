/**
 * P20 A 규칙 사용 기록(테스트·감사용). 엔진이 규칙 값을 실제로 꺼낼 때마다(TraceBuilder.record, trace 밖 직접 읽기 3곳)
 * noteRuleUse를 부른다. 평소에는 spy가 없어 아무것도 하지 않는다(출력값에 영향 없음).
 * tests/rule-badges.test.tsx가 화면마다 읽힌 규칙을 모아 "확인 전·반영 안 됨" 표시가 있는지 본다.
 */
import type { Rule } from '../data/types';

export interface RuleUse {
  rule_key: string;
  verified: boolean;
  /** 규칙 값이 null(확인 전, 계산에 못 씀) */
  valueNull: boolean;
}

let spy: ((u: RuleUse) => void) | null = null;

export function setRuleSpy(f: ((u: RuleUse) => void) | null): void {
  spy = f;
}

export function noteRuleUse(r: Pick<Rule, 'rule_key' | 'verified' | 'value'>): void {
  if (spy) spy({ rule_key: r.rule_key, verified: r.verified, valueNull: r.value === null });
}
