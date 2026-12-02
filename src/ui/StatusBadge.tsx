/** DS1 StatusBadge — Figma Badge 3종(맞음 파랑 · 확인 불가 회색 · 안 맞음 주황빨강). withMark면 기호 ✓ ? – 를 앞에 붙인다. */
import type { ReactNode } from 'react';
import { STATUS_MARK, type StatusKind } from './tokens';
import './tokens.css';
import './StatusBadge.css';

export interface StatusBadgeProps {
  kind: StatusKind;
  withMark?: boolean;
  children?: ReactNode;
}

export default function StatusBadge({ kind, withMark = false, children }: StatusBadgeProps) {
  return (
    <span className={`pb-badge pb-badge--${kind}`} data-badge={kind}>
      {withMark && (
        <span className="pb-badge__mark" aria-hidden="true">
          {STATUS_MARK[kind]}
        </span>
      )}
      {children}
    </span>
  );
}
