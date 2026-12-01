/** A07 상세 섹션 틀: `<section aria-labelledby>` + `<h2>` + 끝에 출처·기준일 한 줄(DISPLAY_RULES) */
import type { ReactNode } from 'react';
import type { ComplexSection } from '../resolveComplex';

export default function SectionShell({ id, title, source, children }: { id: ComplexSection; title: string; source?: ReactNode; children: ReactNode }) {
  return (
    <section id={`sec-${id}`} aria-labelledby={`sec-${id}-h`} className="min-w-0 scroll-mt-28 space-y-3 border-t border-border pt-4" data-testid={`complex-sec-${id}`}>
      <h2 id={`sec-${id}-h`} className="text-base font-semibold">
        {title}
      </h2>
      {children}
      {source && (
        <p className="text-xs text-ink-muted" data-testid="sec-source">
          {source}
        </p>
      )}
    </section>
  );
}
