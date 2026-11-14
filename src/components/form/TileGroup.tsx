import type { ReactNode } from 'react';
import { IconCheck } from '../Icons';
import { useRadioKeys } from './useRadioKeys';
import { disabledBox, focusRing, idleBox, readyBadge, selectedBox } from './styles';

export interface TileItem<V extends string> {
  value: V;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  /** 툴팁(준비 중 이유 등) */
  hint?: string;
}

interface Props<V extends string> {
  label: string;
  labelledBy?: string;
  options: readonly TileItem<V>[];
  value: V | undefined;
  onChange: (v: V) => void;
}

/** 아이콘 타일(단일 선택). 선택 시 오른쪽 위 체크 */
export default function TileGroup<V extends string>({
  label,
  labelledBy,
  options,
  value,
  onChange,
}: Props<V>) {
  const keys = useRadioKeys(options, value, onChange);
  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className="grid grid-cols-2 gap-3 min-[1400px]:grid-cols-3"
    >
      {options.map((o, i) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-disabled={o.disabled || undefined}
            disabled={o.disabled}
            title={o.hint}
            onClick={() => !o.disabled && onChange(o.value)}
            className={`relative flex min-h-[110px] flex-col items-center justify-center gap-2.5 rounded-card border px-3 py-4 transition-colors ${focusRing} ${
              o.disabled ? disabledBox : checked ? selectedBox : idleBox
            }`}
            {...keys(i)}
          >
            {checked && (
              <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary-gradient text-white">
                <IconCheck width={12} height={12} strokeWidth={3} />
              </span>
            )}
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-control ${
                checked ? 'bg-white text-primary-ink' : 'bg-surface text-ink-sub'
              }`}
            >
              {o.icon}
            </span>
            <span
              className={`text-[15px] font-medium ${
                checked ? 'text-primary-ink' : o.disabled ? 'text-ink-muted' : 'text-ink'
              }`}
            >
              {o.label}
            </span>
            {o.disabled && <span className={readyBadge}>준비 중</span>}
          </button>
        );
      })}
    </div>
  );
}
