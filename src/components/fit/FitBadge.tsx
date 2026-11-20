/** P32 상태 배지: 색 원 + 아이콘 + 화면 말(색만으로 뜻을 전하지 않는다) + "30평대 기준" */
import { bandBasisText, fitStyle, type FitStatus } from '../../lib/fitView';

export function FitDot({ status, size = 20 }: { status: FitStatus; size?: number }) {
  const s = fitStyle(status);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full text-xs font-bold leading-none ring-1 ring-ink/40"
      style={{ width: size, height: size, background: s.fill, color: s.ink }}
      data-testid="fit-dot"
      data-status={status}
    >
      {s.icon}
    </span>
  );
}

export default function FitBadge({
  status,
  band,
  testId = 'fit-badge',
}: {
  status: FitStatus;
  band?: string | null;
  testId?: string;
}) {
  const s = fitStyle(status);
  const basis = bandBasisText(band ?? null);
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap"
      data-testid={testId}
      data-status={status}
    >
      <FitDot status={status} />
      <span className="text-sm font-semibold text-ink">{s.label}</span>
      {basis && (
        <span className="text-xs text-ink-muted" data-testid={`${testId}-band`}>
          {basis}
        </span>
      )}
    </span>
  );
}
