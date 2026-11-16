import SourceChip from '../SourceChip';
import type { ChipRule } from './utils';

/** 규칙 출처 칩 + 확인 전이면 노란 "확인 전" 배지 */
export default function RuleChip({ rule }: { rule: ChipRule }) {
  return (
    <span className="inline-flex items-center gap-1" data-rule={rule.rule_key}>
      <SourceChip
        title={rule.source_title}
        url={rule.source_url ?? null}
        checkedOn={rule.checked_on}
      />
      {!rule.verified && (
        <span className="rounded bg-warn-bg px-1.5 py-0.5 text-[11px] font-medium text-warn-text">
          확인 전
        </span>
      )}
      {/* P20 A-2 값이 없는 규칙: 계산에 넣지 못했다는 사실을 같은 자리에 */}
      {rule.value_null && (
        <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink-sub" data-rule-mark="null">
          반영 안 됨
        </span>
      )}
    </span>
  );
}

/** 같은 출처를 한 번만 보여 주는 칩 묶음 */
export function RuleChips({ rules }: { rules: readonly ChipRule[] }) {
  const seen = new Set<string>();
  const list = rules.filter((r) => {
    const k = `${r.source_title}|${r.checked_on}|${r.verified}|${r.value_null ? 1 : 0}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  // P20 A-3: 묶음에 든 규칙 전부를 표식으로(같은 출처 칩 하나에 여러 규칙이 묶인다)
  const keys = rules.filter((r) => !r.rule_key.startsWith('assumption.')).map((r) => r.rule_key);
  return (
    <span className="flex flex-wrap gap-1.5" data-calc-rules={keys.length ? keys.join(' ') : undefined}>
      {list.map((r) => (
        <RuleChip key={r.rule_key} rule={r} />
      ))}
    </span>
  );
}
