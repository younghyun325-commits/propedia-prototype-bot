/** A01 E 빈 화면 틀: 제목 1개 + "준비 중이에요" 한 줄 + 처음으로 링크(+ 선택 줄) */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { APP_PATHS, SHELL_COPY } from '../copy';

export default function Placeholder({ title, line = SHELL_COPY.comingSoon, children }: { title: string; line?: string; children?: ReactNode }) {
  return (
    <section className="space-y-3" data-testid="app-placeholder">
      <h1 className="text-xl font-bold" data-testid="page-title">
        {title}
      </h1>
      <p className="text-sm text-ink-sub" data-testid="page-line">
        {line}
      </p>
      {children}
      <Link to={APP_PATHS.home} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline" data-testid="back-home">
        {SHELL_COPY.backHome}
      </Link>
    </section>
  );
}
