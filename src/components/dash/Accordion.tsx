/**
 * P37 G 접히는 섹션(대시보드 부품). 머리 = 제목 + 한 줄 요약(접혀 있어도 보임), 기본 접힘.
 * 머리는 button이라 Enter·Space로 연다(aria-expanded·aria-controls). 본문은 접히면 hidden(읽기 프로그램에도 숨김).
 * 모양 상수는 config/dash.ts, 색은 Tailwind 토큰만.
 */
import { useId, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { DASH } from '../../config/dash';

export interface AccordionProps {
  title: string;
  /** 접혀 있어도 보이는 한 줄 요약 */
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  testId?: string;
}

export default function Accordion({ title, summary, defaultOpen = false, children, testId }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className="bg-white/60" style={{ borderRadius: DASH.radius }} data-testid={testId} data-open={open ? '1' : '0'}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full min-w-0 items-center gap-2 text-left hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-brand-indigo"
        style={{ padding: `${DASH.headPadY}px ${DASH.headPadX}px`, borderRadius: DASH.radius }}
        data-testid={testId ? `${testId}-head` : undefined}
      >
        <ChevronRight size={14} aria-hidden="true" className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="shrink-0 text-xs font-semibold" data-role="title">
          {title}
        </span>
        {summary !== undefined && (
          <span className="ml-auto min-w-0 truncate text-xs text-ink-muted" data-role="summary" data-testid={testId ? `${testId}-summary` : undefined}>
            {summary}
          </span>
        )}
      </button>
      <div id={bodyId} hidden={!open} style={{ padding: `0 ${DASH.bodyPad}px ${DASH.bodyPad}px` }}>
        {open && children}
      </div>
    </section>
  );
}
