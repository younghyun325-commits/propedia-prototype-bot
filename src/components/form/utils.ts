/** 입력 컴포넌트 도우미(순수 함수·타입) */
import type { TraceRule } from '../../engine/types';
import type { Rule } from '../../data/types';
import type { ChipItem } from './ChipGroup';

/** 다음 선택값 계산(multi + exclusive). 순수 함수 — 테스트용으로 내보낸다. */
export function toggleMulti<V extends string>(
  options: readonly ChipItem<V>[],
  current: readonly V[],
  v: V,
): V[] {
  const opt = options.find((o) => o.value === v);
  if (current.includes(v)) return current.filter((x) => x !== v);
  if (opt?.exclusive) return [v];
  const exclusive = new Set(options.filter((o) => o.exclusive).map((o) => o.value));
  return [...current.filter((x) => !exclusive.has(x)), v];
}

export type ChipRule = Pick<TraceRule, 'rule_key' | 'source_title' | 'checked_on' | 'verified' | 'value_null'> & {
  source_url?: string | null;
};

export function toChipRule(r: Rule): ChipRule {
  return {
    rule_key: r.rule_key,
    source_title: r.source_title ?? '출처 원문 확인 필요',
    checked_on: r.checked_on,
    verified: r.verified,
    source_url: r.source_url,
    ...(r.value === null ? { value_null: true } : {}),
  };
}
