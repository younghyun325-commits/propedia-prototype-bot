import { STATE_TEXT, checklist } from '../lib/checklist';
import { getScreen, type ScreenId } from '../screens';
import type { AnalysisSections } from '../store/analysis';
import { IconCircleCheck, IconCircleDashed, IconProgress, IconSkip } from './Icons';
import TermText from './TermText';

export default function ProgressChecklist({
  current,
  sections,
  title,
}: {
  current: ScreenId;
  sections: AnalysisSections;
  title: string;
}) {
  const items = checklist(current, sections);
  return (
    <div className="mt-6">
      <p className="mb-3 text-xs text-ink-muted">{title}</p>
      <ol className="space-y-0" aria-label={title} data-testid="progress-checklist">
        {items.map(({ id, state }) => (
          <li
            key={id}
            className="flex items-center gap-3 py-1.5 text-sm"
            data-step={id}
            data-state={state}
          >
            {state === 'done' ? (
              <IconCircleCheck width={20} height={20} className="text-primary" />
            ) : state === 'active' ? (
              <IconProgress width={20} height={20} className="text-primary" />
            ) : state === 'skipped' ? (
              <IconSkip width={20} height={20} className="text-ink-muted/60" />
            ) : (
              <IconCircleDashed width={20} height={20} className="text-ink-muted/60" />
            )}
            <span
              className={
                state === 'active'
                  ? 'font-medium text-ink'
                  : state === 'skipped' || state === 'undecided'
                    ? 'text-ink-muted line-through decoration-ink-muted/40'
                    : 'text-ink-sub'
              }
            >
              <TermText text={getScreen(id).navLabel} />
            </span>
            {state !== 'todo' && state !== 'done' && state !== 'active' && (
              <span className="ml-auto rounded bg-surface px-1.5 py-0.5 text-xs text-ink-muted ring-1 ring-border">
                {STATE_TEXT[state]}
              </span>
            )}
            <span className="sr-only">({STATE_TEXT[state]})</span>
          </li>
        ))}
        <li className="flex items-center gap-3 py-1.5 text-sm" data-state="todo">
          <IconCircleDashed width={20} height={20} className="text-ink-muted/60" />
          <span className="text-ink-sub">
            <TermText text="기회비용 비교와 지역 목록" />
          </span>
          <span className="sr-only">(예정)</span>
        </li>
      </ol>
    </div>
  );
}
