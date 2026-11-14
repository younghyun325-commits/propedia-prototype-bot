import type { Trace } from '../engine/types';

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
  return (
    <details className="inline-block align-middle text-xs" data-testid={testId}>
      <summary className="inline-flex cursor-pointer list-none items-center rounded border border-border bg-white px-1.5 py-0.5 text-ink-sub hover:border-primary-border">
        {label}
      </summary>
      <div className="mt-1 max-w-md space-y-1 rounded-control border border-border bg-white p-3 text-left text-ink-sub shadow-sm">
        <p className="break-words text-ink">{trace.formula}</p>
        {trace.rules.length > 0 && (
          <ul className="list-disc pl-4">
            {trace.rules.map((r) => (
              <li key={`${r.rule_key}-${r.version}`}>
                {r.label} · {r.source_title} · 확인 {r.checked_on}
                {r.verified ? '' : ' · 원문 대조 전'}
              </li>
            ))}
          </ul>
        )}
        {trace.assumptions.length > 0 && (
          <ul className="list-disc pl-4">
            {trace.assumptions.map((a) => (
              <li key={a.key}>
                가정 · {a.label}: {a.value}
              </li>
            ))}
          </ul>
        )}
        {trace.warnings.length > 0 && (
          <ul className="list-disc pl-4 text-warn-text">
            {trace.warnings.map((w) => (
              <li key={w.code}>{w.message}</li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
