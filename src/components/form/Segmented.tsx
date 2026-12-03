import { useRadioKeys } from './useRadioKeys';
import { focusRing } from './styles';

interface Props<V extends string> {
  label: string;
  options: readonly { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  testId?: string;
}

/** 두세 개 중 하나를 고르는 분절 버튼(평형/방 수, 1금융권/2금융권) */
export default function Segmented<V extends string>({
  label,
  options,
  value,
  onChange,
  testId,
}: Props<V>) {
  const keys = useRadioKeys(options, value, onChange);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap rounded-control bg-surface p-1 ring-1 ring-border"
      data-testid={testId}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`whitespace-nowrap rounded-[5px] px-4 py-1.5 text-sm transition-colors ${focusRing} ${
              on ? 'bg-white font-medium text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
            }`}
            {...keys(i)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
