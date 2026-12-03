/**
 * P37 G 핵심 숫자 칸(대시보드 부품): 값 · 이름 · (선택) 아래 한 줄. onClick이 있으면 button(키보드로 누름), 없으면 글자만.
 * tone: default(보통) | muted(값 없음 — "고시에 없음") | warn(주의). 색은 Tailwind 토큰만, 모양 상수는 config/dash.ts.
 */
import type { ReactNode } from 'react';
import { DASH } from '../../config/dash';

export type StatTone = 'default' | 'muted' | 'warn';
const TONE: Record<StatTone, string> = {
  default: 'text-ink',
  muted: 'text-ink-muted',
  warn: 'text-warn-text',
};

export interface StatTileProps {
  value: ReactNode;
  label: string;
  tone?: StatTone;
  onClick?: () => void;
  /** 값 아래 작은 한 줄(예: "원문 4쪽") */
  sub?: ReactNode;
  /** 누를 때 읽어 줄 이름(기본: "{label} {value}") */
  ariaLabel?: string;
  testId?: string;
}

export default function StatTile({ value, label, tone = 'default', onClick, sub, ariaLabel, testId }: StatTileProps) {
  const body = (
    <>
      <span className="block text-xs text-ink-muted" data-role="title">
        {label}
      </span>
      <span className={`block text-base font-semibold tabular-nums ${TONE[tone]}`} data-testid={testId ? `${testId}-value` : undefined}>
        {value}
      </span>
      {sub && <span className="block text-xs text-ink-muted">{sub}</span>}
    </>
  );
  const cls = 'min-w-0 bg-white/65 p-2 text-left';
  if (onClick)
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`${cls} hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo`}
        style={{ borderRadius: DASH.tileRadius }}
        data-testid={testId}
        data-tone={tone}
      >
        {body}
      </button>
    );
  return (
    <div className={cls} style={{ borderRadius: DASH.tileRadius }} data-testid={testId} data-tone={tone}>
      {body}
    </div>
  );
}
