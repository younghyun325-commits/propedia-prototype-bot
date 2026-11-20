import type { ReactNode } from 'react';
import TermText, { TermNode } from '../TermText';

interface Props {
  icon?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  /** 헤더 오른쪽(합계 배지·금융권 선택 등). 출처 칩은 source에 둔다 */
  right?: ReactNode;
  /** 출처·규칙 칩: 부제 아래 줄. 부제가 칩 때문에 줄바꿈되지 않게 한다 */
  source?: ReactNode;
  /** 출처 칩이 여러 개일 때: 헤더 아래 한 줄 */
  chips?: ReactNode;
  children?: ReactNode;
  className?: string;
  testId?: string;
}

/** 입력 화면 카드: 아이콘 + 제목·부제 + 오른쪽 배지 */
export default function Card({
  icon,
  title,
  subtitle,
  right,
  source,
  chips,
  children,
  className = '',
  testId,
}: Props) {
  const titleId = `card-${title.replace(/\s+/g, '-')}`;
  return (
    <section
      className={`rounded-card border border-border bg-white px-6 py-6 ${className}`}
      aria-label={title}
      data-testid={testId}
    >
      <header className="mb-5 flex items-start gap-3">
        {icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary-ink">
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {/* P29 E: 제목의 사전 용어는 쉬운 설명(inline 자리). 영역 이름은 aria-label로 제목 글만(? 버튼 이름이 섞이지 않게) */}
          <h2 id={titleId} className="text-base font-semibold text-ink">
            <TermText text={title} inline />
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-ink-muted">
              <TermNode>{subtitle}</TermNode>
            </p>
          )}
          {source && (
            <div className="mt-2 flex flex-wrap gap-1.5" data-testid="card-source">
              {source}
            </div>
          )}
        </div>
        {right && <div className="flex shrink-0 flex-wrap justify-end gap-1.5">{right}</div>}
      </header>
      {chips && <div className="-mt-2 mb-4 flex flex-wrap gap-1.5">{chips}</div>}
      {children}
    </section>
  );
}

/** 카드 오른쪽 위 작은 칩(합계·n개 선택 등) */
export function HeaderChip({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <span
      className="rounded bg-surface px-2 py-1 text-xs text-ink-sub ring-1 ring-border"
      data-testid={testId}
    >
      {children}
    </span>
  );
}

/** 입력 항목 라벨(그룹 라벨) */
export function FieldLabel({
  id,
  children,
  optional,
}: {
  id?: string;
  children: ReactNode;
  optional?: boolean;
}) {
  return (
    <p id={id} className="mb-2 flex items-center gap-2 text-sm font-medium text-ink">
      {children}
      {optional && (
        <span className="rounded bg-surface px-1.5 py-0.5 text-xs font-normal text-ink-muted ring-1 ring-border">
          선택
        </span>
      )}
    </p>
  );
}
