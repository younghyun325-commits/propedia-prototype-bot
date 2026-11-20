import type { Trace } from '../engine/types';
import { MarkBadges } from './RuleMark';
import { markKeys } from '../lib/ruleMark';
import TermText from './TermText';

/**
 * 숫자 옆 '근거' 버튼: 누르면 계산식·규칙(출처·확인일)·가정·경고를 펼친다(P2 trace 형식).
 * <details>라 키보드·스크린리더에서 그대로 열고 닫힌다.
 */
export default function TraceButton({
  trace,
  label = '근거',
  testId,
}: {
  trace: Trace;
  label?: string;
  testId?: string;
}) {
  // P20 A-2: 원문 대조 전 규칙이 쓰였으면 접혀 있어도 "확인 전"이 보이게 한다(규칙 목록은 펼치면 보임)
  const keys = markKeys(trace.rules);
  return (
    <details
      className="inline-block align-middle text-xs"
      data-testid={testId}
      data-calc-rules={keys.length ? keys.map((r) => r.rule_key).join(' ') : undefined}
    >
      <summary className="inline-flex cursor-pointer list-none items-center rounded border border-border bg-white px-1.5 py-0.5 text-ink-sub hover:border-primary-border">
        {label}
        <MarkBadges list={keys} small />
      </summary>
      <div className="mt-1 max-w-md space-y-1 rounded-control border border-border bg-white p-3 text-left text-ink-sub shadow-sm">
        <p className="break-words text-ink">
          <TermText text={trace.formula} />
        </p>
        {trace.rules.length > 0 && (
          <ul className="list-disc pl-4">
            {trace.rules.map((r) => (
              <li key={`${r.rule_key}-${r.version}`}>
                <TermText text={r.label} /> · {r.source_title} · 확인 {r.checked_on}
                {r.verified ? '' : ' · 원문 대조 전'}
              </li>
            ))}
          </ul>
        )}
        {trace.assumptions.length > 0 && (
          <ul className="list-disc pl-4">
            {trace.assumptions.map((a) => (
              <li key={a.key}>
                가정 · <TermText text={a.label} />: <TermText text={String(a.value)} />
              </li>
            ))}
          </ul>
        )}
        {trace.warnings.length > 0 && (
          <ul className="list-disc pl-4 text-warn-text">
            {trace.warnings.map((w) => (
              <li key={w.code}>
                <TermText text={w.message} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
