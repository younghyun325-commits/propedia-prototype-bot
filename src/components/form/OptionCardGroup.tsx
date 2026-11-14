import type { ReactNode } from 'react';
import { useRadioKeys } from './useRadioKeys';
import { disabledBox, focusRing, idleBox, readyBadge, selectedBox } from './styles';

export interface OptionCardItem<V extends string> {
  value: V;
  label: string;
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /** disabled일 때 배지 문구 */
  badge?: string;
}

interface Props<V extends string> {
  label: string;
  /** 그룹 라벨 요소 id(보이는 라벨과 연결) */
  labelledBy?: string;
  options: readonly OptionCardItem<V>[];
  value: V | undefined;
  onChange: (v: V) => void;
  columns?: 1 | 2;
  testId?: string;
}

/** 아이콘·제목·보조문구·오른쪽 라디오 카드. role=radiogroup/radio */
export default function OptionCardGroup<V extends string>({
  label,
  labelledBy,
  options,
  value,
  onChange,
  columns = 1,
  testId,
}: Props<V>) {
  const keys = useRadioKeys(options, value, onChange);
  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={`grid gap-3 ${columns === 2 ? 'grid-cols-1 min-[1400px]:grid-cols-2' : 'grid-cols-1'}`}
      data-testid={testId}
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
            onClick={() => !o.disabled && onChange(o.value)}
            className={`flex w-full items-center gap-3 rounded-card border px-4 py-3.5 text-left transition-colors ${focusRing} ${
              o.disabled ? disabledBox : checked ? selectedBox : idleBox
            }`}
            {...keys(i)}
          >
            {o.icon && (
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-control ${
                  checked ? 'bg-white text-primary-ink' : 'bg-surface text-ink-sub'
                }`}
              >
                {o.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span
                className={`flex items-center gap-2 text-[15px] font-medium ${
                  checked ? 'text-primary-ink' : o.disabled ? 'text-ink-muted' : 'text-ink'
                }`}
              >
                {o.label}
                {o.disabled && <span className={readyBadge}>{o.badge ?? '준비 중'}</span>}
              </span>
              {o.description && (
                <span className="mt-0.5 block text-sm text-ink-muted">{o.description}</span>
              )}
            </span>
            <span
              aria-hidden
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                checked ? 'border-primary bg-primary-gradient' : 'border-ink-muted/40 bg-white'
              }`}
            >
              {checked && <span className="h-2 w-2 rounded-full bg-white" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
