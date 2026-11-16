/**
 * P20 A-2 규칙 표시 도우미(배지 판단·규칙 목록 정리). components/RuleMark.tsx·TraceButton이 쓴다.
 */
export interface MarkRule {
  rule_key: string;
  verified: boolean;
  /** 값이 null인 규칙(계산에 넣지 못함) → "반영 안 됨" */
  value_null?: boolean;
}

export const UNVERIFIED_MARK_TEXT = '확인 전';
export const NULL_MARK_TEXT = '반영 안 됨';

/** 배지 두 가지: 값이 있는 미검증 규칙 → 확인 전, 값이 없는 규칙 → 반영 안 됨 */
export function markFlags(list: readonly MarkRule[]): { unverified: boolean; nullRule: boolean } {
  return {
    unverified: list.some((r) => !r.verified && !r.value_null),
    nullRule: list.some((r) => r.value_null === true),
  };
}

/** 가정(assumption.*) 규칙을 빼고 같은 규칙은 하나만 */
export function markKeys(rules: readonly MarkRule[] | null | undefined): MarkRule[] {
  const seen = new Set<string>();
  return (rules ?? []).filter((r) => {
    if (r.rule_key.startsWith('assumption.') || seen.has(r.rule_key)) return false;
    seen.add(r.rule_key);
    return true;
  });
}
