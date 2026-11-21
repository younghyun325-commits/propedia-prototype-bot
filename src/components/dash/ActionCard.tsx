/**
 * P38 E 다음 할 일 카드(대시보드 부품): 아이콘 · 제목 · 한 줄 · 버튼. P43(관심·중개사·대화 카드)에서 쓴다 — 이번에는 부품과 테스트만.
 * 제목 data-role="title", 한 줄 data-role="summary"(글자 예산). 모양 상수는 config/dash.ts, 색은 Tailwind 토큰만.
 */
import type { ReactNode } from 'react';
import { DASH } from '../../config/dash';

export interface ActionCardProps {
  title: string;
  desc: string;
  action: { label: string; onClick: () => void };
  icon?: ReactNode;
  testId?: string;
}

export default function ActionCard({ title, desc, action, icon, testId }: ActionCardProps) {
  return (
    <div
      className={`flex min-w-0 items-start border border-border bg-white ${DASH.shadowClass}`}
      style={{ gap: DASH.space.md, padding: DASH.space.md, borderRadius: DASH.radius }}
      data-testid={testId}
    >
      {icon && (
        <span aria-hidden="true" className="shrink-0 text-brand-indigo">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className={`font-semibold ${DASH.titleText}`} data-role="title">
          {title}
        </p>
        <p className={`text-ink-muted ${DASH.bodyText}`} data-role="summary">
          {desc}
        </p>
      </div>
      <button
        type="button"
        onClick={action.onClick}
        className="shrink-0 whitespace-nowrap rounded-control bg-brand-indigo px-3 py-1.5 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-brand-indigo"
        data-testid={testId ? `${testId}-action` : undefined}
      >
        {action.label}
      </button>
    </div>
  );
}
