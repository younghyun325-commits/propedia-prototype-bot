/**
 * P20 A-2 규칙 기반 숫자 옆 표시. 쓰인 규칙 중 원문 대조 전(verified false)이 있으면 RuleChip과 같은 노란 "확인 전" 배지를 보인다.
 * data-calc-rules(공백 구분 규칙 id)는 tests/rule-badges.test.tsx가 "이 숫자에 쓰인 규칙"을 읽는 표식이다(화면에 보이지 않음).
 * P23 D5부터 가정(assumption.*) 규칙도 표시 대상이다(검증 기록이 없어 확인 전). 모두 검증됐으면 배지는 그리지 않는다(표식만 남김).
 */
import { NULL_MARK_TEXT, UNVERIFIED_MARK_TEXT, markFlags, markKeys, type MarkRule } from '../lib/ruleMark';

export function MarkBadges({ list, small = false }: { list: readonly MarkRule[]; small?: boolean }) {
  const f = markFlags(list);
  const cls = small ? 'ml-1 rounded px-1 text-[10px] font-medium' : 'ml-1 rounded px-1.5 py-0.5 text-[11px] font-medium';
  return (
    <>
      {f.unverified && (
        <span className={`${cls} bg-warn-bg text-warn-text`} data-rule-mark="unverified">
          {UNVERIFIED_MARK_TEXT}
        </span>
      )}
      {f.nullRule && (
        <span className={`${cls} bg-surface text-ink-sub`} data-rule-mark="null">
          {NULL_MARK_TEXT}
        </span>
      )}
    </>
  );
}

export default function RuleMark({
  rules,
  testId,
}: {
  rules: readonly MarkRule[] | null | undefined;
  testId?: string;
}) {
  const list = markKeys(rules);
  if (!list.length) return null;
  const unverified = list.filter((r) => !r.verified);
  return (
    <span
      className="inline-flex items-center align-middle"
      data-calc-rules={list.map((r) => r.rule_key).join(' ')}
      data-testid={testId}
      title={unverified.length ? `원문 대조 전 규칙: ${unverified.map((r) => r.rule_key).join(', ')}` : undefined}
    >
      <MarkBadges list={list} />
    </span>
  );
}
