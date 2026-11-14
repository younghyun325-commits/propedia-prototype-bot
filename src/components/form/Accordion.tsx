import { useId, useState, type ReactNode } from 'react';
import { IconChevronDown } from '../Icons';
import { focusRing, readyBadge } from './styles';

interface Props {
  title: string;
  icon?: ReactNode;
  /** 고른 개수(0이면 배지 없음) */
  count?: number;
  /** 접혔을 때 오른쪽에 보일 요약(고른 항목 이름) */
  summary?: string;
  /** 항목이 아직 정의되지 않음 → 펼칠 수 없고 "준비 중" */
  notReady?: boolean;
  defaultOpen?: boolean;
  children?: ReactNode;
}

/** 선호 조건 카테고리. 헤더에 "n개 선택" 배지와 펼침 상태(aria-expanded) */
export default function Accordion({
  title,
  icon,
  count = 0,
  summary,
  notReady,
  defaultOpen = false,
  children,
}: Props) {
  const [open, setOpen] = useState(defaultOpen && !notReady);
  const panelId = useId();
  return (
    <div className="border-b border-border last:border-b-0">
      <button
        type="button"
        aria-expanded={notReady ? false : open}
        aria-controls={notReady ? undefined : panelId}
        aria-disabled={notReady || undefined}
        disabled={notReady}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center gap-2.5 py-3.5 text-left ${focusRing} ${
          notReady ? 'cursor-not-allowed text-ink-muted' : 'text-ink'
        }`}
      >
        {icon && <span className="text-ink-sub">{icon}</span>}
        <span className="text-[15px] font-medium">{title}</span>
        {count > 0 && (
          <span className="rounded bg-primary-soft px-1.5 py-0.5 text-xs text-primary-ink">
            {count}개 선택
          </span>
        )}
        <span className="ml-auto flex items-center gap-2 text-sm">
          {notReady ? (
            <span className={readyBadge}>준비 중</span>
          ) : (
            !open && summary && <span className="truncate text-primary-ink">{summary}</span>
          )}
          {!notReady && (
            <IconChevronDown
              width={16}
              height={16}
              className={`text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
            />
          )}
        </span>
      </button>
      {!notReady && open && (
        <div id={panelId} className="pb-4">
          {children}
        </div>
      )}
    </div>
  );
}
