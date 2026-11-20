import type { ReactNode } from 'react';
import { IconAlert, IconInfo } from '../Icons';
import { TermNode } from '../TermText';

/** ⓘ + 회색 안내 문구 */
export function InfoNote({
  children,
  className = '',
  testId,
}: {
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <p className={`flex gap-2 text-sm leading-6 text-ink-muted ${className}`} data-testid={testId}>
      <IconInfo width={16} height={16} className="mt-1 shrink-0" />
      <span>
        <TermNode>{children}</TermNode>
      </span>
    </p>
  );
}

/** 앰버 경고 상자: 제목·본문·출처 칩 */
export function WarningBox({
  title,
  children,
  source,
  testId,
}: {
  title: string;
  children?: ReactNode;
  source?: ReactNode;
  testId?: string;
}) {
  return (
    <div
      role="note"
      className="rounded-card border border-warn-border bg-warn-bg px-5 py-4"
      data-testid={testId}
    >
      <p className="flex items-center gap-2 text-sm font-medium text-warn-text">
        <IconAlert width={18} height={18} className="shrink-0" />
        <TermNode>{title}</TermNode>
      </p>
      {children && (
        <div className="mt-1.5 pl-[26px] text-sm leading-6 text-ink-sub">{children}</div>
      )}
      {source && <div className="mt-2 pl-[26px]">{source}</div>}
    </div>
  );
}

/** 확인 전 규칙이 있어 계산하지 않음(숫자를 보여 주지 않는다) */
export function PendingNote({ labels, testId }: { labels: string[]; testId?: string }) {
  return (
    <div
      role="status"
      className="rounded-card border border-dashed border-warn-border bg-warn-bg/50 px-5 py-4 text-sm leading-6 text-warn-text"
      data-testid={testId ?? 'pending-note'}
    >
      확인 전 규칙이 있어 계산하지 않았어요: {labels.join(', ')}
    </div>
  );
}
