/**
 * P38 E 목록 한 줄(대시보드 부품): 색 점 · 제목(한 줄 말줄임 + title) · 오른쪽 숫자나 배지 · 펼침 화살표.
 * onSelect가 있으면 줄 전체가 button(Enter·Space). expandable이면 오른쪽에 화살표(누르면 인스펙터로 이어짐을 뜻함).
 * 제목은 데이터 이름(사업·고시·단지)이라 data-role="name"(글자 예산 제목 한도에서 뺌, D49). 색은 Tailwind 토큰·colors.ts 값만.
 */
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { DASH } from '../../config/dash';

export interface ListRowProps {
  title: string;
  /** 오른쪽 숫자·배지·날짜 */
  meta?: ReactNode;
  /** 제목 아래 작은 한 줄(선택) */
  sub?: ReactNode;
  /** 색 점(colors.ts 값). 없으면 점 없음 */
  dotColor?: string;
  onSelect?: () => void;
  expandable?: boolean;
  /** 지금 고른 줄 */
  current?: boolean;
  testId?: string;
}

export default function ListRow({ title, meta, sub, dotColor, onSelect, expandable = false, current = false, testId }: ListRowProps) {
  const body = (
    <>
      {dotColor && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: dotColor }} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm" title={title} data-role="name">
          {title}
        </span>
        {sub && <span className="block truncate text-xs text-ink-muted">{sub}</span>}
      </span>
      {meta !== undefined && <span className="shrink-0 text-xs text-ink-muted tabular-nums">{meta}</span>}
      {expandable && <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-ink-muted" />}
    </>
  );
  const cls = `flex w-full min-w-0 items-center text-left ${current ? 'bg-brand-indigo/10' : ''}`;
  const style = { gap: DASH.space.sm, padding: `${DASH.space.sm}px ${DASH.space.sm}px`, borderRadius: DASH.tileRadius };
  if (onSelect)
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-current={current ? 'true' : undefined}
        className={`${cls} hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo`}
        style={style}
        data-testid={testId}
      >
        {body}
      </button>
    );
  return (
    <div className={cls} style={style} data-testid={testId}>
      {body}
    </div>
  );
}
