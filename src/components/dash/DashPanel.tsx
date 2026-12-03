/**
 * P38 E 대시보드 카드(흰 카드): 제목 줄(제목 + 선택적 오른쪽 동작 + 접기) + 본문.
 * 접기는 제목 줄 button(Enter·Space, aria-expanded·aria-controls). 접히면 본문을 hidden(읽기 프로그램에도 숨김).
 * size 'compact' = 지도 위 작은 형(지도 버튼 묶음·첫 방문 카드). textBudget = 글자 예산 검사 영역 이름(data-text-budget).
 * 모양 상수는 config/dash.ts, 색은 Tailwind 토큰만(hex·px 직접 사용 없음, tests/p38-dash-components).
 */
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { DASH } from '../../config/dash';

export interface DashPanelProps {
  title?: string;
  /** 제목 줄 오른쪽 동작(버튼 등) */
  action?: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** 글자 예산 영역(scripts/review/text-budget.ts) */
  textBudget?: string;
  size?: 'normal' | 'compact';
  as?: 'section' | 'aside' | 'div' | 'nav';
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
  testId?: string;
  children?: ReactNode;
  /** P43 D-4 펼침을 밖에서 정할 때(단지별로 기억): open + onOpenChange. 없으면 지금처럼 defaultOpen으로 혼자 */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** 제목 앞 작은 표시(예: 단계 "1/3") */
  badge?: ReactNode;
}

export default function DashPanel({
  title,
  action,
  collapsible = false,
  defaultOpen = true,
  textBudget,
  size = 'normal',
  as: Tag = 'section',
  ariaLabel,
  className = '',
  style,
  testId,
  children,
  open: openProp,
  onOpenChange,
  badge,
}: DashPanelProps) {
  const [openSelf, setOpenSelf] = useState(defaultOpen);
  const open = openProp ?? openSelf;
  const setOpen = (f: (v: boolean) => boolean) => {
    const next = f(open);
    if (openProp === undefined) setOpenSelf(next);
    onOpenChange?.(next);
  };
  const bodyId = useId();
  const pad = size === 'compact' ? DASH.compactPad : DASH.space.md;
  const shown = !collapsible || open;
  return (
    <Tag
      className={`min-w-0 border border-border bg-white ${DASH.shadowClass} ${className}`}
      style={{ borderRadius: DASH.radius, ...style }}
      aria-label={ariaLabel ?? (title && Tag !== 'div' ? title : undefined)}
      data-text-budget={textBudget}
      data-testid={testId}
      data-open={shown ? '1' : '0'}
    >
      {title !== undefined && (
        <div className="flex min-w-0 items-center" style={{ gap: DASH.space.sm, padding: `${pad}px ${pad}px ${shown ? 0 : pad}px` }}>
          {collapsible ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => setOpen((v) => !v)}
              className={`flex min-w-0 flex-1 items-center gap-1 text-left font-semibold ${DASH.titleText} hover:text-brand-indigo focus-visible:outline-2 focus-visible:outline-brand-indigo`}
              data-testid={testId ? `${testId}-toggle` : undefined}
            >
              <ChevronDown size={14} aria-hidden="true" className={`shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
              {badge !== undefined && (
                <span className={`shrink-0 font-normal text-ink-muted ${DASH.bodyText}`} data-testid={testId ? `${testId}-badge` : undefined}>
                  {badge}
                </span>
              )}
              <span className="min-w-0 truncate" data-role="title">
                {title}
              </span>
            </button>
          ) : (
            <h2 className={`min-w-0 flex-1 truncate font-semibold ${DASH.titleText}`} data-role="title">
              {title}
            </h2>
          )}
          {action && <div className="flex shrink-0 items-center">{action}</div>}
        </div>
      )}
      <div id={bodyId} hidden={!shown} style={{ padding: pad }}>
        {shown && children}
      </div>
    </Tag>
  );
}
