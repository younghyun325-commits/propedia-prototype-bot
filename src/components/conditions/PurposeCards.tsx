/**
 * P53 목적 카드 4개(첫 방문 목적 단계·목적 칩 팝오버 공용). 하나만 고른다.
 * - role="radiogroup" + 카드 role="radio"·aria-checked. 방향키(↑↓←→)로 옮겨 가며 고르고, Home·End, 스페이스·엔터로 고른다.
 * - 고른 카드는 테두리 2px + 체크 표시(색만으로 구분하지 않음). 포커스는 고른 카드(없으면 첫 카드) 하나만 Tab으로 닿는다(roving).
 * - autoFocus면 처음 그릴 때 고른 카드(없으면 첫 카드)에 포커스.
 */
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { PURPOSES, PURPOSE_DESC, PURPOSE_LABEL, type Purpose } from '../../domain/purpose';
import { PURPOSE_COPY } from '../../lib/purposeCopy';
import { DISCLAIMER_STORAGE } from '../../lib/disclaimerCopy';

export interface PurposeCardsProps {
  value: Purpose | null;
  onChange: (p: Purpose) => void;
  /** 스페이스·엔터로 고른 뒤(팝오버는 바로 닫는다) */
  onCommit?: (p: Purpose) => void;
  autoFocus?: boolean;
  /** 1280 등 넓은 곳에서 2×2 */
  grid?: boolean;
  testId?: string;
  labelledBy?: string;
}

export default function PurposeCards({
  value,
  onChange,
  onCommit,
  autoFocus,
  grid,
  testId = 'purpose-cards',
  labelledBy,
}: PurposeCardsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusIdx = Math.max(0, value ? PURPOSES.indexOf(value) : 0);

  useEffect(() => {
    if (autoFocus) refs.current[focusIdx]?.focus();
    // 처음 그릴 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = (i: number) => {
    const n = (i + PURPOSES.length) % PURPOSES.length;
    const p = PURPOSES[n]!;
    onChange(p);
    refs.current[n]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(i + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      move(i - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      move(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      move(PURPOSES.length - 1);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const p = PURPOSES[i]!;
      onChange(p);
      onCommit?.(p);
    }
  };

  return (
    <>
      <div
        role="radiogroup"
        aria-label={labelledBy ? undefined : PURPOSE_COPY.groupLabel}
        aria-labelledby={labelledBy}
        className={`grid gap-2 ${grid ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}
        data-testid={testId}
      >
        {PURPOSES.map((p, i) => {
          const on = value === p;
          return (
            <button
              key={p}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={i === focusIdx ? 0 : -1}
              onClick={() => {
                onChange(p);
                onCommit?.(p);
              }}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`flex w-full items-start gap-2 rounded-control px-3 py-2.5 text-left ${on ? 'border-2 border-brand-indigo bg-primary-soft-gradient' : 'border border-border bg-white hover:border-ink-muted/40'}`}
              data-testid={`purpose-card-${p}`}
              data-checked={on ? '1' : '0'}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${on ? 'border-brand-indigo bg-brand-indigo text-white' : 'border-border bg-white'}`}
                aria-hidden="true"
              >
                {on && <Check size={14} />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{PURPOSE_LABEL[p]}</span>
                <span className="block text-sm text-ink-sub">{PURPOSE_DESC[p]}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-ink-muted" data-testid={`${testId}-storage`}>
        {DISCLAIMER_STORAGE}
      </p>
    </>
  );
}
